// Hands: one interface for Touch controllers, bare hands and a mouse. Joints are always available, so anything can be touched with a real fingertip.
import { THREE, V, clamp, damp } from './util.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { surf, G } from './mat.js';
const seg = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'], F = { thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] }; for (const f of ['index', 'middle', 'ring', 'pinky']) F[f] = seg.map(s => `${f}-finger-${s}`);
export const JOINTS = ['wrist', ...Object.values(F).flat()], TIPS = ['thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip'];
// touch points: joint name and radius in metres
export const TOUCH = [...TIPS.map(j => [j, .008]), ...['index', 'middle', 'ring', 'pinky'].flatMap(f => [[`${f}-finger-phalanx-distal`, .009], [`${f}-finger-phalanx-intermediate`, .010], [`${f}-finger-phalanx-proximal`, .012]]), ['thumb-phalanx-distal', .010], ['thumb-phalanx-proximal', .013], ['index-finger-metacarpal', .018], ['pinky-finger-metacarpal', .018], ['wrist', .024]];
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = new THREE.Quaternion();
export class Hand {
  constructor(side, i, env) {
    Object.assign(this, { side, i, s: side === 'right' ? 1 : -1, active: false, tracked: false, grip: 0, pinch: 0, fist: false, pinching: false, fistStart: false, fistEnd: false, pinchStart: false, pinchEnd: false, sc: 1, palm: V(), vel: V(), fwd: V(0, 0, -1), nrm: V(0, -1, 0), quat: new THREE.Quaternion(), curl: [0, 0, 0, 0, 0], M: {}, L: {}, lastPalm: V(), jp: {}, stick: { x: 0, y: 0 }, btn: {}, src: null, env });
    for (const j of JOINTS) { this.M[j] = new THREE.Matrix4(); this.L[j] = new THREE.Matrix4(); this.jp[j] = V(); }
    this.touch = TOUCH.map(([j, r]) => ({ j, r, p: this.jp[j], v: V(), l: V() }));
  }
  async load(scene, o = {}) {
    const g = await new GLTFLoader().loadAsync(`assets/${this.side}.glb`), root = g.scene; root.updateMatrixWorld(true); this.B = {}; this.J = {};
    root.traverse(o => { if (o.isMesh) this.mesh = o; if (JOINTS.includes(o.name)) { this.J[o.name] = o; this.B[o.name] = o.matrixWorld.clone(); } });
    const inv = this.B.wrist.clone().invert(); for (const j of JOINTS) { this.B[j].premultiply(inv); this.J[j].matrixAutoUpdate = false; this.J[j].matrixWorldAutoUpdate = false; }
    this.u = { uSkin: { value: new THREE.Color(.62, .40, .29) }, uGlowH: { value: new THREE.Color(0, 0, 0) }, uSplat: { value: null }, uSplatK: { value: 0 } };
    this.mat = surf(this.env, { uniforms: this.u, wrap: .35, spec: .18, gloss: 18, rim: .18, detail: 22, fog: o.fog ?? false, uv: true, fhead: (o.fhead || '') + 'uniform vec3 uSkin,uGlowH; uniform float uSplatK; uniform sampler2D uSplat;', frag: `float nail=0.; alb=uSkin*(.8+.45*dt.r); alb=mix(alb,alb*vec3(1.12,.82,.78),.5*smoothstep(.45,.7,dt.g)); if(uSplatK>0.){ vec4 sp=texture2D(uSplat,vUv); float a=sp.a*uSplatK; alb=mix(alb,sp.rgb*sp.rgb,a); spec=mix(spec,.7,a); gloss=mix(gloss,50.,a);} emi+=uGlowH*(.25+pow(1.-max(dot(N,Ve),0.),2.));` + (o.frag || '') });
    this.mesh.material = this.mat; this.mesh.frustumCulled = false; this.mesh.renderOrder = 0; this.g = new THREE.Group(); this.g.renderOrder = 10; this.g.add(root); this.g.visible = false; scene.add(this.g);
  }
  /** build joints from curls when there is no tracked skeleton */
  #solve(wrist) {
    this.M.wrist.copy(wrist); const S = this.s;
    Object.entries(F).forEach(([f, js], k) => { const c = this.curl[k]; let pb = this.B.wrist, pm = this.M.wrist; js.forEach((j, i) => {
      m1.copy(pb).invert().multiply(this.B[j]); const M = this.M[j]; M.copy(pm).multiply(m1); let a = 0;
      if (f === 'thumb') { a = [.05, .15 + .45 * c, .1 + .7 * c, 0][i]; if (!i) M.multiply(m2.makeRotationY(-S * (.12 - .35 * c))); } else if (i > 0 && i < 4) a = [0, .16 + 1.15 * c, .2 + 1.35 * c, .1 + .85 * c][i];
      if (a) M.multiply(m2.makeRotationX(-a)); if (i === 1 && f !== 'thumb') M.multiply(m2.makeRotationY((1 - c) * [0, .07, 0, -.06, -.13][k] * S)); pb = this.B[j]; pm = M; }); });
  }
  begin() { this.fistStart = this.fistEnd = this.pinchStart = this.pinchEnd = false; this.was = this.active; this.active = false; }
  /** wrist pose from palm position p, finger direction f, back-of-hand b (world) */
  pose(p, f, b, grip, trig, dt) {
    const z = v1.copy(f).negate().normalize(), x = v2.crossVectors(b, z).normalize(), y = v3.crossVectors(z, x); const c = this.sc, a = .072 * c, u = .012 * c; m2.makeBasis(x, y, z); if (c !== 1) m2.scale(v4.setScalar(c)); m2.setPosition(p.x + z.x * a + y.x * u, p.y + z.y * a + y.y * u, p.z + z.z * a + y.z * u);
    const T = [Math.max(grip, trig) * .85, trig, grip, grip, grip]; for (let i = 0; i < 5; i++) this.curl[i] = damp(this.curl[i], T[i], 22, dt); this.#solve(m2.clone()); this.active = true; this.tracked = false; this.set(grip, trig, dt);
  }
  joints(get, dt) { for (const j of JOINTS) if (!get(j, this.M[j])) return false; this.active = this.tracked = true; for (const j of JOINTS) this.jp[j].setFromMatrixPosition(this.M[j]);
    const w = this.jp.wrist, cl = f => { const a = this.jp[`${f}-finger-tip`], b = this.jp[`${f}-finger-phalanx-proximal`]; return clamp((1.75 - a.distanceTo(w) / b.distanceTo(w)) / .8); }, pn = clamp((.045 - this.jp['thumb-tip'].distanceTo(this.jp['index-finger-tip']) / this.sc) / .03); this.set((cl('middle') + cl('ring') + cl('pinky')) / 3, pn, dt); return true; }
  set(grip, trig, dt) {
    for (const j of JOINTS) this.jp[j].setFromMatrixPosition(this.M[j]); const mk = this.jp['middle-finger-phalanx-proximal'], w = this.jp.wrist; const e = this.M.wrist.elements; this.nrm.set(-e[4], -e[5], -e[6]).normalize(); this.palm.copy(w).lerp(mk, .72).addScaledVector(this.nrm, .028 * this.sc); this.fwd.copy(mk).sub(w).normalize(); q1.setFromRotationMatrix(this.sc === 1 ? this.M.wrist : m1.extractRotation(this.M.wrist)); this.quat.copy(q1);
    this.grip = grip; this.pinch = trig; const f = this.fist ? grip > .35 : grip > .6, p = this.pinching ? trig > .35 : trig > .65; this.fistStart = f && !this.fist; this.fistEnd = !f && this.fist; this.pinchStart = p && !this.pinching; this.pinchEnd = !p && this.pinching; this.fist = f; this.pinching = p;
    if (!this.was) { this.lastPalm.copy(this.palm); this.touch.forEach(t => t.l.copy(t.p)); } const k = 1 - Math.exp(-30 * dt), id = 1 / Math.max(dt, .004); this.vel.lerp(v1.copy(this.palm).sub(this.lastPalm).multiplyScalar(id), k); this.lastPalm.copy(this.palm); for (const t of this.touch) { t.v.lerp(v1.copy(t.p).sub(t.l).multiplyScalar(id), k); t.l.copy(t.p); }
  }
  get grabbing() { return this.fist || this.pinching; } get grabStart() { return (this.fistStart && !this.pinching) || (this.pinchStart && !this.fist) || (this.fistStart && this.pinchStart); } get squeeze() { return this.tracked ? this.grip : Math.min(this.grip, this.pinch); }
  /** where a held thing sits */
  hold(o = V()) { return o.copy(this.fist ? this.palm : this.jp['thumb-tip']).lerp(this.fist ? this.palm : this.jp['index-finger-tip'], .5); }
  buzz(i, ms = 20) { const a = this.src?.gamepad?.hapticActuators?.[0]; if (a) try { a.pulse(clamp(i), ms); } catch { } }
  end() { this.g.visible = this.active; if (this.active) for (const j of JOINTS) this.J[j].matrixWorld.copy(this.M[j]); else { this.fist = this.pinching = false; this.grip = this.pinch = 0; this.vel.set(0, 0, 0); } if (!this.ai) G.uHands.value[this.i].set(this.palm.x, this.palm.y, this.palm.z, this.active ? 1 : 0); }
}
export class Input {
  constructor(env) { this.left = new Hand('left', 0, env); this.right = new Hand('right', 1, env); this.all = [this.left, this.right]; this.keys = {}; this.look = { yaw: 0, pitch: -.18 }; this.mouse = { x: 0, y: 0, l: 0, r: 0, d: .62 }; this.b = V(); this.f = V(); this.p = V(); this.q = new THREE.Quaternion(); this.head = V(0, 1.6, 0); this.eye = V(0, 1.6, 0); this.eyeQ = new THREE.Quaternion(); /* where the head is in the room, this frame */ this.headQ = new THREE.Quaternion(); this.headF = V(0, 0, -1); }
  desktop(el) {
    addEventListener('keydown', e => { this.keys[e.code] = 1; }); addEventListener('keyup', e => { this.keys[e.code] = 0; }); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); if (e.button === 2) this.mouse.r = 1; else this.mouse.l = 1; this.#mv(e); }); el.addEventListener('pointerup', e => { if (e.button === 2) this.mouse.r = 0; else this.mouse.l = 0; });
    el.addEventListener('pointermove', e => { if (this.mouse.r) { this.look.yaw -= e.movementX * .003; this.look.pitch = clamp(this.look.pitch - e.movementY * .003, -1.4, 1.4); } this.#mv(e); }); el.addEventListener('wheel', e => { this.mouse.d = clamp(this.mouse.d - e.deltaY * .0006, .22, .95); e.preventDefault(); }, { passive: false });
  }
  #mv(e) { this.mouse.x = e.clientX / innerWidth * 2 - 1; this.mouse.y = 1 - e.clientY / innerHeight * 2; }
  update(app, frame, dt) {
    const { r, cam, rig } = app; rig.updateMatrixWorld(true); const sc = rig.scale.x; for (const h of this.all) { h.sc = sc; h.begin(); } const W = rig.matrixWorld;
    if (r.xr.isPresenting && frame) {
      const ref = r.xr.getReferenceSpace(), s = r.xr.getSession(), vp = frame.getViewerPose(ref); if (vp) { m1.fromArray(vp.transform.matrix); m1.decompose(this.eye, this.eyeQ, v1); m1.premultiply(W); m1.decompose(this.head, this.headQ, v1); }
      for (const src of s.inputSources) { const h = src.handedness === 'left' ? this.left : src.handedness === 'right' ? this.right : null; if (!h || h.active) continue; h.src = src;
        if (src.hand) h.joints((j, M) => { const js = src.hand.get(j), p = js && frame.getJointPose?.(js, ref); if (!p) return false; M.fromArray(p.transform.matrix).premultiply(W); return true; }, dt);
        else if (src.gripSpace) { const g = frame.getPose(src.gripSpace, ref), t = frame.getPose(src.targetRaySpace, ref); if (!g || !t) continue; m1.fromArray(g.transform.matrix).premultiply(W); this.p.setFromMatrixPosition(m1); this.b.set(m1.elements[0], m1.elements[1], m1.elements[2]).multiplyScalar(h.s); m1.fromArray(t.transform.matrix).premultiply(W); this.f.set(-m1.elements[8], -m1.elements[9], -m1.elements[10]);
          const gp = src.gamepad, B = gp?.buttons || [], ax = gp?.axes || []; h.stick.x = ax[2] || 0; h.stick.y = ax[3] || 0; h.btn = { a: B[4]?.pressed, b: B[5]?.pressed, st: B[3]?.pressed }; h.pose(this.p, this.f, this.b, B[1]?.value || 0, B[0]?.value || 0, dt); } }
    } else {
      const k = this.keys, sp = dt * .9; q1.setFromEuler(new THREE.Euler(0, this.look.yaw, 0)); v1.set((k.KeyD || 0) - (k.KeyA || 0), 0, (k.KeyS || 0) - (k.KeyW || 0)).applyQuaternion(q1).multiplyScalar(sp); if (!app.world?.ownsMove) cam.position.add(v1); this.left.stick.x = (k.KeyD || 0) - (k.KeyA || 0); this.left.stick.y = (k.KeyS || 0) - (k.KeyW || 0); this.right.stick.x = (k.KeyE || 0) - (k.KeyQ || 0); this.right.btn = { a: k.Space, b: k.KeyX };
      cam.position.y = 1.62 - (k.ShiftLeft ? .45 : 0); cam.rotation.set(this.look.pitch, this.look.yaw, 0, 'YXZ'); rig.updateMatrixWorld(true); cam.matrixWorld.decompose(this.head, this.headQ, v1); this.eye.copy(cam.position); this.eyeQ.copy(cam.quaternion);
      if (app.started && !app.test) { const l = this.mouse.l; v2.set(this.mouse.x, this.mouse.y, .5).unproject(cam).sub(this.head).normalize(); const up = V(0, 1, 0).applyQuaternion(this.headQ), rt = V(1, 0, 0).applyQuaternion(this.headQ);
        const put = (h, d, dir, g) => { this.p.copy(this.head).addScaledVector(dir, d * sc); this.f.copy(dir).addScaledVector(up, .25).normalize(); this.b.copy(up).addScaledVector(rt, h.s * .35).normalize(); h.pose(this.p, this.f, this.b, g, g, dt); };
        put(this.right, this.mouse.d, v2.clone(), l); const two = k.KeyF; if (two) { put(this.left, this.mouse.d, v2.clone().addScaledVector(rt, -.32).normalize(), l); } }
    }
    this.headF.set(0, 0, -1).applyQuaternion(this.headQ); G.uHead.value.copy(this.head); if (app.test) app.test(this, dt); for (const h of this.all) h.end();
  }
}
