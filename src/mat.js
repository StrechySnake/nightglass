// One surface shader for everything solid. Each world owns an Env (sun, sky, fog), so worlds can share the screen during a globe transition.
import { THREE, V } from './util.js';
const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) });
export const G = { uTime: { value: 0 }, uDet: { value: null }, uHands: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uHead: { value: V() }, uFlick: { value: 1 } };
export class Env {
  constructor(o = {}) { this.u = { uSunD: { value: V(...(o.sunD || [.3, .8, .4])).normalize() }, uSunC: C(...(o.sun || [1, 1, 1])), uSky: C(...(o.sky || [.4, .5, .6])), uGnd: C(...(o.gnd || [.2, .2, .2])), uFog: C(...(o.fog || [.5, .6, .7])), uFogD: { value: o.fogD ?? .02 }, uGlow: C(...(o.glow || [0, 0, 0])), uFogH: { value: V(...(o.fogH || [0, 1, 0])) } }; }
}
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.25+vn(p*4.1+3.)*.125+vn(p*8.2)*.0625;}`;
export const FOG = `
uniform vec3 uSunD,uSunC,uSky,uGnd,uFog,uGlow,uFogH; uniform float uFogD,uTime; uniform vec3 uHead;
vec3 fogged(vec3 c,vec3 wp){ vec3 v=wp-cameraPosition; float d=length(v); vec3 r=v/max(d,1e-4); float k=uFogD*d; if(uFogH.y<1.){ k*=mix(1.,exp(-max(wp.y-uFogH.x,0.)*uFogH.z),1.-uFogH.y);} float f=1.-exp(-k*k-k*.35); float s=max(dot(r,uSunD),0.); return mix(c,uFog+uGlow*(pow(s,8.)+pow(s,64.)*.6),f); }`;
const OUT = `gl_FragColor=vec4(col,alpha);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
/**
 * o: detail (triplanar scale), bump, spec, gloss, rim, inst (has iCol/iDat), vhead/vert, fhead/frag (edit alb, emi, N, spec, alpha), post (edit col), uniforms, plus three material flags.
 */
export function surf(env, o = {}) {
  const inst = !!o.inst, { detail = 0, bump = 0, spec = 0, gloss = 30, rim = 0, wrap = 0 } = o;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, ...env.u, ...o.uniforms }, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, blending: o.blending ?? THREE.NormalBlending, vertexColors: false, extensions: {}, depthTest: o.depthTest ?? true,
    vertexShader: `
      attribute vec4 color; varying vec4 vC; varying vec3 vW,vN,vL,vLN; uniform float uTime; uniform vec4 uHands[2]; ${inst ? 'attribute vec4 iCol,iDat; varying vec4 vI,vD;' : ''} ${o.uv ? 'varying vec2 vUv;' : ''}
      #include <common>
      #include <skinning_pars_vertex>
      ${NOISE} ${o.vhead || ''}
      void main(){ vC=color; vec3 p=position,n=normal; ${o.uv ? 'vUv=uv;' : ''} ${inst ? 'vI=iCol; vD=iDat;' : ''}
        #ifdef USE_SKINNING
        { vC=vec4(1.); }
        #include <skinbase_vertex>
        { vec3 objectNormal=n; vec3 transformed=p;
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        p=transformed; n=objectNormal; }
        #endif
        ${o.vert || ''} vL=p; vLN=n;
        vec4 q=vec4(p,1.);
        #ifdef USE_INSTANCING
          q=instanceMatrix*q; mat3 im=mat3(instanceMatrix); n/=max(vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])),1e-12); n=im*n;
        #endif
        vec4 w=modelMatrix*q; ${o.wvert || ''} vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; ${o.vpost || ''} }`,
    fragmentShader: `
      precision highp float; varying vec4 vC; varying vec3 vW,vN,vL,vLN; ${inst ? 'varying vec4 vI,vD;' : ''} ${o.uv ? 'varying vec2 vUv;' : ''} uniform sampler2D uDet; uniform vec4 uHands[2]; uniform float uFlick;
      ${NOISE} ${FOG} ${o.fhead || ''}
      vec3 tri(vec3 p,vec3 n){ vec3 b=abs(n); b*=b; b/=b.x+b.y+b.z; return texture2D(uDet,p.yz).rgb*b.x+texture2D(uDet,p.xz).rgb*b.y+texture2D(uDet,p.xy).rgb*b.z; }
      void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 Ve=normalize(cameraPosition-vW); vec3 alb=vC.rgb*vC.rgb${inst ? '*vI.rgb' : ''},emi=vec3(0.); float spec=${spec.toFixed(3)},gloss=${gloss.toFixed(1)},alpha=1.,ao=1.,sh=1.;
        ${detail ? `vec3 dt=tri(${o.world ? 'vW' : 'vL'}*${detail.toFixed(3)},${o.world ? 'N' : 'normalize(vLN)'}); alb*=.55+.9*dt.r*mix(1.,dt.b*1.6,.5);` : ''}
        ${bump ? `{ float hh=dt.r+dt.b*.4; vec3 dx=dFdx(vW),dy=dFdy(vW); vec3 r1=cross(dy,N),r2=cross(N,dx); float de=dot(dx,r1); vec3 gr=sign(de)*(dFdx(hh)*r1+dFdy(hh)*r2); N=normalize(abs(de)*N-gr*${bump.toFixed(4)}); }` : ''}
        ${o.frag || ''}
        float nl=dot(N,uSunD); float df=${wrap ? `clamp((nl+${wrap.toFixed(2)})/(1.+${wrap.toFixed(2)}),0.,1.)` : 'max(nl,0.)'}*sh;
        vec3 am=mix(uGnd,uSky,N.y*.5+.5)*ao; vec3 col=alb*(am+uSunC*df)+emi;
        if(spec>0.){ vec3 H=normalize(uSunD+Ve); float fr=pow(1.-max(dot(N,Ve),0.),5.); col+=spec*(uSunC*pow(max(dot(N,H),0.),gloss)*step(0.,nl)*sh*(gloss*.04+.3)+mix(uGnd,uSky,clamp(reflect(-Ve,N).y*2.+.5,0.,1.))*(.06+fr*.9)*ao); }
        ${rim ? `col+=uSky*pow(1.-max(dot(N,Ve),0.),3.)*${rim.toFixed(2)};` : ''}
        ${o.post || ''} ${o.fog === false ? '' : 'col=fogged(col,vW);'}
        ${OUT} }`,
  });
  if (o.pre) o.pre(m); return m;
}
/** Raw effect shader with the shared uniforms, fog helper and tone mapping. frag must set col and alpha. */
export function fx(env, o) {
  return new THREE.ShaderMaterial({ uniforms: { ...G, ...env.u, ...o.uniforms }, transparent: o.transparent ?? true, depthWrite: o.depthWrite ?? false, depthTest: o.depthTest ?? true, blending: o.blending ?? THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide, stencilWrite: false,
    vertexShader: `uniform float uTime; uniform vec4 uHands[2]; uniform vec3 uHead; varying vec3 vW,vL,vN; varying vec2 vUv; ${NOISE} ${o.vhead || ''}
      void main(){ vec3 p=position; vUv=${o.nouv ? 'vec2(0.)' : 'uv'}; vL=p; vN=${o.nonormal ? 'vec3(0.,1.,0.)' : 'normalize(mat3(modelMatrix)*normal)'}; ${o.vert || ''} ${o.main || 'vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;'} }`,
    fragmentShader: `precision highp float; varying vec3 vW,vL,vN; varying vec2 vUv; uniform sampler2D uDet; uniform vec4 uHands[2]; uniform float uFlick; ${NOISE} ${FOG} ${o.fhead || ''} void main(){ vec3 col=vec3(0.); float alpha=1.; vec3 Ve=normalize(cameraPosition-vW); ${o.frag} ${OUT} }` });
}
/** Camera-facing instanced quads: iPos(xyz,size) iCol(rgba) iRot */
export class Puffs extends THREE.Mesh {
  constructor(env, n, o = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const pos = new Float32Array(n * 4), col = new Float32Array(n * 4), ex = new Float32Array(n * 4), mk = a => new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); const A = [mk(pos), mk(col), mk(ex)]; g.setAttribute('iPos', A[0]); g.setAttribute('iCol', A[1]); g.setAttribute('iEx', A[2]); g.instanceCount = o.count ?? 0;
    super(g, fx(env, { nonormal: true, blending: o.blending ?? THREE.NormalBlending, uniforms: o.uniforms, vhead: 'attribute vec4 iPos,iCol,iEx; varying vec4 vI,vE; varying vec3 vC0;' + (o.vhead || ''), main: `vI=iCol; vE=iEx; vec3 c=(modelMatrix*vec4(iPos.xyz,1.)).xyz; ${o.vert || ''} vec3 f=normalize(cameraPosition-c),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); float s=sin(iEx.x),k=cos(iEx.x); vec2 e=mat2(k,s,-s,k)*position.xy; vC0=c; vW=c+(r*e.x+u*e.y)*iPos.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);`, fhead: 'varying vec4 vI,vE; varying vec3 vC0;' + (o.fhead || ''), frag: o.frag }));
    this.p = pos; this.c = col; this.e = ex; this.A = A; this.n = n; this.frustumCulled = false; this.renderOrder = o.order ?? 5;
  }
  dirty(n) { this.geometry.instanceCount = n ?? this.n; for (const a of this.A) a.needsUpdate = true; }
}
/** Inside-out sky dome with a custom colour function: vec3 sky(vec3 d) */
export function dome(env, glsl, r = 400, uniforms = {}) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), fx(env, { transparent: false, depthWrite: false, blending: THREE.NoBlending, side: THREE.BackSide, uniforms, fhead: glsl, frag: 'vec3 d=normalize(vW-cameraPosition); col=sky(d);', vert: 'p+=vec3(0.);', main: 'vec4 w=vec4(p+cameraPosition,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.99999;' })); m.frustumCulled = false; m.renderOrder = 4; return m;
}
export const STARS = `float stars(vec3 d,float k,float th){ vec3 p=d*k; vec3 i=floor(p); vec3 f=fract(p)-.5; vec3 h=h33(i); float s=step(th,h.x); vec3 o=(h.yzx-.5)*.6; float r=length(f-o); return s*smoothstep(.12,.0,r)*(.35+.65*h.z)*(.8+.2*sin(uTime*(1.+h.y*3.)+h.z*40.)); }`;
