// The 3D spider. tools/build-spider.sh makes site/assets/spider/spider3d.js from it.
// Two kinds: a light one for every computer, and one with real, separate hairs (spider-fur.src.js)
// for strong computers. The page measures the speed, so nobody gets a slow page.
import {
  ACESFilmicToneMapping, AnimationMixer, DirectionalLight, Group, MathUtils, PerspectiveCamera, PMREMGenerator,
  Quaternion, Scene, Euler, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { loadFur, putFur, shade } from './spider-fur.src.js';

const WIDE = 1.16;                       // width of the model, in its own units
const SPEED = { walk: 0.417, flee: 2.22 }; // NOTES.md: at these speeds the feet don't slide
const FAR = 2200;                        // distance of the camera, in pixels
const CLIP = { show: 'idle', idle: 'idle', peek: 'idle', look: 'look', groom: 'groom', walk: 'walk', flee: 'flee' };

const WEAK = /swiftshader|llvmpipe|softpipe|software|basic render|mali|adreno|powervr|videocore|intel(?!.*\barc\b)/i;
const FAST = 12, FINE = 24;               // milliseconds for the biggest picture of the spider: all hairs, half of them, else the light one
/** Is it worth to load the hairs at all? The speed test decides later. */
const maybeStrong = () => !matchMedia('(pointer: coarse)').matches && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
  && (navigator.hardwareConcurrency ?? 8) >= 8 && (navigator.deviceMemory ?? 8) >= 8 && !navigator.connection?.saveData;

/** kind: '' = the page decides, 'light' or 'real' = always that one (to try it). */
export async function make(layer, model, furFile = '', kind = '') {
  const canvas = document.createElement('canvas');
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: kind !== 'light' && furFile && maybeStrong() ? 'high-performance' : 'low-power' });
  const ctx = gl.getContext(), info = ctx.getExtension('WEBGL_debug_renderer_info');
  const card = String(ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER));
  const wantsReal = furFile && (kind === 'real' || kind !== 'light' && maybeStrong() && !WEAK.test(card));
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.4;
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.remove(); });

  const scene = new Scene();
  const pm = new PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.25;
  const light = (color, power, x, y, z) => { const l = new DirectionalLight(color, power); l.position.set(x, y, z); scene.add(l); };
  light('#fff4ea', 3.4, 0.9, 2.2, 3);
  light('#5f8bff', 2.6, -2.2, 1.1, -1.6);
  light('#5f8bff', 2.6, 2.2, 1.1, -1.6);

  const hair = wantsReal ? loadFur(new URL(furFile, document.baseURI).href).catch((err) => { console.info('Spider: no hair file,', err.message); return null; }) : null;
  const draco = new DRACOLoader().setDecoderPath(new URL('../vendor/draco/', import.meta.url).href);
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(new URL(model, document.baseURI).href);
  draco.dispose();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; // the box of a skinned mesh doesn't follow the pose
    if (o.material.name === 'Fur') o.material.alphaToCoverage = true;
  });
  layer.append(canvas);

  const camera = new PerspectiveCamera(20, 1, 100, FAR * 2);
  camera.position.z = FAR;
  let W = 0, H = 0, sharp = 2 /* fine hair needs it, also on a normal screen */, most = 9, empty = false;
  let fur = null, quality = 0 /* of the hairs: 0 = the light spider */, cast = null;
  const drawn = [];
  const resize = () => {
    W = innerWidth; H = innerHeight;
    gl.setPixelRatio(Math.max(1, Math.min(sharp, Math.sqrt(9e6 / (W * H))))); gl.setSize(W, H, false); // a very big screen gets no bigger picture
    camera.fov = 2 * MathUtils.radToDeg(Math.atan(H / 2 / FAR)); camera.aspect = W / H; camera.updateProjectionMatrix();
  };
  resize(); addEventListener('resize', resize);

  const q = new Quaternion(), rel = new Quaternion(), group = new Quaternion(), e = new Euler(), v = new Vector3();
  let used = false, slow = 0, frames = 0, bad = 0, before = 0;
  const eyes = []; gltf.scene.traverse((o) => { if (o.isMesh && o.material.name === 'Eyes') eyes.push(o.material); });
  /** Turns the hairs on (0 < q <= 1) or off (0). */
  const setQuality = (q) => {
    quality = q;
    scene.environmentIntensity = q ? 0.6 : 1.25;
    for (const m of eyes) { m.envMapIntensity = q ? 0.4 : 1; m.roughness = q ? 0.03 : 0.06; }
    for (const b of drawn) { if (q && !b.fur) b.fur = putFur(fur, b.root); b.fur?.show(q > 0); }
  };
  const sizeFur = (b, scale) => { // small on the screen: fewer and wider hairs, the eye sees no difference
    const pixel = 1 / gl.getPixelRatio();
    b.fur.size(scale, pixel, quality * Math.min(1, (scale / pixel / 1100) ** 0.6) * (b.extra ? 0.6 : 1));
  };
  const picture = (b, scale) => { if (quality && b) { b.g.updateMatrixWorld(true); cast(b.fur, b.g, scale); } gl.render(scene, camera); };
  /** Draws the biggest spider a few times, unseen, and measures it. */
  const test = async () => {
    const root = drawn[0]?.root ?? gltf.scene, g = drawn[0]?.g ?? new Group(), b = drawn[0] ?? { g, root, fur: putFur(fur, root) };
    if (!drawn[0]) { g.add(root); scene.add(g); }
    b.fur ??= putFur(fur, root);
    const old = [g.visible, g.position.clone(), g.scale.x], scale = 2 * Math.min(W * 0.36, H * 0.34, 330) / WIDE, q0 = quality;
    b.fur.show(true); g.visible = true; g.position.set(0, 0, 0); g.scale.setScalar(scale);
    canvas.style.visibility = 'hidden';
    await gl.compileAsync(scene, camera);
    const one = new Uint8Array(4), run = () => { const t = performance.now(); picture(b, scale); ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, one); return performance.now() - t; };
    // it starts with few hairs, so that a slow computer never waits for the whole test
    let ms = 0;
    for (const [share, most_] of [[0.03, 8], [0.3, FINE], [1, Infinity]]) {
      if (kind === 'real') { quality = 1; sizeFur(b, scale); run(); break; }
      quality = share; sizeFur(b, scale); run();
      if (run() < most_) run(); // a sleeping graphics card wakes up first
      ms = Math.min(run(), run());
      if (ms > most_) { ms = 1e3; break; }
      await new Promise((r) => setTimeout(r));
    }
    quality = q0; [g.visible] = old; g.position.copy(old[1]); g.scale.setScalar(old[2]);
    if (!drawn[0]) scene.remove(g);
    gl.clear(); canvas.style.visibility = '';
    return ms;
  };
  const begin = async (data) => {
    if (!data || lost) return;
    fur = data; cast = shade(gl, scene);
    const ms = await test();
    setQuality(ms < FAST ? 1 : ms < FINE ? 0.5 : 0);
    const b = drawn[0]; if (b?.g.visible) { if (quality) sizeFur(b, b.scale); picture(b, b.scale); } // the test has wiped the picture
    console.info(`Spider: ${quality ? 'real hairs' : 'light'} (${ms < 1e3 ? `${ms.toFixed(1)} ms` : 'too slow for the hairs'}, ${card})`);
  };
  if (hair) { // the hairs may come a little later; a slow connection starts with the light spider
    const data = await Promise.race([hair, new Promise((r) => setTimeout(r, 900, 'late'))]);
    if (data === 'late') hair.then(begin); else await begin(data);
  }
  return {
    kind: () => quality ? 'real' : 'light',
    add(a) {
      const g = new Group(), s = used ? clone(gltf.scene) : gltf.scene;
      if (used) s.traverse((o) => { if (o.name === 'Hair') o.visible = false; });
      used = true; g.add(s); scene.add(g);
      const mixer = new AnimationMixer(s);
      a.b = { g, mixer, clips: Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)])), now: null, lean: 0.3, yaw: 0, hx: 0, hy: 0, head: s.getObjectByName('head'), root: s, fur: null };
      drawn.push(a.b); a.b.extra = drawn.length > 1;
      if (quality) { a.b.fur = putFur(fur, s); a.b.fur.show(true); }
    },
    draw(a, mouse, dt) {
      const b = a.b, moves = a.do === 'walk' || a.do === 'flee', shown = a.on && !lost && (!b.extra || most > 1);
      b.g.visible = shown;
      if (!shown) return;
      const scale = 2 * a.r / WIDE, y = a.y - scrollY;
      // on the page it is seen from above; when it stops it looks up at the visitor
      const lean = a.do === 'show' ? 0.10 : a.do === 'flee' ? 0.85 : moves ? 0.95 : 0.34, k = 1 - Math.exp(-dt * (a.do === 'flee' ? 9 : 5));
      b.lean += (lean - b.lean) * (dt ? k : 1);
      const yaw = moves ? Math.atan2(Math.cos(a.dir), Math.sin(a.dir) / Math.sin(Math.max(b.lean, 0.35))) : a.do === 'show' ? 0 : MathUtils.clamp((W / 2 - a.x) / W, -0.5, 0.5) * 0.9;
      b.yaw += Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * (dt ? 1 - Math.exp(-dt * (a.do === 'flee' ? 18 : 6)) : 1);
      b.g.position.set(a.x - W / 2, H / 2 - y, 0);
      b.g.rotation.set(b.lean, b.yaw, 0, 'XYZ');
      b.g.scale.setScalar(scale); b.scale = scale;
      if (quality) sizeFur(b, scale);
      const name = a.do === 'show' ? a.act ?? 'idle' : CLIP[a.do] ?? 'idle';
      if (b.now !== name) {
        const next = b.clips[name].reset().play();
        if (b.now) next.crossFadeFrom(b.clips[b.now], name === 'flee' ? 0.15 : 0.3, false);
        b.now = name;
      }
      b.clips[name].timeScale = moves ? MathUtils.clamp(a.speed / (SPEED[name] * scale), 0.5, 3) : a.do === 'show' ? a.rate ?? 1 : 1;
      b.mixer.update(dt);
      if (moves || a.do === 'groom' || a.do === 'look' || a.act) { b.hx *= 0.9; b.hy *= 0.9; } else {
        b.g.getWorldQuaternion(group);
        const seen = mouse.t > 0;
        v.set(seen ? mouse.x - a.x : 0, seen ? y - mouse.y : 0, 420).applyQuaternion(q.copy(group).invert());
        b.hy += (MathUtils.clamp(Math.atan2(v.x, v.z), -0.52, 0.52) - b.hy) * k;
        b.hx += (MathUtils.clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.32, 0.3) - b.hx) * k;
      }
      if (b.head && (Math.abs(b.hx) > 0.004 || Math.abs(b.hy) > 0.004)) {
        b.g.getWorldQuaternion(group); b.head.parent.getWorldQuaternion(rel).premultiply(group.invert());
        q.setFromEuler(e.set(b.hx, b.hy, 0, 'YXZ'));
        b.head.quaternion.premultiply(rel).premultiply(q).premultiply(rel.invert());
      }
    },
    frame(dt, actors) {
      if (lost) return;
      const now = performance.now(), took = Math.min(1000, now - before); before = now;
      actors.forEach((a, i) => { if (a.b) a.b.extra = i > 0; });
      const any = actors.some((a) => a.b?.g.visible && Math.abs(a.y - scrollY - H / 2) < H / 2 + a.r * 2);
      const first = actors[0]?.b;
      if (any || !empty) picture(first?.g.visible ? first : null, first?.scale);
      empty = !any;
      // too slow: first fewer hairs, then the light spider, then fewer pixels, then only one spider
      if (any && dt && kind !== 'real') {
        slow += took;
        if (++frames === 40 || slow > 1500 && frames > 3) {
          const mean = slow / frames;
          bad = mean > (quality ? 22 : 30) ? bad + 1 : 0;
          if (bad > (quality && mean < 150 ? 1 : 0)) {
            bad = 0;
            if (quality) setQuality(quality > 0.6 && mean < 60 ? 0.5 : 0); else if (sharp > 1) { sharp = 1; resize(); } else most = 1;
          }
          slow = frames = 0;
        }
      }
    },
  };
}
