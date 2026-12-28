"""The round tower workshop: modelled, unwrapped into one atlas, lit twice (moonlight / firelight) and baked with Cycles.
usage: workshop.py [preview|geo|bake]"""
import sys; from lib import *
mode=sys.argv[1] if len(sys.argv)>1 else 'preview'; fresh(); D=math.radians
W={}   # object -> texel weight
def w(o,k): W[o.name]=k; return o
pol=lambda a,r,z=0:(r*math.sin(D(a)),r*math.cos(D(a)),z)        # angle clockwise from straight ahead (+Y)
def face(a): return (0,0,-D(a))
# --- materials
def stone(name,base,dark,su,sv,bumpd,mortar=(.15,.135,.115)):
    q=Nodes(name,.92); g=q.n('ShaderNodeSeparateXYZ'); q.l(q.geo,g.inputs[0]); th=q.math('MULTIPLY',q.math('ARCTAN2',g.outputs[0],g.outputs[1]),3.2); c=q.n('ShaderNodeCombineXYZ')
    wob=q.noise(3,3); q.l(q.math('ADD',th,q.math('MULTIPLY',wob,.12)),c.inputs[0]); q.l(q.math('ADD',g.outputs[2],q.math('MULTIPLY',q.noise(2.3,3),.09)),c.inputs[1])
    b=q.n('ShaderNodeTexBrick'); q.l(c.outputs[0],b.inputs['Vector']); b.inputs['Scale'].default_value=1; b.inputs['Brick Width'].default_value=su; b.inputs['Row Height'].default_value=sv; b.inputs['Mortar Size'].default_value=.009; b.inputs['Mortar Smooth'].default_value=.9; b.inputs['Color1'].default_value=(*base,1); b.inputs['Color2'].default_value=(*dark,1); b.inputs['Mortar'].default_value=(*mortar,1)
    n=q.noise(9,8,.65); col=q.mix(.75,b.outputs['Color'],q.ramp(n,[(.25,.35),(.7,1.)]),'MULTIPLY'); col=q.mix(q.ramp(q.noise(1.3,4),[(.5,0.),(.72,.55)]),col,(.10,.105,.075))
    h=q.math('ADD',q.math('MULTIPLY',b.outputs['Fac'],-1.),q.math('MULTIPLY',n,.7)); q.bump(h,bumpd); return q.color(col)
def wood(name,c1,c2,ax=0,sc=1.,plank=0,rough=.6):
    q=Nodes(name,rough); s=[9*sc]*3; s[ax]=.7*sc; v=q.scale(q.geo,s); g=q.noise(2.2,9,.7,v,1.2); f=q.noise(9,4,.5,v); col=q.mix(q.ramp(g,[(.3,0.),(.68,1.)]),c1,c2); col=q.mix(.5,col,q.ramp(f,[(.3,.45),(.6,1.)]),'MULTIPLY'); h=q.math('ADD',g,q.math('MULTIPLY',f,.5))
    if plank:
        x=q.n('ShaderNodeSeparateXYZ'); q.l(q.geo,x.inputs[0]); th=q.math('ARCTAN2',x.outputs[0],x.outputs[1]); p=q.math('PINGPONG',q.math('MULTIPLY',th,plank),.5); gap=q.ramp(p,[(.0,0.),(.02,1.)]); col=q.mix(1.,col,gap,'MULTIPLY'); h=q.math('ADD',h,q.math('MULTIPLY',gap,2.))
    q.bump(h,.004*1.); return q.color(col)
def metal(name,c,rough=.45,patina=(.08,.13,.10),amt=.5):
    q=Nodes(name,rough); n=q.noise(14,7,.7); col=q.mix(q.ramp(n,[(.45,0.),(.75,amt)]),c,patina); col=q.mix(.5,col,q.ramp(q.noise(60,3),[(.3,.5),(.65,1.)]),'MULTIPLY'); q.bump(n,.0015); return q.color(col)
def plain(name,c,var=.4,sc=20,bd=.002): q=Nodes(name,.85); n=q.noise(sc,6); q.bump(n,bd); return q.color(q.mix(var,c,q.ramp(n,[(.25,.2),(.7,1.)]),'MULTIPLY'))
S=stone('wall',(.30,.27,.235),(.20,.185,.17),.46,.21,.016); FL=Nodes('floor',.8)
vq=FL.voro(2.1,'DISTANCE_TO_EDGE',FL.scale(FL.geo,(1,1,0.))); cl=FL.voro(2.1,'F1',FL.scale(FL.geo,(1,1,0.)),'Color'); nn=FL.noise(8,8,.65); gap=FL.ramp(vq,[(.0,0.),(.045,1.)])
FL.bump(FL.math('ADD',FL.math('MULTIPLY',gap,1.4),FL.math('MULTIPLY',nn,.5)),.012); hsv=FL.n('ShaderNodeRGBToBW'); FL.l(cl,hsv.inputs[0]); FL.color(FL.mix(1.,FL.mix(hsv.outputs[0],(.16,.155,.15),(.30,.265,.22)),FL.mix(1.,FL.ramp(nn,[(.2,.45),(.7,1.)]),FL.ramp(gap,[(0.,.18),(1.,1.)]),'MULTIPLY'),'MULTIPLY'))
OAK=wood('oak',(.23,.115,.045),(.075,.034,.014),0,1.); TOP=wood('top',(.30,.155,.065),(.10,.046,.018),0,1.4,plank=7,rough=.5); OAKZ=wood('oakz',(.17,.085,.036),(.055,.026,.012),2); OAKY=wood('oaky',(.2,.10,.042),(.06,.03,.012),1)
IRON=metal('iron',(.045,.045,.05),.6,(.10,.045,.02),.7); BRASS=metal('brass',(.62,.40,.13),.35,(.10,.17,.12),.45); COP=metal('cop',(.50,.20,.09),.4,(.07,.20,.15),.7)
BRICK=stone('brick',(.36,.13,.07),(.20,.075,.05),.2,.075,.014,(.17,.14,.11)); SOOT=plain('soot',(.025,.022,.02)); COAL=plain('coal',(.02,.02,.022),.6,40); LEATH=plain('leath',(.13,.055,.025)); PAPER=plain('paper',(.62,.52,.36),.35,8,.0005); CLOTH=plain('cloth',(.055,.09,.13),.4,90); RED=plain('red',(.22,.03,.025),.4,70); GREEN=plain('green',(.03,.075,.05),.4,70); ROPE=plain('rope',(.33,.23,.12),.5,120); CLAY=plain('clay',(.33,.17,.10)); WAX=plain('wax',(.75,.66,.48),.15)
# --- shell
R=3.2; wall=lathe([(R,0),(R,2.95),(R+.42,2.95),(R+.42,0),(R,0)],S,k=128); w(wall,.75)
WIN=[-52,0,52]; ww,wh,wz=1.12,1.78,1.02
for a in WIN:
    c=prism(arch(ww,wh,18),S,1.2); c.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,R+.8,wz))@Matrix.Rotation(D(90),4,'X'); cut(wall,c)
    M=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,R+.17,wz))@Matrix.Rotation(D(90),4,'X'); s=len(objs)
    pts=[(x*.97,y*.985,0) for x,y in arch(ww,wh,18)]; w(tube(pts,.024,IRON,6),.6)
    for x in (-ww/6,ww/6): t=math.sqrt(max(0,(ww/2)**2-x*x)); box(.016,wh-ww/2+t,.022,(x,(wh-ww/2+t)/2,0),IRON,b=0)
    for y in (.3,.6,.9,1.2): box(ww,.014,.02,(0,y,0),IRON,b=0)
    xf(objs[s:],M)
    s=len(objs); box(ww+.16,.52,.055,(0,R+.16,wz-.03),S,b=.012,seg=2); # sill
    for i,(x,y) in enumerate(arch(ww+.12,wh+.06,15)[1:-1]):           # voussoirs
        an=math.atan2(y-(wh+.06-(ww+.12)/2),x); box(.15,.07,.125,(x*1.09,R-.015,wz+(wh+.06-(ww+.12)/2)+(y-(wh+.06-(ww+.12)/2))*1.09),S,(0,-an,0),b=.01,seg=2)
    xf(objs[s:],Matrix.Rotation(-D(a),4,'Z'))
w(grid(lambda u,v:pol(u*360,.02+v*(R+.1),0),96,12,FL.m,True),.85)
lathe([(1.02,.0),(1.02,.008),(1.06,.008),(1.06,.0)],BRASS,k=64); lathe([(.66,.0),(.66,.007),(.675,.007),(.675,.0)],BRASS,k=64)       # brass inlay
for i in range(8):
    L=.98 if i%2==0 else .62; o=prism([(0,L),(.055,.1),(0,0.02),(-.055,.1)],BRASS if i%2==0 else IRON,.007); o.rotation_euler=(0,0,-D(45*i))
lathe([(R-.03,0),(R-.03,.16),(R-.005,.18),(R,.18)],S,k=96); lathe([(R+.02,2.86),(R-.09,2.9),(R-.1,3.02),(R+.3,3.02)],OAK,k=96)
# --- dome: iron ribs over timber ring, glass is drawn at runtime
dome=lambda t:(3.12*math.cos(t),3.0+2.15*math.sin(t))
for i in range(12):
    a=i*30+15; w(tube([pol(a,*dome(t)) for t in np.linspace(0,D(82),16)],.034,IRON,6),.4)
for t,rr in ((D(1),.05),(D(28),.02),(D(54),.02),(D(82),.045)): r,z=dome(t); w(tube([pol(x,r,z) for x in np.arange(48)*7.5],rr,IRON,6,True),.4)
cyl((0,0,5.12),(0,0,5.4),.05,COP,.015)
for a in (75,165,255,345): o=w(box(.16,2.98,.2,(0,0,0),OAKY,b=.012),.6); o.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,2.35,2.93)); o.scale=(1,.55,1); o=box(.13,.1,.9,(0,0,0),OAKZ,b=.01); o.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,2.86,2.62))@Matrix.Rotation(D(38),4,'X')
# --- curved bench, player stands at the middle
H=.92; a0,a1=-78,78; prof=[(.60,H-.055),(.60,H-.008),(.608,H),(1.12,H),(1.128,H-.008),(1.128,H-.055),(.60,H-.055)]
w(lathe(prof,TOP,k=72,a0=D(90-a1),a1=D(90-a0)),2.6)
for a in (a0,a1): o=box(.002,.52,.05,(0,0,0),TOP,b=0); o.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,.864,H-.03))
w(lathe([(.68,H-.16),(.68,H-.055),(.70,H-.055),(.70,H-.16),(.68,H-.16)],OAK,k=60,a0=D(90-a1+1),a1=D(90-a0-1)),1.)
w(lathe([(.72,.24),(.72,.27),(1.09,.27),(1.09,.24),(.72,.24)],OAK,k=60,a0=D(90-a1+1),a1=D(90-a0-1)),.8)
for a in np.linspace(a0+3,a1-3,6):
    for r in (.70,1.07): x,y,_=pol(a,r); lathe([(0,0),(.034,0),(.03,.05),(.022,.09),(.034,.2),(.036,.3),(.024,.36),(.034,.55),(.028,.7),(.036,.8),(.036,H-.05),(0,H-.05)],OAKZ,(x,y,0),12)
# globe stands: positions shared with the runtime
ST=[-62,-31,0,31,62]
def stand(a,r,z=H):
    x,y,_=pol(a,r); s=len(objs); w(lathe([(0,0),(.075,0),(.078,.008),(.06,.018),(.02,.028),(.014,.05),(.02,.058),(.014,.066),(.034,.082),(.058,.094),(.064,.104),(.059,.104),(.05,.096),(0,.086)],BRASS,(x,y,z),28),2.2)
    for k in range(3): t=k*2.094+.5; w(tube([(x+math.cos(t)*q,y+math.sin(t)*q,z+h) for q,h in ((.075,.006),(.092,.012),(.1,.004))],.006,BRASS,6),2)
for a in ST: stand(a,.92)
# engraved plates' backing
for a in ST: o=w(box(.15,.045,.012,(0,0,0),BRASS,b=.003),2.4); o.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,.70,H+.012))@Matrix.Rotation(D(28),4,'X')
def at(a,r,z,items,turn=0): xf(items,Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,r,z))@Matrix.Rotation(D(turn),4,'Z'))
def group(fn):
    s=len(objs); fn(); it=objs[s:]; [w(o,1.5) for o in it if o.name not in W]; return it
# bench clutter
def book(l=.2,b=.14,h=.035,m=LEATH): box(l,b,.004,(0,0,.002),m,b=.001); box(l,b,.004,(0,0,h),m,b=.001); box(l-.012,b-.012,h-.004,(-.003,0,h/2),PAPER,b=0); cyl((-l/2+.002,-b/2,h/2),(-l/2+.002,b/2,h/2),h/2,m,k=10)
at(-46,1.0,H,group(lambda:book(.21,.15,.04,LEATH)),12); at(-46,1.0,H+.042,group(lambda:book(.18,.13,.03,GREEN)),-8); at(-46,1.0,H+.074,group(lambda:book(.15,.11,.022,RED)),25)
def openbook():
    for s in (-1,1): grid(lambda u,v:(s*u*.12,(v-.5)*.17,.012+.016*math.sin(min(1,u*1.6)*math.pi)*(1-u*.4)),10,2,PAPER); box(.125,.18,.004,(s*.0625,0,.003),LEATH,b=.001)
at(15.5,.80,H,group(openbook),-10)
def jacks():
    for s in (-1,1): tube([(0,-.12,.012),(s*.014,-.11,.012),(s*.022,-.04,.012),(s*.02,.02,.012),(s*.008,.13,.01)],.0045,IRON,6)
at(-15,.78,H,group(jacks),38)
def shears():
    for s in (-1,1): tube([(s*.02,-.10,.01),(s*.034,-.075,.01),(s*.02,-.05,.01),(0,-.01,.01),(-s*.012,.08,.01)],.004,IRON,6)
at(46,.76,H,group(shears),-55); at(46,1.02,H,group(lambda:lathe([(0,0),(.05,0),(.055,.01),(.055,.11),(.05,.115),(.047,.11),(.047,.02),(0,.02)],CLAY,k=24)))
def brushes():
    for i in range(6): a=i*1.05; tube([(.01*math.cos(a),.01*math.sin(a),.02),(.045*math.cos(a),.045*math.sin(a),.2+.02*(i%3))],.004,[OAKZ,BRASS,IRON][i%3],6)
at(46,1.02,H,group(brushes))
def candle(h=.09): lathe([(0,0),(.05,0),(.054,.012),(.048,.012),(.045,.005),(.02,.006),(.02,.02),(.016,.02),(.0165,h),(.012,h+.004),(0,h+.002)],BRASS,k=20); lathe([(.0168,.012),(.0168,h),(0,h+.003)],WAX,k=16); cyl((0,0,h),(0,0,h+.012),.0012,SOOT,k=5)
for a,r,h in ((-73,.80,.10),(-71,.95,.07),(73,.82,.085)): at(a,r,H,group(lambda:candle(h)))
def scale_bal():
    cyl((0,0,0),(0,0,.012),.05,BRASS,k=24,b=.003); cyl((0,0,.01),(0,0,.2),.005,BRASS,k=8); cyl((-.1,0,.19),(.1,0,.196),.003,BRASS,k=8)
    for s in (-1,1): lathe([(0,.055),(.03,.062),(.036,.072)],BRASS,(s*.1,0,0),20); [cyl((s*.1,0,.19),(s*.1+.034*math.cos(t),.034*math.sin(t),.072),.0007,BRASS,k=4) for t in (0,2.09,4.19)]
at(70,1.03,H,group(scale_bal),20)
# under-bench crates, baskets
for a,m in ((-60,OAK),(-35,OAKY),(30,OAK),(56,OAKY)):
    def crate():
        for z in (.05,.13,.21): [box(.3,.012,.065,(0,s*.12,z),m,b=.002) for s in (-1,1)]; [box(.012,.24,.065,(s*.15,0,z),m,b=.002) for s in (-1,1)]
        box(.29,.23,.012,(0,0,.012),m,b=0); [lathe([(0,0),(.028,0),(.03,.1),(.012,.14),(.013,.18),(0,.18)],[COP,CLAY,GREEN][i%3],(-.09+.06*(i%4),-.05+.1*(i//4),.02),12) for i in range(7)]
    at(a,.9,.27,[w(o,.8) for o in group(crate)],0)
# --- furnace (right, behind)
FA=112; FR=2.25; s=len(objs); prof=[(.0,0),(.78,0),(.78,.25),(.70,.27),(.70,.9),(.66,1.15),(.52,1.42),(.34,1.6),(.24,1.68),(.24,1.75),(0,1.75)]; body=w(lathe(prof,BRICK,k=48),1.5)
hol=lathe([(0,.55),(.50,.55),(.52,.95),(.42,1.25),(.2,1.42),(0,1.44)],SOOT,k=32); mouth=prism(arch(.44,.46,14),SOOT,.9); mouth.matrix_world=Matrix.Translation((0,-.1,.62))@Matrix.Rotation(D(90),4,'X')
objs.remove(hol); objs.remove(mouth)
for c in (hol,mouth): b=body.modifiers.new('c','BOOLEAN'); b.operation='DIFFERENCE'; b.object=c; b.solver='EXACT'; c.hide_render=True
for i,(x,y) in enumerate(arch(.56,.53,13)): an=math.atan2(max(0,y-.25),x); box(.1,.1,.075,(x*1.02,-.68,.6+y),BRICK,(0,-an,0),b=.008)
box(.62,.2,.06,(0,-.76,.58),IRON,b=.008)
for z in (.32,.88,1.13): r=.71 if z<.95 else .675; w(tube([(r*math.cos(t),r*math.sin(t),z) for t in np.arange(48)*math.pi/24 if not(z==.88 and abs(math.atan2(math.sin(t+math.pi/2),math.cos(t+math.pi/2)))<.42)],.014,IRON,5,z!=.88),.6)
cyl((0,0,1.7),(0,0,2.75),.17,IRON,k=24); cyl((0,0,2.7),(0,.75,3.05),.165,IRON,k=24); [cyl((0,0,z),(0,0,z+.03),.185,IRON,k=24) for z in (1.75,2.2,2.6)]
xf([body,hol,mouth]+[o for o in objs[s:] if o is not body],Matrix.Rotation(-D(FA),4,'Z')@Matrix.Translation((0,FR,0)))
coal=lathe([(0,.70),(.3,.66),(.49,.58),(.49,.55),(0,.55)],COAL,pol(FA,FR),24)
# pipes rack, bucket, coal heap
for i in range(6): a=138+i*3.0; b=pol(a,3.02,0); t=pol(a+1.2,3.14,1.45+.05*(i%2)); w(cyl(b,t,.012,IRON if i%2 else BRASS,.009,8),.8)
rk=box(.62,.05,.05,(0,0,0),OAK,b=.006); rk.matrix_world=Matrix.Rotation(-D(146),4,'Z')@Matrix.Translation((0,3.08,1.2))
x,y,_=pol(88,2.6); lathe([(0,0),(.13,0),(.17,.28),(.162,.28),(.125,.012),(0,.012)],OAKZ,(x,y,0),24); [lathe([(.133+z*.14,z),(.139+z*.14,z),(.143+z*.14,z+.02),(.137+z*.14,z+.02)],IRON,(x,y,0),24) for z in (.04,.21)]
for i in range(70):
    a=138+rng.normal(0,7); r=2.35+rng.normal(0,.16); q=max(0,.22-((a-138)/14)**2*.2-abs(r-2.35)*.6); o=w(box(*(.05+rng.random(3)*.06),(*pol(a,r)[:2],.03+q*rng.random()),COAL,tuple(rng.random(3)*3),b=.008),.4)
# --- shelves with room for coloured glass (left, behind)
SH=-108
for z in (.35,.95,1.45,1.95,2.4):
    w(lathe([(2.82,z-.03),(2.82,z),(3.19,z),(3.19,z-.03),(2.82,z-.03)],OAK,k=24,a0=D(90-SH-23),a1=D(90-SH+23)),1.2)
for a in (SH-23,SH,SH+23): o=w(box(.045,.37,2.46,(0,0,0),OAKZ,b=.005),.9); o.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,3.005,1.23))
i=0
for a in np.arange(SH-20,SH-3,1.6): h=.2+.07*rng.random(); o=w(box(.05+.02*rng.random(),.17,h,(0,0,0),[LEATH,GREEN,RED,CLOTH,OAKZ][i%5],b=.004),1.1); o.matrix_world=Matrix.Rotation(-D(a),4,'Z')@Matrix.Translation((0,3.0,.95+h/2))@Matrix.Rotation(rng.normal(0,.03),4,'Y'); i+=1
at(SH+11,3.0,1.45,group(lambda:book(.26,.18,.05,LEATH)),90); at(SH+11,3.0,1.505,group(lambda:book(.22,.16,.04,CLOTH)),80)
# door
s=len(objs); dw,dh=.95,2.05
for i in range(6): x=-dw/2+dw/12+i*dw/6; box(dw/6-.006,.06,dh-.02-(abs(x)/dw*2)**2*.42,(x,R-.03,(dh-.02-(abs(x)/dw*2)**2*.42)/2),OAKZ,b=.005)
for z in (.4,1.45): box(dw*.86,.02,.06,(-.03,R-.07,z),IRON,b=.004); [cyl((x,R-.1,z),(x,R-.07,z),.014,IRON,k=8) for x in np.linspace(-.36,.34,5)]
tube([(.3+.045*math.cos(t),R-.085,1.02+.045*math.sin(t)) for t in np.arange(20)*math.pi/10],.008,IRON,6,True); [box(.14,.1,.16,(x*1.12,R-.02,y*1.03),S,(0,-math.atan2(max(0,y-1.55),x),0),b=.012) for x,y in [(-dw/2,y) for y in np.arange(.08,1.5,.18)]+[(dw/2,y) for y in np.arange(.08,1.5,.18)]+arch(dw,dh,13)[1:-1]]
xf(objs[s:],Matrix.Rotation(D(180),4,'Z'))
# rug, stool, barrel, hanging things, rolled charts
rug=w(lathe([(0,.012),(.4,.013),(.41,.0)],RED,pol(-150,1.75),40),1.); x,y,_=pol(-150,1.75)
lathe([(0,.5),(.17,.5),(.18,.52),(.17,.545),(0,.55)],LEATH,(x,y,0),28); [cyl((x+.13*math.cos(t),y+.13*math.sin(t),.5),(x+.2*math.cos(t),y+.2*math.sin(t),0),.018,OAKZ,k=8) for t in (.4,1.97,3.54,5.11)]
x,y,_=pol(-72,2.75); w(lathe([(0,0),(.22,0),(.27,.3),(.28,.42),(.27,.54),(.22,.84),(0,.84)],OAKZ,(x,y,0),28),1.); [lathe([(r,z),(r+.006,z),(r+.008,z+.035),(r+.002,z+.035)],IRON,(x,y,0),28) for r,z in ((.228,.04),(.262,.2),(.262,.6),(.228,.77))]
for i in range(5): t=i*1.26; cyl((x+.08*math.cos(t),y+.08*math.sin(t),.84),(x+.13*math.cos(t),y+.13*math.sin(t),1.35+.06*i),.022,PAPER,k=10)
for a,z in ((-30,2.5),(30,2.5)): # hanging oil lamps
    x,y,_=pol(a,1.75); w(cyl((x,y,z),(x,y,4.65),.004,IRON,k=5),.3); lathe([(0,-.15),(.05,-.15),(.055,-.11),(.03,-.09),(.035,-.075)],BRASS,(x,y,z),20); lathe([(.11,-.0),(.075,.05),(.02,.075),(.012,.1),(0,.1)],COP,(x,y,z),24)
# --- geometry for runtime: glass panes, dome, furnace glow
PK=Pack(); PK.meta=dict(stands=[list(np.array(pol(a,.92,H+.1))[[0,2,1]]*[1,1,-1]) for a in ST],plates=ST,furnace=[pol(FA,FR-.35)[0],.86,-pol(FA,FR-.35)[1]],furnaceAng=FA,lamps=[[pol(a,1.75)[0],2.42,-pol(a,1.75)[1]] for a in (-30,30)],candles=[[pol(a,r)[0],H+h+.016,-pol(a,r)[1]] for a,r,h in ((-73,.80,.10),(-71,.95,.07),(73,.82,.085))],R=R,bench=H)
# --- join + unwrap
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); parts=[]
for o in objs:
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); me.shade_smooth(); me.set_sharp_from_angle(angle=D(38)); n=bpy.data.objects.new('p',me); n['w']=W.get(o.name,.7); parts.append(n)
for h in list(bpy.data.objects):
    if h.users_collection: bpy.data.objects.remove(h)
objs.clear()
for p in parts: bpy.context.collection.objects.link(p)
def edit(sel):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sel]; bpy.context.view_layer.objects.active=sel[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
print('tris',sum(len(p.data.loops)-2*len(p.data.polygons) for p in parts),'parts',len(parts),flush=True)
if mode!='preview':
    for p in parts:
        me=p.data; [me.uv_layers.remove(u) for u in list(me.uv_layers)]; me.uv_layers.new(name='uv')
    edit(parts); bpy.ops.uv.smart_project(angle_limit=D(62),island_margin=0,area_weight=0,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for p in parts:
        me=p.data; me.calc_loop_triangles(); uv=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); t=np.array([q.loops[:] for q in me.loop_triangles]); a,b,c=uv[t[:,0]],uv[t[:,1]],uv[t[:,2]]; au=np.abs((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0]).sum()/2; ar=sum(q.area for q in me.loop_triangles)
        uv*=math.sqrt(ar/max(au,1e-12))*p['w']*.1; me.uv_layers[0].data.foreach_set('uv',uv.ravel().astype('f4'))
    edit(parts); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.0006,shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); [p.select_set(True) for p in parts]; bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.join(); room=bpy.context.view_layer.objects.active
if mode!='preview':
    me=room.data; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    nl=len(me.loops); vi=np.empty(nl,'i4'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); P=co.reshape(-1,3)[vi]; N=np.empty(nl*3); me.corner_normals.foreach_get('vector',N); N=N.reshape(-1,3); UV=np.empty(nl*2); me.uv_layers[0].data.foreach_get('uv',UV); UV=UV.reshape(-1,2)
    isb=np.array([m.name in('brass','cop','top','oak') for m in me.materials]); mi=np.empty(len(me.polygons),'i4'); me.polygons.foreach_get('material_index',mi); gl=np.repeat(np.array([{'brass':1.,'cop':.8,'iron':.35,'top':.25,'floor':.2}.get(m.name,0.) for m in me.materials])[mi],3)
    key=np.hstack([np.round(P*2e4),np.round(N*60),np.round(UV*16384),gl[:,None]*10]).astype(np.int64); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); C=np.ones((len(ix),4)); C[:,3]=gl[ix]; u=UV[ix].copy(); u[:,1]=1-u[:,1]
    PK.put('room',P[ix],N[ix],u,C,inv.ravel()); PK.save('workshop.bin')
    if mode=='geo': sys.exit()
# --- light
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=4; sc.cycles.caustics_reflective=sc.cycles.caustics_refractive=False
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; bg=wd.node_tree.nodes['Background']
def light(kind,loc,e,c,size=.1,to=None,ang=None):
    l=bpy.data.lights.new('l',kind); l.energy=e; l.color=c; o=bpy.data.objects.new('l',l); o.location=loc; bpy.context.collection.objects.link(o)
    if kind=='AREA': l.size=size
    elif kind=='SUN': l.angle=size
    else: l.shadow_soft_size=size
    if to: o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
fx,fy,_=pol(FA,FR-.30); warm=[light('AREA',(fx,fy,.87),150,(1.,.40,.12),.36,(0,0,.95)),light('POINT',(*pol(FA,FR)[:2],.95),45,(1.,.33,.08),.16)]
warm+=[light('POINT',(*pol(a,1.75)[:2],2.38),11,(1.,.62,.28),.035) for a in (-30,30)]+[light('POINT',(*pol(a,r)[:2],H+h+.03),.9,(1.,.6,.25),.006) for a,r,h in ((-73,.80,.10),(-71,.95,.07),(73,.82,.085))]
cool=[light('SUN',(4,9,8),1.7,(.55,.70,1.),.02,(0,0,.6))]; 
def setl(k):
    for o in warm: o.hide_render=k=='cool'
    for o in cool: o.hide_render=k=='warm'
    bg.inputs[0].default_value=(.20,.36,.75,1); bg.inputs[1].default_value=.0 if k=='warm' else .28
if mode=='preview':
    setl('all'); sc.render.resolution_x=900; sc.render.resolution_y=560; sc.cycles.samples=24; sc.cycles.use_denoising=True; sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=1.2
    for i,(a,p) in enumerate(((0,-6),(112,-8),(-108,-6),(20,48))):
        c=bpy.data.cameras.new('c'); c.lens=17; o=bpy.data.objects.new('c',c); o.location=(-.35*math.sin(D(a)),-.35*math.cos(D(a)),1.6); o.rotation_euler=(D(90+p),0,-D(a)); bpy.context.collection.objects.link(o); sc.camera=o; sc.render.filepath=f'{TMP}/ws{i}.png'; bpy.ops.render.render(write_still=True)
else:
    from PIL import Image; from scipy import ndimage as ndi
    def bake(name,size,spp,filt,k):
        im=bpy.data.images.new(name,size,size,float_buffer=True); im.colorspace_settings.name='Non-Color'
        for m in room.data.materials: t=m.node_tree; n=t.nodes.get('BK') or t.nodes.new('ShaderNodeTexImage'); n.name='BK'; n.image=im; t.nodes.active=n
        setl(k); sc.cycles.samples=spp; sc.cycles.use_denoising=False; sc.cycles.use_adaptive_sampling=False; sc.render.bake.margin=6; bpy.ops.object.select_all(action='DESELECT'); room.select_set(True); bpy.context.view_layer.objects.active=room
        bpy.ops.object.bake(type='DIFFUSE',pass_filter=filt,margin=6); a=np.empty(size*size*4,'f4'); im.pixels.foreach_get(a); np.save(f'{TMP}/{name}.npy',a.reshape(size,size,4)[::-1,:,:3].astype('f2')); print('baked',name,flush=True)
    which=sys.argv[2:] or ['color','cool','warm']
    if 'color' in which: bake('ws_color',4096,6,{'COLOR'},'all')
    if 'warm' in which: bake('ws_warm',2048,300,{'DIRECT','INDIRECT'},'warm')
    if 'cool' in which: bake('ws_cool',2048,200,{'DIRECT','INDIRECT'},'cool')
