// Every sound is synthesised: positional one-shots, looping beds, and a slow generative score per world.
import { rr, pick, clamp, R } from './util.js';
const midi = n => 440 * 2 ** ((n - 69) / 12);
export class Sound {
  constructor() { this.vol = .85; this.beds = {}; this.last = {}; this.voices = 0; }
  start() {
    if (this.c) return this.c.resume(); const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(); this.out = c.createGain(); this.out.gain.value = this.vol; const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.attack.value = .004; this.comp = cp; this.out.connect(cp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    this.brown = c.createBuffer(1, c.sampleRate * 4, c.sampleRate); const b = this.brown.getChannelData(0); let l = 0; for (let i = 0; i < b.length; i++) { l = (l + .02 * (R() * 2 - 1)) / 1.02; b[i] = l * 3.4; }
    const ir = c.createBuffer(2, c.sampleRate * 3.2, c.sampleRate); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); let y = 0; for (let i = 0; i < x.length; i++) { const t = i / x.length; y += ((R() * 2 - 1) - y) * (.75 - .6 * t); x[i] = y * (1 - t) ** 2.6; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = c.createGain(); this.revG.gain.value = .8; this.rev.connect(this.revG).connect(this.out); this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.out); const ms = c.createGain(); ms.gain.value = .7; this.music.connect(ms).connect(this.rev); c.resume();
  }
  get t() { return this.c ? this.c.currentTime : 0; }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
  listen(p, f, u) { const l = this.c?.listener; if (!l) return; if (l.positionX) { const t = this.t; l.positionX.setTargetAtTime(p.x, t, .02); l.positionY.setTargetAtTime(p.y, t, .02); l.positionZ.setTargetAtTime(p.z, t, .02); l.forwardX.setTargetAtTime(f.x, t, .02); l.forwardY.setTargetAtTime(f.y, t, .02); l.forwardZ.setTargetAtTime(f.z, t, .02); l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  /** rate limit by key */
  gate(k, s) { if (!this.c || this.voices > 38) return true; if (this.t - (this.last[k] ?? -9) < s) return true; this.last[k] = this.t; return false; }
  #bus(at, wet = .2, ref = .6) { const c = this.c, g = c.createGain(); let o = g; if (at) { const p = c.createPanner(); p.panningModel = this.voices < 10 ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); g.connect(p); o = p; } o.connect(this.out); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w).connect(this.rev); } return g; }
  /** filtered noise hit */
  hit({ at, f = 800, f1 = f, q = .8, type = 'bandpass', a = .002, d = .2, g = .5, wet = .2, buf = 'noise', ref, when = 0, rate = 1 }) {
    if (!this.c) return; const c = this.c, t = this.t + when, s = c.createBufferSource(); s.buffer = this[buf]; s.playbackRate.value = rate; const b = c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d); s.connect(b).connect(e).connect(this.#bus(at, wet, ref)); s.start(t, R() * 2); s.stop(t + a + d + .02); this.voices++; s.onended = () => this.voices--;
  }
  /** pitched tone, optionally FM */
  tone({ at, f = 440, f1 = f, type = 'sine', a = .005, d = .5, g = .3, wet = .3, fm = 0, fr = 1.4, when = 0, ref, out, vib = 0 }) { if (f > 17000) return;
    if (!this.c) return; const c = this.c, t = this.t + when, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + a + d); const e = c.createGain(); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    if (fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * fr; mg.gain.setValueAtTime(f * fm, t); mg.gain.exponentialRampToValueAtTime(1, t + a + d); m.connect(mg).connect(o.frequency); m.start(t); m.stop(t + a + d + .05); } if (vib) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = 5 + R(); mg.gain.value = f * vib; m.connect(mg).connect(o.frequency); m.start(t); m.stop(t + a + d); }
    o.connect(e).connect(out || this.#bus(at, wet, ref)); o.start(t); o.stop(t + a + d + .05); this.voices++; o.onended = () => this.voices--;
  }
  glass(at, n = 84, g = .16) { for (const [r, k, d] of [[1, 1, 2.2], [2.76, .5, 1.4], [5.4, .25, .8], [8.9, .12, .4]]) this.tone({ at, f: midi(n) * r * rr(.998, 1.002), d, g: g * k, wet: .5 }); }
  chime(at, n, g = .14) { this.tone({ at, f: midi(n), d: 2.6, g, fm: .8, fr: 3.5, wet: .7 }); }
  bell(at, n = 45, g = .5) { for (const [r, k, d] of [[.5, .5, 9], [1, 1, 7], [1.19, .6, 5], [1.5, .4, 4], [2, .6, 3.5], [2.51, .3, 2], [3.02, .2, 1.4], [4.2, .15, .8]]) this.tone({ at, f: midi(n) * r, d, g: g * k * .5, wet: .8, ref: 1.5 }); this.hit({ at, f: 1800, d: .05, g: .2 }); }
  whoosh(at, g = .3, f = 500) { this.hit({ at, f: f * .4, f1: f * 2, q: .7, a: .12, d: .45, g }); }
  thunder(at, g = 1, dist = 0) { this.hit({ at, type: 'lowpass', buf: 'brown', f: 900, f1: 60, a: .01 + dist * .1, d: 3.5 + dist, g: g * 1.4, wet: .6, ref: 6, when: dist }); if (dist < .3) this.hit({ at, type: 'highpass', f: 1500, d: .18, g: g * .7, wet: .4, ref: 4 }); this.hit({ at, type: 'lowpass', buf: 'brown', f: 200, f1: 40, a: .5, d: 4, g, wet: .6, ref: 6, when: dist + .4 }); }
  rumble(at, k = 1) { if (this.gate('ru', .25)) return; this.hit({ at, type: 'lowpass', buf: 'brown', f: 240, f1: 45, a: .12, d: 1.2 + 1.8 * k, g: .5 + .7 * k, wet: .3, ref: 1.2 }); }
  boom(at, k = 1) { if (this.gate('bo', .05)) return; this.tone({ at, f: 120, f1: 28, d: .5 + .5 * k, g: .8 * k, wet: .2, ref: 1.2 }); this.hit({ at, type: 'lowpass', buf: 'brown', f: 1600, f1: 70, d: .7 + k * .6, g: .9 * k, wet: .3, ref: 1.2 }); this.hit({ at, f: 1200, f1: 300, d: .12, g: .4 * k }); }
  // --- beds: named looping noise layers {type,f,q,g}
  bed(name, layers) { if (!this.c || this.beds[name]) return; const c = this.c, G = c.createGain(); G.gain.value = 0; G.connect(this.out); const L = layers.map(o => { const s = c.createBufferSource(); s.buffer = this[o.buf || 'noise']; s.loop = true; s.playbackRate.value = o.rate || 1; const b = c.createBiquadFilter(); b.type = o.type || 'bandpass'; b.frequency.value = o.f; b.Q.value = o.q ?? .5; const g = c.createGain(); g.gain.value = o.g; let tail = g; if (o.at) { const p = c.createPanner(); p.refDistance = o.ref || 1; p.panningModel = 'HRTF'; p.positionX.value = o.at.x; p.positionY.value = o.at.y; p.positionZ.value = o.at.z; g.connect(p); tail = p; } s.connect(b).connect(g); tail.connect(G); s.start(0, R() * 2); if (o.lfo) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.lfo; lg.gain.value = o.g * .5; l.connect(lg).connect(g.gain); l.start(); } return { s, b, g }; }); this.beds[name] = { G, L }; }
  level(name, v, k = .8) { const b = this.beds[name]; if (b) b.G.gain.setTargetAtTime(v, this.t, k); }
  /** score: {root, scale, pad:[degrees], tempo, bright} */
  score(s) { this.sc = s; if (this.music) this.music.gain.setTargetAtTime(s ? s.g ?? .5 : 0, this.t, 1.2); this.next = this.t + .5; this.bar = 0; }
  tick() {
    const s = this.sc; if (!this.c || !s || this.t < this.next - .2) return; const b = this.bar++, len = s.len || 6, ch = s.chords[b % s.chords.length], at = Math.max(this.next, this.t) - this.t; this.next = Math.max(this.next, this.t) + len;
    ch.forEach((n, i) => { for (const dt of [-1, 1]) this.#pad(midi(s.root + n) * (1 + dt * .0022), at + i * .12, len * 1.35, (s.pad ?? .05) / (1 + i * .15), s.cut || 900); }); if (s.bass !== 0) this.#pad(midi(s.root + ch[0] - 12), at, len * 1.2, (s.bass ?? .09), 300, 'sine');
    const N = s.notes ?? 5; for (let i = 0; i < N; i++) if (R() < (s.dens ?? .6)) { const n = pick(ch) + pick([12, 12, 24, 24, 36]); this.tone({ f: midi(s.root + n), a: .01, d: rr(1.2, 3), g: (s.pl ?? .035), fm: s.fm ?? .5, fr: s.fr ?? 2, when: at + (i + rr(0, .15)) * len / N, out: this.music }); }
  }
  #pad(f, when, d, g, cut, type = 'sawtooth') { const c = this.c, t = this.t + when, o = c.createOscillator(); o.type = type; o.frequency.value = f; const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = .3; b.frequency.setValueAtTime(cut * .4, t); b.frequency.linearRampToValueAtTime(cut, t + d * .5); b.frequency.linearRampToValueAtTime(cut * .3, t + d); const e = c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + d * .35); e.gain.linearRampToValueAtTime(g * .7, t + d * .7); e.gain.linearRampToValueAtTime(0, t + d); o.connect(b).connect(e).connect(this.music); o.start(t); o.stop(t + d + .05); }
}
