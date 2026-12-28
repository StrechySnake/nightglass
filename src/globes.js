import { THREE, V, clamp, damp, lerp, smooth, TAU, rr } from './util.js';
import { fx, STARS } from './mat.js';
import { glassMat, premul } from './glass.js';
import { textPlane } from './ui.js';
import { NAMES, SLOT } from './workshop.js';
export const RAD = .105; const sg = new THREE.SphereGeometry(1, 48, 32);
export class Globe {
  constructor(app, id, home, world) {
    this.app = app; this.id = id; this.home = home.clone(); this.world = world; this.g = new THREE.Group(); this.g.position.copy(home); this.v = V(); this.held = null; this.k = 1; this.done = false; this.spin = new THREE.Quaternion();
    this.in = new THREE.Group(); this.in.scale.setScalar(RAD * .955); this.g.add(this.in); const env = app.shop.env;
    this.back = new THREE.Mesh(sg, fx(env, { transparent: false, depthWrite: true, blending: THREE.NoBlending, side: THREE.BackSide, uniforms: { ...world?.skyU }, fhead: world?.skyGLSL || 'vec3 sky(vec3 d){return vec3(.05);}', frag: 'vec3 d=normalize(vW-cameraPosition); d=normalize(d+vL*.55); col=sky(d);' })); this.in.add(this.back);
    this.mini = world?.mini?.() || new THREE.Group(); this.in.add(this.mini);
    this.glass = new THREE.Mesh(sg, premul(glassMat(env, { body: .10, rim: .06, op: .0 }))); this.glass.material.uniforms.uWarm = app.shop.u.uWarm; this.glass.scale.setScalar(RAD); this.glass.renderOrder = 7; this.g.add(this.glass);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), fx(env, { uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color(...(world?.tint || [1, .8, .5])) } }, fhead: 'uniform float uK; uniform vec3 uC;', frag: 'float r=length(vUv-.5)*2.; col=uC*uK*(smoothstep(.40,.44,r)*pow(max(0.,1.-(r-.42)/.58),3.));' })); this.halo.renderOrder = 6; this.g.add(this.halo);
  }
  update(dt, hands) {
    const app = this.app, p = this.g.position; let near = 1; for (const h of hands) if (h.active) near = Math.min(near, h.palm.distanceTo(p)); this.near = near;
    for (const h of hands) if (h.active && h.grabStart && !h.item && h.palm.distanceTo(p) < RAD + .075) { if (this.held) this.held.item = null; this.held = h; h.item = this; this.off = p.clone().sub(h.palm).applyQuaternion(h.quat.clone().invert()); this.qo = h.quat.clone().invert().multiply(this.in.quaternion); app.snd.glass(p, 88 + app.shopOrder.indexOf(this.id) * 3, .1); h.buzz(.4, 30); }
    const hd = p.distanceTo(app.in.head), want = this.held ? 1 + 1.35 * smooth(.42, .16, hd) : 1; this.k = damp(this.k, want, 10, dt); this.g.scale.setScalar(this.k);
    if (this.held) {
      const h = this.held; if (!h.active || !h.grabbing) { h.item = null; this.held = null; this.v.copy(h.vel).clampLength(0, 3); app.snd.glass(p, 81, .05); } else { const o = V().copy(this.off).normalize().multiplyScalar(Math.max(this.off.length(), RAD * this.k * .9)).applyQuaternion(h.quat); p.lerp(o.add(h.palm), 1 - Math.exp(-30 * dt)); this.in.quaternion.copy(h.quat).multiply(this.qo); }
    } else { const d = this.home.clone().sub(p); this.v.addScaledVector(d, dt * 26).multiplyScalar(Math.exp(-6.5 * dt)); p.addScaledVector(this.v, dt); if (this.id === 'last' || p.distanceTo(this.home) > .1) p.y += Math.sin(app.time * 1.6) * .0004; }
    this.halo.quaternion.copy(app.in.headQ); this.halo.material.uniforms.uK.value = damp(this.halo.material.uniforms.uK.value, (this.held ? .55 : near < .28 ? .8 : .16 + .1 * Math.sin(app.time * 1.7 + this.home.x * 4)) * (this.done ? .8 : 1), 6, dt);
    this.world?.miniUpdate?.(dt, this);
    return this.held && hd < .2 + (app.r.xr.isPresenting ? 0 : .04);
  }
}
export class Plates {
  constructor(app, angles) { this.g = new THREE.Group(); this.angles = angles; for (const id of app.shopOrder) this.add(id); }
  add(id) { const t = textPlane(NAMES[id], { w: 512, h: 150, fs: 86, size: .138, color: '#2b1606' }); const r = this.angles[SLOT[id]] * Math.PI / 180, o = new THREE.Group(); o.rotation.y = -r; t.position.set(0, .92 + .0195, -.6965); t.rotation.x = -Math.PI / 2 + 28 * Math.PI / 180; o.add(t); t.renderOrder = 3; this.g.add(o); }
}
/** The light you bring home from each world. */
export class Ember {
  constructor(app) {
    this.app = app; this.g = new THREE.Group(); this.u = { uC: { value: new THREE.Color(1, .7, .3) } }; const env = app.shop.env; this.g.renderOrder = 12;
    this.core = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fx(env, { uniforms: this.u, fhead: 'uniform vec3 uC;', frag: 'vec2 q=(vUv-.5)*2.; float r=length(q); float a=atan(q.y,q.x); float ray=pow(max(0.,1.-r),2.)*(.6+.4*vn(vec3(cos(a)*3.,sin(a)*3.,uTime*1.4))); col=uC*(ray*.9+pow(max(0.,1.-r*2.2),2.)*2.)+vec3(1.)*smoothstep(.16,.08,r)*1.6; col*=smoothstep(1.,.8,r);' })); this.g.add(this.core); this.g.visible = false; app.scene.add(this.g); this.on = false; this.s = 0; this.v = V();
  }
  spawn(p, c, size = .34) { this.g.position.copy(p); this.u.uC.value.setRGB(...c); this.on = true; this.taken = false; this.size = size; this.s = 0; this.g.visible = true; this.base = p.clone(); this.home = null; this.app.snd.chime(p, 76, .2); }
  hide() { this.on = this.g.visible = false; }
  update(dt) {
    if (!this.on) return false; const p = this.g.position, a = this.app; this.s = damp(this.s, this.size, 3, dt); this.core.scale.setScalar(this.s * (1 + .06 * Math.sin(a.time * 5))); this.core.quaternion.copy(a.in.headQ);
    if (this.taken) { if (this.taken.active) p.lerp(this.taken.palm.clone().addScaledVector(this.taken.nrm, .06), 1 - Math.exp(-14 * dt)); return false; }
    p.copy(this.base); p.y += Math.sin(a.time * 1.3) * .02; for (const h of a.in.all) if (h.active && h.palm.distanceTo(p) < .17) { this.taken = h; this.size = .24; a.snd.chime(p, 72, .2); a.snd.chime(p, 79, .2); a.snd.chime(p, 84, .2); h.buzz(.8, 120); return true; }
    return false;
  }
}
