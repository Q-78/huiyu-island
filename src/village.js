// 洄屿微缩模型。全部由顶点和实体部件组成，绘制不依赖旧地图或人物头像。
function buildVillage(scene){
 'use strict'
 const T=THREE,{ground,edge,seed:R,mix,plots,edges,pathDist}=Land
 const tau=2*Math.PI,vec=(...p)=>new T.Vector3(...p),color=new T.Color()
 const stone=['#748285','#a19c87','#898f85','#b9b79d','#627e83'],bark='#74492e',beam='#743d25',red='#b13d24',paper='#ffebba',brass='#eca646'
 const pick=(list,i,j=0)=>list[Math.floor(R(i,j)*list.length)]
 const boxG=new T.BoxGeometry(),ballG=new T.IcosahedronGeometry(1,0),smoothG=new T.IcosahedronGeometry(1,1),geos={}
 function tube(top,n){
  const key=top+'-'+n
  return geos[key]??=new T.CylinderGeometry(top,1,1,n)
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const parts=[],lights=[],buildings={},boats=[],trees=[],lamps=[]
 let batch=parts,base=new T.Matrix4(),mat4=new T.Matrix4(),rot=new T.Quaternion()
 const xyz=new T.Vector3(),unit=vec(0,1,0)
 function group(x,y,z,angle,fn){
  const saved=base
  base=saved.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z))
  fn();base=saved
 }
 function stamp(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
  rot.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
  mat4.compose(xyz.set(x,y,z),rot,vec(w,h,d)).premultiply(base)
  batch.push([g,mat4.clone(),c])
 }
 function box(x,y,z,w,h,d,c,rx,ry,rz){stamp(boxG,x,y,z,w,h,d,c,rx,ry,rz)}
 function bush(x,y,z,w,h,d,c,j=0){stamp(j===2?smoothG:ballG,x,y,z,w,h,d,c,.08,x*.19,.05)}
 function cylinder(x,y,z,r,h,c,top=1,n=10){stamp(tube(top,n),x,y,z,r,h,r,c)}
 function pole(a,b,r,c,top=1,n=6){
  const dir=vec(...b).sub(vec(...a)),h=dir.length()
  rot.setFromUnitVectors(unit,dir.normalize())
  mat4.compose(vec(...a).lerp(vec(...b),.5),rot,vec(r,h,r)).premultiply(base)
  batch.push([tube(top,n),mat4.clone(),c])
 }
 function shine(fn){const saved=batch;batch=lights;fn();batch=saved}
 function facet(points,c){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  g.computeVertexNormals()
  batch.push([g,base.clone(),c])
 }
 function merge(items,material=mat,owner=scene){
  let n=0,m=0
  for(const [g] of items){const k=g.attributes.position.count;n+=k;m+=g.index?.count||k}
  const positions=new Float32Array(n*3),normals=new Float32Array(n*3),colors=new Float32Array(n*3),index=n>65535?new Uint32Array(m):new Uint16Array(m)
  const v=vec(0,0,0),nm=new T.Matrix3()
  let start=0,offset=0
  for(const [g,transform,c] of items){
   const {position,normal}=g.attributes
   nm.getNormalMatrix(transform);color.set(c)
   for(let i=0;i<position.count;i++){
    const j=(start+i)*3
    v.fromBufferAttribute(position,i).applyMatrix4(transform).toArray(positions,j)
    v.fromBufferAttribute(normal,i).applyNormalMatrix(nm).toArray(normals,j)
    color.toArray(colors,j)
   }
   if(g.index)for(let i=0;i<g.index.count;i++)index[offset++]=start+g.index.array[i]
   else for(let i=0;i<position.count;i++)index[offset++]=start+i
   start+=position.count
  }
  const g=new T.BufferGeometry()
  for(const [k,array] of Object.entries({position:positions,normal:normals,color:colors}))g.setAttribute(k,new T.BufferAttribute(array,3))
  g.setIndex(new T.BufferAttribute(index,1))
  const mesh=new T.Mesh(g,material)
  mesh.castShadow=mesh.receiveShadow=material===mat
  owner.add(mesh);items.length=0;return mesh
 }
 // 三角地形网格。岸线根据地势进入水下，潮位变化时露出不同面积的沙滩。
 const positions=[],palette=[],indices=[],dx=7,nx=222,nz=136
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const k=j*(nx+1)+i,x=i*dx-19+(R(k,43)-.5)*3,z=j*dx-52+(R(k,42)-.5)*3
  const e=edge(x,z),y=ground(x,z)
  positions.push(x,y,z)
  const sand=e<18+4*Math.sin(x/33),dry=Math.sin(x*.04)+Math.cos(z*.06)+Math.sin(x*.026+z*.024)
  color.set(sand?(e<0?'#8ed3b8':'#ffde9e'):dry>.85?'#a7bf52':dry<-.75?'#619c58':'#87b95a')
  if(!sand&&e<43&&y>13)color.lerp(new T.Color('#b3996b'),.36)
  color.multiplyScalar(.91+R(k,3)*.14);palette.push(color.r,color.g,color.b)
  if(j&&i)indices.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1)
 }
 const groundGeo=new T.BufferGeometry()
 groundGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 groundGeo.setAttribute('color',new T.Float32BufferAttribute(palette,3))
 groundGeo.setIndex(indices);groundGeo.computeVertexNormals()
 const terrain=new T.Mesh(groundGeo,mat)
 terrain.receiveShadow=true;scene.add(terrain)
 // 道路沿高程铺面，外沿是暗一层的夯土。
 function road([x,z],[u,v],width,tint,high){
  const angle=Math.atan2(v-z,u-x),wx=-Math.sin(angle)*width,wz=Math.cos(angle)*width,steps=Math.ceil(Math.hypot(u-x,v-z)/4)
  let prev,p=[],q=[]
  for(let i=0;i<=steps;i++){
   const t=i/steps,a=mix(x,u,t),b=mix(z,v,t)
   p=[a+wx,ground(a+wx,b+wz)+high,b+wz];q=[a-wx,ground(a-wx,b-wz)+high,b-wz]
   if(prev)prev.faces.push(prev.p,p,q,prev.p,q,prev.q)
   prev={p,q,faces:prev?.faces||[]}
  }
  facet(prev.faces,tint)
 }
 for(const [a,b] of edges){
  road(a,b,6.7,'#b18c58',.85)
  road(a,b,5.6,'#edd095',1.25)
  cylinder(a[0],ground(...a)+.92,a[1],6.2,.8,'#ebca8c',1,10)
  const count=Math.floor(Math.hypot(a[0]-b[0],a[1]-b[1])/5)
  for(let i=1;i<count;i++){
   const k=Math.round(a[0]*21+b[1])+i
   const x=mix(a[0],b[0],i/count)+R(k,9)*5-2.5,z=mix(a[1],b[1],i/count)+R(k,10)*5-2.5
   bush(x,ground(x,z)+1.26,z,1+R(k,12)*1.7,.3,1+R(k,14),'#d6b77d')
  }
 }
 const forest=[]
 batch=forest
 function tree(x,z,h,i){
  const y=ground(x,z),pine=R(i,61)<.38
  trees.push({x,z,y,h,r:h*(pine?.27:.38),first:forest.length})
  cylinder(x,y+h*.23-2,z,h*.064,h*.52+4,bark,.73,6)
  if(pine){
   const greens=['#165d51','#247854','#368855','#4c985a']
   for(let j=0;j<3;j++)cylinder(x,y+h*(.46+.19*j),z,h*(.31-j*.06),h*.51,greens[j+(i%2)],.02,7)
  }else{
   const t=pick(['#518e35','#8caa3a','#377e46','#208058','#599e49','#358e56','#95b541','#cd8334'],i,91)
   bush(x,y+.58*h,z,h*.36,h*.33,h*.38,'#256c4f')
   bush(x+h*.055,y+.75*h,z-h*.06,h*.38,h*.36,h*.38,t)
   bush(x-h*.2,y+.62*h,z+h*.11,h*.28,h*.25,h*.26,t)
  }
 }
 const homes=Object.values(plots)
 for(let i=0;i<3100;i++){
  const x=R(i,1)*1500,z=R(i,2)*840,e=edge(x,z)
  if(e<21||Math.hypot((x-1098)/129,(z-208)/91)<1||x<306&&z>375&&z<610)continue
  if(homes.some(([a,b])=>Math.hypot(a-x,b-z-15)<48)||pathDist(x,z)<17)continue
  if(e>76&&z>200&&x<1190&&R(i,63)<.58)continue
  tree(x,z,15+R(i,81)*33,i)
 }
 // 树木保持静态合批。镜头切入树冠或树挡在镜头与主体之间时，只隐藏对应的三角形。
 let offset=0
 for(let j=0;j<trees.length;j++){
  const tree=trees[j],stop=trees[j+1]?.first??forest.length
  tree.start=offset
  for(let i=tree.first;i<stop;i++){
   const g=forest[i][0]
   offset+=g.index?.count??g.attributes.position.count
  }
  tree.end=offset;tree.hidden=false
 }
 const forestIndex=merge(forest).geometry.index
 const original=forestIndex.array.slice()
 function sight(eye,target){
  const dx=target?target.x-eye.x:0,dz=target?target.z-eye.z:0
  const len=Math.max(1,dx*dx+dz*dz)
  let changed=false
  for(const tree of trees){
   const u=tree.x-eye.x,v=tree.z-eye.z
   const t=Math.min(1,Math.max(0,(u*dx+v*dz)/len))
   const y=target?mix(eye.y,target.y,t):eye.y
   const r=tree.r+(target?5:1)+(tree.hidden?1:0)
   const hide=y<tree.y+tree.h*1.2&&y>tree.y-7&&(u-t*dx)**2+(v-t*dz)**2<r*r
   if(hide===tree.hidden)continue
   tree.hidden=hide;changed=true
   if(hide)forestIndex.array.fill(0,tree.start,tree.end)
   else forestIndex.array.set(original.subarray(tree.start,tree.end),tree.start)
  }
  if(changed)forestIndex.needsUpdate=true
 }
 batch=parts
 for(let i=0;i<850;i++){
  const a=R(i,6)*tau
  let u=760,v=427
  for(let k=0;k<11;k++){
   const d=edge(u,v)*.55
   u+=Math.cos(a)*d;v+=Math.sin(a)*d
  }
  const off=(R(i,5)-.34)*64
  u+=Math.cos(a)*off;v+=Math.sin(a)*off
  if(u>565&&u<940&&v>590||Math.sin(a*8)>.39&&off<0)continue
  const r=(3+R(i,70)*13)*(off>27?.72:1)
  bush(u,Math.max(-5,ground(u,v)-2),v,r*1.25,r*(.46+R(i,8)),r,pick(stone,i))
 }
 for(let i=0;i<1200;i++){
  const x=R(i,6)*1510,z=R(i,9)*820
  if(edge(x,z)<24||pathDist(x,z)<9||homes.some(([a,b])=>Math.hypot(a-x,b-z)<29))continue
  if(Math.hypot((x-1094)/114,(z-206)/70)<1)continue
  const r=1+R(i,5)*4
  bush(x,ground(x,z),z,r*1.3,r*.93,r,pick(['#b3bf42','#6b9b39','#6b9b39','#438c47','#e2ae43'],i,5))
 }
 // 瓦屋分出墙身、窗格、梁架、双坡瓦片、屋脊和门灯。靠近室内人物可以揭开屋顶。
 const roofs=['#374c60','#486476','#364857','#864734','#4a5962','#9a5338']
 function roof(x,y,z,w,d,c){
  const slope=.44,rise=d*.5*Math.tan(slope)
  for(const s of [-1,1]){
   box(x,y+rise*.5,z+s*d*.25,w,2.7,d*.57,c,s*slope)
   box(x,y-.6,z+s*d*.5,w+1,2.6,1.6,'#273844')
   for(let i=-w/2+1;i<=w/2;i+=3.3)pole([x+i,y+rise+1.6,z],[x+i,y+1.4,z+s*d*.5],.47,c,1,5)
  }
  box(x,y+rise+1,z,w+2,3.3,3,'#293b48')
  for(const s of [-1,1]){
   pole([x+s*(w*.5-4),y+rise+1,z],[x+s*(w*.5+3),y+rise+3.5,z],1.6,'#354454')
   const u=x+s*(w*.5-5)
   facet([[u,y,z-d*.48],[u,y+rise,z],[u,y,z+d*.48]],paper)
  }
 }
 function lantern(x,y,z){
  cylinder(x,y,z,1.8,4.6,red,1,8)
  shine(()=>cylinder(x,y,z,1.91,3.1,'#ff9443',1,8))
  box(x,y-3.6,z,.52,2,.5,red)
 }
 function building(id,i,scale=1){
  const [x,z]=plots[id],y=ground(x,z-17),w=(36+R(i,2)*6)*scale,d=27,h=18
  const c=pick(roofs,i,3),angle=(R(i,11)-.5)*.33
  const body=[],cover=[]
  batch=body
  group(x,y,z-19,angle,()=>{
   box(0,-4,0,w+5,10,d+5,'#928b76')
   box(0,1.3,0,w+3,1.4,d+3,'#b9a181')
   box(0,2.3,0,w-2,.6,d-2,'#b57b47')
   box(0,10,-d/2,w,h,1.5,paper)
   box(0,10,d/2,w,h,1.5,paper)
   for(const sign of [-1,1]){
    box(sign*w/2,10,0,1.7,h,d,paper)
    for(const a of [-1,1])box(sign*w/2,10,a*d/2,2.3,h+1,2.3,beam)
    for(const side of [-1,1]){
     const u=sign*w*.312,v=side*(d/2+1)
     box(u,11,v,9.4,9.4,1,beam)
     shine(()=>box(u,11,v+side*.6,7.7,7.6,.38,'#ffcb70'))
     for(const f of [-1,1])box(u+f*1.48,11,v+side*.9,.62,8,.5,beam)
     box(u,12,v+side*.9,8.5,.62,.5,beam)
    }
    box(sign*(w*.5+1),10,0,.6,8,10,beam)
    box(sign*(w*.5+1.4),10,0,.35,6,8,'#b97b48')
   }
   box(0,8.4,d/2+1.5,8.5,14,1.3,beam)
   box(0,8.3,d/2+2.27,.6,13,.4,'#bd7c3f')
   box(0,16.4,d/2+2.3,11,2,.5,red)
   for(const sign of [-1,1])lantern(sign*6.9,14,d*.5+2.7)
   box(0,1.2,d/2+3,12,1.5,4,stone[3])
   for(const sign of [-1,1])box(0,18,sign*(d*.5+1),w+3,2.6,2,beam)
   if(id.startsWith('h')){
    box(0,6,-11.7,19,7,3.5,bark)
    box(0,9.6,-11.7,20,1,3.7,'#c68855')
    for(let k=-2;k<=2;k++)box(k*3.6,7,-9.82,3,1.8,.4,'#ad7148')
    cylinder(-5,11.7,-11.5,1.65,3.1,'#489690',.6)
    shine(()=>cylinder(4,11.3,-11.5,1.3,2.4,'#ffcd78',.77))
   }
   batch=cover
   roof(0,19,0,w+9,d+9,c)
   if(id==='school'||id==='tea'){
    box(0,33,0,w*.59,10,d*.55,paper)
    for(let k=-2;k<=2;k++)box(k*6.1,33,8.1,4.8,6,.7,beam)
    roof(0,38,0,w*.78,d*.78,c)
   }
  })
  // 晾衣杆、柴垛、花盆和木篱给每户留下不同的生活痕迹。
  if(id.startsWith('h')){
   batch=parts
   group(x,y,z-19,angle,()=>{
    for(const side of [-1,1]){
     if(R(i,13+side)>.33)for(let j=0;j<4;j++){
      const u=side*(w*.5+6),v=-12+j*8
      box(u,3,v,1.45,9,1.45,bark)
      if(j!==3)for(const a of [2,5])box(u,a,v+4,1.3,1.16,8,'#aa6937')
     }
    }
    for(let n=0;n<3;n++){
     const u=-w*.4+4*n
     cylinder(u,3,17,1.69,3,'#c36a44',1.22,7)
     bush(u,5.4,17,2.35,2.52,2.15,n%2?'#50994d':'#79a53d')
     bush(u,7.3,17,1.6,1.22,1.55,n%2?'#ffb55c':'#db5e57')
    }
    if(i%3===1){
     for(const u of [-11,11])cylinder(u,6,-19,.6,15,bark)
     box(0,13,-19,23,.5,.5,beam)
     for(let j=0;j<3;j++)box(j*6-6,9.3,-19,5,7.5,.5,['#f7d281','#5993a6','#cc683f'][j])
    }else for(let j=0;j<5;j++)pole([w*.44,3+j%2*2,17+j%3*1.5],[w*.44-7,3+j%2*2,17+j%3*1.5],1.1,'#996036')
   })
  }
  const home=merge(body),lid=merge(cover)
  home.userData.site=lid.userData.site=id
  buildings[id]={home,lid}
  batch=parts
 }
 let k=0
 for(const id of Object.keys(plots))if(id.startsWith('h')||['school','tea','craft','clinic'].includes(id))building(id,k++,id.startsWith('h')?1:1.45)
 const at=(id,fn)=>{const [x,z]=plots[id];group(x,ground(x,z),z,0,fn)}
 // 榕树与议事石埕
 at('old',()=>{
  cylinder(0,.3,0,52,2,'#d1ad77',1,32)
  cylinder(0,1,0,46,1.2,'#eac991',1,32)
  cylinder(0,3,-24,23,5,'#907c58',1,18)
  cylinder(0,24,-24,10.5,42,bark,.57,10)
  for(let i=0;i<14;i++){
   const a=i*2.4,u=Math.cos(a),v=Math.sin(a)
   pole([0,20,-24],[u*31,44+i%5*4,-24+v*31],4.4,bark,.34)
   pole([0,19,-24],[u*19,4,-24+v*19],5,bark,.5)
   pole([u*25,42,-24+v*25],[u*25,14+R(i,88)*18,-24+v*25],.64,bark)
   bush(u*31,49+i%4*5,-24+v*29,26,19,24,pick(['#488939','#5f9c35','#87ad38','#397444'],i),2)
  }
  bush(0,67,-24,38,23,32,'#78a938',2)
  for(const i of [-1,1]){
   box(i*29,4,6,16,2,6,bark)
   for(const d of [-5,5])box(i*29+d,2,6,2,4,4,beam)
  }
 })
 // 东岬灯塔与望星台
 at('light',()=>{
  cylinder(0,2,-23,25,8,stone[2],.92,16)
  cylinder(0,40,-23,16,70,paper,.61,16)
  cylinder(0,54,-23,11.9,10,red,.92,16)
  cylinder(0,75,-23,15,4,'#424e50',1,16)
  for(let j=0;j<12;j++){
   const a=j*tau/12
   cylinder(Math.cos(a)*13,79,-23+Math.sin(a)*13,.52,7,beam)
   if(j%2===0)cylinder(Math.cos(a)*8,85,-23+Math.sin(a)*8,.9,17,beam)
  }
  cylinder(0,82,-23,13.4,.9,beam,1,12)
  shine(()=>cylinder(0,86,-23,7.5,14,'#ffdf87',1,12))
  cylinder(0,97,-23,13,10,red,.14,12)
  cylinder(0,105,-23,1.2,9,brass,.22)
  for(let i=0;i<3;i++)box(0,24+i*15,-8-i*1.35,3.6,6,1.7,'#395162')
  box(0,11,-7,8,12,2,beam)
 })
 at('star',()=>{
  cylinder(0,3,-19,30,7,'#91846d',.93,12)
  cylinder(0,18,-19,22,26,paper,1,12)
  cylinder(0,30,-19,25,3,beam,1,16)
  bush(0,32,-19,22,17,22,'#3d8785',2)
  pole([0,43,-19],[24,64,-7],3.9,'#bf813e',1.4,12)
  pole([22,62,-8],[25,65,-6.5],6,'#374756',1,12)
  box(0,12,3,8,14,2,beam)
 })
 // 田畦与禾苗
 for(let j=0;j<5;j++){
  const z=419+j*35,x=154+j*6,w=72+j*7
  const y=ground(x,z)
  group(x,y,z,-.1,()=>{
   box(0,-8,0,w,17,29,'#996a3d')
   box(0,1,0,w-2,2,27,j%2?'#cfc748':'#d9b932')
   for(let n=0;n<5;n++)box(0,2.1,-11+n*5.5,w-4,1.5,2.9,n%2?'#e9c943':'#adbb36')
  })
 }
 // 山潭、瀑口、步桥
 const pond=new T.Mesh(new T.CylinderGeometry(1,1,2,52),new T.MeshPhongMaterial({color:'#1eaaa1',shininess:28}))
 pond.scale.set(105,1,61);pond.position.set(1094,23.5,206);scene.add(pond)
 for(let i=0;i<59;i++){
  const a=tau*i/59,x=1094+104*Math.cos(a),z=206+62*Math.sin(a)
  bush(x,24,z,9+R(i)*6,5+R(i,11)*7,10,pick(stone,i))
 }
 for(let i=0;i<8;i++)bush(1053+i*11,40,147,18,23+R(i)*15,19,pick(stone,i))
 for(let i=0;i<7;i++){
  pole([1071+i*5,57,153],[1071+i*5,24,177],3.6,i%2?'#c5ffff':'#75e5df',1.2)
  bush(1071+i*5,25,179,8,3.8,7,'#c2f4e7')
 }
 for(let i=-10;i<=10;i++){
  const y=34-i*i*.044
  box(1094+i*5,y,255,5.1,3,14,'#985833')
  for(const s of [-1,1]){
   if(i%2===0)cylinder(1094+i*5,y-2,255+s*7,.83,16,red)
   box(1094+i*5,y+6.1,255+s*7,5.2,1.5,1.5,red,0,0,-i*.017)
  }
 }
 // 栈桥、护岸与木帆船
 for(let i=-1;i<=1;i++){
  const x=766+i*69,z=716+Math.abs(i)*19
  for(let j=0;j<(i===0?24:17);j++){
   box(x,10,z+5*j,22,2,4.8,j%2?'#bb7845':'#d18c53')
   if(j%4===0)for(const s of [-1,1])cylinder(x+s*10,5,z+5*j,1.6,17,bark)
  }
 }
 for(const s of [-1,1])for(let j=0;j<17;j++)bush(769+s*(133-j*1.4),4,772+j*7,12,8,11,pick(stone,j))
 for(let i=0;i<6;i++){
  const hull=[]
  batch=hull
  const owner=new T.Group()
  owner.position.set(...[[725,3,789],[797,3,808],[863,3,799],[678,3,821],[1050,3,890],[175,3,756]][i])
  owner.rotation.y=.22+i*.38;scene.add(owner)
  stamp(tube(1.4,10),0,0,0,6,7,17,bark)
  stamp(tube(1,10),0,3.7,0,7.6,.8,22,'#df9e5b')
  cylinder(0,23,0,.85,40,beam)
  const tint=i%2?'#fff3ce':'#ca5733'
  for(let j=0;j<4;j++){
   const loft=t=>[2*Math.sin(t*Math.PI),41-t*30,-3-15*t]
   const p=loft(j/4),q=loft((j+1)/4),a=[0,p[1],0],b=[0,q[1],0]
   facet([a,p,q,a,q,b],tint);pole(a,p,.32,beam)
  }
  facet([[0,36,2],[0,11,2],[2,12,15]],'#ffe4aa')
  merge(hull,mat,owner);boats.push(owner);batch=parts
 }
 // 沿街的木灯和通往栈桥的引灯为夜间步行提供参照。
 function lamp(x,z,y){
  cylinder(x,y+8,z,.68,17,beam,.78,7)
  cylinder(x,y+1.25,z,1.51,2.5,'#6f7064',.89,7)
  cylinder(x,y+16,z,1.8,.65,beam,1,8)
  shine(()=>cylinder(x,y+18,z,1.47,3.8,'#ffb959',1,8))
  for(const sign of [-1,1])box(x+sign*1.39,y+18,z,.17,3.9,.22,red)
  cylinder(x,y+20.5,z,2.34,1.74,'#4d4750',.23,8)
  lamps.push([x,y+18,z])
 }
 for(let i=0;i<edges.length;i+=2){
  const [[x,z],[a,b]]=edges[i],d=Math.hypot(a-x,b-z)
  if(d<54)continue
  const px=(x+a)/2+(b-z)/d*9,pz=(z+b)/2-(a-x)/d*9
  if(pathDist(px,pz)<7||!Land.clear([px-1,pz-1],[px+1,pz+1]))continue
  lamp(px,pz,ground(px,pz))
 }
 for(const z of [737,798])for(const x of [756,776])lamp(x,z,10)
 merge(parts);merge(lights,glow)
 return {buildings,boats,glow,trees,lamps,terrain,sight}
}
