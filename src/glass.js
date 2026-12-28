import { THREE, V } from './util.js';
import { fx, STARS } from './mat.js';
// what glass reflects in the workshop: the furnace mouth, three moonlit windows, the dome
export const ROOM = `uniform float uWarm; vec3 room(vec3 d){ vec3 c=vec3(.012,.014,.02)+vec3(.05,.022,.008)*uWarm*max(0.,d.x*.7+.3);
  float f=max(dot(d,normalize(vec3(.92,-.18,.38))),0.); c+=vec3(1.,.36,.09)*uWarm*uFlick*(smoothstep(.955,.975,f)*3.+pow(f,14.)*.25);
  float a=atan(d.x,-d.z); for(int i=-1;i<2;i++){ float w=a-float(i)*.907; c+=vec3(.30,.44,.75)*smoothstep(.19,.16,abs(w))*smoothstep(-.12,-.06,d.y)*smoothstep(.42,.34,d.y)*.8*(.35+.65*step(.02,abs(fract(w*8.+.5)-.5))*step(.02,abs(fract(d.y*9.)-.5))); }
  c+=vec3(.16,.24,.42)*smoothstep(.55,.72,d.y)*(.4+.6*step(.03,abs(fract(a*1.91)-.5))); return c; }`;
export function glassMat(env, o = {}) {
  return fx(env, { uniforms: { uWarm: { value: 1 }, uTint: { value: new THREE.Color(...(o.tint || [1, 1, 1])) }, ...o.uniforms }, blending: THREE.CustomBlending, side: o.side ?? THREE.FrontSide, vhead: o.vcol ? 'attribute vec4 color; varying vec4 vC;' : '', vert: o.vcol ? 'vC=color;' : '', nouv: true,
    fhead: ROOM + 'uniform vec3 uTint;' + (o.vcol ? 'varying vec4 vC;' : '') + (o.fhead || ''),
    frag: `vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float nv=max(dot(N,Ve),0.); float fr=.04+.96*pow(1.-nv,4.); vec3 R=reflect(-Ve,N); vec3 tint=${o.vcol ? 'vC.rgb*vC.rgb' : 'uTint'}; col=room(R)*(fr*2.2+.12); vec3 T=refract(-Ve,N,.7); col+=tint*room(T)*${(o.body ?? .35).toFixed(2)}; col+=tint*pow(1.-nv,2.5)*${(o.rim ?? .05).toFixed(3)}; alpha=clamp(fr*.5+${(o.op ?? .05).toFixed(3)},0.,1.); ${o.frag || ''}` });
}
export const premul = m => { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; m.toneMapped = true; return m; };
export function lathe(prof, n = 24) { return new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), n); }
