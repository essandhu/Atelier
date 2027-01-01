"""Headless Blender build of projectBook.glb against Atelier's contract.
Usage (Blender as a Python module, `pip install bpy`):
  python scripts/blender/build_project_book.py public/scene/models
Then run `node scripts/asset-pipeline/compress-geometry.mjs`.
three.js axes: X spine-length .20, Y thickness .022, Z page-width .16, spine at -Z.
Blender: three(x,y,z) -> blender(x,-z,y). Spine therefore sits at blender +Y."""
import bpy, math, sys
import numpy as np
OUT=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
W,T,D=.20,.022,.16; BOARD=.0026; HINGE=.0045
rng=np.random.default_rng(7)

def image(name,arr,data=False):
    h,w=arr.shape[:2]
    im=bpy.data.images.new(name,w,h,alpha=False)
    if data: im.colorspace_settings.name='Non-Color'
    px=np.ones((h,w,4),np.float32); px[...,:3]=arr if arr.ndim==3 else arr[...,None]
    im.pixels.foreach_set(px.ravel()); im.pack(); return im
def normal(h,s):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*s
    n=np.dstack([-gx,-gy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True); return n*.5+.5
def noise(n,cells,oct=4):
    out=np.zeros((n,n))
    for o in range(oct):
        c=cells*2**o; g=rng.random((c,c)); xs=np.arange(n)*c/n; i=xs.astype(int); f=xs-i; f=f*f*(3-2*f); j=(i+1)%c
        a=g[np.ix_(i,i)]*(1-f)[None]+g[np.ix_(i,j)]*f[None]; b=g[np.ix_(j,i)]*(1-f)[None]+g[np.ix_(j,j)]*f[None]
        out+=(a*(1-f)[:,None]+b*f[:,None])/2**o
    return (out-out.min())/(out.max()-out.min())
N=1024
# --- book cloth: plain weave, u = spine length. Foil frame stamped on cover UV rect.
k=150; yy,xx=np.mgrid[0:N,0:N]/N
a=np.sin(xx*k*2*np.pi); b=np.sin(yy*k*.8*2*np.pi)
weave=np.maximum(np.abs(a)*(np.sign(a*b)>0),np.abs(b)*(np.sign(a*b)<=0)); n1=noise(N,6); n2=noise(N,90,2)
height=weave*.5+n2*.35
ux,uy=xx,yy
def frame(m,t): 
    asp=D/W; dx=np.minimum(ux,1-ux); dy=np.minimum(uy,1-uy)*asp; d=np.minimum(dx,dy); return (np.abs(d-m)<t)
foil=frame(.055,.0028)|frame(.068,.0010)
r=np.hypot((ux-.5),(uy-.5)*D/W)
foil|=(np.abs(r-.085)<.002)|(np.abs(r-.075)<.0008)
th=np.arctan2((uy-.5)*D/W,ux-.5); foil|=(r<.066)&(r>.018)&(np.abs(np.sin(th*6))<.045/np.maximum(r,.02)*.06*6)
foil=foil.astype(float); f=(foil+np.roll(foil,1,0)+np.roll(foil,1,1)+np.roll(foil,-1,0)+np.roll(foil,-1,1))/5
cloth=np.array([.045,.105,.095])
alb=cloth*(.72+.45*weave[...,None]*.5+.35*n1[...,None]); gold=np.array([.83,.60,.26])
edge=np.clip(1-np.minimum(np.minimum(ux,1-ux),np.minimum(uy,1-uy)*D/W)/.012,0,1)*(.3+.7*n2)
alb=alb*(1+edge[...,None]*.9); alb=alb*(1-f[...,None])+gold*f[...,None]*(.85+.2*n2[...,None])
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
orm=np.dstack([np.ones((N,N)),(.86-.1*weave)*(1-f)+.30*f+.08*n2*f,f*.95])
h2=height*(1-f*.8)-f*1.1
I_alb=image('book_albedo',srgb(np.clip(alb,0,1))); I_nrm=image('book_normal',normal(h2,1.1),True); I_orm=image('book_orm',orm,True)
# --- page block edge: fine striations
M=512; st=rng.random(M)[:,None]*np.ones((1,M)); st=(st*.7+.3*rng.random((M,M)))
pag=np.array([.80,.72,.56])*(.78+.26*st[...,None]); P_alb=image('pages_albedo',srgb(pag)); P_nrm=image('pages_normal',normal(st,1.4),True)

def mat(name,alb,nrm=None,orm=None,rough=.9):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED')
    def tex(i): n=t.nodes.new('ShaderNodeTexImage'); n.image=i; return n
    if isinstance(alb,tuple): p.inputs['Base Color'].default_value=(*alb,1)
    else: t.links.new(tex(alb).outputs[0],p.inputs['Base Color'])
    p.inputs['Roughness'].default_value=rough
    if nrm: q=t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex(nrm).outputs[0],q.inputs['Color']); t.links.new(q.outputs[0],p.inputs['Normal'])
    if orm:
        s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(orm).outputs[0],s.inputs[0]); t.links.new(s.outputs['Green'],p.inputs['Roughness']); t.links.new(s.outputs['Blue'],p.inputs['Metallic'])
    m.use_backface_culling=False; return m
M_cloth=mat('bookCloth',I_alb,I_nrm,I_orm); M_pages=mat('pageEdge',P_alb,P_nrm); M_paper=mat('paper',(.80,.73,.58),rough=.95)

# --- armature is the root node
arm=bpy.data.armatures.new('projectBook'); rig=bpy.data.objects.new('projectBook',arm); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='EDIT')
sy=D/2-.002; top=T/2-BOARD/2
def bone(n,h,t,par=None):
    e=arm.edit_bones.new(n); e.head=h; e.tail=t; e.roll=0
    if par: e.parent=arm.edit_bones[par]
bone('b_base',(0,0,-T/2),(0,-.03,-T/2))
bone('b_spine',(0,sy,-T/2+BOARD/2),(0,sy,top),'b_base')
bone('b_cover',(0,sy,top),(0,sy-.05,top),'b_spine')
LZ=T/2-BOARD-.0002; L=(D-.014)/5
for i in range(5): bone(f'b_leaf{i}',(0,sy-.004-L*i,LZ),(0,sy-.004-L*(i+1),LZ),f'b_leaf{i-1}' if i else 'b_base')
bpy.ops.object.mode_set(mode='OBJECT')

def finish(o,m,weights,bevel=0):
    o.data.materials.append(m)
    if bevel:
        x=o.modifiers.new('b','BEVEL'); x.width=bevel; x.segments=3; x.limit_method='ANGLE'
        bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier='b'); o.select_set(False)
    for poly in o.data.polygons: poly.use_smooth=True
    o.data.set_sharp_from_angle(angle=math.radians(40))
    for v in o.data.vertices:
        for n,w in weights(v.co):
            if w>0: (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([v.index],w,'REPLACE')
    o.parent=rig; z=o.modifiers.new('a','ARMATURE'); z.object=rig; return o
def mesh(name,v,f):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def box(name,x0,x1,y0,y1,z0,z1,ny=1,curve=0):
    V=[];F=[]
    for s in range(ny+1):
        y=y0+(y1-y0)*s/ny; V+=[(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)]
    for s in range(ny):
        a=4*s; b=a+4; F+=[(a,a+1,b+1,b),(a+1,a+2,b+2,b+1),(a+2,a+3,b+3,b+2),(a+3,a,b,b+3)]
    F+=[(3,2,1,0),(4*ny,4*ny+1,4*ny+2,4*ny+3)]; return mesh(name,V,F)
def planar(o,sx,sy_,axis='z'):
    uv=o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops:
        c=o.data.vertices[l.vertex_index].co; uv.data[l.index].uv=((c.x+sx/2)/sx,(c.y+sy_/2)/sy_ if axis=='z' else (c.z+T/2)/T)
back=box('projectBook:back',-W/2,W/2,-D/2,sy-HINGE,-T/2,-T/2+BOARD)
cover=box('projectBook:cover',-W/2,W/2,-D/2,sy-HINGE,T/2-BOARD,T/2)
# spine: rounded cloth shell incl. both hinge grooves
V=[];F=[];prof=[];n=14
prof.append((sy-HINGE-.003,-T/2+.0004)); prof.append((sy-HINGE*.5,-T/2+.0011))
for i in range(n+1):
    t=-math.pi/2+math.pi*i/n; prof.append((sy-.0012+math.cos(t)*.0032,math.sin(t)*(T/2-.0002)))
prof.append((sy-HINGE*.5,T/2-.0011)); prof.append((sy-HINGE-.003,T/2-.0004))
inner=[(y-.0011 if abs(z)<T/2-.002 else y, z*(1-.0012/(T/2))) for y,z in prof]; ring=prof+inner[::-1]; R=len(ring); XS=10
for s in range(XS+1):
    for y,z in ring: V.append((-W/2+W*s/XS,y,z))
for s in range(XS):
    for i in range(R): j=(i+1)%R; F.append((s*R+i,s*R+j,(s+1)*R+j,(s+1)*R+i))
F+=[tuple(range(R))[::-1],tuple(XS*R+i for i in range(R))]
spine=mesh('projectBook:spine',V,F)
# page block with concave fore-edge + rounded back
V=[];F=[];ins=.0045;z0,z1=-T/2+BOARD+.0001,T/2-BOARD-.0004;Zs=10;Ys=6;hw=W/2-ins
for zi in range(Zs+1):
    q=zi/Zs*2-1; z=z0+(z1-z0)*zi/Zs; yf=-D/2+ins-.0018*(q*q-1)*-1*-1; yb=sy-.0035+.0018*(1-q*q)
    yf=-D/2+ins+.0016*(1-q*q)
    for x,y in [(-hw,yf),(hw,yf),(hw,yb),(-hw,yb)]: V.append((x,y,z))
for zi in range(Zs):
    a=4*zi
    for i in range(4): j=(i+1)%4; F.append((a+i,a+j,a+4+j,a+4+i))
F+=[(3,2,1,0),tuple(4*Zs+i for i in range(4))]
pages=mesh('projectBook:pages',V,F)
uv=pages.data.uv_layers.new(name='UVMap')
for p in pages.data.polygons:
    for li in p.loop_indices:
        c=pages.data.vertices[pages.data.loops[li].vertex_index].co
        uv.data[li].uv=(c.x*6 if abs(p.normal.y)>.5 else c.y*6,(c.z+T/2)/T) if abs(p.normal.z)<.7 else (c.x*.5,.5+c.y*.01)
# reading surface + a free leaf that curls open behind the cover
def sheet(name,z,segs=20):
    V=[];F=[]; y0,y1=sy-.004,-D/2+ins+.0006
    for s in range(segs+1): y=y0+(y1-y0)*s/segs; V+=[(-hw,y,z),(hw,y,z)]
    for s in range(segs): a=2*s; F.append((a,a+2,a+3,a+1))
    return mesh(name,V,F)
page=sheet('projectBook:page',T/2-BOARD-.0003,1); leaf=sheet('leaf',LZ)
for o in (back,cover,spine,page,leaf): planar(o,W,D)
b1=lambda n:(lambda c:[(n,1)])
finish(back,M_cloth,b1('b_base'),.0007); finish(cover,M_cloth,b1('b_cover'),.0007)
def sw(c):
    t=(c.z+T/2)/T; 
    if c.y<sy-HINGE*.6: return [('b_cover' if c.z>0 else 'b_base',1)]
    return [('b_base',max(0,1-2*t)),('b_spine',1-abs(2*t-1)),('b_cover',max(0,2*t-1)*.6),('b_spine' if t<.5 else 'b_base',0)]
finish(spine,M_cloth,sw); finish(pages,M_pages,b1('b_base')); finish(page,M_paper,b1('b_base'))
def lw(c):
    u=(sy-.004-c.y)/L-.5; i=int(np.clip(math.floor(u),0,4)); f=min(max(u-i,0),1); j=min(i+1,4)
    return [(f'b_leaf{i}',1)] if i==j else [(f'b_leaf{i}',1-f),(f'b_leaf{j}',f)]
finish(leaf,M_paper,lw)
# --- clips
bpy.context.scene.render.fps=30; rig.animation_data_create()
ease=lambda t:t*t*t*(t*(6*t-15)+10)
def clip(name,fn,frames):
    act=bpy.data.actions.new(name); rig.animation_data.action=act
    for fr in range(0,frames+1,2):
        for b,ang in fn(fr/frames).items():
            pb=rig.pose.bones[b]; pb.rotation_mode='QUATERNION'
            from mathutils import Quaternion
            pb.rotation_quaternion=Quaternion((1,0,0),ang); pb.keyframe_insert('rotation_quaternion',frame=fr)
    act.use_fake_user=True
    tr=rig.animation_data.nla_tracks.new(); tr.name=name; s=tr.strips.new(name,0,act); s.name=name; rig.animation_data.action=None
SGN=1
def pose(c,l):
    A=math.radians(172)*ease(c); d={'b_spine':SGN*-math.radians(0),'b_cover':SGN*A}
    lt=ease(l); base=math.radians(160)*lt; curl=math.sin(math.pi*lt)*.34
    d['b_leaf0']=SGN*(base+2*curl*.3); 
    for i in range(1,5): d[f'b_leaf{i}']=-SGN*curl*(.55 if i<3 else .3)
    return d
clip('open',lambda t:pose(min(1,t/.82),min(1,max(0,(t-.22)/.78))),36)
clip('close',lambda t:pose(1-min(1,max(0,(t-.18)/.82)),1-min(1,t/.78)),30)
for pb in rig.pose.bones: pb.rotation_quaternion=(1,0,0,0)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT+'/projectBook.glb',export_format='GLB',export_animation_mode='NLA_TRACKS',export_yup=True,export_image_format='JPEG',export_jpeg_quality=88)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/projectBook.blend')
