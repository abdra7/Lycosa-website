// The 3D spider. tools/build-spider.sh makes site/assets/spider/spider3d.js from it.
import {
  ACESFilmicToneMapping, AnimationMixer, DirectionalLight, Group, MathUtils, PerspectiveCamera, PMREMGenerator,
  Quaternion, Scene, Euler, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const WIDE = 1.16;                       // width of the model, in its own units
const SPEED = { walk: 0.417, flee: 2.22 }; // NOTES.md: at these speeds the feet don't slide
const FAR = 2200;                        // distance of the camera, in pixels
const CLIP = { show: 'idle', idle: 'idle', peek: 'idle', look: 'look', groom: 'groom', walk: 'walk', flee: 'flee' };

export async function make(layer, model) {
  const canvas = document.createElement('canvas');
  const gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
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
  const resize = () => {
    W = innerWidth; H = innerHeight;
    gl.setPixelRatio(sharp); gl.setSize(W, H, false);
    camera.fov = 2 * MathUtils.radToDeg(Math.atan(H / 2 / FAR)); camera.aspect = W / H; camera.updateProjectionMatrix();
  };
  resize(); addEventListener('resize', resize);

  const q = new Quaternion(), rel = new Quaternion(), group = new Quaternion(), e = new Euler(), v = new Vector3();
  let used = false, slow = 0, frames = 0;
  return {
    add(a) {
      const g = new Group(), s = used ? clone(gltf.scene) : gltf.scene;
      used = true; g.add(s); scene.add(g);
      const mixer = new AnimationMixer(s);
      a.b = { g, mixer, clips: Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)])), now: null, lean: 0.3, yaw: 0, hx: 0, hy: 0, head: s.getObjectByName('head') };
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
      b.g.scale.setScalar(scale);
      const name = CLIP[a.do] ?? 'idle';
      if (b.now !== name) {
        const next = b.clips[name].reset().play();
        if (b.now) next.crossFadeFrom(b.clips[b.now], name === 'flee' ? 0.15 : 0.3, false);
        b.now = name;
      }
      b.clips[name].timeScale = moves ? MathUtils.clamp(a.speed / (SPEED[name] * scale), 0.5, 3) : a.do === 'show' ? 0.35 : 1;
      b.mixer.update(dt);
      if (moves || a.do === 'groom' || a.do === 'look') { b.hx *= 0.9; b.hy *= 0.9; } else {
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
      actors.forEach((a, i) => { if (a.b) a.b.extra = i > 0; });
      const any = actors.some((a) => a.b?.g.visible && Math.abs(a.y - scrollY - H / 2) < H / 2 + a.r * 2);
      if (any || !empty) gl.render(scene, camera);
      empty = !any;
      // a slow computer or phone: first fewer pixels, then only one spider
      if (any && dt) { slow += dt; if (++frames === 50) { if (slow / 50 > 0.030) { if (sharp > 1) { sharp = 1; resize(); } else most = 1; } slow = frames = 0; } }
    },
  };
}
