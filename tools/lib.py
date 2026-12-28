"""Shared Blender helpers: modelling primitives, procedural materials, ray-traced vertex AO and a compact mesh pack."""
import bpy, bmesh, numpy as np, math, json, os, struct
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
OUT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','docs','assets')); TMP=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','build')); os.makedirs(TMP,exist_ok=True)
rng=np.random.default_rng(11)

class Pack:
    """[u32 json length][json][data], everything written Y-up: (x,y,z) blender -> (x,z,-y)"""
    def __init__(s): s.b=bytearray(); s.ix={}; s.meta={}
    def put(s,name,pos,nor,uv,col,idx,**extra):
        f=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1); e={'n':len(pos),'i':len(idx),**extra}
        arrs=[('position',f(pos).astype('<f4')),('normal',np.round(f(nor)*127).clip(-127,127).astype('i1')),('color',(np.clip(col,0,1)*255).round().astype('u1')),('index',np.asarray(idx).astype('<u4' if len(pos)>65535 else '<u2'))]
        if uv is not None: arrs.append(('uv',uv.astype('<f4')))
        for k,a in arrs:
            while len(s.b)%4: s.b.append(0)
            e[k]=len(s.b); s.b.extend(a.tobytes())
        s.ix[name]=e; print(f'  {name:18s}{len(idx)//3:7d} tris',flush=True)
    def save(s,file):
        h=json.dumps({'m':s.ix,'meta':s.meta},separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4)
        open(os.path.join(OUT,file),'wb').write(struct.pack('<I',len(h))+h+s.b); print(file,(len(h)+len(s.b))//1024,'KB')

objs=[]
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); objs.clear(); COL.clear()
COL={}
def flat(name,c,kind=0.):
    """runtime material: linear colour + one spare channel stored in vertex alpha"""
    m=bpy.data.materials.new(name); COL[m.name]=(*c,kind); return m
def link(me,m,name='o'):
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if m is not None: me.materials.append(m)
    objs.append(o); return o
def bm_obj(bm,m,name='o'):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return link(me,m,name)
def bev(o,w,s=2,ang=35):
    b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=s; b.limit_method='ANGLE'; b.angle_limit=math.radians(ang); return o
def box(sx,sy,sz,loc,m,rot=(0,0,0),b=.004,seg=1):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(sx,sy,sz),verts=bm.verts); o=bm_obj(bm,m,'box'); o.location=loc; o.rotation_euler=rot
    return bev(o,b,seg) if b else o
def cyl(p,q,r,m,r2=None,k=16,b=0,caps=True):
    p,q=Vector(p),Vector(q); d=q-p; bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=caps,segments=k,radius1=r,radius2=r if r2 is None else r2,depth=d.length); o=bm_obj(bm,m,'cyl')
    o.matrix_world=Matrix.Translation((p+q)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(); return bev(o,b) if b else o
def lathe(prof,m,loc=(0,0,0),k=32,a0=0,a1=2*math.pi,rot=None):
    """profile [(r,z)] spun about Z"""
    closed=abs(a1-a0-2*math.pi)<1e-6; bm=bmesh.new(); n=k if closed else k+1; R=[[bm.verts.new((r*math.cos(a0+(a1-a0)*i/k),r*math.sin(a0+(a1-a0)*i/k),z)) for r,z in prof] for i in range(n)]
    for i in range(k):
        A,B=R[i],R[(i+1)%n]
        for j in range(len(prof)-1):
            try: bm.faces.new((A[j],B[j],B[j+1],A[j+1]))
            except ValueError: pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-6); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=bm_obj(bm,m,'lathe'); o.location=loc
    if rot: o.rotation_euler=rot
    return o
def tube(pts,r,m,k=8,closed=False,taper=None):
    pts=[Vector(p) for p in pts]; n=len(pts); bm=bmesh.new(); rings=[]; up=Vector((0,0,1))
    for i,p in enumerate(pts):
        t=(pts[(i+1)%n]-pts[i-1]) if closed else (pts[min(i+1,n-1)]-pts[max(i-1,0)]); t.normalize(); x=t.cross(up if abs(t.z)<.95 else Vector((1,0,0))).normalized(); y=t.cross(x)
        rr=r*(taper(i/(n-1)) if taper else 1); rings.append([bm.verts.new(p+x*math.cos(a)*rr+y*math.sin(a)*rr) for a in np.arange(k)*2*math.pi/k])
    for i in range(n if closed else n-1):
        A,B=rings[i],rings[(i+1)%n]
        for j in range(k): bm.faces.new((A[j],A[(j+1)%k],B[(j+1)%k],B[j]))
    if not closed: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return bm_obj(bm,m,'tube')
def grid(fn,nu,nv,m,closed_u=False,out=False):
    """fn(u,v)->point, u,v in 0..1"""
    bm=bmesh.new(); V=[[bm.verts.new(fn(i/nu,j/nv)) for j in range(nv+1)] for i in range(nu if closed_u else nu+1)]
    for i in range(nu):
        for j in range(nv): bm.faces.new((V[i][j],V[(i+1)%len(V)][j],V[(i+1)%len(V)][j+1],V[i][j+1]))
    if out:
        bm.normal_update(); c=sum((q.co for q in bm.verts),Vector())/len(bm.verts)
        if sum(q.normal.dot(q.calc_center_median()-c)*q.calc_area() for q in bm.faces)<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
    return bm_obj(bm,m,'grid')
def prism(poly,m,h,loc=(0,0,0),rot=(0,0,0),b=0):
    """extrude an XY polygon by h along Z"""
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,0)) for x,y in poly]); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,vec=(0,0,h),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    o=bm_obj(bm,m,'prism'); o.location=loc; o.rotation_euler=rot; return bev(o,b) if b else o
def arch(w,h,n=14,pointed=0.):
    """arch outline, base at y=0; pointed 0 = round, 1 = gothic"""
    r=w/2; s=h-r*(1+pointed*.75); P=[(-r,0)]
    if pointed<=0: P+=[(r*math.cos(a),s+r*math.sin(a)) for a in np.linspace(math.pi,0,n)]
    else:
        R=w*(.5+.5*pointed); top=math.acos(max(-1,(R-r)/R)); L=[(-r+R-R*math.cos(a),s+R*math.sin(a)) for a in np.linspace(0,top,n//2+1)]; P+=L+[(-x,y) for x,y in L[::-1][1:]]
    return P+[(r,0)]
def cut(o,c):
    objs.remove(c); b=o.modifiers.new('c','BOOLEAN'); b.operation='DIFFERENCE'; b.object=c; b.solver='EXACT'; c.hide_render=True; return o
def xf(items,M):
    bpy.context.view_layer.update()
    for o in items: o.matrix_world=M@o.matrix_world
def smooth(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
def n3(p,s=1.,seed=0):
    from mathutils import noise; return noise.noise(Vector(p)*s+Vector((seed*7.1,seed*3.3,seed*1.7)))

def gather(ang=38):
    """evaluate modifiers and join to raw corner arrays"""
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); P=[];N=[];C=[]
    for o in objs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); flip=o.matrix_world.determinant()<0
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm,faces=bm.faces)
        if flip: bmesh.ops.reverse_faces(bm,faces=bm.faces)
        bm.to_mesh(me); bm.free()
        if not len(me.polygons): continue
        me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(ang))
        nl=len(me.loops); vi=np.empty(nl,'i4'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
        nn=np.empty(nl*3); me.corner_normals.foreach_get('vector',nn); mi=np.empty(len(me.polygons),'i4'); me.polygons.foreach_get('material_index',mi)
        cc=np.array([COL[m.name] for m in me.materials]); ca=me.color_attributes.get('Col')
        c=np.repeat(cc[mi],3,axis=0)
        if ca:
            q=np.empty(len(ca.data)*4,'f4'); ca.data.foreach_get('color',q); q=q.reshape(-1,4); q=q[vi] if ca.domain=='POINT' else q; c=c.copy(); c[:,:3]*=q[:,:3]
        P.append(co[vi]);N.append(nn.reshape(-1,3));C.append(c); bpy.data.meshes.remove(me)
    return np.concatenate(P),np.concatenate(N),np.concatenate(C)
def weld(P,N,C):
    key=np.round(np.hstack([P*2e4,N*60,C*255])).astype(np.int64); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); t=inv.ravel().reshape(-1,3); t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    return P[ix],N[ix],C[ix].copy(),t
def ao(p,n,tris,dist,rays=48,up=.35,floor=.25):
    """hemisphere occlusion per vertex, biased to the sky"""
    bv=BVHTree.FromPolygons(p.tolist(),tris.tolist()); g=(1+5**.5)/2; i=np.arange(rays)+.5; ph=np.arccos(1-2*i/rays); th=2*math.pi*i/g; D=np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1); out=np.empty(len(p)); eps=dist*.004
    for k in range(len(p)):
        nn=n[k]; d=D@nn; o=Vector(p[k]+nn*eps); h=w=0.
        for r,c in zip(D[d>.05],d[d>.05]):
            wt=c*(1+up*max(0,r[2])); w+=wt; hit=bv.ray_cast(o,Vector(r),dist)
            h+=wt if hit[0] is None else wt*(hit[3]/dist)**2*.8
        out[k]=h/w
    return floor+(1-floor)*out
def flush(pack,name,aod=0,ang=38,rays=40,clear=True,uv=None,**kw):
    """bake AO into colour and write. uv: fn(p,n)->(n,2)"""
    P,N,C=gather(ang); p,n,c,t=weld(P,N,C)
    if aod: c[:,:3]*=ao(p,n,t,aod,rays)[:,None]
    c[:,:3]=np.sqrt(np.clip(c[:,:3],0,1))   # stored gamma 2
    pack.put(name,p,n,uv(p,n) if uv else None,c,t.ravel(),**kw)
    if clear: wipe()
    return p,n,c,t
def wipe():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    objs.clear()

# ---------------------------------------------------------------- procedural node materials (for baked rooms)
class Nodes:
    def __init__(s,name,rough=.8,metal=0.,coat=0.):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']; s.b.inputs['Roughness'].default_value=rough; s.b.inputs['Metallic'].default_value=metal; s.geo=s.n('ShaderNodeNewGeometry').outputs['Position']; COL[s.m.name]=(1,1,1,0)
    def n(s,k,**p):
        x=s.t.nodes.new(k); [setattr(x,a,b) for a,b in p.items()]; return x
    def l(s,a,b): s.t.links.new(a,b)
    def val(s,sock,v): s.l(v,sock) if isinstance(v,bpy.types.NodeSocket) else setattr(sock,'default_value',(*v,1) if isinstance(v,tuple) and len(v)==3 and sock.type=='RGBA' else v)
    def math(s,op,a,b=0.,c=None):
        x=s.n('ShaderNodeMath',operation=op); s.val(x.inputs[0],a); s.val(x.inputs[1],b)
        if c is not None: s.val(x.inputs[2],c)
        return x.outputs[0]
    def scale(s,v,sc): x=s.n('ShaderNodeVectorMath',operation='MULTIPLY'); s.val(x.inputs[0],v); x.inputs[1].default_value=sc; return x.outputs[0]
    def noise(s,sc,det=6,rough=.6,v=None,dist=0.): x=s.n('ShaderNodeTexNoise'); s.l(v or s.geo,x.inputs['Vector']); x.inputs['Scale'].default_value=sc; x.inputs['Detail'].default_value=det; x.inputs['Roughness'].default_value=rough; x.inputs['Distortion'].default_value=dist; return x.outputs[0]
    def voro(s,sc,feat='F1',v=None,out='Distance'): x=s.n('ShaderNodeTexVoronoi',feature=feat); s.l(v or s.geo,x.inputs['Vector']); x.inputs['Scale'].default_value=sc; return x.outputs[out]
    def ramp(s,f,stops):
        x=s.n('ShaderNodeValToRGB'); s.val(x.inputs[0],f); e=x.color_ramp.elements
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=(*c,1) if isinstance(c,tuple) else (c,c,c,1)
        return x.outputs[0]
    def mix(s,f,a,b,mode='MIX'): x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode); s.val(x.inputs[0],f); s.val(x.inputs[6],a); s.val(x.inputs[7],b); return x.outputs[2]
    def bump(s,h,dist=.01,st=1.):
        x=s.n('ShaderNodeBump'); x.inputs['Distance'].default_value=dist; x.inputs['Strength'].default_value=st; s.l(h,x.inputs['Height']); s.l(x.outputs[0],s.b.inputs['Normal'])
    def color(s,c): s.val(s.b.inputs['Base Color'],c); return s.m
    def emit(s,c,k): s.val(s.b.inputs['Emission Color'],c); s.b.inputs['Emission Strength'].default_value=k
