(function(){
'use strict'
const E=Isle,{people:P,families:F,locations,sites:S,chronicles}=IsleData
const $=id=>document.getElementById(id)
const reader=$('reader'),dialog=$('dialog')
// 只有本机版由 Node 提供 API。公开观察页和独立文件使用同一套确定性规则。
const server=location.origin==='http://127.0.0.1:41726'
const daysCache=new Map()
let w,tab='live',stack=[],sub='life',listMode='所有',query='',journalFilter='全部',featured=null,eventsFilter='全部',historyTab='today',alertTimer,connected=false,latest=null,updating=false
let favourites=[]
try{favourites=JSON.parse(localStorage.getItem('huiyu.fav')||'[]')}catch{}
const fav=id=>favourites.includes(id)
const avatars=(id,size=44)=>'<span aria-hidden="true" class="avatar" style="width:'+size+'px;height:'+size+'px;background-image:url(assets/'+Math.floor(id/25)+'.png);background-position:'+(id%5)*25+'% '+(Math.floor(id/5)%5)*25+'%"></span>'
const arrow=icon('right',16)
const chars='日一二三四五六'
const cnDate=t=>E.stamp(t).split('-').map(Number).join('.')
const dayOf=t=>Math.floor(t/1440)
const ago=t=>(dayOf(t)===dayOf(w.t)?'':dayOf(t)===dayOf(w.t)-1?'昨日 ':E.stamp(t).slice(5)+' ')+E.time(t)
const job=p=>E.age(p,w.t)+' 岁 · '+p.job
function note(text){
 const b=$('toast');b.hidden=false;b.textContent=text
 clearTimeout(alertTimer);alertTimer=setTimeout(()=>b.hidden=true,2200)
}
function toggle(id){
 favourites=fav(id)?favourites.filter(i=>i!==id):[...favourites,id]
 try{localStorage.setItem('huiyu.fav',JSON.stringify(favourites))}catch{}
 note(fav(id)?'已关注 '+P[id].name:'已取消关注');render(true)
}
const btn=(k,id,html,cls='',title='')=>'<button class="'+cls+'" data-k="'+k+'" data-id="'+id+'"'+(title?' title="'+title+'" aria-label="'+title+'"':'')+'>'+html+'</button>'
const star=id=>btn('fav',id,icon('fav',19,fav(id)?'currentColor':'none'),'circle heart '+(fav(id)?'saved':''),fav(id)?'取消关注':'关注岛民')
const section=(title,action='')=>'<div class="section"><h3>'+title+'</h3>'+action+'</div>'
const tip=(s)=>'<div class="hint">'+s+'</div>'
const bar=(v,max)=>'<div class="line"><i style="width:'+Math.min(100,v/max*100)+'%"></i></div>'
const chips=(list,key,active)=>'<div class="chips">'+list.map(x=>btn(key,x,x,x===active?'sel':'')).join('')+'</div>'
const top=()=>stack.at(-1)
const detail=()=>['site','person'].includes(top()?.type)?top():null
const mapView=makeMap({select:(type,id)=>visit(type,id),featured:()=>featured,notify:note})
function visit(type,id,initial='life'){
 if(top()?.id===id&&top()?.type===type){
  if(initial==='心事'){top().sub=sub=initial;render()}else mapView.locate()
  return
 }
 if(type==='journal')journalFilter='全部'
 stack.push({type,id,sub:initial,offset:0});sub=initial
 render(false,true)
}
function back(){
 stack.pop();sub=top()?.sub||'life';render(false,true)
}
function active(){
 return P.filter(p=>E.status(p,w.t,w).kind!=='sleep')
}
function at(place){
 return P.filter(p=>{const s=E.status(p,w.t,w);return s.kind!=='walk'&&s.place===place})
}
function label(status){
 return (status.kind==='walk'?'前往':'')+S[status.place].name
}
function resident(p,explain='',withStar=true){
 const a=E.status(p,w.t,w)
 return '<div class="resident">'+btn('person',p.id,avatars(p.id)+'<span class="col"><strong>'+p.name+'</strong> <small>'+(explain||job(p))+'</small><span class="brief">'+(a.kind==='sleep'?'安睡中':label(a))+' · '+(a.kind==='sleep'?S[p.home].name:a.act)+'</span></span>','reslink')+(withStar?star(p.id):arrow)+'</div>'
}
function showAll(){
 const group=P.filter(p=>{
  const a=E.status(p,w.t,w)
  return (listMode==='所有'||listMode==='已关注'&&fav(p.id)||listMode==='清醒'&&a.kind!=='sleep'||listMode==='当值'&&a.kind==='work'||listMode==='安睡'&&a.kind==='sleep')&&[p.name,p.job,S[p.home].name,S[a.place].name,p.traits.join(' '),w.life?.[p.id].goal.title||''].some(v=>v.includes(query.trim()))
 })
 group.sort((a,b)=>Number(fav(b.id))-Number(fav(a.id))||a.family-b.family)
 const count=$('amount');if(count)count.textContent=group.length
 return group.map(p=>resident(p)).join('')||tip(listMode==='已关注'?'点岛民名字旁的星标，就能在这里找到他们。':'没有符合条件的岛民。')
}
function roster(){
 return '<div class="pad">'+section('岛民名册','<small><span id="amount">100</span> / 100 人</small>')+
 '<label class="search">'+icon('search')+'<input id="find" type="search" autocomplete="off" placeholder="搜索姓名、职业、住处、心愿" aria-label="搜索岛民"></label>'+
 chips(['所有','已关注','清醒','当值','安睡'],'filter',listMode)+'<div id="rows"></div></div>'
}
// 选择记录只展示当时保存的状态，避免用事后的感受解释过去。
const Life=E.Life
function glimpse(p){
 const l=w.life?.[p.id]
 if(!l)return ''
 return btn('mind',p.id,icon('spark',15)+'<span>'+Life.mood(l)+' · '+l.goal.title+'</span><b>心事</b>'+arrow,'glimpse')
}
function gauges(values){
 return '<div class="gauges">'+['精力','饥饿感','孤独感','安全感'].map((v,i)=>
  '<div class="'+([1,2].includes(i)?'need':'')+'"><span>'+v+'<b>'+values[i]+'</b></span>'+bar(values[i],100)+'</div>').join('')+'</div>'
}
function whyChoice(t){
 const p=P[top().id],l=w.life[p.id],a=l.choices.find(c=>c.t===t)
 if(!a)return
 modal('<div class="eyebrow">'+icon('spark',16)+p.name+' · '+Life.names[a.key]+'</div><small>'+cnDate(t)+'　'+E.time(t)+'　'+a.weather+' · '+a.feeling+'</small>'+
  '<h2>'+a.act+'</h2><blockquote>'+a.why+'</blockquote><h3>当时也考虑过</h3><p>'+a.alternative+' · '+S[a.otherSite].name+'</p>'+
  '<h3>做决定时</h3>'+gauges(a.state)+tip('数值记录在出发前。性格、天候、职责和最近做过的事也会影响选择。')+
  '<div class="jump">'+btn('site',a.site,icon('pin',15)+S[a.site].name+arrow,'link')+'</div>')
}
function heartPage(p,l){
 const g=l.goal,current=Life.stage(g),week=[l.dayStats,...l.weekly].reverse()
 const daily=week.map(d=>'<div class="'+(d.steps?'tended':'')+'"><span>'+E.stamp(d.day*E.DAY).slice(-2)+'日</span><b>'+d.choices+'</b><i></i></div>').join('')
 return '<div class="inner"><div class="eyebrow">'+icon('pulse',16)+'此刻 · '+Life.mood(l)+'</div><p>'+l.active.why+'</p>'+
 gauges([l.energy,l.hunger,l.alone,l.safety])+'<div class="care">牵挂　'+Life.concern(p,l)+'</div></div>'+
 section('心愿','<small>已如愿 '+l.wins+' 次</small>')+
 '<div class="story wish"><div class="eyebrow">'+icon('leaf',16)+E.stamp(g.since).slice(5).replace('-',' 月 ')+' 日许下</div><h3>'+g.title+'</h3>'+
 g.steps.map((s,i)=>'<div class="phase '+(i===current?'present':i<current?'done':'')+'"><i>'+(i<current?'✓':i+1)+'</i>'+s+'</div>').join('')+
 bar(g.points,g.marks[2])+'<small>投入 '+g.points+' / '+g.marks[2]+' 天 · '+(l.dayStats.steps?(g.points?'今天已出过力':'今天刚换心愿'):'今天尚未投入')+'</small></div>'+
 section('最近的选择','<small>点开看当时的想法</small>')+
 (l.choices.map(c=>btn('choice',c.t,'<span><small>'+ago(c.t)+' · '+c.feeling+' · '+S[c.site].name+'</small>'+c.act+'</span>'+arrow,'choice')).join('')||tip('这一段沿用原有作息。等到可以自己安排的时刻，选择会记在这里。'))+
 section('这几天','<small>共 '+week.reduce((n,d)=>n+d.talks,0)+' 次交谈</small>')+
 '<div class="week">'+daily+'</div>'+tip('数字是每天做选择的次数。金点标记为心愿出力的日子。')+
 section('性格倾向')+Life.axes.map((name,i)=>'<div class="stock"><span>'+name+'</span>'+bar(l.traits[i],100)+'<strong>'+l.traits[i]+'</strong></div>').join('')+
 (l.awards.length?section('心愿足迹')+feed(l.awards):'')
}
function islandLife(){
 if(!w.life)return ''
 const count=k=>w.life.reduce((n,l)=>n+l.dayStats[k],0)
 const wishes=w.life.flatMap(l=>l.awards).sort((a,b)=>b.t-a.t)
 return section('百人心事','<small>今日已有 '+count('choices')+' 次选择</small>')+
 '<div class="story"><div class="eyebrow">'+icon('leaf',16)+'今天，'+count('steps')+' 人为心愿出过力</div>'+
 ['atlas','craft','lore','care'].map((k,i)=>{
  const ids=P.filter(p=>w.life[p.id].goal.key===k)
  if(!ids.length)return ''
  const p=ids.find(p=>fav(p.id))||ids.find(p=>w.life[p.id].dayStats.steps)||ids[0]
  return btn('mind',p.id,avatars(p.id,30)+'<span>'+['探察风物','学习手艺','留住旧事','照应邻里'][i]+' · '+ids.length+' 人<small>'+p.name+'想'+w.life[p.id].goal.title+'</small></span>'+arrow,'choice')
 }).join('')+'</div>'+(wishes.length?section('心愿足迹')+feed(wishes,3):'')
}
function hero(){
 const awake=active().filter(p=>p.job!=='幼童')
 if(!awake.some(p=>p.id===featured))featured=awake.find(p=>fav(p.id))?.id??awake.find(p=>[25,31,30].includes(p.id))?.id??awake[0]?.id??0
 const p=P[featured],a=E.status(p,w.t,w)
 const tag=a.kind==='work'?'当值中':a.kind==='walk'?'在路上':a.kind==='sleep'?'安睡中':'清醒中'
 return '<div class="focusHeader"><span class="eyebrow">'+icon('eye',17)+'观察一人</span>'+btn('shuffle',0,icon('refresh',14)+'换一位','link')+'</div><article class="hero">'+
 '<div class="personLead">'+btn('person',p.id,avatars(p.id,64)+'<div><h2>'+p.name+'</h2><small>'+job(p)+'</small></div>','reslink')+star(p.id)+'</div>'+
 btn('person',p.id,'<div class="briefline"><span>'+icon('pin',14)+label(a)+'</span><i></i>'+tag+'</div><div class="doing">'+a.act+' '+arrow+'</div>','inspect')+glimpse(p)+'</article>'
}
const eventColor=e=>e.dialog?'dialogue':['共建','落成','收成','公仓','进展','圆愿'].includes(e.type)?'works':''
function lineOf(e){
 const d=eventColor(e)
 const text=e.who.reduce((s,id)=>s.replace(P[id].name,'<em>'+P[id].name+'</em>'),e.text)
 return btn('event',e.id,'<time>'+ago(e.t)+'</time><i></i><div><label>'+icon(e.dialog?'chat':S[e.place].icon,14)+S[e.place].name+'<span>'+e.type+'</span></label><p>'+text+'</p></div>','entry '+d)
}
function feed(events,limit=20){
 return '<div class="timeline">'+events.slice(0,limit).map(lineOf).join('')+'</div>'+(events.length?'':tip('这段时间还没有留下记录。'))
}
function live(){
 const group=active().length
 const feedRows=w.events.filter(e=>eventsFilter==='全部'||eventsFilter==='交谈'&&e.dialog||eventsFilter==='心愿'&&e.goal||eventsFilter==='关注'&&e.who.some(fav))
 return '<div class="pad"><div class="population">'+btn('tab','people',icon('users',17)+'<b>100</b> 岛民 '+arrow,'link')+'<span><i class="led"></i>'+group+' 清醒</span><span>'+icon('moon',14)+(100-group)+' 安睡</span></div>'+
 hero()+section('岛上见闻','<select aria-label="筛选见闻" id="eventFilter">'+['全部','交谈','心愿','关注'].map(i=>'<option '+(eventsFilter===i?'selected':'')+'>'+i+'</option>').join('')+'</select>')+
 feed(feedRows,25)+btn('journal',0,'按日期查阅 '+arrow,'wide')+'</div>'
}
function familyPage(p){
 const f=F[p.family]
 const gen=['长辈','中辈','晚辈']
 return '<div class="story"><div class="eyebrow">'+icon('home')+f.house+' · '+f.surname+'家</div><h3>'+f.item+'</h3><p>'+f.history+'</p></div>'+
 '<div class="familyTree">'+gen.map((n,i)=>'<section><label>'+n+'</label><div>'+f.members.filter(a=>P[a].g===i).map(a=>btn('person',a,avatars(a,41)+'<strong>'+P[a].name+'</strong><small>'+(a===p.id?'本人':p.kin.find(k=>k.id===a)?.label||'亲属')+'</small>',a===p.id?'self':'')).join('')+'</div></section>').join('')+'</div>'+
 section('相识的人')+peopleLinks(p)
}
function peopleLinks(p){
 const u=P.filter(q=>q.id!==p.id&&q.family!==p.family).map(q=>({q,...E.relation(w,p.id,q.id)})).filter(r=>r.n||r.q.id===p.friend||r.q.friend===p.id||p.mentor===r.q.id).sort((a,b)=>b.bond-a.bond)
 return u.slice(0,10).map(({q,bond,n})=>resident(q,(p.mentor===q.id?'前辈':bond>=65?'好友':bond<34?'有隔阂':'相识')+' · 留下 '+n+' 段对话',false)).join('')
}
function person(id){
 const p=P[id],a=E.status(p,w.t,w),notes=w.notes[id],f=F[p.family],birthday=p.dob.join('.')
 const s='<div class="pad">'+head('岛民档案')+'<div class="profile"><div class="personLead">'+avatars(id,80)+'<div><h2>'+p.name+'</h2><small>'+job(p)+' · '+p.sex+'</small></div>'+star(id)+'</div>'+
 btn('locate',id,icon('target',16)+label(a)+' · '+a.act,'locate')+
 '<div class="traits">'+[...p.traits,p.night?'值夜班':p.g===0?'长辈':'洄屿出生'].map(x=>'<span>'+x+'</span>').join('')+'</div></div>'+
 chips(w.life?['近况','心事','亲友','记忆']:['近况','亲友','记忆'],'sub',sub==='life'?'近况':sub)
 if(sub==='心事'&&w.life)return s+heartPage(p,w.life[id])+'</div>'
 if(sub==='亲友')return s+familyPage(p)+'</div>'
 if(sub==='记忆'){
  const stories=Object.keys(w.lore[id]).map(Number).sort((a,b)=>w.lore[id][b].t-w.lore[id][a].t)
  return s+section('听过的家族旧事','<small>'+stories.length+' / 20 户</small>')+stories.map(k=>btn('lore',k+'-'+id,icon('book',16)+'<span>'+F[k].house+' · '+F[k].item+'</span>'+arrow,'oral')).join('')+section('亲历片段')+feed(notes)+'</div>'
 }
 const today=E.itinerary(p,dayOf(w.t),w).filter(l=>l[0]<=w.t%1440).reverse()
 return s+'<div class="bio"><p>生于 '+birthday+'，住在'+S[p.home].name+'。平时喜欢'+p.hobby+'。</p>'+
 btn('site',p.home,icon('home',15)+f.house+' · 同住 '+f.members.length+' 人 '+arrow,'link')+'</div>'+
 glimpse(p)+section('今天的足迹')+'<div class="agenda">'+today.map((m,i)=>btn('site',m[1],'<time>'+E.time(m[0])+'</time><span>'+(i===0?a.act:m[2])+'<small>'+S[m[1]].name+'</small></span>',i===0?'now':'')).join('')+'</div>'+
 section('最近见闻')+feed(notes,4)+'</div>'
}
function head(t){return '<div class="backrow">'+btn('back',0,icon('back',19)+'返回','link')+'<small>'+t+'</small></div>'}
function site(id){
 const l=S[id],here=at(id)
 const family=l.members?section('住在这里')+l.members.map(a=>resident(P[a],job(P[a]),false)).join(''):''
 return '<div class="pad">'+head('地志')+'<div class="story place"><h2>'+icon(l.icon,23)+l.name+'</h2><p>'+l.story+'</p>'+btn('locate',id,icon('target',16)+'定位','link')+'</div>'+
 section('此刻在这里','<small>'+here.length+' 人</small>')+(here.length?here.map(p=>resident(p)).join(''):tip('这里暂时没有人。'))+family+section('此地见闻')+feed(w.events.filter(e=>e.place===id),8)+'</div>'
}
function diaryDay(day){
 const n=day*1440
 let items=w.events.filter(e=>dayOf(e.t)===day)
 if(daysCache.has(day))return daysCache.get(day)
 if(w.events.at(-1)?.t>n&&n>=E.epoch){
   const ev=[];E.run(E.empty(),Math.min(w.t,n+1439),e=>{if(e.t>=n)ev.push(e)});items=ev.reverse();if(day<dayOf(w.t))daysCache.set(day,items)
 }
 return items
}
async function loadDay(d){
  if(!connected||d>=dayOf(w.t)||daysCache.has(d))return
  const target=top()
  try{
   const res=await fetch('/api/day?d='+d)
   if(!res.ok)throw Error()
   daysCache.set(d,await res.json())
  }catch{daysCache.set(d,diaryDay(d))}
  if(target===top())render()
}
function dailySummary(items){
 const count=ty=>items.filter(e=>e.type===ty).length
 const daysActions=items.filter(e=>e.dialog)
 const clans=items.filter(e=>e.trail).sort((a,b)=>b.trail.chain.length-a.trail.chain.length)
 const chosen=['圆愿','落成','进展','追问','生日','和解','收成','争执','交谈','共建','当值','天候'].map(type=>items.find(e=>e.type===type)).find(Boolean)
 const intro=daysActions.length+' 场交谈，'+count('口述')+' 次旧事传讲，'+count('共建')+' 次合力施工。'
 return '<div class="story digest"><div class="eyebrow">'+icon('book',16)+'当日摘记</div>'+
 (chosen?btn('event',chosen.id,chosen.text+arrow,'headline'):'')+'<p>'+intro+'</p>'+
 (clans[0]?btn('event',clans[0].id,icon('chat',14)+F[clans[0].trail.k].house+'的旧事，传到了第 '+clans[0].trail.chain.length+' 个人'+arrow,'link'):'')+'</div>'
}
function journal(){
 const d=dayOf(w.t)-top().offset,n=d*1440
 if(connected&&top().offset>0&&!daysCache.has(d)){loadDay(d);return '<div class="pad">'+head('岛屿日录')+tip('正在翻阅旧册…')+'</div>'}
 const items=diaryDay(d)
 const group=items.filter(e=>journalFilter==='全部'||journalFilter==='交谈'&&e.dialog||journalFilter==='旧事'&&e.trail||journalFilter==='心愿'&&e.goal||journalFilter==='大事'&&['圆愿','落成','追问','和解','争执','生日','收成'].includes(e.type)||journalFilter==='关注'&&e.who.some(fav))
 return '<div class="pad">'+head('岛屿日录')+
 '<div class="calendar">'+(n>E.epoch?btn('prev',1,icon('back'),'circle','前一天'):'<i></i>')+'<input type="date" id="dateInput" aria-label="日录日期" min="'+E.stamp(E.epoch)+'" max="'+E.stamp(w.t)+'" value="'+E.stamp(n)+'">'+(top().offset>0?btn('prev',-1,icon('next'),'circle','后一天'):'<i></i>')+'</div>'+
 tip((n<E.launch?'开岛前推演 · ':'')+items.length+' 条记录')+dailySummary(items)+chips(['全部','交谈','旧事','心愿','大事','关注'],'journalFilter',journalFilter)+
 feed(group,group.length)+'</div>'
}
function archive(){
 const project=E.projects[w.project%E.projects.length]
 let s='<div class="pad">'+section('洄屿岛志',btn('journal',0,icon('book',16)+'日录','link'))+chips(['岛况','沿革','家谱'],'islandTab',historyTab==='today'?'岛况':historyTab)
 if(historyTab==='沿革')return s+'<div class="chronicle">'+chronicles.map(([year,name,story])=>'<article><time>'+year+'</time><h3>'+name+'</h3><p>'+story+'</p></article>').join('')+
 '<article><time>2026.12.15 — 16</time><h3>开岛前两日</h3><p>根据各家作息和当日天候推演的两天往事，作为初始记忆保留。</p></article>'+
 w.completed.slice().reverse().map(([name,t])=>'<article><time>'+cnDate(t)+'</time><h3>'+name+'</h3><p>邻里合力完成。</p></article>').join('')+'</div></div>'
 if(historyTab==='家谱')return s+tip('二十户人家，三代岛民。点选宅院可查看住户。')+F.map(f=>btn('site',f.id,'<div><strong>'+f.house+'</strong><small>'+f.surname+'家 · '+f.members.length+' 人</small></div><span class="pile">'+f.members.map(id=>avatars(id,31)).join('')+'</span>'+arrow,'house')).join('')+'</div>'
 return s+'<div class="story"><div class="eyebrow">'+icon('hammer',16)+'合力共建</div><h3>'+project[0]+'</h3><p>'+project[3]+'</p>'+bar(w.done,project[2])+btn('site',project[1],w.done+' / '+project[2]+' 道工序 · '+S[project[1]].name+arrow,'link')+'</div>'+
 islandLife()+section('公仓存量')+['口粮','淡水','木料'].map((v,i)=>'<div class="stock"><span>'+v+'</span>'+bar(w.stock[i],[1600,2200,550][i])+'<strong>'+w.stock[i]+[' 份',' 桶',' 份'][i]+'</strong></div>').join('')+
 section('岛上各处')+'<div class="placegrid">'+locations.map(l=>btn('site',l.id,icon(l.icon,16)+l.name+'<small>'+at(l.id).length+'</small>')).join('')+'</div>'+
 section('最早的记录')+feed(Object.values(w.first).filter(e=>['口述','追问','和解','生日','落成'].includes(e.type)).reverse(),5)+
 section('记录存档')+tip((connected?'本机服务 · 自动归档':'本地推演 · 再次打开时按实时时间续算')+'<br>从 2026.12.15 至今，共记录 '+w.stats.encounters+' 次交谈。')+btn('download',0,icon('down')+'导出当前快照','wide')+'</div>'
}
function modal(body){
 $('dialogBody').innerHTML='<div class="dismiss">'+btn('dismiss',0,icon('close'),'circle','关闭')+'</div>'+body
 if(!dialog.open)dialog.showModal()
}
function trail(chain){
 return '<div class="trail">'+chain.map(id=>btn('person',id,avatars(id,32)+P[id].name)).join(icon('next',13))+'</div>'
}
function seeStory(ref){
 const [k,id]=ref.split('-').map(Number),l=w.lore[id][k]
 modal('<div class="eyebrow">家族口述 · '+F[k].house+'</div><h2>'+F[k].item+'</h2><p>'+F[k].history+'</p><h3>传讲路径</h3>'+trail(l.chain)+tip(l.chain.length===1?'自幼熟知的本家故事':cnDate(l.t)+' '+E.time(l.t)+' · '+P[id].name+'第一次听见这个故事。'))
}
function seeEvent(id){
 let e=w.events.find(e=>e.id===id)
 if(!e)e=w.notes.flat().find(e=>e.id===id)
 if(!e&&w.life)e=w.life.flatMap(l=>l.awards).find(e=>e.id===id)
 if(!e)e=Object.values(w.first).find(x=>x.id===id)
 if(!e)e=diaryDay(dayOf(Number(id.split('-')[0]))).find(e=>e.id===id)
 if(!e)return
 modal('<div class="eyebrow">'+icon(S[e.place].icon)+S[e.place].name+' · '+e.type+'</div><small>'+cnDate(e.t)+'　'+E.time(e.t)+(e.t<E.launch?'　开岛前推演':'')+'</small><h2>'+e.text+'</h2>'+
 (e.dialog?e.dialog.map((line,i)=>'<div class="speech">'+avatars(e.who[i],40)+'<div><small>'+P[e.who[i]].name+'</small><p>'+line+'</p></div></div>').join('')+tip(e.change===0?'两人彼此熟悉。':'亲近度变化 '+(e.change>0?'+':'')+e.change):e.thought?'<blockquote>“'+e.thought+'”</blockquote>':'')+
 (e.trail?'<h3>传讲路径</h3>'+trail(e.trail.chain):'')+'<div class="jump">'+e.who.map(p=>btn('person',p,P[p].name+arrow,'link')).join('')+btn('site',e.place,icon('pin',15)+S[e.place].name,'link')+'</div>')
}
function guide(){
 modal('<div class="eyebrow">'+icon('eye')+'观察说明</div><h2>洄屿 · 一座与世隔绝的岛</h2><p>二十户人家，三代同岛。你可以听见他们说了什么，但他们无法感知你的注视。</p><h3>看见一个人</h3><p>轻点地名、屋舍或岛民姓名。漫游时拖动画面环顾，用 WASD 或方向键移动，按住 Shift 加快。手机用左下摇杆移动。滚轮或双指缩放。点岛民跟随，拖动绕他转，移动即可离开。M 查看全岛，F 跟随，H 收起或展开面板。双击地面走近，点小地图展开全岛。R 回到码头，右上角可切换到画卷。点击星标可关注，见闻里可以只看关注的人。</p><h3>时间与记录</h3><p>时间与北京时间同步，无法快进。潮汐、天气和生活由本地规则模拟。岛志会选记当日的见闻，深夜的记录较少。2026 年 12 月 15 日和 16 日为开场推演。更早的历史为虚构口述。</p><h3>心事 · V0.2</h3><p>点「心事」可以看见此人的感受、牵挂和心愿。点开一条选择，可查看做决定时的状态和另一个备选行动。睡眠、正餐及值守地点仍按作息安排。新规则从北京时间 '+cnDate(Life.start)+' '+E.time(Life.start)+' 起生效，早先的经历原样保留。</p><p>没有连接 AI。对话、感想和追问来自预写素材，事件由情境选择。'+(connected?'本机服务已连接，浏览器关闭后仍可写入岛志。':'独立页面按固定种子和当前时间重建岛况。关闭后，下次会补算这段时间。')+'</p>')
}
function render(keep=false,center=false){
 if(!w)return
 const y=keep?reader.scrollTop:0
 const info=top()
 $('tabs').innerHTML=[['live','pulse','此刻'],['people','users','岛民'],['history','book','岛志']].map(([k,i,n])=>btn('tab',k,icon(i,18)+n,k===tab?'selected':'')).join('')
 reader.innerHTML=info?(info.type==='person'?person(info.id):info.type==='site'?site(info.id):journal()):tab==='people'?roster():tab==='history'?archive():live()
 if($('find')){$('find').value=query;$('rows').innerHTML=showAll();$('find').oninput=e=>{query=e.target.value;$('rows').innerHTML=showAll()}}
 if($('dateInput'))$('dateInput').onchange=e=>{
  const d=Math.floor(e.currentTarget.valueAsNumber/86400000)
  if(Number.isFinite(d)&&d>=dayOf(E.epoch)&&d<=dayOf(w.t)){top().offset=dayOf(w.t)-d;render()}
 }
 if($('eventFilter'))$('eventFilter').onchange=e=>{eventsFilter=e.target.value;render(true)}
 reader.scrollTop=y
 mapView.refresh(w,detail(),center)
 $('follow').hidden=!detail()
 if(detail())$('follow').innerHTML=icon('target',15)+(info.type==='person'?P[info.id].name:S[info.id].name)+icon('close',14)
}
function download(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({title:'洄屿',source:connected?'sqlite':'local',date:E.stamp(w.t),people:P,families:F,state:w})],{type:'application/json'}))
 a.download='洄屿-'+E.stamp(w.t)+'-'+E.time(w.t).replace(':','')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-k]');if(!b)return
 const {k,id}=b.dataset
 if(dialog.open)dialog.close()
 if(k==='person'||k==='site'||k==='journal')visit(k,k==='person'?Number(id):id)
 else if(k==='mind')visit('person',Number(id),'心事')
 else if(k==='choice')whyChoice(Number(id))
 else if(k==='tab'){tab=id;stack=[];render(false,true)}
 else if(k==='back')back()
 else if(k==='fav')toggle(Number(id))
 else if(k==='event')seeEvent(id)
 else if(k==='lore')seeStory(id)
 else if(k==='locate')mapView.locate()
 else if(k==='prev'){top().offset+=Number(id);render()}
 else if(k==='sub'){top().sub=sub=id;render()}
 else if(k==='filter'){listMode=id;render()}
 else if(k==='journalFilter'){journalFilter=id;render()}
 else if(k==='islandTab'){historyTab=id;render()}
 else if(k==='download')download()
 else if(k==='shuffle'){
  const choices=active().filter(p=>p.id!==featured&&p.job!=='幼童')
  featured=choices[Math.floor(Math.random()*choices.length)]?.id??0;render(true)
 }
})
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open&&stack.length)back()})
$('follow').onclick=back
$('guide').innerHTML=icon('info',20);$('guide').onclick=guide
$('expand').innerHTML=icon('expand',19)
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{note('当前浏览器不支持全屏显示')}}
document.onfullscreenchange=()=>{$('expand').innerHTML=icon(document.fullscreenElement?'exit':'expand',19);$('expand').title=document.fullscreenElement?'退出全屏':'全屏'}
let ac=null
$('sound').innerHTML=icon('mute',20)
$('sound').onclick=async()=>{
 try{
 if(!ac){
  ac=new AudioContext()
  const buffer=ac.createBuffer(1,ac.sampleRate*8,ac.sampleRate),data=buffer.getChannelData(0)
  let prev=0
  for(let i=0;i<data.length;i++){prev=.88*prev+.12*(Math.random()*2-1);data[i]=prev}
  for(let i=0;i<2;i++){
   const src=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter(),lfo=ac.createOscillator(),amp=ac.createGain()
   src.buffer=buffer;src.loop=true;src.playbackRate.value=i?1.3:.58
   f.type='lowpass';f.frequency.value=i?1850:540
   lfo.frequency.value=i?.11:.069;g.gain.value=i?.084:.16;amp.gain.value=g.gain.value*.74
   lfo.connect(amp).connect(g.gain);lfo.start();src.connect(f).connect(g).connect(ac.destination);src.start()
  }
  await ac.resume()
 }else if(ac.state==='running')await ac.suspend();else await ac.resume()
 const on=ac.state==='running'
 $('sound').innerHTML=icon(on?'volume':'mute',20);$('sound').title=on?'关闭海浪声':'开启海浪声';$('sound').setAttribute('aria-label',$('sound').title)
 }catch{note('浏览器未能开启海浪声')}
}
function header(t){
 const date=new Date(t*60000),h=date.getUTCHours(),sky=E.sky(t),a=E.tide(t)
 $('today').textContent=(date.getUTCMonth()+1)+'月'+date.getUTCDate()+'日　周'+chars[date.getUTCDay()]
 $('climate').innerHTML=icon(sky.wet?'rain':sky.type?'cloud':h<6||h>=18?'moon':'sun',20)+sky.name+'　'+sky.temp+'°C'
 const path=Array.from({length:75},(_,i)=>(i?'L':'M')+i*2+','+(28-E.tide(t+(i-37)*10).level*8)).join('')
 const yy=28-a.level*8
 $('tides').innerHTML='<div>'+icon('waves',18)+(a.rising?'涨潮':'退潮')+'<b>'+a.level.toFixed(2)+' m</b></div><svg width="148" height="34" viewBox="0 0 148 34"><path d="'+path+'V34H0Z" fill="#83dde2" opacity=".12"/><path d="'+path+'" fill="none" stroke="#91e3e2" stroke-width="1.5"/><path d="M74 0V34" stroke="#fff9" stroke-dasharray="2 3"/><circle r="3.3" cx="74" cy="'+yy+'" fill="#ffda94"/></svg>'
}
async function update(){
 let t=E.minute()
 $('clock').innerHTML=E.time(t)+'<small>:'+String(new Date().getSeconds()).padStart(2,'0')+'</small>'
 if(t===latest||updating)return
 updating=true
 try{
  header(t)
  if(server){
   try{
    const r=await fetch('/api/world',{cache:'no-store',signal:AbortSignal.timeout(3500)})
    if(!r.ok)throw Error()
    w=await r.json();connected=true
   }catch{connected=false}
  }
  if(!connected){
   if(!w)for(const key of ['huiyu.state.3','huiyu.state.2']){
    try{
     const snap=JSON.parse(localStorage.getItem(key))
     if(E.compatible(snap)&&snap.t<=t){w=snap;break}
    }catch{}
   }
   w=E.run(w||E.empty(),t)
   try{localStorage.setItem('huiyu.state.'+w.version,JSON.stringify(w))}catch{}
  }
  $('live').title=connected?'东八区 1∶1 · 本机服务运行中':'东八区 1∶1 · 本地推演'
  if(top()?.type==='journal'&&top().offset>0&&latest&&dayOf(t)>dayOf(latest))top().offset+=dayOf(t)-dayOf(latest)
  latest=t
  if(['find','eventFilter','dateInput'].includes(document.activeElement?.id))mapView.refresh(w,detail())
  else render(true)
 }finally{updating=false}
}
update();setInterval(update,1000);document.onvisibilitychange=()=>{if(!document.hidden)update()}
})()
