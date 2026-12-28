// The workshop again, with itself on the bench. Three nested copies share one mesh: the little one, the one you stand in, and the one outside.
import { THREE, V, clamp, damp, smooth, rr, R } from '../util.js';
import { Env, surf, fx, dome, G } from '../mat.js';
import { SKY } from '../workshop.js';
import { glassMat, premul } from '../glass.js';
import { pack, wander, chord, ONE } from './kit.js';
const K = 1 / 14, P0 = V(0, 1.05, -.70), TI = [[.2, .85, .8], [.45, .6, 1], [1, .75, .45], [1, .7, .5], [.6, .5, 1]];
export class Last {
  static id = 'last';
  constructor(app) { this.app = app; this.id = 'last'; this.tint = [1, .8, .5]; this.group = new THREE.Group(); this.env = app.shop.env; this.skyGLSL = SKY; this.skyU = app.shop.u; this.score = { root: 50, chords: [[0, 7, 11, 14], [-4, 3, 7, 14], [-5, 2, 9, 12], [-7, 0, 4, 9]], len: 8, pad: .028, bass: .05, cut: 800, notes: 7, dens: .6, pl: .03, fm: .6, fr: 7, g: .6 }; }
  async load(tick) {
    const { geo } = await pack(), shop = this.app.shop, g = this.group; tick(); const memo = new Map(), own = m => { if (!memo.has(m)) { const c = m.clone(); c.uniforms = m.uniforms; memo.set(m, c); } return memo.get(m); }; shop.group.updateMatrixWorld(true);
    this.pairs = []; const parts = []; shop.group.traverse(o => { if (o.isMesh && o !== shop.sky && o !== shop.puff) parts.push(o); }); this.copy = () => { const c = new THREE.Group(); parts.forEach(o => { const m = new THREE.Mesh(o.geometry, own(o.material)); m.renderOrder = o.renderOrder; m.frustumCulled = false; o.matrixWorld.decompose(m.position, m.quaternion, m.scale); if (o.userData.bb) this.pairs.push([o, m]); c.add(m); }); const sg = new THREE.SphereGeometry(.085, 24, 16); shop.stands.forEach((s, i) => { if (i === 2) return; const m = new THREE.Mesh(sg, this.gm[i]); m.position.copy(s).add(V(0, .095, 0)); c.add(m); }); return c; };
    this.gm = TI.map(t => fx(this.env, { transparent: false, depthWrite: true, blending: THREE.NoBlending, side: THREE.FrontSide, uniforms: { uC: { value: new THREE.Color(...t) } }, fhead: 'uniform vec3 uC;', frag: 'float f=1.-abs(dot(normalize(vN),Ve)); vec3 R=reflect(-Ve,normalize(vN)); col=uC*(.10+.5*pow(f,2.)+.25*vn(vL*30.+uTime*.2))+vec3(.5,.65,.9)*pow(max(R.y,0.),14.)*.5+vec3(1.,.5,.2)*pow(max(dot(R,normalize(vec3(-.7,.1,.6))),0.),20.);' }));
    this.here = this.copy(); this.small = this.copy(); this.big = this.copy(); this.small.position.copy(P0); this.small.scale.setScalar(K); this.big.position.copy(P0).multiplyScalar(-1 / K); this.big.scale.setScalar(1 / K); g.add(this.here, this.small, this.big); this.sky = dome(this.env, SKY + 'uniform float uWarm;', 420, shop.u); g.add(this.sky);
    const hm = surf(this.env, { side: THREE.DoubleSide, spec: .2, gloss: 30, uniforms: { uWarm: shop.u.uWarm }, fhead: 'uniform float uWarm;', frag: 'vec3 L=normalize(vec3(-.75,-.1,.5)); float k=max(dot(N,L)*.7+.3,0.); emi=alb*vec3(1.5,.62,.22)*k*uWarm*.9; if(vC.a>.7&&vC.a<.8){ alb=vec3(.02); float r=pow(1.-abs(dot(N,Ve)),2.); emi=vec3(1.,.55,.18)*(.35+r)+vec3(.35,.5,.8)*max(N.y,0.)*.6; } if(vC.a>.2&&vC.a<.4){ spec=1.8; emi*=1.5; }' });
    this.heads = [this.small, this.big].map(c => { const m = new THREE.Mesh(geo.head, hm); m.frustumCulled = false; c.add(m); return m; }); this.hc = [];
    const gl = new THREE.Mesh(new THREE.SphereGeometry(.30, 48, 32), premul(glassMat(this.env, { body: .05, rim: .07, op: 0 }))); gl.material.uniforms.uWarm = shop.u.uWarm; gl.position.copy(P0).add(V(0, .155, 0)); gl.renderOrder = 7; g.add(gl); this.glass = gl; this.log = [];
    for (const h of this.app.in.all) for (const c of [this.small, this.big]) { const m = new THREE.SkinnedMesh(h.mesh.geometry, own(h.mat)); m.bindMode = THREE.DetachedBindMode; m.bind(h.mesh.skeleton, new THREE.Matrix4()); m.bindMatrixInverse.identity(); m.frustumCulled = false; c.add(m); this.hc.push([h, m]); }
  }
  mini() { const g = new THREE.Group(), c = this.copy(); c.scale.setScalar(.235); c.position.y = -.62; const hm = new THREE.Mesh(this.heads[0].geometry, this.heads[0].material); c.add(hm); this.mh = hm; g.add(c); return g; }
  miniUpdate() { const i = this.app.in; this.mh.position.copy(i.head); this.mh.quaternion.copy(i.headQ); }
  reset() { this.t = 0; this.got = false; this.log = []; this.step = 0; const s = this.app.snd; s.level('fire', 1); s.level('rain', .7); }
  start(first) { const v = this.app.voice; v.say('This one is the workshop.\nYou are standing in it.', 4.5); this.t = 0; }
  stop() { }
  update(dt, live) {
    const app = this.app, inp = app.in, shop = app.shop; this.t += dt; if (live) wander(app, dt, 1.6, .8); if (!shop.group.visible) shop.update(dt); for (const [a, b] of this.pairs) b.quaternion.copy(inp.headQ);
    // the little one copies you exactly; the one outside is a moment behind, so you can catch them looking
    this.log.push([this.t, inp.head.clone(), inp.headQ.clone()]); while (this.log.length > 2 && this.log[1][0] < this.t - 1.6) this.log.shift(); const L = this.log[0]; this.heads[0].position.copy(inp.head); this.heads[0].quaternion.copy(inp.headQ); this.heads[1].position.copy(L[1]); this.heads[1].quaternion.copy(L[2]); for (const [h, m] of this.hc) m.visible = h.active; if (!live) return;
    const c = V(P0.x, P0.y + .15, P0.z), v = app.voice; const near = Math.min(...inp.all.map(h => h.active ? h.palm.distanceTo(c) : 9), inp.head.distanceTo(c) + .1); if (this.step === 0 && this.t > 7) { this.step = 1; v.say('Look closely at the globe.', 4); } if (this.step === 1 && (near < .55 && this.t > 10 || this.t > 16)) { this.step = 2; this.t2 = this.t; v.say('Now turn around.\nLook up.', 5); } const up = inp.headF.y > .22 && inp.headF.z > .1; if (this.step === 2 && (up && this.t > this.t2 + 2 || this.t > this.t2 + 14)) { this.step = 3; this.t2 = this.t; app.snd.tone({ at: V(0, 7, 9), f: 52, f1: 44, d: 3, g: .4, wet: .8, ref: 6 }); v.say('Somebody is always holding the globe.', 5); } if (this.step === 3 && this.t > this.t2 + 6) { this.step = 4; v.say('Go on. Reach into the little furnace.', 5); const p = shop.fire.clone().multiplyScalar(K).add(P0); this.fp = p; app.ember.spawn(p, [1, .72, .35], .11); this.sp = 1; }
    // your hand in the little room is a very large hand in this one
    for (const h of inp.all) if (h.active && h.palm.distanceTo(c) < .34) { const sp = h.vel.length(); if (sp > .08 && R() < dt * 8) { const at = h.palm.clone().sub(P0).divideScalar(K); app.snd.hit({ at, type: 'lowpass', buf: 'brown', f: 260, f1: 60, a: .1, d: .7, g: clamp(sp) * 1.1, wet: .4, ref: 3 }); inp.all.forEach(q => q.buzz(clamp(sp * .5), 40)); } }
  }
  onEmber() { const s = this.app.shop; s.u.uWarm.value = .15; this.app.snd.boom(s.fire, .8); this.app.snd.bell(null, 45, .4); this.app.in.all.forEach(h => h.buzz(1, 600)); }
}
