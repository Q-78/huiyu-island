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
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-800,800,500,-500,1,6500)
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
 const uniforms={clock:{value:0},day:{value:1},tide:{value:0}}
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
 let W,H,span,w=null,focus=null,locked=false,opened=null,yaw=-.095,pitch=.844,zoom=1,tags=true
 const target=vec(762,21,423),view=new T.Vector3(),ray=new T.Raycaster()
 let labels=[],lastLabel=-1,pressed=false
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 function resize(){
  W=host.clientWidth||1;H=host.clientHeight||1
  gl.setPixelRatio(Math.min(devicePixelRatio||1,1.65,Math.sqrt(2200000/(W*H))))
  gl.setSize(W,H,false);camera()
 }
 function camera(){
  span=Math.max(1570,850*W/H)/zoom
  const half=span/2,vertical=half*H/W
  Object.assign(cam,{left:-half,right:half,top:vertical,bottom:-vertical})
  const distance=2450,flat=Math.cos(pitch)*distance
  cam.position.set(target.x+Math.sin(yaw)*flat,target.y+Math.sin(pitch)*distance,target.z+Math.cos(yaw)*flat)
  cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
  $('compass').style.transform='rotate('+yaw+'rad)'
  const resolution=zoom>4?2:zoom>1.6?1:0
  if(lastLabel!==resolution){lastLabel=resolution;createTags()}
  moveTags()
 }
 function createTags(){
  pins.replaceChildren();labels=[]
  const list=tags?locations.slice(0,lastLabel?10:6).map(s=>s.id):[]
  if(tags&&lastLabel===2)list.push(...families.map(f=>f.id))
  if(focus?.type==='site'&&!list.includes(focus.id))list.push(focus.id)
  if(focus?.type==='person')list.unshift(null)
  for(const id of list){
   const b=document.createElement('button'),mark=id===null||focus?.type==='site'&&focus.id===id
   b.className='mapTag'+(id?.startsWith('h')?' dwelling':'')+(mark?' active':'')
   const name=id===null?people[focus.id].name:sites[id].name
   b.setAttribute('aria-label',name)
   b.innerHTML=(id===null?'':icon(sites[id].icon,15))+name
   b.onclick=()=>id===null?locate():select('site',id)
   pins.appendChild(b);labels.push({id,b,mark})
  }
  labels.sort((a,b)=>Number(b.mark)-Number(a.mark))
 }
 function moveTags(){
  const seen=[]
  for(const {id,b,mark} of labels){
   if(id===null){view.copy(crowd.agents[focus.id].pos);view.y+=16}
   else{
    const [x,z]=plots[id],y=ground(x,z)
    const up=({light:105,star:64,old:86,school:48,tea:48,lake:22,farm:6,port:15})[id]||29
    view.set(x,y+up,z-17)
   }
   view.project(cam)
   const u=(view.x+1)*.5*W,v=(1-view.y)*.5*H,ext=W<600?38:53
   let hide=u<ext||u>W-ext||v<45||v>H+5
   if(!mark)hide||=seen.some(([a,c])=>Math.abs(a-u)<ext*2&&Math.abs(c-v)<43)||u>W-135&&v<95
   if(!hide)seen.push([u,v])
   b.hidden=hide;b.style.left=u+'px';b.style.top=v+'px'
  }
 }
 function center(){
  if(!focus)return
  if(focus.type==='person'){
   target.copy(crowd.agents[focus.id].pos);target.y+=6
  }else{
   const [x,z]=plots[focus.id]
   target.set(x,ground(x,z)+11,z-9)
  }
 }
 function reset(){
  locked=false;target.set(762,21,423);yaw=-.095;pitch=.844;zoom=1;camera()
 }
 function locate(){
  if(!focus)return reset()
  locked=true;zoom=focus.type==='person'?11.6:4.45
  pitch=focus.type==='person'?.76:.81;yaw=-.13
  if(focus.type==='person'&&crowd.agents[focus.id].indoor)pitch=1.06
  center()
  if(options.decorate&&focus.type==='site'){zoom=10.1;target.z+=23;target.x+=options.offset||0;locked=false}
  camera()
 }
 function cutaway(){
  const id=focus?.type==='person'&&locked&&zoom>=4?crowd.agents[focus.id]:null
  const next=id?.indoor?id.at.place:null
  if(next===opened)return
  if(opened)buildings[opened].lid.visible=true
  if(next)buildings[next].lid.visible=false
  opened=next;gl.shadowMap.needsUpdate=true
 }
 function updateWorld(world,detail,jump){
  w=world;focus=detail;labels=[];crowd.refresh(w)
  const sky=Isle.sky(w.t),hour=w.t%1440/60
  const light=Land.smooth((Math.sin((hour-6)*Math.PI/12)+.16)*2.2)*(sky.wet?.64:1)
  hemi.color.set('#a6b6ff').lerp(new T.Color('#fffdf1'),light)
  hemi.groundColor.set('#7a82b7').lerp(new T.Color('#ffdfbe'),light)
  hemi.intensity=.94+light*.81;sun.intensity=.57+1.79*light
  sun.color.set('#77a8ff').lerp(new T.Color('#ffedc3'),light)
  if(hour>16&&hour<19||hour>5&&hour<8)sun.color.lerp(new T.Color('#ffac60'),.44)
  glow.color.setScalar(1.3-light*.76)
  night.visible=light<.6;rain.visible=sky.wet
  pool.material.uniforms.intensity.value=1.2*(1-light)
  uniforms.day.value=light;uniforms.tide.value=Isle.tide(w.t).level-1.85
  sea.position.y=uniforms.tide.value
  const t=w.t+(options.decorate?0:Date.now()%60000/60000)
  crowd.animate(t,0,zoom,focus?.id,null)
  if(jump){if(focus)locate();else reset()}
  createTags();moveTags()
 }
 const pointers=new Map()
 let gesture=null,gap=0
 function adjustZoom(f){zoom=clamp(zoom*f,.86,26);camera()}
 const pinch=()=>{const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 host.oncontextmenu=e=>e.preventDefault()
 host.addEventListener('wheel',e=>{
  if(e.target.closest('button'))return
  e.preventDefault()
  const rect=host.getBoundingClientRect(),scale=span/W
  const dx=e.clientX-rect.left-W/2,dy=e.clientY-rect.top-H/2
  adjustZoom(Math.exp(-e.deltaY*.0019))
  if(!locked)pan(dx,dy,scale-span/W)
 },{passive:false})
 function pan(dx,dy,scale){
  const a=Math.cos(yaw),b=Math.sin(yaw),v=dy/Math.sin(pitch)
  target.x=clamp(target.x+(dx*a+v*b)*scale,10,1490)
  target.z=clamp(target.z+(-dx*b+v*a)*scale,-40,895)
  target.y=mixHeight();camera()
 }
 function mixHeight(){return Math.max(3,ground(target.x,target.z))*Land.smooth((zoom-1)/2)+21*(1-Land.smooth((zoom-1)/2))}
 host.onpointerdown=e=>{
  if(e.target.closest('button'))return
  host.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
  pressed=true
  if(pointers.size>1){gap=pinch();gesture=null;return}
  gesture={x:e.clientX,y:e.clientY,rotate:e.button===2||e.shiftKey||$('orbit').getAttribute('aria-pressed')==='true',drag:false}
 }
 host.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size>1){const d=pinch();if(gap)adjustZoom(d/gap);gap=d;return}
  if(!gesture)return
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(!gesture.drag&&Math.hypot(dx,dy)<4)return
  gesture.drag=true;gesture.x=e.clientX;gesture.y=e.clientY
  if(gesture.rotate){yaw-=dx*.009;pitch=clamp(pitch+dy*.008,.32,1.39);camera()}
  else{locked=false;pan(dx,dy,-span/W)}
 }
 host.onpointerup=e=>{
  pointers.delete(e.pointerId);pressed=pointers.size>0
  const click=gesture&&!gesture.drag&&e.button===0
  gesture=null
  if(!click||!w)return
  const rect=host.getBoundingClientRect(),x=(e.clientX-rect.left)/W*2-1,y=1-(e.clientY-rect.top)/H*2
  ray.setFromCamera({x,y},cam)
  for(const layer of crowd.layers)layer.computeBoundingSphere()
  const hits=ray.intersectObjects([...crowd.layers,...Object.values(buildings).flatMap(o=>[o.home,o.lid]).filter(o=>o.visible)],false)
  if(hits.length){
   const {object,instanceId}=hits[0]
   if(instanceId!==undefined)select('person',object.names[instanceId])
   else select('site',object.userData.site)
   return
  }
  let best=Infinity,pick=null
  for(const [id,[a,b]] of Object.entries(plots)){
   view.set(a,ground(a,b)+9,b).project(cam)
   const distance=Math.hypot((view.x-x)*W/2,(view.y-y)*H/2)
   if(distance<best){pick=id;best=distance}
  }
  if(best<Math.max(18,33*W/span))select('site',pick)
 }
 host.onpointercancel=e=>{pointers.delete(e.pointerId);gesture=null;pressed=false}
 for(const [id,g,fn] of [['plus','plus',()=>adjustZoom(1.42)],['minus','minus',()=>adjustZoom(1/1.42)],['home','target',reset],['tags','layer',()=>{
  tags=!tags;$('tags').setAttribute('aria-pressed',tags);createTags();moveTags()
 }],['orbit','refresh',()=>{
  const on=$('orbit').getAttribute('aria-pressed')!=='true'
  $('orbit').setAttribute('aria-pressed',on);$('orbit').title=on?'拖动旋转 · 点此改为平移':'拖动平移 · 点此改为旋转'
  $('modeHint').textContent=on?'拖动旋转':'拖动平移'
 }]]){
  $(id).innerHTML=icon(g,20);$(id).onclick=fn
 }
 $('tags').setAttribute('aria-pressed','true')
 let last=-1
 function frame(ms){
  requestAnimationFrame(frame)
  if(!w||document.hidden||ms-last<(pressed?16:calm?160:41))return
  last=ms
  const sec=calm?0:ms*.001
  cutaway();crowd.animate(w.t+(options.decorate?0:(Date.now()%60000)/60000),sec,zoom,focus?.id,opened)
  if(locked){center();camera()}
  else if(focus?.type==='person')moveTags()
  uniforms.clock.value=sec
  boats.forEach((b,i)=>{b.position.y=sea.position.y+2+Math.sin(sec+i)*.64;b.rotation.z=Math.cos(sec+i)*.035})
  night.rotation.y=sec*.36;rain.position.y=-(sec*96%320)
  gl.render(scene,cam)
 }
 new ResizeObserver(resize).observe(host);resize();requestAnimationFrame(frame)
 return {refresh:updateWorld,locate,reset}
}
