import { THREE, V, clamp, damp } from './util.js';
export function textPlane(text, o = {}) {
  const c = document.createElement('canvas'), k = o.res || 1; c.width = (o.w || 512) * k; c.height = (o.h || 128) * k; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.size || .5, (o.size || .5) * c.height / c.width), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true, toneMapped: false, fog: false, blending: o.blending ?? THREE.NormalBlending }));
  m.write = s => { const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.textBaseline = 'middle'; const L = String(s).split('\n'), fs = (o.fs || 54) * k; x.font = `${o.italic ? 'italic ' : ''}${fs}px ${o.font || 'Fell'}, serif`; if (o.plate && String(s).trim()) { const w = Math.min(c.width, Math.max(...L.map(l => x.measureText(l).width)) + fs * 1.1), h = Math.min(c.height, L.length * fs * 1.12 + fs * .5); x.fillStyle = o.plate; x.beginPath(); x.roundRect((c.width - w) / 2, (c.height - h) / 2 - fs * .04, w, h, fs * .28); x.fill(); } L.forEach((l, i) => { const y = c.height / 2 + (i - (L.length - 1) / 2) * fs * 1.12; if (o.shadow) { x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 14 * k; x.fillStyle = 'rgba(0,0,0,.6)'; x.fillText(l, c.width / 2, y, c.width * .97); } x.fillStyle = o.color || '#fff'; x.fillText(l, c.width / 2, y, c.width * .97); x.shadowBlur = 0; }); t.needsUpdate = true; }; m.write(text); return m;
}
/** One line of narration that hangs below the gaze and drifts after the head. */
export class Voice {
  constructor(app) { this.app = app; this.m = textPlane('', { w: 1400, h: 250, fs: 74, size: 1.25, depthTest: false, shadow: true, color: '#ffe9c4' }); this.m.renderOrder = 100; this.m.material.opacity = 0; this.g = new THREE.Group(); this.g.renderOrder = 100; this.g.add(this.m); app.scene.add(this.g); this.q = []; this.until = 0; this.p = V(0, 1.2, -1.5); this.first = true; }
  say(s, secs = 4.5, now = false) { if (now) { this.q = []; this.until = 0; } this.q.push([s, secs]); }
  clear() { this.q = []; this.until = 0; }
  update(dt) {
    const a = this.app, t = a.time; if (t > this.until && this.q.length && this.m.material.opacity < .02) { const [s, k] = this.q.shift(); this.m.write(s); this.until = t + k; this.first = true; const el = document.getElementById('sub'); if (el) el.textContent = s.replace('\n', ' '); }
    this.m.material.opacity = damp(this.m.material.opacity, t < this.until && a.opt.subs ? 1 : 0, 6, dt); this.g.visible = this.m.material.opacity > .01; const c = a.rig.scale.x, f = a.in.headF, h = a.in.head, tgt = V(f.x, 0, f.z); if (tgt.lengthSq() < .01) return; tgt.normalize().multiplyScalar(1.5); tgt.y = clamp(f.y * 1.2, -.75, .5) - .42; tgt.multiplyScalar(c).add(h); this.m.scale.setScalar(c); if (this.c !== c) { this.c = c; this.first = true; }
    if (this.first) { this.p.copy(tgt); this.first = false; } else this.p.lerp(tgt, 1 - Math.exp(-2.2 * dt)); this.m.position.copy(this.p); this.m.lookAt(h);
  }
}
