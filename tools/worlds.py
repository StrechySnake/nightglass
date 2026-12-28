"""Models for the Deep, the Storm, the Drift and the Last Globe. Metres, forward = +Y."""
import sys; from lib import *
fresh(); PK=Pack(); mk=lambda n,c,k=0.: flat(n,c,k); only=sys.argv[1:]
ST=mk('stone',(.42,.41,.38)); ST2=mk('stone2',(.36,.35,.33)); DK=mk('dark',(.03,.03,.035)); BZ=mk('bronze',(.42,.24,.09),.3); WD=mk('wood',(.17,.09,.045)); WL=mk('leaf',(1,1,1),.5); RED=mk('red',(.55,.05,.03)); TILE=mk('tile',(.07,.13,.15)); PAP=mk('paper',(.85,.80,.70)); LIT=mk('lit',(1.,.7,.3),.75); SK=mk('skin',(1,1,1)); CL=mk('cloth',(.10,.075,.12)); PO=mk('porc',(.82,.79,.74),.6); GD=mk('gold',(.75,.48,.14),.3); RK=mk('rock',(.25,.24,.25))
f=lambda s:max(0.,1.-((abs(s)+.25)/1.25)**2)**.5*1.021
SIDE=(math.pi/2,0,math.pi/2)
def arcpts(w,h,z,n=12): return [(x,y+z) for x,y in arch(w,h,n,1.)]
def plate(w,z0,z1,aw,ah,t,x,sill=None,m=ST):
    """wall in the YZ plane at x with a pointed opening"""
    A=arcpts(aw,ah,sill if sill else z0); mid=len(A)//2; o=[]
    L=[(-w/2,z0),(A[0][0],z0)]+A[:mid+1]+[(A[mid][0],z1),(-w/2,z1)]; Rr=[(w/2,z0),(w/2,z1),(A[mid][0],z1)]+A[mid:]+[(A[-1][0],z0)]
    if sill: o.append(prism([(A[0][0],z0),(A[-1][0],z0),(A[-1][0],sill),(A[0][0],sill)],m,t,rot=SIDE))
    for P in (L,Rr): o.append(prism(P,m,t,rot=SIDE))
    for q in o: q.location=(x-t/2,0,0)
def column(x,y,h):
    box(1.7,1.7,.35,(x,y,.17),ST2,b=.05); lathe([(0,.35),(.78,.35),(.8,.5),(.62,.62),(.66,.75),(.5,.9),(.5,h-.9),(.58,h-.8),(.52,h-.7),(.7,h-.3),(.86,h-.22),(.86,h),(0,h)],ST,(x,y,0),12)
    for a in np.arange(8)*math.pi/4: cyl((x+.52*math.cos(a),y+.52*math.sin(a),.8),(x+.52*math.cos(a),y+.52*math.sin(a),h-.6),.12,ST,k=6,caps=False)
def rib(p,q,h,r=.16,n=11,cut=1.):
    p,q=Vector(p),Vector(q); P=[p.lerp(q,t)+Vector((0,0,h*f(2*t-1))) for t in np.linspace(0,1,n)]; P=P[:max(3,int(n*cut))]; tube(P,r,ST,5)
def bay(ruin):
    for s in(-1,1):
        column(s*5,-3.5,8); plate(7,8,12.2,5.4,3.6,.8,s*5); plate(7,12.2,17,2.4,3.9,.7,s*5,12.9); box(1.,7,.3,(s*5,0,12.2),ST2,b=.06)
        [cyl((s*4.5,-3.5+d,8),(s*4.5,-3.5+d,12.4),.13,ST,k=6) for d in(-.28,0,.28)]; box(.05,.14,3.6,(s*5,0,14.6),ST2,b=0)
        plate(7,0,11 if not ruin else 8.,3.,7.6 if not ruin else 6.6,.7,s*9.3,1.4,m=ST2); [box(.12,.12,6.,(s*9.3,d,4.3),ST2,b=0) for d in(-.5,.5)]; box(1.2,.9,9.,(s*9.9,-3.5,4.5),ST2,b=.1); rib((s*5,-3.5,8),(s*9.3,-3.5,8),1.6,.15)
        rib((s*5,-3.5,12.4),(s*5,3.5,12.4),4.2,.11)
    if ruin:
        rib((-5,-3.5,12.4),(5,-3.5,12.4),4.9,.2,13,.42); rib((5,-3.5,12.4),(-5,3.5,12.4),4.9,.14,13,.3); rib((-5,3.5,12.4),(5,-3.5,12.4),4.9,.14,13,.35)
    else:
        rib((-5,-3.5,12.4),(5,-3.5,12.4),4.9,.2); rib((5,-3.5,12.4),(-5,3.5,12.4),4.9,.14); rib((-5,-3.5,12.4),(5,3.5,12.4),4.9,.14); lathe([(0,-.25),(.3,-.15),(.35,0),(0,.1)],ST,(0,0,17.2),10)
    bm=bmesh.new(); nx,ny=24,16; V=[[bm.verts.new((x:=-5+10*i/nx,y:=-3.5+7*j/ny,12.55+4.9*max(f(x/5),f(y/3.5)))) for j in range(ny+1)] for i in range(nx+1)]
    for i in range(nx):
        for j in range(ny):
            e=abs(-5+10*(i+.5)/nx)
            if (ruin and e<3.75+.9*n3((i*.4,j*.31,3.),1.,5)) or (not ruin and n3((i*.23,j*.23,3.),1.,5)>.35): continue
            bm.faces.new((V[i][j],V[i][j+1],V[i+1][j+1],V[i+1][j]))
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bm_obj(bm,ST2)
def want(n): return not only or n in only
if want('bay'): bay(False); flush(PK,'bay',3.,32,20)
if want('bayr'): bay(True); flush(PK,'bayr',3.,32,20)
if want('rose'):
    # end wall with rose window: built facing +Y
    def ring(r0,r1,t,c,m,k=48): lathe([(r0,-t/2),(r1,-t/2),(r1,t/2),(r0,t/2),(r0,-t/2)],m,c,k,rot=(math.pi/2,0,0))
    C=(0,0,12.4); n=40; ro=3.9; P=[(ro*math.cos(a),12.4+ro*math.sin(a)) for a in np.linspace(0,2*math.pi,n+1)]; h=n//2
    top=P[:h+1]+[(-5.6,12.4),(-5.6,20),(0,23.5),(5.6,20),(5.6,12.4)]; bot=[(x,z) for x,z in P[h:]]+[(5.6,12.4),(5.6,7),(-5.6,7),(-5.6,12.4)]
    for poly in (top,bot): o=prism(poly,ST2,1.,rot=(math.pi/2,0,0)); o.location=(0,.5,0)
    A=arcpts(3.4,6.2,0); m=len(A)//2; [setattr(prism(p,ST2,1.,rot=(math.pi/2,0,0)),'location',(0,.5,0)) for p in ([(-5.6,0),A[0]]+A[:m+1]+[(A[m][0],7),(-5.6,7)],[(5.6,0),(5.6,7),(A[m][0],7)]+A[m:])]
    [box(4.4,1.,9,(s*7.8,0,4.5),ST2,b=.05) for s in(-1,1)]; [box(1.4,2.2,21,(s*5.6,0,10.5),ST,b=.12) for s in(-1,1)]; [lathe([(1.1,0),(0,4.5)],ST,(s*5.6,0,21),4,a0=0) for s in(-1,1)]
    ring(3.7,4.3,1.4,C,ST); ring(1.05,1.25,.5,C,ST); ring(2.55,2.7,.4,C,ST)
    for i in range(12):
        a=i*math.pi/6; d=(math.cos(a),math.sin(a)); tube([(d[0]*1.2,0,12.4+d[1]*1.2),(d[0]*3.8,0,12.4+d[1]*3.8)],.1,ST,6); b=a+math.pi/12; ring(.42,.54,.3,(math.cos(b)*3.15,0,12.4+math.sin(b)*3.15),ST,14)
    for r in (2.2,2.6): 
        tube([(-r+0,.62,.1)]+[(x,.62,z) for x,z in arcpts(r*2-.9,6.1+(r-2.2)*1.6,0)]+[(r,.62,.1)],.12,ST,5)
    flush(PK,'rose',3.,32,20)
if want('bell'):
    lathe([(0,.0),(.16,-.02),(.30,-.10),(.36,-.25),(.38,-.5),(.42,-.75),(.52,-.98),(.60,-1.08),(.60,-1.12),(.54,-1.12),(.46,-.98),(.36,-.72),(.32,-.3),(.24,-.12),(0,-.08)],BZ,k=40); [lathe([(r,z),(r+.016,z+.012),(r,z+.024)],BZ,k=40) for r,z in((.385,-.45),(.39,-.5),(.545,-1.02),(.365,-.27))]; tube([(-.12,0,0),(-.12,0,.16),(0,0,.24),(.12,0,.16),(.12,0,0)],.035,BZ,6); tube([(0,0,-.1),(0,0,-.95)],.022,DK,6); lathe([(0,-1.12),(.07,-1.09),(.09,-1.02),(.06,-.95),(0,-.92)],DK,k=12); flush(PK,'bell',.6,38,40)
if want('frame'):
    [box(.24,.24,3.0,(s*1.05,0,1.5),WD,b=.03) for s in(-1,1)]; box(2.7,.26,.26,(0,0,3.05),WD,b=.03); [tube([(s*1.05,0,2.2),(s*.45,0,2.95)],.08,WD,4) for s in(-1,1)]; [box(.4,1.5,.2,(s*1.05,0,.1),WD,b=.03) for s in(-1,1)]; [tube([(s*1.05,q*.65,.2),(s*1.05,0,1.2)],.07,WD,4) for s in(-1,1) for q in(-1,1)]; [cyl((s*.13,-.17,3.05),(s*.13,.17,3.05),.05,DK,k=8) for s in(-1,1)]; flush(PK,'frame',1.,38,30)
if want('whale'):
    T=[0,.03,.08,.16,.28,.42,.56,.70,.82,.92,1.]; Wd=[.12,.62,1.0,1.35,1.62,1.62,1.35,.90,.48,.24,.13]; Hu=[.10,.35,.55,.78,1.08,1.25,1.15,.85,.55,.36,.24]; Hd=[.12,.62,1.05,1.45,1.55,1.32,.98,.66,.42,.30,.22]; Zc=[.05,.02,0,0,0,0,.05,.12,.18,.2,.2]; L=15.
    sm=lambda A,t:float(np.interp(t,np.linspace(0,1,81),np.convolve(np.pad(np.interp(np.linspace(0,1,81),T,A),3,'edge'),np.ones(7)/7,'valid')))
    def bod(u,v):
        a=u*2*math.pi; v=v**1.25; w,hu,hd=sm(Wd,v),sm(Hu,v),sm(Hd,v); s,c=math.sin(a),math.cos(a); r=1.
        if c<-.15 and v<.52: r+=.018*math.sin(a*46)*smooth(.52,.40,v)*smooth(.02,.08,v)*smooth(-.15,-.35,c)
        jaw=smooth(.24,.02,v)*(.12 if c>.05 and c<.5 else 0); return (w*s*r*(1-jaw*.4),L*(.42-v),sm(Zc,v)+(hu if c>0 else hd)*c*r)
    grid(bod,72,64,SK,True,True)
    def fin(P,wd,th,m,n=10,k=8):
        P=[Vector(p) for p in P]; bm=bmesh.new(); Rr=[]
        for i in range(n+1):
            t=i/n; s=t*(len(P)-1); j=min(int(s),len(P)-2); p=P[j].lerp(P[j+1],s-j); w=float(np.interp(t,*wd)); h=th*(1-t*.85); Rr.append([bm.verts.new((p.x+0,p.y+w*math.cos(a),p.z+h*math.sin(a))) for a in np.arange(k)*2*math.pi/k])
        for i in range(n):
            for j in range(k): bm.faces.new((Rr[i][j],Rr[i][(j+1)%k],Rr[i+1][(j+1)%k],Rr[i+1][j]))
        bm.faces.new(Rr[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm_obj(bm,m)
    for s in(-1,1): fin([(s*1.2,2.4,-.75),(s*2.6,1.7,-1.25),(s*3.9,.5,-1.6),(s*4.8,-1.0,-1.75)],([0,.2,.6,1],[.55,.62,.45,.08]),.16,SK); fin([(0,-8.3,.2),(s*1.2,-8.7,.22),(s*2.4,-9.2,.25),(s*3.,-9.9,.26)],([0,.25,.6,1],[.45,.62,.42,.05]),.12,SK)
    prism([(-2.8,.0),(-1.7,.42),(-2.2,-.02)],SK,.12,loc=(-.06,0,1.05),rot=SIDE,b=.03); [lathe([(0,-.05),(.09,-.02),(.10,.02),(0,.07)],DK,(s*1.13,4.15,-.18),10,rot=(0,s*math.pi/2,0)) for s in(-1,1)]; flush(PK,'whale',1.2,50,16)
if want('fish'): grid(lambda u,v:(.035*math.sin(u*6.283)*math.sin(math.pi*min(1,v*1.02))**.7,.16*(.5-v),.055*math.cos(u*6.283)*math.sin(math.pi*min(1,v*1.02))**.7),8,7,SK,True,True); prism([(-.07,.0),(-.125,.05),(-.105,0),(-.125,-.05)],SK,.004,loc=(-.002,0,0),rot=SIDE); flush(PK,'fish')
if want('coral'):
    def br(p,d,r,n):
        q=p+d*(.22+.12*rng.random())*(1+n*.12); tube([p,(p+q)/2+Vector(rng.normal(0,.02,3)),q],r,WL,5,taper=lambda t:1-.35*t)
        if n: [br(q,(d+Vector(rng.normal(0,.55,3))).normalized(),r*.68,n-1) for _ in range(2 if n>1 else 3)]
    [br(Vector((0,0,0)),Vector((rng.normal(0,.5),rng.normal(0,.5),1)).normalized(),.07,3) for _ in range(4)]; flush(PK,'coral',.4,50,20)
    for i in range(7): a=i*2.4; r=.1+.09*i; grid(lambda u,v:(r*math.cos(a)+(.05+.27*v**.6)*math.cos(u*6.283)*(1+.1*math.sin(u*31)),r*math.sin(a)+(.05+.27*v**.6)*math.sin(u*6.283)*(1+.1*math.sin(u*31)),.1+.12*i*.5+.16*v**2),14,3,WL,True)
    flush(PK,'plate',.4,50,20)
if want('peak'):
    # storm: a flat-topped spire with a ring of broken standing stones
    def pk(u,v):
        a=u*2*math.pi; n=n3((math.cos(a)*1.3,math.sin(a)*1.3,v*4),1.,2)
        if v<.35: r=2.75*v/.35; return (r*math.cos(a),r*math.sin(a),-.02-.05*max(0,n3((r*math.cos(a),r*math.sin(a),0),1.2,4))*(1 if v>.12 else .3))
        w=(v-.35)/.65; r=2.75+.5*w+4.2*w**1.6*(1+.5*n)+.9*n*smooth(0,.2,w)+.35*n3((math.cos(a)*4,math.sin(a)*4,w*9),1.,6); return (r*math.cos(a),r*math.sin(a),-14*w**1.15-.05)
    grid(pk,72,44,RK,True,True)
    for i in range(9):
        a=(i+.5)*2*math.pi/9; h=[2.4,1.1,2.1,2.7,.7,2.5,1.5,2.6,2.0][i]
        if i in(6,7): pass
        o=box(.55,.42,h,(2.35*math.cos(a),2.35*math.sin(a),h/2-.1),ST2,rot=(rng.normal(0,.05),rng.normal(0,.05),a),b=.05,seg=2); o.modifiers.new('s','SUBSURF').subdivision_type='SIMPLE'
    lathe([(.8,.0),(.86,.02),(.86,.03),(.8,.03)],GD,k=48); lathe([(1.7,.0),(1.74,.015),(1.7,.02)],GD,k=64); [box(.8,.03,.02,(1.28*math.cos(a),1.28*math.sin(a),.005),GD,rot=(0,0,a),b=0) for a in np.arange(8)*math.pi/4]; flush(PK,'peak',1.4,42,28)
if want('isle'):
    for k,(nm,sd) in enumerate((('isleA',1),('isleB',5),('isleC',9))):
        def isl(u,v):
            a=u*2*math.pi; c,s=math.cos(a),math.sin(a); rim=1+.28*n3((c*1.1,s*1.1,sd),1.,sd)+.08*n3((c*4,s*4,sd),1.,sd)
            if v<.5: r=rim*(v/.5)**.8; h=.10*n3((c*r*1.8,s*r*1.8,sd),1.,3)+.05*n3((c*r*5,s*r*5,sd),1.,4); return (r*c,r*s,h*(1-r*r*.6)-.12*smooth(.8,1.,v/.5)**2)
            w=(v-.5)/.5; q=(1-w)**.72*(1+.35*n3((c*2.2,s*2.2,w*3),1.,sd+2)*smooth(0,.25,w)+.12*n3((c*7,s*7,w*7),1.,sd+3)); d=1.5+.35*n3((c*1.4,s*1.4,0),1.,sd+7); return (rim*q*c+.12*w,rim*q*s,-.12-d*w**.85*(1+.25*n3((c*3,s*3,1),1.,sd)))
        grid(isl,48,34,SK,True,True); flush(PK,nm,.7,55,20)
if want('blossom'):
    tube([(0,0,-.2),(.05,.02,.7),(-.08,.05,1.4),(.12,-.04,2.1)],.17,WD,7,taper=lambda t:1-.6*t); [tube([(x*.05,y*.05,z),(x*.6,y*.6,z+.45),(x*1.1,y*1.1,z+.65)],.065,WD,5,taper=lambda t:1-.6*t) for x,y,z in((1,.2,1.2),(-.8,.6,1.4),(.1,-1,1.5),(-.3,.9,1.7))]
    for x,y,z,r in((0,0,2.75,.95),(1.1,.25,2.15,.72),(-.95,.65,2.3,.7),(.15,-1.05,2.35,.7),(-.35,1.05,2.6,.62),(.6,-.4,3.2,.6)):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r)
        for q in bm.verts: q.co*=1+.32*n3(q.co+Vector((x,y,z)),2.6/r,3); q.co.z*=.72
        bm_obj(bm,WL).location=(x,y,z)
    flush(PK,'blossom',1.,60,24)
if want('shrine'):
    box(3.4,3.4,.35,(0,0,.1),ST,b=.05); box(3,3,.12,(0,0,.33),WD,b=.02); [cyl((x,y,.3),(x,y,2.3),.11,RED,k=8) for x in(-1.1,1.1) for y in(-1.1,1.1)]; [box(2.4,.1,.14,(0,s*1.1,2.2),RED,b=.01) for s in(-1,1)]; [box(.1,2.4,.14,(s*1.1,0,2.2),RED,b=.01) for s in(-1,1)]
    def roof(z,w,h): grid(lambda u,v:((lambda s,k:((k if s%2==0 else (1 if s==1 else -1))*w*(1-v)**1.0*(1+.12*abs(k)**3*(1-v)),(((-1 if s==0 else 1) if s%2==0 else k))*w*(1-v)*(1+.12*abs(k)**3*(1-v)),z+h*v**1.7+.22*abs(k)**3*(1-v)**2))(min(3,int(u*4-1e-9)),(lambda q:(q if min(3,int(u*4-1e-9)) in(0,1) else -q))(2*(u*4-min(3,int(u*4-1e-9)))-1))),32,6,TILE)
    roof(2.25,1.95,1.); roof(3.0,1.25,1.05); lathe([(.05,3.9),(.12,4.05),(.04,4.2),(.09,4.3),(0,4.6)],GD,k=10); lathe([(0,.45),(.35,.45),(.3,.6),(.12,.7),(.12,.95),(.3,1.05),(.34,1.15),(0,1.15)],ST2,k=16); flush(PK,'shrine',1.4,35,24)
    lathe([(0,0),(.26,0),(.22,.12),(.1,.2),(.1,1.),(.26,1.1),(.26,1.16),(0,1.16)],ST,k=8); [box(.05,.05,.36,(x,y,1.34),ST,b=0) for x in(-.17,.17) for y in(-.17,.17)]; box(.26,.26,.3,(0,0,1.33),LIT,b=0); lathe([(.42,1.52),(.36,1.58),(.12,1.78),(.1,1.9),(0,1.96)],ST,k=8); flush(PK,'lantern',.5,35,24)
    bm=bmesh.new(); P=[(0,.32,.05),(.04,.05,.02),(-.04,.05,.02),(0,-.05,.10),(.42,-.08,.08),(-.42,-.08,.08),(0,-.36,.12),(0,.42,-.01),(0,.05,-.06)]; vs=[bm.verts.new(p) for p in P]; [bm.faces.new([vs[i] for i in q]) for q in((1,4,3),(2,3,5),(1,3,0),(2,0,3),(0,8,1),(0,2,8),(1,8,3),(2,3,8),(3,6,8),(0,7,8))]; bm_obj(bm,PAP); flush(PK,'crane')
if want('head'):
    # the one who looks in: a hooded figure with a porcelain face and round brass goggles
    def face(u,v):
        a=(u-.5)*math.pi*1.1; b=(v-.5)*math.pi*.98; c=math.cos(b); y=.105*math.cos(a)*c; x=.076*math.sin(a)*c*(1-.12*smooth(0,1,-math.sin(b))); z=.112*math.sin(b)
        nose=math.exp(-((x/.012)**2))*smooth(-.035,-.02,z)*smooth(.035,-.01,z)*.022; brow=math.exp(-((z-.034)/.012)**2)*.006; eye=-sum(math.exp(-(((x-s*.031)/.017)**2+((z-.014)/.014)**2)) for s in(-1,1))*.012; lip=math.exp(-((x/.022)**2+((z+.052)/.007)**2))*.005; return (x,y+nose+brow+eye+lip,z)
    grid(face,36,36,PO,False,True)
    for s in(-1,1): lathe([(.020,0),(.026,0),(.027,.008),(.024,.014),(.020,.012),(.020,0)],GD,(s*.031,.088,.014),20,rot=(-math.pi/2,0,0)); lathe([(0,.008),(.021,.006)],LIT,(s*.031,.088,.014),16,rot=(-math.pi/2,0,0)); tube([(s*.055,.082,.014),(s*.082,.03,.014),(s*.09,-.02,.02)],.006,DK,5)
    tube([(-.006,.103,.018),(.006,.103,.018)],.003,GD,5)
    def hood(u,v):
        a=(u-.5)*2*math.pi*.80+math.pi; b=v; fold=.006*math.sin(u*40+v*5)*smooth(0,.4,v); r=np.interp(b,[0,.15,.4,.6,.75,1.],[.02,.085,.128,.122,.135,.27]); z=np.interp(b,[0,.15,.4,.6,.75,1.],[.165,.150,.06,-.06,-.14,-.27]); return ((r+fold)*math.sin(a)*1.,-.018+(r+fold)*-math.cos(a)*-1*1.0,z+.012*math.sin(a*3)*smooth(.7,1.,v))
    grid(hood,48,22,CL); tube([hood(0,v) for v in np.linspace(.05,1,12)],.007,GD,5); tube([hood(1,v) for v in np.linspace(.05,1,12)],.007,GD,5); flush(PK,'head',.12,45,30)
PK.save('worlds.bin' if not only else '../../build/wtest.bin')
