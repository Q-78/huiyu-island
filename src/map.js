// 观察层只读状态。道路图把各处院门连到主路，按路程插值，不把人物直接穿过山崖或水面。
function makeChart({select}){
 const E=Isle,{sites,people,locations,families}=IsleData
 const $=id=>document.getElementById(id),scene=$('scene'),map=$('map'),canvas=$('motion'),pins=$('pins'),ctx=canvas.getContext('2d')
 for(const img of map.querySelectorAll('img[data-source]'))img.src=img.dataset.source
 const graph=[[758,514],[695,475],[661,403],[602,382],[576,341],[506,300],[490,221],[556,182],[524,135],[835,467],[897,407],[977,386],[1016,341],[1106,304],[1229,329],[1270,366],[1330,396],[1310,442],[1247,474],[1150,516],[1093,483],[1033,462],[1006,528],[966,589],[922,639],[768,643],[746,570],[612,647],[468,699],[529,596],[459,522],[460,416],[357,413],[270,454],[322,355],[395,534],[545,436],[608,311],[700,287],[806,293],[921,338],[826,542]]
 const lanes=[[0,1,2,3,4,5,6,7,8],[0,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,0],[25,27,28,29,30,31,32,33,34],[30,35,33],[3,36,31],[4,37,38,39,40,11],[26,41,22],[16,15],[21,11],[27,29],[22,9]]
 const weights=graph.map(()=>graph.map(()=>Infinity)),go=graph.map(()=>[])
 function dist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
 for(const line of lanes)for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i];weights[a][b]=weights[b][a]=dist(graph[a],graph[b]);go[a][b]=b;go[b][a]=a
 }
 for(let k=0;k<graph.length;k++)for(let a=0;a<graph.length;a++)for(let b=0;b<graph.length;b++)
   if(weights[a][k]+weights[k][b]<weights[a][b]){weights[a][b]=weights[a][k]+weights[k][b];go[a][b]=go[a][k]}
 const routes={}
 function route(src,dst){
  const key=src+'-'+dst
  if(routes[key])return routes[key]
  const point=id=>[sites[id].x,sites[id].y],near=p=>graph.map(a=>dist(a,p)).reduce((min,d,i,list)=>d<list[min]?i:min,0)
  let a=near(point(src)),b=near(point(dst))
  const pts=[point(src),graph[a]]
  while(a!==b&&pts.length<50){a=go[a][b];pts.push(graph[a])}
  pts.push(point(dst))
  let sum=0;const lengths=pts.map((p,i)=>i?(sum+=dist(p,pts[i-1])):0)
  return routes[key]={pts,lengths,sum}
 }
 function where(p,a){
  if(a.kind==='walk'){
   const {pts,lengths,sum}=route(a.from,a.place),v=sum*a.progress
   const i=Math.max(1,lengths.findIndex(l=>l>=v)),f=(v-lengths[i-1])/Math.max(.001,lengths[i]-lengths[i-1])
   return pts[i-1].map((q,j)=>q+(pts[i][j]-q)*f)
  }
  const l=sites[a.place],r=6+E.rand(p.id,65)*20,ang=p.id*2.4
  return [l.x+Math.cos(ang)*r,l.y+Math.sin(ang)*r*.6]
 }
 let W,H,sx,sy,x=0,y=0,z=1,dx=0,dy=0,mode=1,w=null,focus=null,tagList=[],down=null,moved=false,track=false,pts=[],daylight=0,wet=false,peopleOn=[],oldZoom=0
 const pinAt={old:[767,438],port:[779,720],star:[461,187],farm:[266,450],lake:[1113,245],light:[1395,430],school:[744,257],tea:[588,598],craft:[961,534],clinic:[1082,413]}
 function size(){
  W=scene.clientWidth;H=scene.clientHeight
  const r=Math.min(2,window.devicePixelRatio||1.5)
  canvas.width=W*r;canvas.height=H*r;ctx.setTransform(r,0,0,r,0,0)
  adjust()
 }
 function xy(a,b){return [x+a*sx,y+b*sy]}
 function adjust(){
  const base=Math.min(Math.max(W,1.29*H),W*1.045),height=Math.min(base*.83,Math.max(base/1.7,H*1.01))
  const width=Math.max(base,Math.min(W*1.025,height*1.5))
  sx=width*z/1536;sy=height*z/1024
  const cropX=Math.max(0,(width*z-W)/2),cropY=Math.max(0,(height*z-H)/2)
  dx=Math.max(-cropX,Math.min(cropX,dx));dy=Math.max(-cropY,Math.min(cropY,dy))
  x=(W-width*z)/2+dx;y=(H-height*z)/2+dy
  map.style.transform='translate('+x+'px,'+y+'px) scale('+sx+','+sy+')'
  $('seabed').style.backgroundImage='url("assets/'+(daylight>.55?'day':'dusk')+'.png")'
  $('seabed').style.backgroundSize=width+'px '+(height*12)+'px'
  const level=z>=2.05?3:z>=1.32?2:1
  if(oldZoom!==level){oldZoom=level;labels()}
  placeLabels()
 }
 function labels(){
  pins.innerHTML='';tagList=[]
  const list=mode===0?[]:locations.slice(0,oldZoom>1?10:6)
  if(mode&&oldZoom>=3)list.push(...families)
  if(focus?.type==='site'&&!list.find(i=>i.id===focus.id))list.push(sites[focus.id])
  for(const l of list){
   const b=document.createElement('button'),home=l.id.startsWith('h'),spot=focus?.type==='site'&&focus.id===l.id
   b.className='mapTag'+(home?' dwelling':'')+(spot?' active':'')
   const text=home?l.house:l.name
   b.innerHTML=icon(home?'home':l.icon,15)+text
   b.setAttribute('aria-label',text)
   b.onclick=()=>select('site',l.id)
   pins.append(b)
   tagList.push({b,pos:pinAt[l.id]||[l.x,l.y],spot})
  }
  if(focus?.type==='person'){
   const b=document.createElement('button')
   b.className='mapTag active tracking'
   b.textContent=people[focus.id].name
   b.onclick=()=>zoom(Math.max(z,2.25),null,null,point())
   pins.appendChild(b);tagList.push({b,person:true,spot:true})
  }
  placeLabels()
 }
 const point=()=>focus?.type==='person'?where(people[focus.id],E.status(people[focus.id],w.t+(Date.now()%60000)/60000,w)):[sites[focus.id].x,sites[focus.id].y]
 function placeLabels(){
  const used=[]
  for(const item of [...tagList].sort((a,b)=>Number(b.spot)-Number(a.spot))){
   const [px,py]=xy(...(item.person?point():item.pos)),b=item.b
   let a=px,c=py,edge=W<650?39:50
   if(z<1.4){a=Math.max(edge+4,Math.min(a,W-edge-4));c=Math.max(55,c)}
   if(c<75&&a<75&&!item.spot)a=107
   let hide=a<edge-5||a>W-edge+5||c<35||c>H+9
   if(!item.spot)hide||=used.some(([u,v])=>Math.abs(a-u)<edge*2&&Math.abs(v-c)<42)
   if(item.spot&&a>0&&a<W&&c>0&&c<H){a=Math.max(edge,Math.min(a,W-edge));c=Math.max(54,c);hide=false}
   if(!hide)used.push([a,c])
   b.hidden=hide
   b.style.left=a+'px';b.style.top=c+'px'
  }
 }
 function zoom(n,u=W/2,v=H/2,center=null){
  const zz=Math.max(1,Math.min(3.8,n))
  if(center){dx=(768-center[0])*sx*zz/z;dy=(512-center[1])*sy*zz/z}
  else{dx=zz===1?0:dx*zz/z+(u-W/2)*(1-zz/z);dy=zz===1?0:dy*zz/z+(v-H/2)*(1-zz/z)}
  z=zz;adjust()
 }
 function refresh(world,f,center=false){
  w=world;focus=f;const t=w.t,hr=t%1440/60
  daylight=Math.max(0,Math.min(1,(hr-5.7)/1.55,(19-hr)/1.8))
  $('day').style.opacity=daylight
  const weather=E.sky(t)
  wet=weather.wet
  map.style.filter='brightness('+(wet?.84:weather.type===2?.93:1)+')'
  peopleOn=people.map(p=>({p,a:E.status(p,t,w)})).filter(o=>o.a.kind!=='sleep'&&!['home','meal'].includes(o.a.kind))
  if(center){track=!!focus;if(focus)zoom(1.85,null,null,point());else zoom(1)}
  labels();adjust()
 }
 const water=[[30,130,135,110],[695,43,90,35],[846,90,95,43],[1430,120,89,118],[796,896,175,124],[130,901,115,95],[1370,947,168,78],[491,974,160,43],[995,745,44,36],[692,745,53,38],[1099,233,99,27]]
 const dots=Array.from({length:300},(_,i)=>{const [a,b,c,d]=water[i%water.length];return [a+Math.sin(i*37.5)*c*E.rand(i,9),b+Math.cos(i*9.2)*d*E.rand(i,8),E.rand(i,71)]})
 const lanterns=[[745,496],[692,465],[815,503],[872,470],[952,621],[906,629],[839,636],[626,630],[584,639],[779,676],[1065,429],[516,307],[530,191],[1431,294],[449,82],[1182,309],[296,318],[460,427],[535,398],[1136,402],[1072,470],[439,759],[1074,752],[970,539],[923,351],[754,270],[689,550],[607,502],[866,510],[421,679],[368,465],[326,321],[565,479],[658,403]]
 function glow(a,b,r,alpha){
  const g=ctx.createRadialGradient(a,b,0,a,b,r)
  g.addColorStop(0,'rgba(255,245,169,'+alpha+')');g.addColorStop(.26,'rgba(255,187,59,'+alpha*.7+')');g.addColorStop(1,'rgba(255,144,25,0)')
  ctx.fillStyle=g;ctx.fillRect(a-r,b-r,2*r,2*r)
 }
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
 let prev=-1,trackedAt=0
 function frame(now){
  requestAnimationFrame(frame)
  if(!w||document.hidden||now-prev<(calm?180:50))return
  prev=now;const t=calm?1:now*.001
  if(focus?.type==='person'&&now-trackedAt>500){if(track)zoom(z,null,null,point());else placeLabels();trackedAt=now}
  ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(x,y);ctx.scale(sx,sy)
  if(daylight<1){
    const u=t*.28
    const angle=Math.sin(u)*1.4+.45
    ctx.save();ctx.translate(1431,291);ctx.rotate(angle-Math.PI/2)
    const beam=ctx.createLinearGradient(0,0,470,0);beam.addColorStop(0,'rgba(255,245,173,'+.37*(1-daylight)+')');beam.addColorStop(1,'rgba(214,237,255,0)')
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(470,-59);ctx.lineTo(470,59);ctx.lineTo(0,5);ctx.fill();ctx.restore()
    lanterns.forEach(([a,b],i)=>glow(a,b,(i===13?56:14+6*Math.sin(t+i))*(1-daylight),.5+.28*Math.sin(i+t*1.95)))
  }
  ctx.lineWidth=1.7
  dots.forEach(([a,b,k])=>{
   const r=Math.sin(k*310+t*1.42)
   if(r<0)return
   ctx.strokeStyle='rgba(210,245,255,'+(.53*r)+')';ctx.beginPath();ctx.moveTo(a+r*5,b);ctx.lineTo(a+r*5+11*k,b-r);ctx.stroke()
  })
  if(daylight>.35)for(let j=0;j<6;j++){
    const a=(t*18+19*j+2500)%1870-110,b=153+Math.sin(a*.006)*72+Math.cos(4*j)*25,h=4*Math.sin(j*2+t*4)
    ctx.strokeStyle='#fffdf4';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(a-9,b+h);ctx.quadraticCurveTo(a-4,b-4,a,b+1);ctx.quadraticCurveTo(a+4,b-4,a+9,b+h);ctx.stroke()
  }
  ctx.restore();pts=[]
  const virtual=w.t+(Date.now()%60000)/60000
  for(const {p,a} of peopleOn){
    const walking=a.kind==='walk',selected=focus?.type==='person'&&focus.id===p.id
    if(z<1.31&&!walking&&!selected)continue
    const [u,v]=xy(...where(p,walking?E.status(p,virtual,w):a))
    if(u<0||u>W||v<0||v>H)continue
    const r=selected?5:z>2?4.3:3.2
    ctx.fillStyle='#102538';ctx.beginPath();ctx.arc(u,v,r+1.6,0,Math.PI*2);ctx.fill()
    ctx.fillStyle=selected?'#ffdb84':walking?'#fff3c0':'#9cebd0'
    ctx.beginPath();ctx.arc(u,v,r,0,Math.PI*2);ctx.fill()
    pts.push([u,v,p.id])
  }
  if(wet&&!calm){
    ctx.strokeStyle='rgba(205,235,255,.35)';ctx.lineWidth=1;ctx.beginPath()
    for(let i=0;i<W*.42;i++){const a=(E.rand(i,41)*W+t*33)%W,b=(E.rand(i,64)*H+t*282)%H;ctx.moveTo(a,b);ctx.lineTo(a+1.9,b+12)}
    ctx.stroke()
  }
 }
 const touches=new Map()
 let lastGap=0
 function gap(){const [a,b]=touches.values();return dist(a,b)}
 scene.addEventListener('wheel',e=>{if(e.target.closest('button'))return;e.preventDefault();const b=scene.getBoundingClientRect();track=false;zoom(z*Math.exp(-e.deltaY*.0018),e.clientX-b.left,e.clientY-b.top)},{passive:false})
 scene.onpointerdown=e=>{
  if(e.target.closest('button'))return
  scene.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY])
  if(touches.size===2){lastGap=gap();moved=true;return}
  down=[e.clientX,e.clientY,dx,dy];moved=false
 }
 scene.onpointermove=e=>{
  if(!touches.has(e.pointerId))return
  touches.set(e.pointerId,[e.clientX,e.clientY])
  if(touches.size===2){let d=gap();if(lastGap)zoom(z*d/lastGap);lastGap=d;track=false;return}
  if(!down||touches.size>1)return
  const a=e.clientX-down[0],b=e.clientY-down[1]
  if(Math.hypot(a,b)>4||moved){moved=true;track=false;dx=down[2]+a;dy=down[3]+b;adjust()}
 }
 scene.onpointercancel=e=>{touches.delete(e.pointerId);down=null}
 scene.onpointerup=e=>{
  touches.delete(e.pointerId)
  if(down&&!moved&&!e.target.closest('button')){
    const b=scene.getBoundingClientRect(),p=[e.clientX-b.left,e.clientY-b.top]
    const match=pts.filter(a=>dist(a,p)<11).sort((a,b)=>dist(a,p)-dist(b,p))[0]
    if(match)select('person',match[2])
    else{
     const hit=[...locations,...families].map(l=>[dist(p,xy(l.x,l.y-18)),l.id]).sort((a,b)=>a[0]-b[0])[0]
     if(hit[0]<Math.max(16,sx*42))select('site',hit[1])
    }
  }
  down=null
 }
 for(const [id,g,fn] of [['plus','plus',()=>zoom(z*1.32)],['minus','minus',()=>zoom(z/1.32)],['home','target',()=>{track=false;zoom(1)}],['tags','layer',()=>{mode=1-mode;$('tags').setAttribute('aria-pressed',!!mode);labels()}]]){
   $(id).innerHTML=icon(g,20);$(id).onclick=fn
 }
 $('tags').setAttribute('aria-pressed','true')
 new ResizeObserver(size).observe(scene);size();requestAnimationFrame(frame)
 return {refresh,locate(){if(focus){track=true;zoom(2.45,null,null,point())}},reset(){track=false;zoom(1)}}
}
