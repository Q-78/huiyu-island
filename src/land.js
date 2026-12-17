// 世界坐标以东为 x，南为 z。地点锚点设在院门外。地形、路面和角色共用高度场。
(function(root){
'use strict'
const data=typeof module==='undefined'?root.IsleData:require('./people')
const {sites}=data
const seed=(i,j=0)=>{
 let u=Math.imul(i+1,374761393)+Math.imul(j+1,668265263)
 u=Math.imul(u^u>>>13,1274126177)
 return ((u^u>>>16)>>>0)/4294967296
}
const mix=(a,b,t)=>a+(b-a)*t
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const plots={
 old:[756,493],port:[769,710],farm:[264,477],lake:[1096,295],light:[1400,432],star:[465,157],
 school:[745,258],tea:[614,628],craft:[973,555],clinic:[1117,428],
 h0:[1312,366],h1:[501,489],h2:[589,506],h3:[1011,429],h4:[928,306],h5:[332,352],
 h6:[903,387],h7:[906,649],h8:[998,706],h9:[557,319],h10:[648,377],h11:[381,491],
 h12:[523,679],h13:[212,394],h14:[671,557],h15:[664,273],h16:[532,414],h17:[417,707],h18:[903,488],h19:[1098,650]
}
const coast=[[36,410],[139,240],[264,210],[359,50],[507,-5],[634,66],[786,107],[883,49],[1112,56],[1235,132],[1270,228],[1405,244],[1491,393],[1458,491],[1326,526],[1262,687],[1081,794],[935,798],[849,737],[715,750],[637,804],[416,815],[302,742],[294,673],[163,657],[107,572]]
function radius(theta){
 const dx=Math.cos(theta),dz=Math.sin(theta)
 for(let i=0;i<coast.length;i++){
  const [x,z]=coast[i],[u,v]=coast[(i+1)%coast.length],ox=x-760,oz=z-427
  const det=dx*(v-z)-dz*(u-x)
  const k=(dz*ox-dx*oz)/det,r=(ox*(v-z)-oz*(u-x))/det
  if(k>=0&&k<=1&&r>0)return r
 }
 return 530
}
const N=2048,turn=2*Math.PI,rs=Array.from({length:N},(_,i)=>radius(i*turn/N))
const shore=rs.map((r,i)=>{
 let n=0
 for(let k=-24;k<=24;k++)n+=rs[(i+k+N)%N]/49
 const a=turn*i/N
 return n+10*Math.sin(19*a)+6*Math.cos(37*a)+3*Math.sin(73*a)
})
function edge(x,z){
 const a=(Math.atan2(z-427,x-760)/turn+1)*N,i=Math.floor(a)
 return mix(shore[i%N],shore[(i+1)%N],a-i)-Math.hypot(x-760,z-427)
}
const bell=(x,z,u,v,w,d)=>Math.exp(-(((x-u)/w)**2+((z-v)/d)**2))
function raw(x,z){
 const e=edge(x,z)
 const base=9+116*bell(x,z,453,102,183,158)+66*bell(x,z,1375,360,178,139)+
  77*bell(x,z,1020,95,244,99)+46*bell(x,z,218,314,205,199)+36*bell(x,z,687,332,243,233)+
  40*bell(x,z,1232,563,131,110)+17*bell(x,z,419,579,155,79)+
  3.8*Math.sin(x*.027+z*.012)+2.3*Math.cos(z*.045-x*.025)
 return e<0?Math.max(-25,e*.26):Math.min(6,e*.27)+smooth((e-10)/63)*base
}
const pads=Object.entries(plots).filter(([id])=>!['farm','lake'].includes(id)).map(([id,[x,z]])=>{
 const offset=id==='old'?24:id==='port'?9:17
 return [x,z-offset,Math.max(8,raw(x,z-offset)),id==='old'?66:id==='port'?40:31]
})
function ground(x,z){
 let h=raw(x,z)
 for(const [u,v,y,r] of pads){
  if(Math.abs(x-u)>r+32||Math.abs(z-v)>r+32)continue
  h=mix(h,y,smooth((r+30-Math.hypot(x-u,z-v))/30))
 }
 const lake=Math.hypot((x-1094)/108,(z-206)/63)
 return mix(h,22+Math.max(0,lake-.8)*10,smooth((1.45-lake)/.51))
}
// 路口和院门使用同一个连通图。每条路按长度采样，避免人物在斜坡上悬浮。
const nodes={...plots,a:[206,455],b:[341,438],c:[466,440],d:[587,442],e:[687,452],f:[820,481],g:[934,445],h:[1023,482],
 i:[1136,488],j:[1242,410],k:[1324,432],l:[1080,347],m:[968,344],n:[806,336],
 o:[733,311],p:[608,326],q:[474,301],r:[391,353],s:[369,559],t:[479,566],
 u:[559,595],v:[704,602],w:[777,616],x:[864,584],y:[992,604],z:[1094,565],
 aa:[432,655],ab:[564,710],ac:[647,695],ad:[769,669],ae:[902,704],af:[1048,719],ag:[525,223],ah:[506,384]}
const ways=['a farm b c d e old f g h i j k light','a h13','b h5 r q ag star','q h9 p o school','o n m l lake','l j h0','i clinic l','m h3','m h6 n f','n h4','p h10 e','p h15','q ah c','ah h16 d','b h11 s t u v w x y z i','d h2','c h1','old w ad port','old x','v h14','f h18','g h18','h craft y','u tea ac','s aa t','aa h17','aa h12 ab ac ad ae af h19 z','ae h7 x','ae h8 af','y h7']
// 以院门为终点，在外围留出肩宽。相邻路口若被建筑遮挡，改走可见的院墙拐点。
const obstacles=Object.entries(plots).filter(([id])=>id.startsWith('h')||['tea','school','craft','clinic','old'].includes(id)).map(([id,[x,z]])=>{
 const half=id==='old'?13:id.startsWith('h')?26:36
 return [x-half,z-42,x+half,z-1]
})
function clear(a,b){
 return obstacles.every(([x,z,u,v])=>{
  if(Math.min(a[0],b[0])>=u||Math.max(a[0],b[0])<=x||Math.min(a[1],b[1])>=v||Math.max(a[1],b[1])<=z)return true
  let lo=0,hi=1
  for(const [start,end,l,r] of [[a[0],b[0],x,u],[a[1],b[1],z,v]]){
   if(start===end)continue
   const k=(l-start)/(end-start),q=(r-start)/(end-start)
   lo=Math.max(lo,Math.min(k,q));hi=Math.min(hi,Math.max(k,q))
  }
  return hi<=lo+1e-8
 })
}
const corners=obstacles.flatMap(([x,z,u,v])=>[[x,z],[x,v],[u,z],[u,v]]).filter(p=>clear(p,p))
const around=corners.map(p=>corners.map((q,j)=>j).filter(j=>clear(p,corners[j])))
function detour(a,b){
 if(clear(a,b))return []
 const cost=corners.map(p=>clear(a,p)?dist(a,p):Infinity),done=new Set(),via={}
 while(done.size<corners.length){
  let best=Infinity,index=-1
  for(let j=0;j<corners.length;j++){
   const d=cost[j]+dist(corners[j],b)
   if(!done.has(j)&&d<best){index=j;best=d}
  }
  if(index<0)break
  const p=corners[index]
  if(clear(p,b)){
   const ids=[]
   for(let k=index;k!==undefined;k=via[k]){
    const id='corner'+k
    nodes[id]=corners[k];ids.unshift(id)
   }
   return ids
  }
  done.add(index)
  for(const j of around[index]){
   const d=cost[index]+dist(p,corners[j])
   if(d<cost[j]){cost[j]=d;via[j]=index}
  }
 }
 throw Error('无法绕开院落 '+a+' '+b)
}
const edges=[],near={},routes=new Map()
for(const row of ways){
 const keys=row.split(' ')
 for(let i=1;i<keys.length;i++){
  const seq=[keys[i-1],...detour(nodes[keys[i-1]],nodes[keys[i]]),keys[i]]
  for(let n=1;n<seq.length;n++){
   const a=seq[n-1],b=seq[n],d=dist(nodes[a],nodes[b])
   if(near[a]?.[b]||!d)continue
   ;(near[a]??={})[b]=d
   ;(near[b]??={})[a]=d
   edges.push([nodes[a],nodes[b]])
  }
 }
}
function route(from,to){
 const id=from+'-'+to
 if(routes.has(id))return routes.get(id)
 const left=new Set(Object.keys(nodes)),via={},cost={[from]:0}
 while(left.size){
  let a=null
  for(const k of left)if(cost[k]!==undefined&&(a===null||cost[k]<cost[a]))a=k
  if(a===null)throw Error('道路不连通 '+id)
  if(a===to)break
  left.delete(a)
  for(const [b,d] of Object.entries(near[a])){
   if(cost[a]+d<(cost[b]??Infinity)){cost[b]=cost[a]+d;via[b]=a}
  }
 }
 const result=[]
 for(let k=to;k;k=via[k])result.unshift([...nodes[k],cost[k]])
 routes.set(id,result)
 return result
}
function roadPosition(from,to,f){
 const r=route(from,to),distance=r.at(-1)[2]*Math.max(0,Math.min(1,f))
 for(let i=1;i<r.length;i++)if(distance<=r[i][2]){
  const [x,z,n]=r[i-1],[u,v,m]=r[i],t=(distance-n)/(m-n)
  return [mix(x,u,t),mix(z,v,t),Math.atan2(u-x,v-z)]
 }
 return [...plots[to],0]
}
function pathDist(x,z){
 let min=Infinity
 for(const [[a,b],[c,d]] of edges){
  const u=c-a,v=d-b,f=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
  min=Math.min(min,(x-a-f*u)**2+(z-b-f*v)**2)
 }
 return Math.sqrt(min)
}
for(const id of Object.keys(sites))if(!plots[id])throw Error('缺少地点 '+id)
const land={seed,mix,smooth,dist,plots,edge,ground,route,roadPosition,edges,pathDist,clear}
if(typeof module!=='undefined')module.exports=land
else root.Land=land
})(globalThis)
