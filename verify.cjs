'use strict'
// 内存中的独立演算，不读写正式存档。
const assert=require('node:assert/strict')
const {people:P,sites:S,families:F}=require('./src/people')
const E=require('./src/world')
assert.equal(P.length,100);assert.equal(F.length,20)
assert.equal(new Set(P.map(p=>p.name)).size,100)
assert.equal(new Set(F.flatMap(f=>f.members)).size,100)
for(const p of P){
 assert.equal(p.age0,E.age(p,E.launch))
 assert.ok(S[p.site]&&p.job&&S[p.home])
 for(const r of p.kin)assert.ok(P[r.id].kin.find(v=>v.id===p.id))
}
let a=E.empty(),b=E.empty()
const end=E.epoch+1440*30
const events=new Set(),byType={}
const observe=e=>{
 assert.ok(!events.has(e.id))
 events.add(e.id);byType[e.type]=(byType[e.type]||0)+1
 assert.ok(S[e.place]&&e.text&&!e.text.includes('undefined'))
 if(e.dialog||e.type==='共建'||e.type==='落成')for(const i of e.who){
  const s=E.status(P[i],e.t,a);assert.equal(s.place,e.place);assert.ok(!['sleep','walk'].includes(s.kind))
 }
 if(e.trail){
  assert.equal(P[e.trail.chain[0]].family,e.trail.k)
  assert.deepEqual(e.trail.chain.slice(-2),e.who)
  assert.equal(new Set(e.trail.chain).size,e.trail.chain.length)
 }
}
E.run(a,end,observe)
for(let t=E.epoch;t<=end;t+=3714){E.run(b,t);b=JSON.parse(JSON.stringify(b))}
E.run(b,end)
assert.deepEqual(a,b)
assert.ok(a.completed.length>0&&byType['和解']>0&&byType['口述']>0)
assert.ok(a.stock.every(n=>n>=0))
for(const p of P){
 const view=E.perception(a,p.id)
 assert.ok(!('observer' in view))
 for(const m of view.memories)assert.ok(a.notes[p.id].some(n=>n.text===m.text))
 assert.ok(a.notes[p.id].length<=16)
}
for(let d=0;d<8;d++)for(const p of P){
 const plan=E.plan(p,E.epoch/1440+d)
 assert.equal(plan[0][0],0)
 plan.forEach(([m,l,act],i)=>{
  assert.ok((!i||m>plan[i-1][0])&&m<1440&&S[l]&&act)
 })
}
console.log('自检通过。100 岛民 / 20 户，30 天一次演算与多次离线恢复结果一致。',events.size,byType,a.stock,a.completed)
