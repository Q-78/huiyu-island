'use strict'
// 所有分支只在内存中推进，绝不打开服务存档。
const E=require('./src/world')
const {people:P,sites:S}=require('./src/people')
const lock=require('./history-lock.json')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const sha=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex')
const L=E.Life,start=L.start,end=start+30*E.DAY-1
const when=t=>E.stamp(t)+' '+E.time(t)
const pct=(n,d)=>(100*n/d).toFixed(1)+'%'
const history=[],initial=E.run(E.empty(),start-1,e=>history.push(e))
assert.equal(lock.cutover,start)
assert.equal(sha(initial),lock.state)
assert.equal(history.length,lock.events)
assert.equal(sha(history),lock.history)
const traits=P.map(p=>p.traits)
const shifted=P.map((_,i)=>traits[(i+1)%P.length])
const shadow=P.map((p,i)=>L.character({...p,traits:shifted[i]}))
function rotated(fn){
 try{
  P.forEach((p,i)=>{p.traits=shifted[i]})
  return fn()
 }finally{P.forEach((p,i)=>{p.traits=traits[i]})}
}
function legacy(){
 const events=[]
 const state=E.control(end,e=>{if(e.t>=start)events.push(e)})
 assert.equal(sha(events),lock.control)
 return {events,state}
}
const old=legacy(),oldSwap=rotated(legacy)
assert.equal(sha(old.state),sha(oldSwap.state))

function branch(paired){
 const w=structuredClone(initial),events=[],choices=[],direct=[]
 const seen=new Set(),days=new Set(),lastPhase=new Map()
 function observe(e){
  assert(!seen.has(e.id));seen.add(e.id)
  assert(S[e.place]&&e.text&&!JSON.stringify(e).includes('undefined'))
  if(e.dialog||e.goal||['共建','落成','歇息','当值','日常'].includes(e.type)){
   for(const id of e.who){
    const r=E.status(P[id],w.t,w)
    assert.equal(r.place,e.place)
    assert(!['walk','sleep','meal'].includes(r.kind))
   }
  }
  if(e.trail){
   assert.equal(P[e.trail.chain[0]].family,e.trail.k)
   assert.deepEqual(e.trail.chain.slice(-2),e.who)
   assert.equal(new Set(e.trail.chain).size,e.trail.chain.length)
  }
  if(e.goal){
   const id=e.who[0],l=w.life[id],g=l.goal
   assert.equal(g.title,e.goal)
   assert.equal(g.points,g.marks[e.phase-1])
   assert.equal(e.phase,(lastPhase.get(id)||0)+1)
   lastPhase.set(id,e.phase%3)
   const slot=id+'-'+Math.floor(e.t/E.DAY)
   assert(!days.has(slot));days.add(slot)
  }
  events.push(e)
 }
 function trace(world,p,l,t,row,a){
  assert.equal(world.t,t)
  assert.equal(a.t,t)
  assert(a.why&&a.alternative&&S[a.site]&&S[a.otherSite])
  assert(a.state.every(n=>Number.isInteger(n)&&n>=0&&n<=100))
  assert(!['sleep','meal'].includes(row[3])&&row[2]!=='起床洗漱')
  if(row[3]==='work'&&p.job!=='幼童')assert.equal(a.site,row[1])
  if(p.job==='幼童')assert.equal(a.site,p.home)
  choices.push([p.id,t,a.key,a.site])
  if(paired){
   const b=L.decide(world,p,{...l,traits:shadow[p.id]},t,row)
   if(a.key!==b.key)direct.push({id:p.id,t,from:a.act,to:b.act,site:a.site,dest:b.site})
  }
 }
 for(let t=start;t<=end;t+=60){
  E.run(w,Math.min(end,t+59),observe,trace)
  assert(w.stock.every(n=>n>=0&&Number.isInteger(n)))
  for(const l of w.life){
   for(const value of [l.energy,l.hunger,l.alone,l.safety,l.spirit,...l.traits])assert(value>=0&&value<=100&&Number.isInteger(value))
   assert(l.dayStats.steps<=1&&l.awards.length<=8&&l.choices.length<=8&&l.weekly.length<=6)
   assert(L.stage(l.goal)>=0&&L.stage(l.goal)<3)
   assert(l.routine.length>0&&l.routine[0][0]===0)
   assert.equal(l.routine.at(-1)[1],l.active.site)
   assert.equal(l.routine.at(-1)[2],l.active.act)
  }
 }
 assert.equal(w.life.reduce((sum,l)=>sum+Object.values(l.counts).reduce((a,b)=>a+b,0),0),choices.length)
 assert.equal(w.life.reduce((n,l)=>n+l.wins,0),events.filter(e=>e.type==='圆愿').length)
 return {events,state:w,choices,direct}
}
const a=branch(true),b=rotated(()=>branch(false))
const a2=[],full=E.run(E.empty(),end,e=>{if(e.t>=start)a2.push(e)})
assert.equal(sha(full),sha(a.state))
assert.equal(sha(a2),sha(a.events))
let resumed=structuredClone(initial)
const recovered=[]
for(const t of [start,start+1,start+213,start+1470,start+7526,start+26067,end]){
 E.run(resumed,t,e=>recovered.push(e))
 resumed=JSON.parse(JSON.stringify(resumed))
}
assert.equal(sha(resumed),sha(a.state))
assert.equal(sha(recovered),sha(a.events))
assert.equal(a.choices.length,b.choices.length)
let changed=0,moved=0
const people=new Set(),places=new Set()
for(const [i,[id,t,k,s]] of a.choices.entries()){
 const [pid,minute,key,site]=b.choices[i]
 assert(id===pid&&t===minute)
 if(k!==key){people.add(id);changed++}
 if(s!==site){places.add(id);moved++}
}
function describe({state,events}){
 const lines=events.filter(e=>e.dialog).map(e=>e.dialog.join('|'))
 const repeats=new Map()
 for(const text of lines)repeats.set(text,1+(repeats.get(text)||0))
 const appearances=events.flatMap(e=>e.who)
 return [events.length,lines.length,repeats.size,pct(repeats.size,lines.length),Math.max(...repeats.values()),
  pct(appearances.filter(i=>P[i].night).length,appearances.length),...['争执','和解','口述','落成','圆愿'].map(type=>events.filter(e=>e.type===type).length),state.stock.join(' / ')]
}
const results=[old,a,b].map(describe)
const heart=a.state.life,unique=new Set(a.direct.map(c=>c.id)).size
const counter=a.direct.find(c=>c.site!==c.dest&&c.id===25)||a.direct.find(c=>c.site!==c.dest)
const person=P[counter.id],mode=k=>heart.reduce((n,l)=>n+(l.counts[k]||0),0)
const links=new Set([...Object.keys(a.state.rels),...Object.keys(b.state.rels)])
const bonds=[...links].filter(key=>{
 const [i,j]=key.split('-').map(Number)
 return E.relation(a.state,i,j).bond!==E.relation(b.state,i,j).bond
}).length
assert(unique>=80&&places.size>=80&&bonds>0)
assert(mode('rest')&&mode('food')&&mode('meet')&&mode('quiet'))
assert(heart.some(l=>l.wins)&&heart.every(l=>l.wins<=2))
assert(results[1][4]<results[0][4]&&parseFloat(results[1][5])<parseFloat(results[0][5]))
const report=[
 '# 洄屿 V0.2 · 30 天对照实验','',
 '**这是隔离模拟，实验中的事件不会进入正式岛志。** 时间窗从北京时间 '+when(start)+'（含）到 '+when(end+1)+'（不含），共 43,200 分钟。','',
 '## 性格会改变行为吗','',
 '把每个人的两个性格词替换为名册里下一人的性格词，末位取首位。年龄、职业、家人、居住地、个人随机种子和天气都不变。旧版换性格后，连续 30 天的事件和最终存档均完全一致。','',
 '- **同一处境。** 在新版的每一个选择时刻，复制此人的当下状态，只重算五项性格倾向。心愿、记忆、需求、当日值班、可选行动和随机扰动不变，替换后的决定随即丢弃。'+a.choices.length+' 次里有 '+a.direct.length+' 次（'+pct(a.direct.length,a.choices.length)+'）改选另一类行动，涉及 '+unique+' 人。',
 '- **一个例子。** '+when(counter.t)+'，'+person.job+person.name+'（'+person.traits.join('、')+'）选择在'+S[counter.site].name+'「'+counter.from+'」。换成「'+shifted[person.id].join('、')+'」后，选择在'+S[counter.dest].name+'「'+counter.to+'」。',
 '- **分别生活 30 天。** 另开一份相同的旧存档，在切换前替换性格并保留所有后续影响。按人物和时刻逐一配对，'+people.size+' 人出现行动差异，共 '+changed+' 次（'+pct(changed,a.choices.length)+'）。其中有 '+places.size+' 人去过不同的目的地，共 '+moved+' 次。终点有 '+bonds+' 对岛民的亲近度不同。','',
 '## 旧规则与新规则','',
 '| 30 天累计或期末值 | V0.1 | V0.2 原性格 | V0.2 轮换性格 |','|---|---:|---:|---:|',
 ...['岛志条数','交谈次数','不同对白组合数','不同组合数 / 交谈次数','最常见对白出现次数','9 位夜班岛民出场占比','争执','和解','旧事传讲','工程落成','个人圆愿','期末口粮 / 淡水 / 木料'].map((label,i)=>'| '+label+' | '+results.map(group=>group[i]).join(' | ')+' |'),'',
 '原性格组有 '+heart.filter(l=>l.wins).length+' 人完成过心愿。居民主动歇息 '+mode('rest')+' 次、加餐 '+mode('food')+' 次、找伴 '+mode('meet')+' 次、独处 '+mode('quiet')+' 次。睡眠、正餐、洗漱和短休后自动复工均不计为选择。','',
 '出场占比以所有见闻中的人次为分母，双人对话计两人次。对白按原文两句完全相同去重，名字和数字也会影响去重。新版会在深夜减少取样，条数下降和夜班占比变化部分源自记录方式。V0.1 没有圆愿机制。','',
 '## 历史与可复现性','',
 '旧版提交 ['+lock.commit.slice(0,7)+'](https://github.com/Q-78/huiyu-island/commit/'+lock.commit+') 提供对照。切换前 '+history.length+' 条见闻和完整状态、旧版再运行 30 天的事件流均与独立生成的 [校验值](history-lock.json) 相符。新版从头重放、旧档接续以及分段保存恢复的完整事件流和期末状态逐字节一致。','',
 '- 正式切换前的事件 SHA-256 为 `'+lock.history+'`。',
 '- 原性格组 30 天事件 SHA-256 为 `'+sha(a.events)+'`。',
 '- 在仓库根目录运行 `node verify.cjs` 和 `node experiment.cjs` 可复核。加 `--write` 只重写本报告。','',
 '实验使用一座岛、一组固定种子和一次性格轮换。可以据此确认性格实际影响行动，无法据此判断人物具有意识、性格模型符合现实，或其他月份会出现同样的比例。',''
].join('\n')
if(process.argv.includes('--write'))fs.writeFileSync(__dirname+'/实验报告.md',report)
console.log(report)
