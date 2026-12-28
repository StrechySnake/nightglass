// Bare hands, no buttons: everything a controller can do, with either hand on its own.
//   pinch the air and push    an invisible joystick: forward and back walks where you look, sideways turns
//   thumbs down               held for a second: go home
import { THREE, V, clamp } from './util.js';
const DEAD = .018, FULL = .085, TURN = .065, a0 = V();
export class Gestures {
  constructor(app, bead) {
    Object.assign(this, { app, S: app.in.all.map(() => ({ o: null, t: 0, turn: 0, up: 0, done: false })), l: app.in.all.map(() => V()), told: false, seen: 0 });
    const mat = o => new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: o, depthTest: false, depthWrite: false, toneMapped: false, fog: false }); this.g = new THREE.Group(); this.g.renderOrder = 12; app.scene.add(this.g);
    this.v = app.in.all.map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(FULL, .0016, 6, 40).rotateX(Math.PI / 2), mat(.45)), d = new THREE.Mesh(new THREE.SphereGeometry(.007, 12, 8), mat(.95)), c = new THREE.Mesh(new THREE.SphereGeometry(.004, 10, 6), mat(.6)), b = bead(); for (const m of [r, d, c, b.m]) { m.frustumCulled = false; m.visible = false; this.g.add(m); } return { r, d, c, b }; });
  }
  get on() { return this.app.in.all.some(h => h.tracked && h.active); }
  /** a thumbs down: four curled fingers and a thumb that sticks out */
  thumb(h) {
    const J = h.jp, w = J.wrist, cl = f => J[`${f}-finger-tip`].distanceTo(w) / J[`${f}-finger-phalanx-proximal`].distanceTo(w); if (['index', 'middle', 'ring', 'pinky'].some(f => cl(f) > 1.38)) return false;
    const t = J['thumb-tip'], d = a0.copy(t).sub(J['thumb-phalanx-proximal']), l = d.length(); if (l < .032 * h.sc || t.distanceTo(J['index-finger-phalanx-intermediate']) < .042 * h.sc) return false; return d.y / l < -.72;
  }
  update(dt) {
    const app = this.app, inp = app.in, rig = app.rig, xr = app.r.xr.isPresenting, W = app.world, ok = W && !app.tr, sc = rig.scale.x; if (!xr && !this.on) { for (const v of this.v) v.r.visible = v.d.visible = v.c.visible = v.b.m.visible = false; return; }
    for (const h of inp.all) if (h.tracked && h.active || !h.active) { h.stick.x = h.stick.y = 0; h.btn = {}; } let mv = 0, tn = 0;
    inp.all.forEach((h, i) => {
      const s = this.S[i], v = this.v[i], live = ok && h.tracked && h.active, busy = live && (W.busy?.(h) || app.ember.on && h.palm.distanceTo(app.ember.g.position) < .3 * sc), p = rig.worldToLocal(h.jp['thumb-tip'].clone().lerp(h.jp['index-finger-tip'], .5)), pl = rig.worldToLocal(h.palm.clone()); s.vel = live && s.ok ? pl.clone().sub(this.l[i]).divideScalar(Math.max(dt, .004)) : V(); s.ok = live; this.l[i].copy(pl);
      // the invisible joystick
      if (live && h.pinchStart && h.grip < .6 && !busy) { const f = V(inp.headF.x, 0, inp.headF.z).applyQuaternion(rig.quaternion.clone().invert()).normalize(); Object.assign(s, { o: p.clone(), f, t: 0, turn: 0 }); } if (!live || !h.pinching || busy || h.grip > .78) s.o = null; /* a closing fist passes through a pinch */ const st = s.o && (s.t += dt) > .08;
      if (st) { const d = p.clone().sub(s.o), y = d.dot(s.f), x = -d.x * s.f.z + d.z * s.f.x, ax = Math.abs(x), ay = Math.abs(y); if (ax > TURN && ax > ay * 1.1) { s.turn -= dt; if (s.turn <= 0) { tn = Math.sign(x); s.turn = .55; } } else { if (ax < TURN * .7) s.turn = 0; const k = clamp((ay - DEAD) / (FULL - DEAD)); if (k > Math.abs(mv)) mv = Math.sign(y) * k; }
        const w = q => rig.localToWorld(q.clone()); v.r.position.copy(w(s.o)); v.c.position.copy(v.r.position); v.r.quaternion.copy(rig.quaternion); v.d.position.copy(w(p)); }
      for (const m of [v.r, v.d, v.c]) { m.visible = !!st; m.scale.setScalar(sc); }
      // thumbs
      const t = live && !busy && !s.o && s.vel.length() < .45 && this.thumb(h); if (!t) s.done = false; if (t && !s.done) { s.up += dt / 1.1; h.buzz(.2, 12); if (s.up >= 1) { s.up = 0; s.done = true; app.home(false); } } else s.up = Math.max(0, s.up - dt * 4);
      const b = v.b; b.m.visible = false; if (s.up > .12) { b.m.visible = true; b.u.uK.value = s.up; b.m.scale.setScalar(sc); b.m.position.copy(h.jp['thumb-tip']).addScaledVector(V(0, 1, 0), -.05 * sc); b.m.quaternion.copy(inp.headQ); }
    });
    if (this.on) { if (mv) inp.left.stick.y = -mv; if (tn) inp.right.stick.x = tn; if (ok && !this.told && ['deep', 'storm', 'last'].includes(W.id) && (this.seen += dt) > 1) { this.told = true; app.voice.q.unshift(['Pinch the air and push to walk.\nPush sideways to turn.', 5]); } }
  }
}
