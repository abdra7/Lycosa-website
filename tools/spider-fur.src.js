// The real hair of the spider on strong computers. The file spider-fur.bin holds one record per tuft
// (tools/spider_fur.py); the graphics card draws several separate hairs from each of them.
import {
  BufferAttribute, DepthTexture, DoubleSide, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute,
  Matrix4, Mesh, MeshBasicMaterial, NearestFilter, OrthographicCamera, ShaderMaterial, UnsignedIntType, Vector3, WebGLRenderTarget,
} from 'three';

const HAIRS = 9, STEPS = 4;              // hairs per tuft, parts per hair
const KEY = new Vector3(0.55, 1.35, 1.5).normalize();

const vertex = /* glsl */`
attribute vec4 iPlace; attribute vec4 iTip; attribute vec4 iDir; attribute vec4 iNormal; attribute vec4 iColor; attribute vec4 iBone;
uniform highp sampler2D uBones; uniform mat4 uBind; uniform float uUnit, uPixel, uWide;
varying vec3 vT, vN, vP, vColor; varying float vS, vCover, vBlue, vRnd;
float hash(float n) { return fract(sin(n) * 43758.5453); }
mat4 bone(float i) { int k = int(i + 0.5) * 4, w = textureSize(uBones, 0).x; return mat4(
  texelFetch(uBones, ivec2(k % w, k / w), 0), texelFetch(uBones, ivec2((k + 1) % w, (k + 1) / w), 0), texelFetch(uBones, ivec2((k + 2) % w, (k + 2) / w), 0), texelFetch(uBones, ivec2((k + 3) % w, (k + 3) / w), 0)); }
void main() {
  float s = position.x, side = position.y, child = position.z, id = float(gl_InstanceID % 8191) * 1.37 + child * 17.31;
  float r1 = hash(id), r2 = hash(id + 3.1), r3 = hash(id + 7.7), r4 = hash(id + 11.3), r5 = hash(id + 19.9);
  vec3 n = normalize(iNormal.xyz), d = normalize(iDir.xyz), tip = iTip.xyz * 0.2;
  vec3 b1 = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b2 = cross(n, b1);
  float len = length(tip), spread = iPlace.w * 0.02;
  vec3 off = (b1 * cos(r1 * 6.2832) + b2 * sin(r1 * 6.2832)) * sqrt(r2) * spread;
  float grow = mix(0.62, 1.12, r3);
  vec3 wild = (vec3(r2, r4, r5) - 0.5) * len * 0.30;
  vec3 mid = d * len * 0.5 * grow, end = tip * grow + wild - off * 0.45;          // the tips of a tuft come together
  vec3 p = iPlace.xyz * 1.2 + off + 2. * s * (1. - s) * mid + s * s * end;
  vec3 t = normalize(2. * (1. - 2. * s) * mid + 2. * s * end + d * 1e-4);
  float w0 = iBone.z / 255.;
  mat4 skin = (bone(iBone.x) * w0 + bone(iBone.y) * (1. - w0)) * uBind;
  vec4 world = skin * vec4(p, 1.);
  vT = normalize(mat3(skin) * t); vN = normalize(mat3(skin) * n);
  vec4 view = viewMatrix * world;
  vec3 tv = mat3(viewMatrix) * vT, look = isOrthographic ? vec3(0., 0., 1.) : normalize(-view.xyz);
  vec3 across = cross(tv, look); float l = length(across); across = l > 1e-4 ? across / l : vec3(1., 0., 0.);
  float half_ = iTip.w * 0.004 * uWide * uUnit * 0.5 * (0.75 + 0.5 * r4) * (1. - 0.88 * s * s) * min(1., 0.55 + s * 4.), least = uPixel * 0.42;
  vCover = min(1., half_ / least);                                                // thinner than a pixel: it covers a part of it
  view.xyz += across * side * max(half_, least);
  gl_Position = projectionMatrix * view;
  vP = world.xyz; vS = s; vBlue = iColor.a; vRnd = r5;
  vec3 c = pow(iColor.rgb, vec3(2.2)); float bright = dot(c, vec3(0.3, 0.5, 0.2));
  c = mix(c, vec3(0.86, 0.95, 1.22) * bright, 0.55) * 0.50 / (1. + 1.7 * bright);                                                // pale hair stays silver, not white
  vColor = c * (fract(r5 * 7.31) < 0.38 ? 0.16 + 0.3 * r4 : 0.65 + 0.85 * r4 * r4); // dark hairs between the pale ones
}`;

const fragment = /* glsl */`
precision highp float;
uniform mat4 uShade; uniform highp sampler2D uDepth; uniform float uShadow, uDepthRange; uniform vec3 uKey;
varying vec3 vT, vN, vP, vColor; varying float vS, vCover, vBlue, vRnd;
#include <common>
float lit() {                                                                     // how much key light comes through the hair
  if (uShadow < 0.5) return clamp(dot(vN, uKey) * 0.6 + 0.55, 0., 1.);
  vec4 q = uShade * vec4(vP, 1.); float sum = 0., a = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.2832;
  for (int i = 0; i < 6; i++) {
    float f = float(i), g = a + f * 2.4; vec2 o = vec2(cos(g), sin(g)) * sqrt((f + 0.5) / 6.) * 0.0052;
    sum += exp(-42. * max(0., (q.z - texture2D(uDepth, q.xy + o).r) * uDepthRange - 0.006));
  }
  return sum / 6.;
}
vec3 strand(vec3 T, vec3 L, vec3 V, vec3 base, float shine) {
  float tl = dot(T, L), diff = sqrt(max(0., 1. - tl * tl));
  vec3 H = normalize(L + V); float a = dot(normalize(T + vN * 0.12), H), b = dot(normalize(T - vN * 0.16), H);
  float s1 = pow(max(0., 1. - a * a), 70.), s2 = pow(max(0., 1. - b * b), 16.);
  return base * diff * 0.9 + shine * (vec3(0.80, 0.88, 1.0) * s1 * 0.10 + base * s2 * 0.75);
}
void main() {
  vec3 T = normalize(vT), N = normalize(vN), V = normalize(cameraPosition - vP);
  vec3 blue = vec3(0.048, 0.076, 0.20);
  vec3 base = vColor * mix(0.42, 1.12, smoothstep(0., 0.75, vS));
  base = mix(base, blue * (0.55 + 0.9 * vRnd), vBlue * smoothstep(0.35, 1., vS) * 0.62);
  float key = lit(), deep = mix(0.10, 1., smoothstep(0., 0.62, vS)), up = N.y * 0.5 + 0.5, edge = 1. - abs(dot(N, V));
  float front = clamp(dot(N, uKey) * 0.65 + 0.42, 0., 1.);
  vec3 c = base * mix(vec3(0.03, 0.035, 0.06), vec3(0.24, 0.27, 0.35), up) * deep * mix(0.45, 1., key);
  c += strand(T, uKey, V, base, front) * vec3(1.0, 0.965, 0.92) * 1.75 * key * front * mix(0.4, 1., deep);
  vec3 r1 = normalize(vec3(-0.80, 0.42, -0.62)), r2 = normalize(vec3(0.80, 0.42, -0.62));
  float g1 = clamp(dot(N, r1) + 0.30, 0., 1.), g2 = clamp(dot(N, r2) + 0.30, 0., 1.);
  c += (strand(T, r1, V, base + blue * 0.35, 1.) * g1 + strand(T, r2, V, base + blue * 0.35, 1.) * g2) * vec3(0.54, 0.68, 1.0) * 0.62 * deep;
  c += (base * 0.7 + blue * 0.55) * pow(edge, 3.) * smoothstep(0.3, 1., vS) * 0.30;   // light through the thin tips at the edge
  gl_FragColor = vec4(c, vCover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const strip = () => {
  const at = [], ix = [];
  for (let h = 0; h < HAIRS; h++) {
    const o = at.length / 3;
    for (let i = 0; i <= STEPS; i++) for (const side of [-1, 1]) at.push(i / STEPS, side, h);
    for (let i = 0; i < STEPS; i++) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  return [new BufferAttribute(new Float32Array(at), 3), ix];
};

/** The hair file, as shared data for every spider. */
export async function loadFur(url) {
  const file = await fetch(url);
  if (!file.ok) throw new Error(`${url}: ${file.status}`);
  const bin = await file.arrayBuffer(), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 0, 1024))), n = head.tufts;
  const part = (View, count) => new InstancedInterleavedBuffer(new View(bin, 1024), count, 1);
  return { head, n, i16: part(Int16Array, 16), i8: part(Int8Array, 32), u8: part(Uint8Array, 32), strip: strip() };
}

/** Puts the hair on one spider: root is its scene from the .glb. */
export function putFur(data, root) {
  let old = null; const rest = [];
  root.getObjectByName('Hair')?.removeFromParent(); // from the spider that this one is a copy of
  root.traverse((o) => { if (o.isMesh) { if (o.material.name === 'Fur') old = o; else rest.push(o); } });
  const plain = (s) => s.replace(/[^a-z0-9]/gi, ''), sk = old.skeleton, own = sk.bones.map((b) => plain(b.name));
  const to = data.head.bones.map((b) => own.indexOf(plain(b)));
  // the file counts the bones in its own order; the .glb in another one
  const u8 = data.u8.array;
  if (!data.sorted) { for (let i = 0; i < data.n; i++) { u8[i * 32 + 28] = Math.max(0, to[u8[i * 32 + 28]]); u8[i * 32 + 29] = Math.max(0, to[u8[i * 32 + 29]]); } data.sorted = true; }
  sk.computeBoneTexture();
  const geo = new InstancedBufferGeometry(), at = (name, b, size, from, norm) => geo.setAttribute(name, new InterleavedBufferAttribute(b, size, from, norm));
  geo.setAttribute('position', data.strip[0]); geo.setIndex(data.strip[1]);
  at('iPlace', data.i16, 4, 0, true); at('iTip', data.i16, 4, 4, true); at('iDir', data.i8, 4, 16, true); at('iNormal', data.i8, 4, 20, true); at('iColor', data.u8, 4, 24, true); at('iBone', data.u8, 4, 28, false);
  const uniforms = {
    uBones: { value: sk.boneTexture }, uBind: { value: old.bindMatrix }, uUnit: { value: 1 }, uPixel: { value: 1 }, uWide: { value: 1 },
    uShade: { value: new Matrix4() }, uDepth: { value: null }, uShadow: { value: 0 }, uDepthRange: { value: 1 }, uKey: { value: KEY },
  };
  const make = (frag) => new ShaderMaterial({ vertexShader: vertex, fragmentShader: frag, uniforms, side: DoubleSide });
  const seen = make(fragment); seen.alphaToCoverage = true;
  const dark = make('void main() { gl_FragColor = vec4(1.); }');
  const mesh = new Mesh(geo, seen); mesh.frustumCulled = false; mesh.name = 'Hair';
  old.parent.add(mesh); old.visible = false;
  return {
    mesh, rest, uniforms, seen, dark,
    show(on) { mesh.visible = on; old.visible = !on; },
    /** unit: pixels per unit of the model. share: 0 to 1, how much of the hair. */
    size(unit, pixel, share) {
      const n = Math.max(3000, Math.round(data.n * Math.min(1, share)));
      geo.instanceCount = n;
      uniforms.uUnit.value = unit; uniforms.uPixel.value = pixel; uniforms.uWide.value = Math.min(1.9, (data.n / n) ** 0.55);
    },
  };
}

/** The shadow that the hair throws on itself, for the biggest spider. */
export function shade(gl, scene) {
  const size = 1536, target = new WebGLRenderTarget(size, size, { minFilter: NearestFilter, magFilter: NearestFilter });
  target.depthTexture = new DepthTexture(size, size, UnsignedIntType);
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), flat = new MeshBasicMaterial(), bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const kept = [];
  return (fur, group, unit) => {
    const R = unit * 0.92;
    cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 0; cam.far = R * 2; cam.updateProjectionMatrix();
    cam.position.copy(group.position).addScaledVector(KEY, R); cam.lookAt(group.position); cam.updateMatrixWorld();
    const u = fur.uniforms, pixel = u.uPixel.value;
    kept.length = 0;
    for (const o of scene.children) if (o !== group && o.visible) { kept.push(o); o.visible = false; }
    const was = fur.rest.map((o) => o.material);
    fur.rest.forEach((o) => { o.material = flat; });
    fur.mesh.material = fur.dark; u.uPixel.value = R * 2 / size; u.uDepth.value = null;
    gl.setRenderTarget(target); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null);
    fur.mesh.material = fur.seen; u.uPixel.value = pixel; fur.rest.forEach((o, i) => { o.material = was[i]; });
    for (const o of kept) o.visible = true;
    u.uShade.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    u.uDepth.value = target.depthTexture; u.uShadow.value = 1; u.uDepthRange.value = 2 * 0.92;
  };
}
