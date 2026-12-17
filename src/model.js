// 观察层读同一份世界。切换镜头、点击和帧率都不会被传回模拟。
function makeMap(options){
 const url=new URL(location.href),toggle=document.getElementById('dimension')
 function switchTo(value){url.searchParams.set('view',value);location.href=url.href}
 if(url.searchParams.get('view')!=='chart'){
  try{
   const map=makeModel(options)
   toggle.textContent='看画卷';toggle.onclick=()=>switchTo('chart')
   return map
  }catch(err){
   console.warn('立体视图不可用，已使用画卷',err)
   document.getElementById('model')?.remove()
   document.querySelector('.gameHud')?.remove()
   document.getElementById('scene').removeAttribute('data-camera')
   document.getElementById('scene').classList.remove('model')
   toggle.title='设备无法绘制立体视图，点击重试'
  }
 }
 toggle.textContent='看立体';toggle.onclick=()=>{if(url.searchParams.get('view')==='model')location.reload();else switchTo('model')}
 return makeChart(options)
}
function makeModel(options){
 'use strict'
 const {select}=options
 const T=THREE,{plots,ground,edge,seed:R}=Land,{sites,locations,families,people}=IsleData
 const $=id=>document.getElementById(id),host=$('scene'),pins=$('pins')
 const gl=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
 const canvas=gl.domElement
 canvas.id='model';canvas.setAttribute('aria-label','洄屿三维实景')
 host.insertBefore(canvas,pins);host.classList.add('model')
 const vec=(x,y,z)=>new T.Vector3(x,y,z)
 const scene=new T.Scene(),perspective=new T.PerspectiveCamera(56,1,.36,6000)
 const atlas=new T.OrthographicCamera(-800,800,500,-500,1,6500)
 let cam=perspective
 const hemi=new T.HemisphereLight(0xfffbed,0xffdfc7,1.74),sun=new T.DirectionalLight(0xffedc3,2.35)
 sun.position.set(260,1020,965);sun.target.position.set(765,0,418)
 scene.add(sun,hemi,sun.target)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-880,right:880,top:795,bottom:-795,near:10,far:2760})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00026;sun.shadow.normalBias=1.1
 gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFSoftShadowMap;gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=true
 const architecture=buildVillage(scene),crowd=makeResidents(scene)
 const {buildings,boats,glow}=architecture
 if(options.decorate)options.decorate(scene,()=>{gl.shadowMap.needsUpdate=true})
 // 海床深度由同一条海岸线采样。潮位改变海面高度和岸边的浪沫。
 const waterGeo=new T.PlaneGeometry(5000,5000,340,340)
 waterGeo.rotateX(-Math.PI/2)
 const pos=waterGeo.attributes.position,depth=new Float32Array(pos.count)
 for(let i=0;i<pos.count;i++)depth[i]=-edge(pos.getX(i)+760,pos.getZ(i)+427)
 waterGeo.setAttribute('depthToLand',new T.BufferAttribute(depth,1))
 const uniforms={clock:{value:0},day:{value:1},tide:{value:0},horizon:{value:new T.Color()},isMap:{value:0}}
 const ocean=new T.ShaderMaterial({uniforms,vertexShader:`
 attribute float depthToLand;
 varying float coastal;
 varying vec2 coords;
 void main(){
  coastal=depthToLand;
  coords=position.xz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:`
 varying float coastal;
 varying vec2 coords;
 uniform float clock;
 uniform float day;
 uniform float tide;
 uniform vec3 horizon;
 uniform float isMap;
 void main(){
  vec2 p=coords;
  float curl=sin(p.x*.043+p.y*.036+sin(p.y*.054)*2.05);
  float a=sin(p.x*.035+p.y*.39+clock+curl*2.4)*.66+sin(p.x*.128-p.y*.62+clock*1.25+curl*1.4)*.43;
  float level=coastal+5.*tide+a*2.5;
  vec3 c=mix(vec3(.18,.76,.61),vec3(.009,.35,.48),smoothstep(0.,87.,level));
  c=mix(c,vec3(.008,.094,.231),smoothstep(47.,363.,level));
  c+=vec3(.001,.005,.009)*sin(p.x*.06+p.y*.09+clock*.3+curl*2.);
  float foam=smoothstep(.78,.99,cos(level*.54-clock*1.35))*(1.-smoothstep(2.,22.,level));
  float glint=smoothstep(.91,1.1,a)*smoothstep(.31,.96,sin(p.x*.079-p.y*.042+clock*.28+curl*1.45));
  c=mix(c,vec3(.85,1.,.98),.58*foam+.47*glint);
  c*=mix(vec3(.039,.078,.234),vec3(1.),day);
  float d=gl_FragCoord.z/gl_FragCoord.w;
  c=mix(c,horizon,smoothstep(170.,1600.,d)*(1.-isMap));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`})
 const sea=new T.Mesh(waterGeo,ocean)
 sea.position.set(760,0,427);scene.add(sea)
 const night=new T.Group();scene.add(night)
 const shine=new T.MeshBasicMaterial({color:'#ffd582',transparent:true,opacity:.12,blending:T.AdditiveBlending,depthWrite:false})
 const cone=new T.Mesh(new T.ConeGeometry(55,411,24,1,true),shine)
 cone.rotation.z=Math.PI/2;cone.position.x=205
 night.position.set(1400,ground(1400,432)+85,409);night.add(cone)
 const pool=new T.Mesh(new T.CircleGeometry(1,24),new T.ShaderMaterial({
  uniforms:{intensity:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;uniform float intensity;void main(){gl_FragColor=vec4(1.,.52,.135,pow(max(0.,1.-length(p)),2.)*intensity);}'
 }))
 for(const [x,z] of Object.values(plots)){
  const light=pool.clone();light.position.set(x,ground(x,z)+2,z);light.rotation.x=-Math.PI/2;light.scale.setScalar(35);scene.add(light)
 }
 const rainGeo=new T.BufferGeometry(),drops=new Float32Array(1100*6)
 for(let i=0;i<1100;i++){
  const a=R(i,4)*1800-150,b=R(i,3)*610,c=R(i,87)*1200-200
  drops.set([a,b,c,a-1.7,b+10,c],i*6)
 }
 rainGeo.setAttribute('position',new T.BufferAttribute(drops,3))
 const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:'#e0fbff',transparent:true,opacity:.45,depthWrite:false}));scene.add(rain)
 // 近景需要地平线与空气透视。天空固定在眼前，无论转向还是移动均不会越过天幕。
 const horizon=uniforms.horizon.value
 const skyUniforms={zenith:{value:new T.Color()},rim:uniforms.horizon,nightness:{value:0},orb:{value:vec(0,1,0)},time:uniforms.clock}
 const atmosphere=new T.Mesh(new T.SphereGeometry(3600,32,18),new T.ShaderMaterial({
  uniforms:skyUniforms,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:`
  varying vec3 dir;
  void main(){
   dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`
  varying vec3 dir;
  uniform vec3 rim,zenith,orb;
  uniform float nightness,time;
  float hash(vec2 p){return fract(sin(dot(p,vec2(137.5,63.17)))*14723.715);}
  float noise(vec2 p){
   vec2 q=floor(p),s=fract(p);s=s*s*(3.-2.*s);
   return mix(mix(hash(q),hash(q+vec2(1.,0.)),s.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),s.x),s.y);
  }
  void main(){
   vec3 v=normalize(dir);
   float h=clamp(v.y,0.,1.);
   vec3 c=mix(rim,zenith,smoothstep(0.,.79,pow(h,.66)));
   float d=length(v-orb);
   vec3 white=mix(vec3(1.,.79,.45),vec3(.85,.91,1.),nightness);
   c+=white*(.12*exp(-d*5.)+1.-smoothstep(.036,.04,d));
   vec2 stars=v.xz/(v.y+1.001)*148.;
   float star=hash(floor(stars));
   c+=vec3(.74,.86,.99)*smoothstep(.991,1.,star)*(1.-smoothstep(.02,.135,length(fract(stars)-.5)))*nightness*smoothstep(.02,.3,h);
   vec2 p=v.xz/max(.07,h)*1.22+time*.005;
   float n=noise(p)*.6+noise(p*2.3)*.26+noise(p*5.3)*.14;
   c=mix(c,vec3(.99,.95,.87),smoothstep(.54,.79,n)*.59*smoothstep(.05,.24,h)*(1.-.956*nightness));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`
 }))
 atmosphere.renderOrder=-2;scene.add(atmosphere)
 const fog=new T.FogExp2(0xbedbe1,.002)
 const glowTex=document.createElement('canvas');glowTex.width=glowTex.height=64
 const cg=glowTex.getContext('2d'),gr=cg.createRadialGradient(32,32,0,32,32,32)
 gr.addColorStop(0,'rgba(255,213,122,.72)');gr.addColorStop(.28,'rgba(255,147,54,.27)');gr.addColorStop(1,'rgba(255,114,40,0)')
 cg.fillStyle=gr;cg.fillRect(0,0,64,64)
 const halo=new T.SpriteMaterial({map:new T.CanvasTexture(glowTex),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 for(const [x,y,z] of architecture.lamps){
  const lamp=new T.Sprite(halo);lamp.position.set(x,y,z);lamp.scale.setScalar(17);scene.add(lamp)
  const spill=pool.clone();spill.position.set(x,y-16,z);spill.rotation.x=-Math.PI/2;spill.scale.setScalar(15);scene.add(spill)
 }
 const fill=new T.PointLight(0xffd69b,0,82,1.55);scene.add(fill)
 function illuminate(t){
  const sky=Isle.sky(t),hour=t%1440/60
  const daylight=Land.smooth((Math.sin((hour-6)*Math.PI/12)+.205)*2.22)
  const sunlit=daylight*(sky.wet?.66:1)
  const late=Land.smooth(1-Math.min(Math.abs(hour-6),Math.abs(hour-18))/1.4)*(sky.wet?.2:1)
  horizon.set('#536b97').lerp(new T.Color(sky.wet?'#b7cbce':'#ffefd2'),daylight).lerp(new T.Color('#ffac76'),late)
  skyUniforms.zenith.value.set('#081634').lerp(new T.Color(sky.wet?'#6e92aa':'#59b4ea'),daylight)
  skyUniforms.nightness.value=1-daylight
  skyUniforms.orb.value.set(hour>12?-.64:.55,.24+.46*daylight,-.88).normalize()
  fog.color.copy(horizon);fog.density=sky.wet?.00245:.00163
  hemi.color.set('#b5caff').lerp(new T.Color('#fffef4'),sunlit)
  hemi.groundColor.set('#bf9e95').lerp(new T.Color('#ffe1c6'),sunlit)
  hemi.intensity=1.02+sunlit*.73;sun.intensity=.72+1.6*sunlit
  sun.color.set('#88afff').lerp(new T.Color('#ffefcb'),sunlit).lerp(new T.Color('#ffab62'),late*.55)
  glow.color.setScalar(1.6-sunlit*1.06)
  night.visible=sunlit<.6;rain.visible=sky.wet
  pool.material.uniforms.intensity.value=.95*(1-sunlit)
  halo.opacity=.94*(1-sunlit);fill.intensity=62*(1-sunlit)
  uniforms.day.value=sunlit;uniforms.tide.value=Isle.tide(t).level-1.85
  sea.position.y=uniforms.tide.value
 }
 // 相机有三种状态。漫游使用观察者脚下的位置，跟随围绕人物或院门，地图使用独立的正交投影。
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
 const damp=(a,b,f)=>a+(b-a)*f
 const calm=matchMedia('(prefers-reduced-motion: reduce)')
 const lab=!!options.decorate,view=new T.Vector3(),ray=new T.Raycaster(),eye=new T.Vector3()
 const target=new T.Vector3(),look=new T.Vector3()
 let W=1,H=1,w=null,focus=null,mode='walk',opened=null,saved=null,hold=false
 let yaw=0,pitch=.09,goalYaw=0,goalPitch=.09,range=36,distance=36,lens=57,goalLens=57
 let scale=1,span=1600,panX=760,panZ=433,go=null,keys=new Set(),stickX=0,stickY=0
 let labels=[],tags=true,hasFrame=false,dirty=true,pose='',quick=false
 const personName=()=>mode==='follow'&&focus?.type==='person'?people[focus.id].name:''
 const homeView={x:766,z:768,yaw:0,pitch:.075}
 const footprints=Object.entries(buildings).map(([id,b])=>{
  const box=new T.Box3().setFromObject(b.home).expandByScalar(1.2)
  return {id,x:box.min.x,u:box.max.x,z:box.min.z,v:box.max.z,y:box.max.y+10}
 })
 const patches=new Map()
 for(const tree of architecture.trees){
  const k=Math.floor(tree.x/42)*100+Math.floor(tree.z/42)
  if(!patches.has(k))patches.set(k,[])
  patches.get(k).push(tree)
 }
 function clear(x,z,y,skip=null){
  for(const b of footprints)if(b.id!==skip&&x>=b.x&&x<=b.u&&z>=b.z&&z<=b.v&&y<b.y)return false
  if(skip!=='old'&&Math.hypot(x-756,z-469)<12||skip!=='light'&&Math.hypot(x-1400,z-409)<17||skip!=='star'&&Math.hypot(x-465,z-138)<25)return false
  if(skip!==null)return true
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const group=patches.get((Math.floor(x/42)+i)*100+Math.floor(z/42)+j)
   if(group)for(const b of group){
    const level=(y-b.y)/b.h,r=level>.31?b.r+1:3
    if(level<1.08&&(b.x-x)**2+(b.z-z)**2<r*r)return false
   }
  }
  return true
 }
 function floor(x,z){
  let h=Math.max(0,ground(x,z))
  if(Math.abs(x-766)<11&&z>=713&&z<835||Math.abs(Math.abs(x-766)-69)<11&&z>732&&z<818)h=Math.max(h,11)
  if(Math.hypot((x-1094)/105,(z-206)/61)<1)h=Math.max(h,24.5)
  if(Math.abs(z-255)<7&&Math.abs(x-1094)<=53)h=Math.max(h,35.5-((x-1094)/5)**2*.044)
  return h
 }
 function canStand(x,z){
  const h=floor(x,z)
  return x>0&&x<1510&&z>0&&z<875&&h>1&&clear(x,z,h+12)
 }
 function resize(){
  W=Math.max(1,host.clientWidth);H=Math.max(1,host.clientHeight)
  gl.setPixelRatio(Math.min(devicePixelRatio||1,1.6,Math.sqrt(2080000/(W*H))))
  gl.setSize(W,H,false);dirty=true
 }
 function change(next){
  if(mode!==next)dirty=true
  go=null;mode=next;host.dataset.camera=next
  cam=mode==='map'?atlas:perspective
  scene.fog=mode==='map'?null:fog;atmosphere.visible=mode!=='map'
  uniforms.isMap.value=mode==='map'?1:0
  updateHud()
 }
 function startWalk(x,z,heading,angle=.092){
  change('walk')
  eye.set(x,floor(x,z)+14,z)
  goalYaw=yaw=heading;goalPitch=pitch=angle;goalLens=lens=57
  dirty=true
 }
 function reset(){saved=null;startWalk(homeView.x,homeView.z,homeView.yaw,homeView.pitch)}
 function leaveFollow(){
  if(mode!=='follow')return
  const close=opened!==null
  const a=perspective.position
  if(close||!canStand(a.x,a.z)){
   const [x,z]=close?plots[opened]:[target.x,target.z]
   const dest=landing(x,z+16)
   startWalk(...dest,close?0:yaw)
  }else{
   eye.copy(a);change('walk');goalPitch=clamp(goalPitch,-.55,.26)
  }
 }
 function landing(x,z){
  if(canStand(x,z))return [x,z]
  let best=Infinity,point=[homeView.x,homeView.z]
  for(const [a,b] of Land.edges){
   const u=b[0]-a[0],v=b[1]-a[1],k=clamp(((x-a[0])*u+(z-a[1])*v)/(u*u+v*v),0,1)
   const p=a[0]+u*k,q=a[1]+v*k,d=(x-p)**2+(z-q)**2
   if(d<best&&canStand(p,q)){best=d;point=[p,q]}
  }
  return point
 }
 function overview(){
  if(mode==='map'){
   if(saved?.mode==='follow'&&focus&&focus.type===saved.type&&focus.id===saved.id){
    change('follow');range=distance=saved.range;goalYaw=yaw=saved.yaw;goalPitch=pitch=saved.pitch
   }else if(saved){
    startWalk(saved.x,saved.z,saved.yaw,saved.pitch);lens=goalLens=saved.lens
   }else reset()
   saved=null;return
  }
  saved={mode,id:focus?.id,type:focus?.type,x:eye.x,z:eye.z,yaw:goalYaw,pitch:goalPitch,lens:goalLens,range}
  scale=1;panX=760;panZ=430
  change('map')
 }
 function walkMode(){
  if(mode==='map')overview()
  if(mode==='follow')leaveFollow()
 }
 function subject(){
  if(!focus)return
  if(focus.type==='person'){
   const v=crowd.agents[focus.id]
   target.copy(v.pos);target.y+=v.body*(v.at.kind==='sleep'?2.2:7.5)
  }else{
   const id=focus.id,[x,z]=plots[id]
   const rise={old:22,light:48,star:32,school:18,port:9,lake:12,farm:10,tea:19}
   target.set(x,ground(x,z)+(rise[id]||11),z+(id==='port'?6:id==='lake'?-38:-7))
   if(lab){target.z=z+14;target.x+=options.offset||0}
  }
 }
 function subjectPose(){
  const v=focus?.type==='person'?crowd.agents[focus.id]:null
  return v?.indoor?(v.at.kind==='sleep'?'asleep':'inside'):v?'outside':'place'
 }
 function locate(){
  if(!focus)return reset()
  const v=focus.type==='person'?crowd.agents[focus.id]:null
  const wasNear=mode!=='map'&&hasFrame
  subject();pose=subjectPose()
  const room=pose==='asleep'||pose==='inside'
  const radius={light:151,old:103,star:110,school:91,port:86,farm:115,lake:121,tea:95}
  const same=mode==='follow'&&Math.hypot(eye.x-target.x,eye.z-target.z)<68
  change('follow')
  goalLens=54
  range=room?14:v?34:lab?121:radius[focus.id]||73
  goalPitch=room?(pose==='asleep'?1.04:.66):v?.17:lab?.676:focus.id==='light'?.18:.235
  goalYaw=room?0:v?(v.at.kind==='walk'?v.angle+Math.PI+.26:clamp(v.angle,-.58,.58)*.63):focus.id==='port'?.21:-.13
  if(v&&!room){
   let best=-Infinity,chosen=goalYaw
   for(const da of [0,.45,-.45,.9,-.9,1.4,-1.4,2,-2,Math.PI]){
    const angle=goalYaw+da
    let score=safeDistance(angle,goalPitch,range)-Math.abs(da)*3
    // 选初始机位时避开站在人群前面的人，转动后仍尊重手动角度。
    for(const other of crowd.agents){
     if(other===v||other.indoor)continue
     const x=other.pos.x-target.x,z=other.pos.z-target.z
     const forward=x*Math.sin(angle)+z*Math.cos(angle)
     if(forward<=0||forward>=range+2)continue
     const lateral=Math.abs(x*Math.cos(angle)-z*Math.sin(angle))
     if(lateral<4.5&&Math.abs(other.pos.y+7-target.y-forward*.17)<11)score-=(4.5-lateral)*3.4
    }
    if(score>best){best=score;chosen=goalYaw+da}
   }
   goalYaw=chosen
  }
  if(!v&&!lab){
   let score=-Infinity,angle=goalYaw,tilt=goalPitch
   for(const a of [goalYaw,.34,-.52,.78,-.94,1.12,-1.31])for(const b of [goalPitch,goalPitch+.14,goalPitch+.29]){
    let value=20-Math.abs(a-goalYaw)*3-(b-goalPitch)*14
    for(let d=12;d<=range;d+=3){
     const x=target.x+d*Math.sin(a)*Math.cos(b),z=target.z+d*Math.cos(a)*Math.cos(b),y=target.y+d*Math.sin(b)
     if(!clear(x,z,y,focus.id)){value-=4;break}
     if(y<floor(x,z)+5){value-=16;break}
    }
    if(value>score){score=value;angle=a;tilt=b}
   }
   goalYaw=angle;goalPitch=tilt
  }
  if(!same||!wasNear||room){yaw=goalYaw;pitch=goalPitch;distance=range;lens=goalLens}
  if(wasNear&&!calm.matches&&!lab)arrive()
  dirty=true
 }
 function safeDistance(angle,elevation,max){
  const ax=Math.sin(angle)*Math.cos(elevation),az=Math.cos(angle)*Math.cos(elevation),ay=Math.sin(elevation)
  for(let i=3;i<=max;i+=1.6){
   const x=target.x+ax*i,z=target.z+az*i,y=target.y+ay*i
   if(y<floor(x,z)+2.6||!clear(x,z,y))return Math.max(3,i-2)
  }
  return max
 }
 function cutaway(){
  const v=mode==='follow'&&focus?.type==='person'?crowd.agents[focus.id]:null
  const next=v?.indoor?v.at.place:null
  if(next===opened)return
  if(opened)buildings[opened].lid.visible=true
  if(next)buildings[next].lid.visible=false
  opened=next;dirty=true;gl.shadowMap.needsUpdate=true
 }
 function setAngles(dx,dy){
  goalYaw-=dx*.0042
  goalPitch=clamp(goalPitch+dy*.00365,opened?.48:mode==='walk'?-.98:-.66,opened?1.33:1.06)
 }
 function zoom(amount){
  if(mode==='map')scale=clamp(scale*amount,.88,4.4)
  else if(mode==='walk')goalLens=clamp(goalLens/amount,28,79)
  else range=clamp(range/amount,opened?9:13,opened?21:171)
  dirty=true
 }
 function move(x,z){
  const n=Math.max(1,Math.ceil(Math.hypot(x,z)/1.5))
  for(let i=0;i<n;i++){
   const a=eye.x+x/n,b=eye.z+z/n
   if(canStand(a,b)){eye.x=a;eye.z=b}
   else if(canStand(a,eye.z))eye.x=a
   else if(canStand(eye.x,b))eye.z=b
   else{go=null;break}
  }
 }
 function translate(right,forward){
  if(mode==='map'){
   panX=clamp(panX+right,0,1500);panZ=clamp(panZ-forward,0,855)
  }else{
   leaveFollow()
   move(right*Math.cos(yaw)-forward*Math.sin(yaw),-right*Math.sin(yaw)-forward*Math.cos(yaw))
  }
 }
 function integrate(dt){
  const step=k=>keys.has(k)?1:0
  let right=stickX+step('KeyD')-step('KeyA')+step('ArrowRight')-step('ArrowLeft')
  let forward=-stickY+step('KeyW')-step('KeyS')+step('ArrowUp')-step('ArrowDown')
  const norm=Math.max(1,Math.hypot(right,forward)),speed=dt*(mode==='map'?365/scale:quick?76:35)
  if(mode!=='map')goalYaw+=(step('KeyQ')-step('KeyE'))*dt*1.68
  if(right||forward){
   go=null;translate(right*speed/norm,forward*speed/norm)
  }else if(go){
   const x=go.x-eye.x,z=go.z-eye.z,d=Math.hypot(x,z),lastX=eye.x,lastZ=eye.z
   if(d<2)go=null
   else{
    const k=Math.min(1,dt*44/d)
    move(x*k,z*k)
    if(Math.abs(eye.x-lastX)+Math.abs(eye.z-lastZ)<.001)go=null
   }
  }
  const f=calm.matches?1:1-Math.exp(-dt*18)
  yaw+=turn(yaw,goalYaw)*f;pitch=damp(pitch,goalPitch,f);lens=damp(lens,goalLens,f)
  distance=damp(distance,range,f)
  if(mode==='map'){
   span=Math.max(1580,850*W/H)/scale
   const a=span*.5,b=a*H/W
   Object.assign(atlas,{left:-a,right:a,top:b,bottom:-b})
   atlas.position.set(panX,1970,panZ+1440);atlas.lookAt(panX,20,panZ)
  }else{
   if(mode==='follow'){
    subject()
    const room=!!opened
    let d=distance
    if(focus.type==='person'&&!room){
     const fit=safeDistance(yaw,pitch,d)
     if(fit<d){
      let pitchUp=pitch
      while(pitchUp<.99&&safeDistance(yaw,pitchUp,Math.min(d,23))<Math.min(d,23))pitchUp+=.11
      const best=safeDistance(yaw,pitchUp,d)
      if(best>fit){d=best;placeEye(pitchUp,d)}else placeEye(pitch,fit)
     }else placeEye(pitch,d)
    }else placeEye(pitch,room?Math.min(d,10/Math.max(.05,Math.cos(pitch))):d)
    perspective.position.copy(eye);perspective.lookAt(target)
   }else{
    const y=floor(eye.x,eye.z)+14
    eye.y=Math.max(y-4,damp(eye.y,y,calm.matches?1:1-Math.exp(-dt*11)))
    perspective.position.copy(eye)
    perspective.rotation.order='YXZ';perspective.rotation.set(-pitch,yaw,0)
   }
   perspective.fov=clamp(lens+(W/H<1?6:0),25,88);perspective.aspect=W/H
   atmosphere.position.copy(eye);fill.position.copy(eye);fill.position.y+=6
  }
  architecture.sight(cam.position,mode==='follow'?target:null)
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 }
 function placeEye(tilt,d){
  eye.copy(target).addScaledVector(look.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)),d)
  eye.y=Math.max(floor(eye.x,eye.z)+3,eye.y)
 }
 function arrive(){
  if(!calm.matches&&host.animate)host.animate([{opacity:.67},{opacity:1}],{duration:200,easing:'ease-out'})
 }
 function createTags(){
  pins.replaceChildren();labels=[]
  const list=tags?[...locations,...families]:[]
  if(focus?.type==='person'&&mode==='follow'&&!opened)list.unshift(null)
  for(const item of list){
   const id=item?.id??null
   const b=document.createElement('button'),mark=id===null||mode==='follow'&&focus?.type==='site'&&focus.id===id
   b.className='mapTag'+(id?.startsWith('h')?' dwelling':'')+(mark?' active':'')
   const name=id===null?people[focus.id].name:sites[id].name
   b.setAttribute('aria-label',name)
   b.innerHTML=(id===null?'':icon(sites[id].icon,15))+name
   b.onclick=()=>id===null?locate():select('site',id)
   pins.appendChild(b);labels.push({id,b,mark,length:name.length})
  }
  labels.sort((a,b)=>Number(b.mark)-Number(a.mark))
  dirty=false
 }
 function moveTags(){
  if(dirty)createTags()
  const seen=[],over=mode==='map',small=W<650
  for(const {id,b,mark,length} of labels){
   const home=id?.startsWith('h')
   if(id===null){
    view.copy(crowd.agents[focus.id].pos)
    view.y+=pose==='asleep'?5:15.2*crowd.agents[focus.id].body
   }else{
    const [x,z]=plots[id],y=ground(x,z)
    const up=({light:105,star:64,old:86,school:48,tea:48,lake:22,farm:6,port:15})[id]||29
    view.set(x,y+up,z-17)
   }
   if(!mark){
    if(!over&&view.distanceTo(eye)<76){b.hidden=true;continue}
    if(over?home&&scale<1.7:view.distanceTo(eye)>(home?125:260)||opened||mode==='follow'&&focus?.type==='person'){
     b.hidden=true;continue
    }
   }
   view.project(cam)
   const px=(view.x+1)*.5*W,v=(1-view.y)*.5*H,ext=small?15+5*length:26+6*length
   const u=over&&px>=0&&px<=W?clamp(px,ext,W-ext):px
   let hide=view.z>1||view.z< -1||u<ext||u>W-ext||v<(small?80:108)||v>H-38
   if(!mark)hide||=seen.some(([a,c,r])=>Math.abs(a-u)<ext+r+3&&Math.abs(c-v)<(small?32:41))||
     (!over&&seen.length>=(small?2:4))||(!lab&&u<(small?106:175)&&v<(small?131:188))
   if(mark&&id===null&&v>0&&v<(small?80:108))hide=true
   if(!hide)seen.push([u,v,ext])
   b.hidden=hide;b.style.left=u+'px';b.style.top=v+'px'
  }
 }
 // 缩略图由实际地形取样。中心箭头对应当前眼睛的位置和镜头朝向。
 const hud=document.createElement('div')
 hud.className='gameHud'
 if(!lab){
  hud.innerHTML='<button id="radar" title="展开全岛地图 (M)" aria-label="展开全岛地图"><canvas width="244" height="244"></canvas><span id="vicinity"></span></button>'+
   '<div class="perspectives" aria-label="视角"><button id="roam" title="自由漫游">'+icon('eye',16)+'漫游</button><button id="track" title="跟随岛民 (F)">'+icon('target',16)+'跟随</button><button id="worldMap" title="全岛地图 (M)">'+icon('layer',16)+'全岛</button></div>'+
   '<select id="travel" aria-label="按名称前往地点"><option value="">前往地点</option>'+[locations,families].map((rows,i)=>'<optgroup label="'+(i?'宅院':'公共地点')+'">'+rows.map(row=>'<option value="'+row.id+'">'+sites[row.id].name+'</option>').join('')+'</optgroup>').join('')+'</select>'+
   '<button id="cinema" class="circle" title="收起面板 (H)" aria-label="收起面板"></button>'+
   '<button id="stick" aria-label="拖动摇杆移动" title="拖动摇杆移动"><i></i><b></b></button>'+
   '<div id="instructions"></div><div id="walkMark"></div>'
  host.append(hud)
 }
 const radar=$('radar')?.querySelector('canvas'),surface=document.createElement('canvas')
 surface.width=surface.height=244
 const north=surface.getContext('2d')
 if(radar){
  north.fillStyle='#0c2c3b';north.fillRect(0,0,244,244)
  north.translate(122,122);north.scale(.146,.146);north.translate(-760,-425)
  for(let z=0;z<866;z+=7)for(let x=0;x<1520;x+=7){
   const d=edge(x,z)
   if(d< -22)continue
   north.fillStyle=d<0?'#37777a':d<16?'#c1b578':ground(x,z)>68?'#45705c':'#639475'
   north.fillRect(x,z,8,8)
  }
  north.strokeStyle='#ffe7a7';north.lineWidth=6
  north.beginPath()
  for(const [[x,z],[u,v]] of Land.edges){north.moveTo(x,z);north.lineTo(u,v)}
  north.stroke()
  for(const [id,[x,z]] of Object.entries(plots)){
   north.fillStyle=id.startsWith('h')?'#3b5246':'#f4dc95'
   north.fillRect(x-12,z-12,24,24)
  }
 }
 function minimap(){
  if(!radar)return
  const c=radar.getContext('2d'),flat=mode==='map'
  const x=flat&&saved?saved.x:eye.x,z=flat&&saved?saved.z:eye.z
  c.drawImage(surface,0,0)
  c.save();c.translate(122+(x-760)*.146,122+(z-425)*.146)
  c.rotate(-yaw)
  c.fillStyle='#fff6bc66';c.beginPath();c.moveTo(0,0);c.lineTo(-30,-53);c.lineTo(30,-53);c.closePath();c.fill()
  c.fillStyle='#ffdc79';c.strokeStyle='#0b2331';c.lineWidth=3
  c.beginPath();c.moveTo(0,-17);c.lineTo(11,11);c.lineTo(0,7);c.lineTo(-11,11);c.closePath();c.fill();c.stroke();c.restore()
  c.textAlign='center';c.font='bold 21px Georgia';c.fillStyle='#ffefbe';c.fillText('N',122,28)
  let nearest=Infinity,caption='洄屿'
  for(const [id,[u,v]] of Object.entries(plots)){
   if(id.startsWith('h'))continue
   const d=(u-x)**2+(v-z)**2
   if(d<nearest){caption=sites[id].name;nearest=d}
  }
  const name=flat?'返回原位':caption
  if($('vicinity').textContent!==name)$('vicinity').textContent=name
 }
 function updateHud(){
  if(lab)return
  for(const [id,value] of [['roam','walk'],['track','follow'],['worldMap','map']])$(id).setAttribute('aria-pressed',mode===value?'true':'false')
  const touch=matchMedia('(pointer:coarse)').matches||W<650
  const tips=mode==='walk'?(touch?'左手移动 · 滑动环顾':'WASD 移动　拖动环顾　双击地面走近'):mode==='map'?'点选地点抵达 · 再按全岛返回':touch?'滑动环绕 · 双指调距离':'拖动环绕　滚轮调距离　WASD 离开'
  $('instructions').textContent=tips
  $('track').title=personName()?'重新定位'+personName()+' (F)':'跟随岛民 (F)'
  $('radar').title=mode==='map'?'返回原位 (M)':'展开全岛地图 (M)'
  $('radar').setAttribute('aria-label',$('radar').title)
 }
 function cinema(){
  const hidden=document.body.classList.toggle('immersed')
  $('cinema').setAttribute('aria-pressed',hidden)
  $('cinema').title=hidden?'展开面板 (H)':'收起面板 (H)'
  $('cinema').setAttribute('aria-label',$('cinema').title)
  $('cinema').innerHTML=icon(hidden?'exit':'expand',18)
  resize()
 }
 function follow(){
  if(focus?.type==='person')return locate()
  let id=options.featured?.()
  if(id==null||crowd.agents[id].at.kind==='sleep')id=crowd.agents.find(v=>!v.indoor)?.p.id??0
  select('person',id)
 }
 function updateWorld(world,detail,jump){
  const changed=focus?.type!==detail?.type||focus?.id!==detail?.id
  w=world;focus=detail
  crowd.refresh(w);illuminate(w.t)
  const t=w.t+(lab?0:Date.now()%60000/60000)
  crowd.animate(t,0,4,focus?.id,null)
  if(jump&&focus)locate()
  else if(mode==='follow'&&!focus)leaveFollow()
  else if(mode==='follow'&&(changed||pose!==subjectPose()))locate()
  dirty=true
 }
 const pointers=new Map()
 let gesture=null,previous=null,panning=false,lastTap=null,joystick=null
 function stop(){
  pointers.clear();keys.clear();gesture=null;hold=quick=false;go=null
  joystick=null;stickX=stickY=0
  if(!lab)$('stick').querySelector('b').style.transform=''
 }
 function casting(clientX,clientY){
  const rect=host.getBoundingClientRect(),x=(clientX-rect.left)/W*2-1,y=1-(clientY-rect.top)/H*2
  ray.setFromCamera({x,y},cam)
  return {x,y}
 }
 // 栈桥和潭上木桥高于地面，拾取可行走的上表面，不能落到水下的地形。
 function floorHit(){
  let hit=ray.intersectObject(architecture.terrain,false)[0]
  const r=ray.ray
  if(r.direction.y<-.001){
   for(const [y,x,z,halfW,halfD] of [[11,766,774,11,60],[11,697,775,11,43],[11,835,775,11,43],[35,1094,255,52,7]]){
    const distance=(y-r.origin.y)/r.direction.y
    if(distance<=0||distance>=(hit?.distance??Infinity))continue
    const point=r.at(distance,new T.Vector3())
    if(Math.abs(point.x-x)<=halfW&&Math.abs(point.z-z)<=halfD)hit={point,distance}
   }
  }
  return hit?.point
 }
 function visitPoint(clientX,clientY,doubleTap){
  const {x,y}=casting(clientX,clientY)
  const over=mode==='map'
  if(!doubleTap){
   for(const layer of crowd.layers)layer.computeBoundingSphere()
   const targets=[...crowd.layers,...Object.values(buildings).flatMap(o=>[o.home,o.lid]).filter(o=>o.visible)]
   const hit=ray.intersectObjects(targets,false)[0]
   const inFront=hit&&(over||hit.distance<260)
   if(inFront&&(hit.instanceId===undefined||over||!ray.intersectObject(architecture.terrain,false).some(b=>b.distance<hit.distance-.2))){
    const {object,instanceId}=hit
    if(instanceId!==undefined)select('person',object.names[instanceId])
    else select('site',object.userData.site)
    return
   }
  }
  const point=floorHit()
  if(!point||floor(point.x,point.z)<1)return
  if(over){
   const [a,b]=landing(point.x,point.z)
   startWalk(a,b,0);arrive()
  }else if(doubleTap){
   walkMode()
   const [a,b]=landing(point.x,point.z)
   go={x:a,z:b}
   if(!lab){
    const mark=$('walkMark')
    mark.style.left=(x+1)*50+'%';mark.style.top=(1-y)*50+'%'
    if(!calm.matches)mark.animate([{opacity:1,transform:'scale(.5)'},{opacity:0,transform:'scale(1.8)'}],{duration:610})
   }
  }
 }
 function pair(){
  const [[x,y],[u,v]]=pointers.values()
  return {gap:Math.hypot(u-x,v-y),x:(x+u)/2,y:(y+v)/2}
 }
 host.oncontextmenu=e=>e.preventDefault()
 host.addEventListener('wheel',e=>{
  if(e.target.closest('button,select'))return
  e.preventDefault()
  zoom(Math.exp(clamp(-e.deltaY*(e.deltaMode===1?.035:.00155),-.35,.35)))
 },{passive:false})
 host.onpointerdown=e=>{
  if(e.target.closest('button,select'))return
  if(document.activeElement?.matches('select,input,textarea'))document.activeElement.blur()
  host.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
  hold=true;go=null
  if(pointers.size>1){previous=pair();gesture=null;lastTap=null;return}
  gesture={x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey||panning,drag:false}
 }
 host.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size>1){
   const next=pair()
   if(previous?.gap&&next.gap){
    zoom(clamp(next.gap/previous.gap,.87,1.15))
    if(mode==='map')translate((previous.x-next.x)*span/W,(next.y-previous.y)*span/W)
   }
   previous=next;return
  }
  if(!gesture)return
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(!gesture.drag&&Math.hypot(dx,dy)<5)return
  gesture.drag=true;gesture.x=e.clientX;gesture.y=e.clientY
  if(mode==='map')translate(-dx*span/W,dy*span/W*1.22)
  else if(gesture.pan)translate(-dx*.155,dy*.155)
  else setAngles(dx*(W<620?1.5:1),dy)
 }
 host.onpointerup=e=>{
  if(!pointers.has(e.pointerId))return
  pointers.delete(e.pointerId);hold=pointers.size>0;previous=null
  const click=gesture&&!gesture.drag&&e.button===0
  gesture=null
  if(!click||!w){lastTap=null;return}
  const x=e.clientX,y=e.clientY
  const repeat=lastTap&&e.timeStamp-lastTap.t<360&&Math.hypot(x-lastTap.x,y-lastTap.y)<22
  lastTap=repeat?null:{x,y,t:e.timeStamp}
  visitPoint(x,y,repeat)
 }
 host.onpointercancel=e=>{pointers.delete(e.pointerId);gesture=previous=null;hold=false}
 for(const [id,g,fn] of [['plus','plus',()=>zoom(1.23)],['minus','minus',()=>zoom(1/1.23)],['home','target',reset],['tags','layer',()=>{
  tags=!tags;$('tags').setAttribute('aria-pressed',tags);dirty=true
 }],['orbit','refresh',()=>{
  panning=!panning
  $('orbit').setAttribute('aria-pressed',!panning)
  $('modeHint').textContent=panning?'拖动平移':'拖动环顾'
  $('orbit').title=panning?'切换为拖动环顾':'切换为拖动平移'
 }]]){
  $(id).innerHTML=icon(g,20);$(id).onclick=fn
 }
 $('tags').setAttribute('aria-pressed','true')
 $('orbit').setAttribute('aria-pressed','true');$('orbit').title='切换为拖动平移'
 $('modeHint').textContent='拖动环顾'
 $('home').title='回到码头 (R)';$('home').setAttribute('aria-label','回到码头')
 if(!lab){
  $('travel').onchange=e=>{
   const id=e.target.value
   e.target.value='';e.target.blur()
   if(id)select('site',id)
  }
  $('radar').onclick=overview;$('roam').onclick=walkMode
  $('track').onclick=follow;$('worldMap').onclick=overview
  $('cinema').onclick=cinema;$('cinema').innerHTML=icon('expand',18)
  const joy=$('stick')
  function tilt(e){
   if(joystick!==e.pointerId)return
   const rect=joy.getBoundingClientRect(),r=rect.width*.335
   const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,d=Math.max(r,Math.hypot(x,y))
   stickX=x/d;stickY=y/d
   joy.querySelector('b').style.transform='translate('+stickX*r+'px,'+stickY*r+'px)'
  }
  joy.onpointerdown=e=>{joystick=e.pointerId;joy.setPointerCapture(joystick);tilt(e)}
  joy.onpointermove=tilt
  joy.onpointerup=joy.onpointercancel=joy.onlostpointercapture=e=>{
   if(e.pointerId===joystick){joystick=null;stickX=stickY=0;joy.querySelector('b').style.transform=''}
  }
  const held=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE']
  const shortcuts={KeyM:overview,KeyF:follow,KeyR:reset,KeyH:cinema,Equal:()=>zoom(1.23),Minus:()=>zoom(1/1.23)}
  document.addEventListener('keydown',e=>{
   if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,textarea,select,[contenteditable],dialog')||$('dialog')?.open)return
   if(e.code==='Escape'&&document.body.classList.contains('immersed')){
    e.stopImmediatePropagation();cinema();return
   }
   if(e.key==='Shift'){quick=true;return}
   if(held.includes(e.code)){e.preventDefault();keys.add(e.code)}
   else if(shortcuts[e.code]&&!e.repeat){e.preventDefault();shortcuts[e.code]()}
  })
  document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.key==='Shift')quick=false})
  document.addEventListener('focusin',e=>{if(e.target.closest('input,textarea,select,dialog'))stop()})
 }
 window.addEventListener('blur',stop)
 document.addEventListener('visibilitychange',stop)
 let last=0,hudTime=0
 function frame(ms){
  requestAnimationFrame(frame)
  const moving=hold||keys.size||joystick!==null||go||Math.abs(goalPitch-pitch)+Math.abs(turn(yaw,goalYaw))>.0006||Math.abs(goalLens-lens)+Math.abs(range-distance)>.01
  if(!w||document.hidden||ms-last<(moving?8:calm.matches?125:32))return
  const dt=Math.min(.08,(ms-last)/1000),sec=calm.matches?0:ms*.001
  last=ms
  cutaway()
  crowd.animate(w.t+(lab?0:(Date.now()%60000)/60000),sec,mode==='map'?1:5,focus?.id,opened)
  integrate(dt)
  if(dirty||moving||ms-hudTime>120){moveTags();minimap();hudTime=ms}
  uniforms.clock.value=sec
  boats.forEach((b,i)=>{b.position.y=sea.position.y+2+Math.sin(sec+i)*.64;b.rotation.z=Math.cos(sec+i)*.035})
  night.rotation.y=sec*.36;rain.position.y=-(sec*96%320)
  gl.render(scene,cam);hasFrame=true
 }
 new ResizeObserver(()=>{resize();updateHud()}).observe(host)
 resize();reset();requestAnimationFrame(frame)
 return {refresh:updateWorld,locate,reset}
}
