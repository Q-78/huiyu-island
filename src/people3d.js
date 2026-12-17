// 每个居民有持久编号和分段身体。把同形部件按批次提交给显卡。
function makeResidents(scene){
 'use strict'
 const T=THREE,{people:P}=IsleData,{plots,ground,roadPosition,seed:R}=Land
 const layers=[]
 function layer(g,capacity,paint){
  const m=new T.InstancedMesh(g,paint||new T.MeshLambertMaterial(),capacity)
  m.frustumCulled=false;m.count=0
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.names=[];layers.push(m);scene.add(m);return m
 }
 const blocks=layer(new T.BoxGeometry(),2400)
 const balls=layer(new T.SphereGeometry(1,9,7),2100)
 const cones=layer(new T.CylinderGeometry(.72,1,1,9),800)
 const hat=layer(new T.CylinderGeometry(.1,1,1,12),100)
 const shadow=layer(new T.CircleGeometry(1,16),100,new T.MeshBasicMaterial({transparent:true,opacity:.26,depthWrite:false}))
 const root=new T.Object3D(),part=new T.Object3D(),color=new T.Color()
 const cloth=['#cf4630','#29827a','#2c5897','#bd6340','#e19c29','#446981','#a33242','#884c6b','#40776a','#315789','#e87842','#709350']
 const fabric=['#f6cf8a','#e7ac7e','#d59363','#ffc69a','#efb582']
 const agents=P.map(p=>({
  p,body:p.age0<6?.59:p.age0<12?.74:p.age0<16?.88:.94+R(p.id,1)*.13,
  hair:p.age0>=65?'#b4af9f':p.age0>=55?'#646060':p.id%4?'#271d1a':'#493326',
  skin:fabric[p.id%5],coat:cloth[(p.id*5+p.family)%cloth.length],pos:new T.Vector3(),at:null
 }))
 let current
 function put(m,x,y,z,a,b,c,tint,rx=0,ry=0,rz=0){
  part.position.set(x,y,z);part.scale.set(a,b,c);part.rotation.set(rx,ry,rz)
  part.updateMatrix();part.matrix.premultiply(root.matrix)
  m.setMatrixAt(m.count,part.matrix);m.setColorAt(m.count,color.set(tint));m.names[m.count++]=current
 }
 function refresh(w){
  const queue={}
  for(const v of agents){
   v.at=Isle.status(v.p,w.t,w)
   if(v.at.kind!=='walk')(queue[v.at.place]??=[]).push(v)
  }
  for(const [id,list] of Object.entries(queue)){
   const [x,z]=plots[id]
   let inside=0
   const seats=[]
   for(const v of list){
    const a=v.at
    v.indoor=id.startsWith('h')&&['home','sleep','meal'].includes(a.kind)
    if(v.indoor){
     const j=inside++
     v.pos.set(x-13+(j%5)*6.5,ground(x,z-17)+3.5,z-20+Math.floor(j/5)*8)
     v.angle=0
    }else{
     // 让同一处的人在院里分成小群。各自有落脚点，避让墙体和海岸。
     const j=seats.length
     let u=x,s=z+6
     for(let attempt=0;attempt<150;attempt++){
      const angle=R(v.p.id,attempt+30)*Math.PI*2
      const range=Math.sqrt(R(v.p.id,attempt+530))*(attempt<28?22:attempt<90?31:42)
      const tx=x+Math.cos(angle)*range,tz=z+4+Math.abs(Math.sin(angle))*range
      if(!Land.clear([tx-2,tz-2],[tx+2,tz+2])||Land.edge(tx,tz)<8||seats.some(b=>Math.hypot(b[0]-tx,b[1]-tz)<8.6))continue
      if(id==='farm'&&tx<243)continue
      u=tx;s=tz;break
     }
     seats.push([u,s])
     v.pos.set(u,id==='port'&&Math.abs(u-766)<=11&&s>713?11.2:ground(u,s)+1.5,s)
     v.angle=(u>x?-.62:.62)+R(v.p.id,132)*1.42-.71
    }
   }
  }
 }
 function move(v,t){
  if(v.at.kind!=='walk')return
  const a=v.at
  const [x,z,r]=roadPosition(a.from,a.place,(t-a.since)/a.duration)
  v.pos.set(x,ground(x,z)+1.6,z);v.angle=r;v.indoor=false
 }
 function animate(t,seconds,zoom,focus,opened){
  for(const m of layers)m.count=0
  for(const v of agents){
   const {p,body,hair,coat,skin,pos,at:a}=v
   current=p.id
   move(v,t)
   if(v.indoor&&opened!==a.place)continue
   const sleep=a.kind==='sleep',walk=a.kind==='walk',busy=a.kind==='work'
   const close=zoom>3.1||p.id===focus
   const writing=/画|记|抄|写|描|誊|读|核对/.test(a.act)
   const handwork=!walk&&!sleep&&(busy||writing),blink=(seconds+R(p.id,12)*6)%5.3<.13
   const clock=seconds*(walk?4:handwork?2.7:1.55)+current*3.7
   const stride=walk?Math.sin(clock)*.48:0,breath=Math.sin(clock)*.08
   root.scale.setScalar(body)
   root.position.copy(pos)
   root.rotation.set(0,v.angle,0)
   root.updateMatrix()
   if(!sleep)put(shadow,0,.12,0,3,2.2,1,'#352317',-Math.PI*.5)
   if(sleep){
    put(blocks,0,-.54,0,5.9,.96,15.5,'#c49558')
    put(blocks,0,-.07,-4.6,4.8,.84,4,'#f6efd2')
    put(blocks,0,1.66,1.85,5.65,3.94,10.1,p.id%2?'#528c90':'#c47b45')
    put(blocks,0,3.71,-2.7,5.68,.39,1.05,'#f9ddad')
    root.rotation.x=-Math.PI/2;root.position.y+=1.75*body;root.position.z+=6.1*body
   }else root.position.y+=Math.abs(stride)*.52
   root.updateMatrix()
   const shoes='#302839',pants='#3f4857'
   for(const side of [-1,1]){
    const swing=stride*side
    put(blocks,side*.94,2.61,Math.sin(swing)*2.1,1.51,4.46,1.63,pants,-swing)
    put(blocks,side*.94,.62+Math.abs(swing)*.82,.34+Math.sin(swing)*4,1.64,1.1,2.3,shoes)
    const arm=walk?swing:handwork?-.88+Math.sin(clock+side)*.11:-.13+breath
    const u=side*2.2,z=-Math.sin(arm)*1.85
    put(cones,u,6.8+breath,z,.77,3.74,.81,coat,arm,0,.1*side)
    put(balls,side*2.39,8.52+breath-Math.cos(arm)*3.87,z*2,.65,.82,.68,skin)
   }
   put(cones,0,6.53+breath,0,2.32,5,1.6,coat)
   put(cones,0,5.83+breath,0,2.24,.58,1.62,p.id%3?'#f2c16f':'#572f25')
   put(balls,0,10.95+breath,.18,2.25,2.4,2.08,skin)
   put(balls,0,12.03+breath,-.34,2.42,1.86,2.24,hair)
   put(balls,0,10.77+breath,-1.02,2.21,1.93,1.37,hair)
   if(p.sex==='女'&&p.age0<52){
    for(const f of [-1,1])put(balls,f*1.96,10.71+breath,-.21,.59,1.81,1.45,hair)
    put(balls,0,10.33+breath,-1.65,2.19,2.96,1.15,hair)
   }
   if(p.sex==='女'||p.id%4===0)put(balls,0,13.12+breath,-1.74,1.34,1.44,1.42,hair)
   if(['稻农','采茶人','菜农','果农','育种人','织网人','信使'].includes(p.job)&&!sleep){
    put(hat,0,13.94+breath,0,3.94,2.53,3.94,'#ecad44')
   }
   if(close){
    for(const s of [-1,1]){
     put(balls,s*.83,10.82+breath,2.11,.18,sleep||blink?.065:.29,.145,'#352620')
     put(balls,s*1.34,10.25+breath,1.8,.28,.15,.14,'#c97855')
     put(balls,s*2.14,10.57+breath,0,.31,.5,.28,skin)
    }
    put(blocks,0,9.97+breath,2.04,.51,.11,.14,'#963e2f')
    put(blocks,.16,7.92+breath,1.39,.36,2.46,.18,'#ffebbe',0,0,-.69)
    put(blocks,.86,8.39+breath,1.3,.33,1.6,.19,'#ffebbe',0,0,.66)
    if(handwork){
     if(!writing&&['farm','port','clinic'].includes(a.place)){
      put(cones,0,6.32+breath,3.42,2.21,1.85,1.58,'#a9592a',Math.PI)
      put(cones,0,7.28+breath,3.42,2.32,.26,1.64,'#f9bd6a',Math.PI)
      for(const s of [-1,0,1])put(balls,s*1.1,7.39+breath,3.38,.69,.48,.82,a.place==='port'?'#698e9b':s?'#7bad46':'#e69a36')
     }else put(blocks,0,6.23+breath,3.03,4.33,.33,2.83,'#905432',.22)
     if(writing){
      put(blocks,0,6.49+breath,3.03,3.76,.18,2.46,'#fff0bb',.22)
      put(blocks,1.37,6.95+breath,3.02,.16,1.72,.16,'#542f22',.18,.05,-.52)
     }
    }
   }
  }
  for(const m of layers){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
 }
 return {agents,refresh,animate,layers}
}
