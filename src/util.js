import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const R = Math.random, rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];

/** [u32 header length][json][binary] mesh packs written by tools/lib.py */
export async function loadPack(url) {
  const b = await (await fetch(url)).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, geo = {};
  for (const [k, e] of Object.entries(h.m)) {
    const g = new THREE.BufferGeometry(), F = (at, c) => new Float32Array(b.slice(o + at, o + at + e.n * c * 4));
    g.setAttribute('position', new THREE.BufferAttribute(F(e.position, 3), 3));
    const nn = new Int8Array(e.n * 4), ni = new Int8Array(b, o + e.normal, e.n * 3); for (let i = 0; i < e.n; i++) for (let j = 0; j < 3; j++) nn[i * 4 + j] = ni[i * 3 + j];
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b.slice(o + e.color, o + e.color + e.n * 4)), 4, true));
    if (e.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(F(e.uv, 2), 2));
    const w = e.n > 65535 ? 4 : 2; g.setIndex(new THREE.BufferAttribute(new (w === 4 ? Uint32Array : Uint16Array)(b.slice(o + e.index, o + e.index + e.i * w)), 1)); g.computeBoundingSphere(); g.userData = e; geo[k] = g;
  }
  return { geo, meta: h.meta };
}
const TL = new THREE.TextureLoader();
export const tex = (url, o = {}) => TL.loadAsync(url).then(t => { t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = o.aniso ?? 4; if (o.flipY !== undefined) t.flipY = o.flipY; return t; });

/** Fixed-size instanced mesh with per-instance vec4 colour (iCol) and data (iDat). Unused slots are scaled to zero. */
export class Inst extends THREE.InstancedMesh {
  constructor(geo, mat, n, dyn = true) {
    const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); super(g, mat, n); this.max = n; this.frustumCulled = false;
    this.col = new Float32Array(n * 4).fill(1); this.dat = new Float32Array(n * 4); g.setAttribute('iCol', this.cA = new THREE.InstancedBufferAttribute(this.col, 4)); g.setAttribute('iDat', this.dA = new THREE.InstancedBufferAttribute(this.dat, 4)); this.instanceMatrix.array.fill(0); if (dyn) for (const a of [this.instanceMatrix, this.cA, this.dA]) a.setUsage(THREE.DynamicDrawUsage); this.count = 0;
  }
  dirty(all) { this.instanceMatrix.needsUpdate = true; if (all) this.cA.needsUpdate = this.dA.needsUpdate = true; }
  hide(i) { this.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); }
}
