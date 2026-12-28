import { Gestures } from './gesture.js';
import { THREE, V, clamp, damp, lerp, smooth, tex, rr, R } from './util.js';
import { Env, G, fx } from './mat.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Workshop, ORDER, SLOT } from './workshop.js';
import { Globe, Plates, Ember } from './globes.js';
import { Voice } from './ui.js';
import { WORLDS } from './worlds/index.js';
const $ = id => document.getElementById(id), store = { get() { try { return JSON.parse(localStorage.getItem('nightglass') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('nightglass', JSON.stringify(v)); } catch { } } };
const Q = new URLSearchParams(location.search);
class App {
  constructor() { this.opt = Object.assign({ subs: true, still: false, done: [], vol: .85 }, store.get()); this.opt.done = this.opt.done.filter(id => id in SLOT); this.time = 0; this.started = false; this.world = null; this.tr = null; this.shopOrder = ORDER; this.quality = 1; }
  save() { store.set(this.opt); }
  async init() {
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight); r.xr.enabled = true; r.xr.setReferenceSpaceType('local-floor'); r.domElement.id = 'view'; document.body.prepend(r.domElement); r.setClearColor(0x000000);
    this.scene = new THREE.Scene(); this.rig = new THREE.Group(); this.cam = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, .02, 900); this.cam.position.set(0, 1.62, 0); this.rig.add(this.cam); this.scene.add(this.rig); this.snd = new Sound(); this.snd.setVol(this.opt.vol);
    let done = 0; const total = 10 + WORLDS.length * 2, tick = x => { $('bar').style.width = Math.min(100, ++done / total * 100) + '%'; return x; };
    await Promise.all([document.fonts.load('40px Fell'), document.fonts.load('20px Sans')]).catch(() => { }); G.uDet.value = await tex('assets/detail.webp', { data: true, aniso: 8 }).then(tick);
    this.shop = new Workshop(this); this.in = new Input(this.shop.env); this.in.desktop(r.domElement); await Promise.all([this.shop.load(tick), this.in.left.load(this.scene).then(tick), this.in.right.load(this.scene).then(tick)]); this.scene.add(this.shop.group);
    this.worlds = {}; await Promise.all(WORLDS.map(async W => { const w = new W(this); this.worlds[w.id] = w; const t0 = performance.now(); await w.load(tick); performance.measure('load ' + w.id, { start: t0 }); w.group.visible = false; this.scene.add(w.group); tick(); }));
    this.voice = new Voice(this); this.ember = new Ember(this); this.globes = ORDER.map(id => new Globe(this, id, this.shop.stands[SLOT[id]].clone().add(V(0, .095, 0)), this.worlds[id])); for (const g of this.globes) { g.done = this.opt.done.includes(g.id); this.shop.group.add(g.g); } this.plates = new Plates(this, this.shop.meta.plates); this.shop.group.add(this.plates.g);
    this.shop.dawn = this.opt.done.includes('last') ? 1 : 0; this.shop.u.uDawn.value = this.shop.dawn; this.#wipe(); this.#bead(); this.shop.warm = this.#warmth(); if (this.lastReady()) this.addLast(true);
    addEventListener('resize', () => { if (r.xr.isPresenting) return; r.setSize(innerWidth, innerHeight); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }); this.#page();
    // compile every world's shaders behind the loading screen, not on first entry
    for (const w of Object.values(this.worlds)) { w.group.visible = true; } const c0 = performance.now(); try { r.compile(this.scene, this.cam); performance.measure('compile', { start: c0 }); } catch (e) { console.warn(e); } for (const w of Object.values(this.worlds)) w.group.visible = false; tick();
    // and draw each once, very small, so nothing has to be uploaded in the middle of a transition
    { const c0 = performance.now(); r.setSize(64, 64, false); this.shop.group.visible = false; for (const w of Object.values(this.worlds)) { w.group.visible = true; const cull = []; w.group.traverse(o => { if (o.frustumCulled && o.isMesh) { o.frustumCulled = false; cull.push(o); } }); w.warm?.(); r.render(this.scene, this.cam); for (const o of cull) o.frustumCulled = true; w.group.visible = false; await new Promise(k => setTimeout(k)); } this.shop.group.visible = true; r.setSize(innerWidth, innerHeight); performance.measure('warm', { start: c0 }); }
    this.lastT = performance.now(); r.setAnimationLoop((t, f) => this.frame(t, f)); $('load').hidden = true; $('start').hidden = false; document.body.classList.add('ready');
  }
  lastReady() { return ORDER.every(id => this.opt.done.includes(id)) || Q.has('all') || this.opt.all; }
  addLast(now) { if (this.last || !this.worlds.last) return; const h = this.shop.stands[SLOT.last].clone().add(V(0, .095, 0)); this.plates.add('last'); this.last = new Globe(this, 'last', h, this.worlds.last); this.last.done = this.opt.done.includes('last'); if (!now) this.last.g.position.copy(this.shop.fire); this.globes.push(this.last); this.shop.group.add(this.last.g); }
  #warmth() { return .62 + .13 * Math.min(5, this.opt.done.length); }
  // ---- the pull-over-the-head transition: a stencil dome sweeps down (or up) and swaps which world each direction shows
  #wipe() {
    const u = this.wu = { uE: { value: 2 }, uS: { value: 1 } }, geo = new THREE.SphereGeometry(1, 48, 48);
    const body = 'vec3 d=normalize(vL); float e=(d.y-uE)*uS+.02*sin(atan(d.x,d.z)*5.+uTime*2.);'; const vm = 'vec4 w=vec4(p*.3+cameraPosition,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.999999;';
    const m = fx(this.shop.env, { transparent: false, depthWrite: true, blending: THREE.NoBlending, side: THREE.BackSide, uniforms: u, main: vm, fhead: 'uniform float uE,uS;', frag: body + 'if(e<0.) discard;' }); m.depthFunc = THREE.AlwaysDepth; m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp;
    this.mask = new THREE.Mesh(geo, m); const rim = fx(this.shop.env, { depthTest: false, side: THREE.BackSide, uniforms: u, main: vm, fhead: 'uniform float uE,uS;', frag: body + 'float a=abs(e); col=vec3(.75,.9,1.)*(smoothstep(.02,.0,a)*.9+exp(-a*16.)*.28)+vec3(1.,.6,.25)*exp(-abs(e+.03)*50.)*.5;' }); this.rim = new THREE.Mesh(geo, rim);
    this.wg = new THREE.Group(); this.wg.add(this.mask); this.wg.renderOrder = -10; this.rg = new THREE.Group(); this.rg.add(this.rim); this.rg.renderOrder = 50; for (const x of [this.mask, this.rim]) x.frustumCulled = false; this.wg.visible = this.rg.visible = false; this.scene.add(this.wg, this.rg);
  }
  #stage(group, order, func) { group.traverse(o => { if (o.isGroup) { o.userData.ro ??= o.renderOrder; o.renderOrder = order === null ? o.userData.ro : o.userData.ro * .001 + order; } for (const m of o.material ? [].concat(o.material) : []) { m.stencilWrite = func !== null; if (func !== null) { m.stencilRef = 1; m.stencilFunc = func; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp; } } }); }
  #swap(from, to, dir, secs, cb) {
    this.tr = { t: 0, from, to, dir, secs, cb }; to.group.visible = true; this.#stage(from.group, -20, THREE.NotEqualStencilFunc); this.#stage(to.group, 0, THREE.EqualStencilFunc); this.wg.visible = this.rg.visible = true; this.wu.uS.value = dir > 0 ? 1 : -1; this.wu.uE.value = dir > 0 ? 1.1 : -1.1;
  }
  #trans(dt) {
    const T = this.tr; if (!T) return; T.t += dt / T.secs; const k = smooth(0, 1, T.t); this.wu.uE.value = T.dir > 0 ? lerp(1.08, -1.1, k) : lerp(-1.08, 1.1, k);
    if (T.t >= 1) { this.tr = null; this.wg.visible = this.rg.visible = false; T.from.group.visible = false; this.#stage(T.from.group, null, null); this.#stage(T.to.group, null, null); T.cb?.(); }
  }
  hands(env) { for (const h of this.in.all) { Object.assign(h.mat.uniforms, env.u); h.mat.uniformsNeedUpdate = true; h.item = null; } }
  enter(id) {
    if (this.tr || this.world) return; const w = this.worlds[id]; for (const g of this.globes) { if (g.held) { g.held.item = null; g.held = null; } } this.voice.clear(); this.snd.whoosh(null, .5, 700); this.snd.glass(null, 96, .16); this.snd.glass(null, 79, .12); for (const h of this.in.all) h.buzz(.6, 200);
    w.group.position.set(0, 0, 0); w.group.rotation.set(0, 0, 0); w.reset?.(); w.group.updateMatrixWorld(true); this.world = w; this.hands(w.env); this.shop.calm = true; for (const b of ['rain', 'fire']) this.snd.level(b, 0, .5); this.snd.score(w.score); this.r.xr.setFoveation(id === 'dark' || this.slow > 3 ? 1 : .6); this.leaving = false; const gl = this.globes.find(g => g.id === id); if (gl) gl.g.visible = false;
    this.#swap(this.shop, w, 1, w.swapSecs || 2.1, () => { if (gl) { gl.g.visible = true; gl.g.position.copy(gl.home); } w.start?.(!this.opt.done.includes(id)); });
  }
  /** back to the workshop; got = the ember came too */
  home(got = false) {
    if (this.tr || !this.world || this.leaving || this.world.leave?.(got)) return; this.leaving = true; const w = this.world, id = w.id; this.voice.clear(); w.stop?.(); this.rig.updateMatrixWorld(true); w.group.applyMatrix4(this.rig.matrixWorld.clone().invert()); if (this.ember.on) { this.ember.g.position.applyMatrix4(this.rig.matrixWorld.clone().invert()); } this.rig.position.set(0, 0, 0); this.rig.rotation.set(0, 0, 0); this.rig.scale.setScalar(1); this.rig.updateMatrixWorld(true); if (!this.r.xr.isPresenting) { this.cam.position.set(0, 1.62, 0); }
    if (!got) this.ember.hide(); this.snd.whoosh(null, .5, 500); this.snd.glass(null, 72, .14); this.world = null; this.r.xr.setFoveation(.6); this.hands(this.shop.env); this.#ambience(true); this.vig.visible = false;
    this.#swap(w, this.shop, -1, 1.9, () => { this.leaving = false; this.shop.calm = false; w.after?.(); if (got) this.#deliver(id); });
  }
  #deliver(id) { this.delivery = { id, t: 0 }; const first = !this.opt.done.includes(id); if (first) this.opt.done.push(id); this.save(); const g = this.globes.find(x => x.id === id); if (g) g.done = true; this.delivery.first = first; }
  #ambience(on) { const s = this.snd; if (!s.c) return; const f = this.shop.fire; s.bed('rain', [{ f: 1400, q: .3, g: .035 }, { f: 5200, q: .4, g: .012, type: 'highpass' }, { f: 260, q: .4, g: .05, buf: 'brown', lfo: .07 }]); s.bed('fire', [{ f: 180, type: 'lowpass', buf: 'brown', g: .5, at: f, ref: .8, lfo: 3.1 }, { f: 900, q: .6, g: .05, at: f, ref: .8, lfo: 5.3 }]); s.level('rain', on ? 1 - .85 * (this.shop.dawn || 0) : 0); s.level('fire', on ? 1 : 0); s.score(this.shopScore); }
  shopScore = { root: 50, chords: [[0, 7, 10, 14], [-4, 3, 7, 12], [-2, 5, 10, 14], [-7, 0, 5, 9]], len: 8, pad: .022, bass: .05, cut: 700, notes: 6, dens: .5, pl: .028, fm: .6, fr: 3.5, g: .5 };
  #bead() {
    // wrist bead: touch and hold with the other hand to go home, from any world
    this.bead = new THREE.Group(); this.bead.renderOrder = 11; const make = (hue = 'vec3(1.,.42,.12)') => { const u = { uK: { value: 0 } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(.075, .075), fx(this.shop.env, { blending: THREE.NormalBlending, uniforms: u, fhead: 'uniform float uK;', frag: `vec2 q=(vUv-.5)*2.; float r=length(q); float z=sqrt(max(0.,.25-r*r)); vec3 n=vec3(q,z)*2.; float ball=smoothstep(.5,.47,r); col=ball*(${hue}*(.35+.8*pow(max(0.,1.-length(q+vec2(0.,.12))*1.8),2.))+pow(max(dot(n,normalize(vec3(-.4,.6,.7))),0.),30.)*1.2+pow(1.-n.z,3.)*vec3(.5,.65,.9)*.5); float a=atan(q.x,q.y)/6.2832; a=fract(a); float ring=smoothstep(.09,.05,abs(r-.72)); float on=step(a,uK); col+=ring*(vec3(1.,.75,.4)*on*1.5+.12); alpha=max(ball*.95,ring*max(on,.18));` })); return { m, u }; }; const a = make(); this.bead.add(a.m); this.bm = a.m; this.bu = a.u; this.gest = new Gestures(this, make); this.bead.visible = false; this.scene.add(this.bead);
    this.vig = new THREE.Mesh(new THREE.SphereGeometry(.25, 32, 24), fx(this.shop.env, { depthTest: false, blending: THREE.NormalBlending, side: THREE.BackSide, uniforms: this.vu = { uA: { value: 0 }, uF: { value: V(0, 0, -1) } }, fhead: 'uniform float uA; uniform vec3 uF;', main: 'vec4 w=vec4(p+cameraPosition,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;', frag: 'float c=dot(normalize(vL),uF); alpha=smoothstep(mix(.45,.88,uA),mix(.2,.74,uA),c)*smoothstep(0.,.25,uA);' })); this.vig.visible = false; this.vig.frustumCulled = false; const vg = new THREE.Group(); vg.renderOrder = 60; vg.add(this.vig); this.scene.add(vg);
  }
  vignette(a) { this.vu.uA.value = a; this.vu.uF.value.copy(this.in.headF); this.vig.visible = a > .01; }
  #beadUp(dt) {
    const L = this.in.left, H = this.in.right, on = this.world && !this.tr && (L.active || H.btn.b || L.btn.b); this.bead.visible = !!(this.world && !this.tr && L.active); if (!on) { this.bu.uK.value = 0; return; }
    if (L.active) { const w = L.jp.wrist, c = this.rig.scale.x; this.bm.scale.setScalar(c); this.bm.position.copy(w).addScaledVector(L.nrm, -.032 * c).addScaledVector(L.fwd, -.035 * c); this.bm.quaternion.copy(this.in.headQ); } const t = H.active && L.active && H.jp['index-finger-tip'].distanceTo(this.bm.position) < .035 * this.rig.scale.x; const k = this.bu.uK; if (t || H.btn.b || L.btn.b) { k.value += dt / 1.1; H.buzz(.15 + k.value * .4, 12); if (k.value >= 1) { k.value = 0; this.home(false); } } else k.value = Math.max(0, k.value - dt * 2);
  }
  start() { this.started = true; this.snd.start(); this.#ambience(true); document.body.classList.add('playing'); if (!this.greeted) { this.greeted = true; const n = this.opt.done.length; if (n === 0) { this.voice.say('The furnace has burned low.\nEach globe is keeping a light for it.', 5.5); this.voice.say('Pick one up. Look inside.', 4); this.voice.say('Then pull it down over your head.', 5); } else if (n < 4) this.voice.say(`${['', 'One light', 'Two lights', 'Three lights'][n]} home. Choose another globe.`, 5); else this.voice.say('Every globe is yours to visit.', 5); } }
  #page() {
    const go = $('vr'), o = this.opt; const sync = () => { $('still').checked = o.still; $('subs').checked = o.subs; $('all').checked = !!o.all; $('vol').value = o.vol; }; sync(); for (const k of ['still', 'subs', 'all']) $(k).onchange = e => { o[k] = e.target.checked; this.save(); if (k === 'all' && o.all) this.addLast(true); }; $('vol').oninput = e => { o.vol = +e.target.value; this.snd.setVol(o.vol); this.save(); };
    $('reset').onclick = () => { o.done = []; this.save(); location.reload(); };
    const sup = navigator.xr?.isSessionSupported?.('immersive-vr') ?? Promise.resolve(false); sup.catch(() => false).then(ok => { go.disabled = !ok; $('novr').hidden = !!ok; });
    go.onclick = async () => { this.snd.start(); let s; try { s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] }); } catch (e) { $('novr').hidden = false; $('novr').textContent = 'The headset refused to start VR: ' + e.message; return; }
      this.r.xr.setFramebufferScaleFactor(1); this.r.xr.setFoveation(.6); await this.r.xr.setSession(s); try { const fr = s.supportedFrameRates; if (fr && s.updateTargetFrameRate) await s.updateTargetFrameRate([...fr].includes(72) ? 72 : fr[0]); } catch { } this.cam.position.set(0, 0, 0); this.start(); s.addEventListener('end', () => { this.started = false; document.body.classList.remove('playing'); this.cam.position.set(0, 1.62, 0); this.cam.fov = 66; this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); this.r.setSize(innerWidth, innerHeight); }); };
    $('flat').onclick = () => this.start(); addEventListener('keydown', e => { if (e.code === 'Escape' && !this.r.xr.isPresenting) { this.started = false; document.body.classList.remove('playing'); } });
  }
  frame(t, f) {
    const raw = (t - this.lastT) / 1000; this.lastT = t; const dt = clamp(raw, .001, .05); this.time += dt; G.uTime.value = this.time; this.fps = damp(this.fps || 72, 1 / Math.max(raw, .001), 1, dt); this.in.update(this, f, dt); this.gest.update(dt); if (this.r.xr.isPresenting && this.fps < 62 && this.time > 20 && (this.slow = (this.slow || 0) + dt) > 3 && !this.eased) { this.eased = true; this.r.xr.setFoveation(1); } this.#trans(dt);
    const shopOn = this.shop.group.visible; if (shopOn) { this.shop.update(dt); if (!this.world && !this.tr && this.started) for (const g of this.globes) { if (g.update(dt, this.in.all)) { this.enter(g.id); break; } } else for (const g of this.globes) g.world?.miniUpdate?.(dt, g); }
    if (this.world) this.world.update(dt, !this.tr); if (this.ember.update(dt) && this.world) { this.world.onEmber?.(); this.pend = .9; } if (this.pend > 0 && (this.pend -= dt) <= 0) { this.pend = 0; this.home(true); }
    if (this.delivery) this.#deliv(dt); this.#beadUp(dt); this.voice.update(dt); this.snd.listen(this.in.head, this.in.headF, V(0, 1, 0).applyQuaternion(this.in.headQ)); this.snd.tick(); this.pre?.(); this.r.render(this.scene, this.cam);
  }
  #deliv(dt) {
    const D = this.delivery, e = this.ember; D.t += dt; if (D.t < .8) return; if (!D.fly) { D.fly = true; e.taken = null; e.from = e.g.position.clone(); this.snd.whoosh(e.from, .3); } const k = clamp((D.t - .8) / 1.5), p = e.from.clone().lerp(this.shop.fire, k * k * (3 - 2 * k)); p.y += Math.sin(k * Math.PI) * .45; e.base.copy(p); e.g.position.copy(p); if (R() < .6) this.shop.spark(p, 1, .15);
    if (k >= 1) { e.hide(); this.delivery = null; this.shop.warm = this.#warmth(); this.shop.u.uWarm.value = 2.6; this.shop.spark(this.shop.fire, 50, 1.6); this.snd.boom(this.shop.fire, .35);[62, 69, 74, 78].forEach((n, i) => setTimeout(() => this.snd.chime(this.shop.fire, n, .16), i * 130)); const n = ORDER.filter(x => this.opt.done.includes(x)).length;
      if (D.id === 'last') this.shop.dawn = 1; if (D.id === 'last') this.voice.say('The furnace will not go out again.\nEvery globe is yours to visit.', 7); else if (D.first && n < 4) this.voice.say(['', 'One light home. Three to go.', 'Two lights home. The room is warming.', 'Three. The glass is starting to hum.\nOne globe left.'][n], 5); else if (D.first && n === 4) { this.voice.say('Four lights.\nSomething is forming in the fire.', 5); setTimeout(() => { this.addLast(false); this.snd.bell(this.shop.fire, 50, .3); this.voice.say('The last globe. It looks familiar.', 5); }, 4500); } }
  }
}
const app = window.app = new App(); app.init().catch(e => { console.error(e); $('load').innerHTML = 'Nightglass could not load.<br><small></small>'; $('load').querySelector('small').textContent = e.message; });
