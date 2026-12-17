'use strict'
const assert=require('node:assert/strict')
const E=require('./src/world'),L=require('./src/land'),D=require('./src/people')
const A=require('./ai-lab.cjs')
const ids=Object.keys(D.sites)
assert.deepEqual(Object.keys(L.plots).sort(),ids.slice().sort())
assert.equal(ids.length,30)
let n=0
for(const a of ids)for(const b of ids){
 if(a===b)continue
 const route=L.route(a,b)
 assert.deepEqual(route[0].slice(0,2),L.plots[a])
 assert.deepEqual(route.at(-1).slice(0,2),L.plots[b])
 for(let i=1;i<route.length;i++){
  assert(route[i-1][2]<route[i][2])
  assert(L.clear(route[i-1],route[i]))
 }
 for(let j=0;j<=20;j++){
  const [x,z,angle]=L.roadPosition(a,b,j/20)
  assert(Number.isFinite(angle)&&L.edge(x,z)>0&&L.ground(x,z)>0)
 }
 n++
}
console.log(n+' 条有向路线全部连通，路径中心线没有进入住宅或工坊等建筑的预留区。')
async function verify(){
 const r=await A.simulate((role,input)=>{
  if(role==='environment')assert(!('self' in input)&&!('people' in input))
  if(role==='person'){
   assert(!('stock' in input)&&!('events' in input)&&!('observer' in input.self))
   assert.deepEqual(input.self,E.perception(E.run(E.empty(),29965528),2))
  }
  if(role==='builder')assert(!('self' in input))
  return A.example[role]
 })
 assert.deepEqual(r,await A.replay(r))
 assert.equal(r.wood.before-r.wood.after,r.wood.used)
 assert.equal(r.effects.dryingPlaces,6)
 const bad=structuredClone(r);bad.wood.after+=10
 await assert.rejects(()=>A.replay(bad))
 for(const obj of [{title:'重复扣款',parts:['bench','bench']},{title:'未登记部件',parts:['tower']},{title:'材料不足',parts:['shelter','rack','boardwalk']},{title:'未知操作',parts:[],reset:true}]){
  assert.throws(()=>A.validate('builder',obj,{budget:12}))
 }
 assert.throws(()=>A.validate('person',{...A.example.person,words:'<img>'},{}))
 assert.throws(()=>A.validate('environment',A.example.environment,{max:0}))
 const none=await A.simulate(role=>role==='builder'?{title:'暂不施工',parts:[]}:A.example[role])
 assert.equal(none.wood.after,none.wood.before)
 const bridge=await A.simulate(role=>role==='builder'?{title:'先垫路',parts:['boardwalk']}:A.example[role])
 assert.equal(bridge.effects.remainingDelay,0)
 assert.equal(bridge.effects.dryingPlaces,0)
 console.log('试验分支验证通过。记录可重放，超额用料、未知部件、越界字段和被篡改的记录均已拒绝。')
}
verify().catch(e=>{console.error(e);process.exitCode=1})
