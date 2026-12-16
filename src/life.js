// 洄屿 0.2。所有时间为东八区整分钟。决策只读世界与个人经历，不读取浏览器或观察者。
(function(root){
'use strict'
function createLife({P,F,S,DAY,rand,pick,clamp,sky,age,plan,status,travel,relation,pairKey,projects,tell,store,solo}){
 const start=Date.parse('2026-12-17T02:35:00+08:00')/60000+480
 const limit=n=>clamp(Math.round(n),0,100)
 const axes=['好奇心','亲和力','进取心','谨慎度','责任心']
 // 形容词 → 五个可解释的偏好。个体差异使用与当天选择无关的固定种子。
 const weights={
  沉着:[0,0,0,14,12],好奇:[35,0,6,-10,0],坦率:[1,13,7,-12,0],
  害羞:[0,-25,-4,17,2],温厚:[-4,18,-5,6,14],倔强:[-5,-9,20,-9,12],
  敏锐:[22,0,4,8,6],细致:[7,-3,3,17,20],慢热:[1,-19,0,16,4],
  念旧:[-14,6,-7,14,12],大胆:[18,6,16,-30,0],爽朗:[6,29,2,-9,2],
  寡言:[4,-30,0,7,6],谨慎:[-6,-6,-7,32,10],随和:[0,20,-13,2,0],
  要强:[5,0,32,-7,10],热心:[1,22,0,-4,19],机敏:[18,3,14,-5,3],
  有耐心:[3,3,1,10,21],直率:[1,11,12,-12,-2]
 }
 function character(p){
  return axes.map((_,i)=>limit(41+rand(p.id,i+810)*18+p.traits.reduce((n,k)=>n+(weights[k]?.[i]||0),0)))
 }
 const routes=['atlas','craft','lore','care']
 const names={atlas:'探察',craft:'练习',lore:'记述',care:'帮工',rest:'歇息',food:'加餐',meet:'结伴',quiet:'独处',duty:'当值',walk:'赶路',home:'居家',meal:'用餐',sleep:'安睡'}
 const goals={
  atlas:[
   ['绘一册洄屿风物图','勾出岸线','补上潮痕与水脉','为图册着色'],
   ['写一册岛上物候历','标记第一批叶芽','比对各处花期','整理成册'],
   ['画一张四季星图','辨认北天星群','抄录星位和时刻','校对星图']
  ],
  craft:[
   ['刻出老宅的木版画','描摹门楣','练习顺纹下刀','印出第一张样稿'],
   ['做一套榕树下的竹凳','学扎竹结','弯出凳腿','把坐面编密'],
   ['做一艘能浮水的木船模型','画出船样','削薄两侧船板','调平船身']
  ],
  lore:[
   ['给小辈留一册家书','写下老宅的来历','补齐长辈的回忆','誊清家书'],
   ['编一本岛上的歌谣集','收集旧调','核对唱词','谱成一册'],
   ['为二十家人画一卷旧物志','整理旧物名录','补画器物细节','装订旧物志']
  ],
  care:[
   ['备好一套邻里共用的工具','点清现有物件','整修旧工具','装好公用木箱'],
   ['在岛上办一次种子交换会','整理种袋','写清播种时节','摆好交换摊'],
   ['修整一条雨天也能走的小径','查看缺损','填平泥坑','铺上碎石']
  ]
 }
 const childhood={
  atlas:['画一本海边的颜色','找三种蓝','画浪花','给图画取名字'],
  craft:['做一条小纸船','学折船角','折出船底','涂上颜色'],
  lore:['记住一首家里的童谣','听一遍曲调','跟着打节拍','唱给家人听'],
  care:['给家里种一盆豆苗','挑豆子','学着浇水','画下新叶']
 }
 const affinity={star:0,lake:0,port:0,craft:1,light:1,school:2,old:2,clinic:3,farm:3,tea:3}
 function aspiration(p,l,t){
  const [cur,warm,drive,caution,duty]=l.traits
  const base=[cur+drive*.20,drive+caution*.28,warm+cur*.17,duty+warm*.24]
  const scores=routes.map((k,i)=>base[i]+(affinity[p.site]===i?11:0)+rand(p.id+197*l.wins,i+131)*31-(l.goal?.key===k?47:0))
  const key=routes[scores.indexOf(Math.max(...scores))]
  const variant=(p.id+l.wins)%3
  const parts=age(p,t)<10?childhood[key]:goals[key][p.hobby.includes('木船')&&key==='craft'?2:variant]
  // 每件心愿需要不同的投入，只有在个人时间里持续做过才算一天。
  const effort={atlas:[25,36,34],craft:[18,27,22],lore:[21,28,33],care:[18,24,31]}
  const span=age(p,t)<10?14:effort[key][goals[key].indexOf(parts)]
  const marks=[Math.ceil(span/8),Math.floor(span*.46),span+Math.floor(rand(p.id,l.wins+143)*5)]
  return {key,title:parts[0],steps:parts.slice(1),marks,since:t,points:0}
 }
 function stage(g){return g.marks.findIndex(n=>g.points<n)}
 function mood(l){
  if(l.energy<20)return '疲惫'
  if(l.hunger>=76)return '饥肠辘辘'
  if(l.safety<40)return '不安'
  if(l.spirit<40)return '低落'
  if(l.alone>68)return '想念'
  if(l.spirit>72)return '喜悦'
  if(l.energy>=78&&l.spirit>55)return '轻快'
  return l.spirit>58?'舒心':'平静'
 }
 function concern(p,l){
  if(l.safety<42)return '担心天色一变，路就不好走了。'
  if(l.alone>64)return '有一阵子没好好跟人说话了。'
  if(l.grudge!==null)return '还在想和'+P[l.grudge].name+'闹别扭的事。'
  return ['怕有些地方还没看过就变了样。','怕自己没把手艺练到家。','怕长辈的声音和往事一起淡掉。','担心有人需要帮忙，自己却没留意。'][routes.indexOf(l.goal.key)]
 }
 function init(w,t){
  w.version=3
  w.changedAt=start
  w.life=P.map(p=>{
   const a=status(p,t-1),asleep=a.kind==='sleep'
   const dispute=w.notes[p.id].find(e=>e.type==='争执'&&w.unresolved[pairKey(...e.who)])
   const l={traits:character(p),energy:(asleep?68:57)+Math.floor(rand(p.id,530)*15)-7,hunger:(asleep?35:44)+Math.floor(rand(p.id,531)*15)-7,alone:Math.max(14,47-4*w.notes[p.id].filter(e=>e.dialog).length),
    safety:74,spirit:dispute?42:55,grudge:dispute?dispute.who.find(x=>x!==p.id):null,
    awards:[],wins:0,choices:[],counts:{},skills:{atlas:0,craft:0,lore:0,care:0},weekly:[],day:-1,
    routine:[],arrival:t,active:null,dayStats:null,scenes:0}
   l.goal=aspiration(p,l,t)
   return l
  })
 }
 const role=(p,key)=>p.job==='幼童'?'在家人身旁'+({atlas:'画海的颜色',lore:'学唱歌谣',craft:'试折纸船',care:'照看豆苗'}[key]||'玩耍'):null
 function task(p,l,key,t){
  const g=l.goal
  if(g.key===key)return (p.job==='幼童'?'在家人身旁':'')+g.steps[stage(g)]
  if(role(p,key))return role(p,key)
  const verbs={
   atlas:['记录风和云的方向','画下眼前的轮廓','在图上补一个地名','观察光线的变化'],
   craft:['拿边角料练手','修补随身用的小物','画下工具的结构','试做新的纹样'],
   lore:['整理听来的家族旧事','记下长辈的方言','抄录老岛志的一页','整理旧物的名字'],
   care:['整理公用的器具','替邻里清扫落叶','修补公用的竹篮','把散落的杂物收好']
  }
  return pick(verbs[key],t,p.id)
 }
 function reason(p,l,k,wet,urgent,project){
  const [cur,warm,drive,,duty]=l.traits
  if(k==='rest')return l.energy<36?'精力只剩 '+l.energy+'，先缓一缓再做别的。':l.spirit<43?'心里还不太痛快，想安静休息一会儿。':'留点力气给下一段活。'
  if(k==='food')return '饥饿感到了 '+l.hunger+'，先吃点东西再忙。'
  if(k==='meet')return l.grudge!==null&&!urgent?'还惦记着上次的争执，想找个机会说开。':l.alone>45?'有点想念人声了，想找个伴。':warm>=60?'喜欢有人作伴，想听听邻里的新鲜事。':'想和熟人坐一坐。'
  if(k==='quiet')return wet?'外面在下雨，想在檐下做点喜欢的事。':l.spirit<46?'心里有些乱，想独自理一理。':'给自己留点时间，想'+p.hobby+'。'
  if(k==='duty')return urgent?'值守时不能走远，要把手里的事做好。':duty>60?'答应过的事，得先做好。':'照原先的安排，把手头的事做完。'
  if(l.goal.key===k&&!urgent)return '想'+l.goal.title+'，眼下要'+l.goal.steps[stage(l.goal)]+'。'
  if(urgent)return '轮值的空当，想多做一点手头的事。'
  if(k==='atlas')return cur>60?'一直想弄明白周围的变化，打算亲自去看看。':'想多看一眼平日没注意过的地方。'
  if(k==='care'&&p.job==='幼童')return '想在家人旁边帮点小忙。'
  if(k==='care')return '岛上正忙着'+project[0]+'，想出一份力。'
  if(k==='craft')return drive>55?'想把手艺练得更稳些。':'比起出门，今天更愿意专心做点东西。'
  return '怕听来的往事散了，想趁现在记下来。'
 }
 // 一人一条可重放的随机流。不同性格用同一批外界机会与扰动。
 function decide(w,p,l,t,row){
  const [,site,act,kind]=row,young=p.job==='幼童',shift=kind==='work'&&!young
  const required=kind==='sleep'||kind==='meal'||act==='起床洗漱'
  if(required)return {key:kind,site,act,kind,why:kind==='sleep'?'到了歇息的时辰。':kind==='meal'?'跟着家里的饭点补充体力。':'起身准备新的一天。'}
  const [cur,warm,drive,caution,duty]=l.traits
  const weather=sky(t),project=projects[w.project%projects.length]
  const wet=weather.wet,night=t%DAY<380||t%DAY>=1200
  const indoors=wet||night||l.safety<43
  const places=indoors?['tea','school','craft']:['old','lake','port','farm','star','light']
  const pickSite=(xs,seed)=>pick(xs,t,p.id*29+seed)
  const tied=shift||young
  const home=shift?site:p.home
  const options=[]
  function option(key,score,where,action,mode='free'){
   const was=l.choices[0]?.key===key
   const experience=Math.min(7,(l.skills[key]||0)/3)
   const ambition=key===l.goal.key&&!shift&&!l.dayStats.steps?14+drive*.17+stage(l.goal)*2:0
   const noise=(rand(t,p.id*31+options.length+830)-.5)*30
   const value=score+experience+ambition+noise-(was&&key!=='duty'?17:0)
   options.push({key,score:Math.round(value*10),site:where,act:action,kind:mode})
  }
  const tired=Math.max(0,59-l.energy),hungry=Math.max(0,l.hunger-38)
  const safe=Math.max(0,60-l.safety)
  if(shift)option('duty',32+duty*.44+drive*.1,site,act,'work')
  option('rest',8+tired*1.85+safe*.23+Math.max(0,50-l.spirit)*.5+caution*.15,home,shift?'留在岗位上稍歇':'小睡片刻','home')
  if(l.hunger>=45&&w.stock[0]>0)option('food',14+hungry*1.72,home,shift?'吃带来的干粮':'吃点家里的干粮','meal')
  const socialScore=warm*.55+l.alone*.92+(l.grudge===null?0:5)-tired*.15
  const meeting=l.grudge===null?null:relation(w,p.id,l.grudge).place
  const revisit=meeting&&!meeting.startsWith('h')&&!indoors&&rand(t,p.id*29+55)<.64
  const gathering=young?p.home:shift?site:revisit?meeting:pickSite(indoors?['tea',p.home]:['old','port','tea',p.home],10)
  option('meet',socialScore-(shift?13:0),gathering,shift?'当班时找同伴搭话':gathering===p.home?'在家等家人闲聊':'到常去的地方找人说话',shift?'work':'free')
  if(!shift)option('quiet',52-warm*.39+(wet?9:0)+safe*.55+Math.max(0,52-l.spirit)*.35,p.home,p.hobby,'home')
  const goalSite=l.goal.key==='care'?['craft','farm','old'][Math.max(0,goals.care.findIndex(g=>g[0]===l.goal.title))]:null
  const destinations={atlas:pickSite(places,12),craft:pickSite(['craft',p.home],13),lore:pickSite(indoors?['tea',p.home]:['old','school','tea'],14),care:goalSite||project[1]}
  const scores={atlas:cur*.68+8+(.5-caution/100)*12-(wet?13:0),
    craft:drive*.51+caution*.2+6+(wet?6:0),lore:warm*.29+cur*.29+8,
    care:duty*.48+warm*.21+6+(project[1]===p.site?5:0)-(wet?7:0)}
  for(const k of routes){
   const at=tied?home:destinations[k]
   if(shift&&routes[affinity[site]]!==k)continue
   const action=shift?({atlas:'核对周围的变化，补记一笔',craft:'在值守处检修用具',lore:'整理手边的旧记录',care:'整理工作用的物件'}[k]):task(p,l,k,t)
   option(k,scores[k]-tired*.4+Math.max(-7,(l.spirit-55)*.12)-(shift?6:0),at,action,shift?'work':'free')
  }
  options.sort((a,b)=>b.score-a.score)
  const winner=options[0]
  winner.why=reason(p,l,winner.key,wet,shift,project)
  winner.alternative=options[1].act
  winner.otherSite=options[1].site
  winner.feeling=mood(l)
  winner.weather=weather.name
  winner.state=[l.energy,l.hunger,l.alone,l.safety]
  winner.t=t
  return winner
 }
 function mark(w,p,l,t,sink){
  const a=l.active,k=a.key
  l.due=0
  l.skills[k]++
  if(k!==l.goal.key||a.kind==='work'||l.dayStats.steps)return
  const g=l.goal,at=stage(g)
  g.points++
  l.dayStats.steps++
  l.spirit=limit(l.spirit+3)
  if(g.points!==g.marks[at])return
  const last=at===2
  const e={type:last?'圆愿':'进展',place:a.site,who:[p.id],goal:g.title,phase:at+1,
    text:p.name+'完成了「'+g.steps[at]+'」'+(last?'，终于如愿'+g.title+'。':'，离「'+g.title+'」又近了一步。'),
    thought:last?'打从有这个心愿到今天，已经过了 '+(1+Math.floor(t/DAY)-Math.floor(g.since/DAY))+' 天。':'这一段总算做好了。接下来，'+g.steps[at+1]+'。'}
  store(w,e,sink)
  l.awards.unshift({...e});l.awards.length=Math.min(8,l.awards.length)
  l.spirit=limit(l.spirit+(last?18:9))
  if(last){
   l.wins++
   l.goal=aspiration(p,l,t)
  }
 }
 function needs(w,p,l,t,weather){
  const a=l.active
  if(!a)return
  const arrived=t>=l.arrival
  const sleep=arrived&&a.key==='sleep',eat=arrived&&a.kind==='meal',pause=arrived&&a.key==='rest'
  const [,warm,,caution]=l.traits
  // 固定 15 分钟一拍，使用整数，避免不同浏览器的长期数值漂移。
  const labor=!arrived||a.kind==='work'||a.key==='care'||a.key==='atlas'
  const drain=labor?(t%60===0?1:2):(t%60===0&&a.key!=='quiet'?2:1)
  l.energy=limit(l.energy+(sleep?(t%60===0?2:3):pause?4:eat?0:-drain))
  l.hunger=limit(l.hunger+(eat&&w.stock[0]>0?-25:sleep?t%30===0?1:0:labor&&t%30===0?3:2))
  const comfort=(weather.wet?(a.site===p.home?0:-14):5)+(a.site===p.home?5:0)
  const safe=69+comfort-(w.stock[0]<180?24:0)-(l.grudge!==null?12:0)-(weather.wet?Math.round(caution/10):0)
  l.safety=limit(l.safety+clamp(safe-l.safety,-3,3))
  if(!sleep){
   const growth=t%30===0||warm>=55||t%60===15?1:0
   const company=(a.key==='meet'||eat)&&t>=l.arrival&&P.some(q=>{
    const neighbor=w.life[q.id]
    return q.id!==p.id&&neighbor.active.site===a.site&&neighbor.active.key!=='sleep'&&t>=neighbor.arrival
   })
   l.alone=limit(l.alone+(company?-1:growth))
  }
  const target=58+(sleep?5:0)+(a.key==='quiet'?9:0)+(a.key===l.goal.key?10:0)
    -(l.grudge!==null?14:0)-(l.alone>60?12:0)-(l.hunger>65?13:0)-(l.energy<30?12:0)-(l.safety<50?10:0)
  l.spirit=limit(l.spirit+Math.sign(target-l.spirit))
  // 日子久了会慢慢释怀，关系上的隔阂仍需当面和解。
  if(l.grudge!==null&&t-(l.hurtAt??start)>5*DAY)l.grudge=null
  l.dayStats.energy=Math.min(l.dayStats.energy,l.energy)
 }
 function setChoice(w,p,l,t,row,trace){
  const a=decide(w,p,l,t,row)
  if(trace&&a.t!==undefined)trace(w,p,l,t,row,a)
  l.resume=null
  const previous=l.active?.site||l.routine.at(-1)?.[1]||a.site
  l.active=a
  l.routine.push([t%DAY,a.site,a.act,a.kind])
  const minutes=travel(previous,a.site)
  l.arrival=t+minutes
  if(a.t===undefined)return
  const k=a.key
  l.due=routes.includes(k)?t+minutes+40:0
  // 短暂进食或歇脚后回到原来的职责，不能把整班都当成加餐。
  if(k==='food'||k==='rest'){
   const onDuty=row[3]==='work'&&p.job!=='幼童'
   const next=onDuty?['duty',row[1],row[2],'work']:['home',p.home,p.job==='幼童'?'在家玩积木':'在家整理杂物','home']
   l.resume={at:t+minutes+(k==='food'?15:30),next}
  }
  l.counts[k]=(l.counts[k]||0)+1
  l.dayStats.choices++
  l.dayStats.actions[k]=(l.dayStats.actions[k]||0)+1
  l.choices.unshift(a)
  if(l.choices.length>8)l.choices.pop()
 }
 function step(w,t,sink,trace){
  if(t===start)init(w,t)
  const day=Math.floor(t/DAY),m=t%DAY,weather=t%15===0?sky(t):null
  // 先统一结算刚过去的时间，避免同一分钟先安排的人改变后一个人的感受。
  if(t!==start&&weather)for(const p of P)needs(w,p,w.life[p.id],t,weather)
  for(const p of P){
   const l=w.life[p.id]
   if(l.day!==day){
    if(l.dayStats){l.weekly.unshift(l.dayStats);l.weekly.length=Math.min(6,l.weekly.length)}
    l.dayStats={day,steps:0,choices:0,actions:{},talks:0,energy:l.energy}
    l.day=day
    const a=plan(p,day)
    l.routine=a.filter(row=>row[0]<m).map(row=>row.slice())
    l.index=l.routine.length
    l.next=a[l.index]?.[0]??DAY
    // 保留升级前已经过完的时段和正在途中、用餐或睡眠的状态。
    if(m&&m!==l.next){
     const current=a[l.index-1]
     const before=status(p,t)
     if(before.kind==='work'&&(l.next-m)>=48){
      l.active={site:current[1]}
      setChoice(w,p,l,t,current,trace)
     }else{
      l.arrival=before.since+before.duration
      l.active={key:current[3]==='work'?'duty':current[3],site:current[1],act:current[2],kind:current[3],why:'沿用本时段已有的安排。'}
     }
    }
   }

   if(l.due===t)mark(w,p,l,t,sink)
   if(m===l.next){
    const a=plan(p,day)
    l.due=0
    setChoice(w,p,l,t,a[l.index++],trace)
    l.next=a[l.index]?.[0]??DAY
   }else if(l.resume?.at===t){
    const [key,site,act,kind]=l.resume.next
    l.resume=null
    l.active={key,site,act,kind,why:key==='duty'?'歇过了，继续当班。':'休整之后，做些家里的事。'}
    l.routine.push([m,site,act,kind])
   }
  }
 }
 function respond(w,p,q,type){
  const l=w.life[p.id],bad=type==='争执',makeup=type==='和解'
  l.dayStats.talks++
  l.alone=limit(l.alone-(bad?1:13))
  l.spirit=limit(l.spirit+(bad?-17:makeup?16:6))
  l.safety=limit(l.safety+(bad?-10:5))
  if(bad){l.grudge=q.id;l.hurtAt=w.t}
  if(makeup&&l.grudge===q.id)l.grudge=null
 }
 const openers=['我有个打算，想','等有了空，我想','我眼下最想做的事，就是','最近总惦记着要']
 const replies=['要是哪一步卡住了，我们一起想办法。','等你做成了，记得喊我一声。','先慢慢来吧，我愿意听你讲。','说给我听听，你打算从哪儿开始？']
 const localThings={
  port:'栈桥那头的浮标',star:'昨晚的星图',farm:'水口的石头',light:'灯室的旧铜罩',tea:'新晒的茶叶',
  clinic:'窗边的薄荷',lake:'桥下的水纹',old:'树下的长凳',school:'桌上的旧书',craft:'墙上的工具'
 }
 function talk(w,p,q,t,loc,kind,r){
  const me=w.life[p.id],you=w.life[q.id],item=localThings[loc]||F[p.family].item
  const ref=me.goal,step=ref.steps[stage(ref)]
  const choose=(xs,s)=>pick(xs,t,p.id*51+s)
  if(kind==='争执')return ['在'+S[loc].name+'起了争执',
    choose(['你又没听我把话说完。','你说好要搭把手的。','今天这事不能再拖了。','上回不是这么商量的。'],2),
    choose(['我也有自己的事，我还得'+you.goal.steps[stage(you.goal)]+'。','先别催，我正忙着'+you.active.act+'。','我可没答应。你要忙着'+step+'，别把我也算上。'],9)]
  if(kind==='和解')return ['把上次的误会说开了',
    choose(['那天我没顾着你的感受。','上回我急着'+step+'，说话太冲了。','一直想找机会当面道个歉。','那回在'+S[r.place||loc].name+'，我也有不对的地方。'],3),
    choose(['我也一直惦记着。咱们和好吧。','没事了。一起坐会儿？','那件事就留在昨天吧。','我也想跟你说声抱歉。'],6)]
  const topic=rand(t,p.id+89)
  if(topic<.22)return ['谈起了各自的心愿',choose(openers,8)+ref.title+'。','真巧，我也有个打算，想'+you.goal.title+'。']
  if(topic<.4)return ['聊起了'+ref.title,'我正想着怎么'+step+'。'+(ref.points?'已经为这件事忙了 '+ref.points+' 回了。':''),choose(replies,9)]
  if(topic<.62)return ['谈起'+item,'你留意过'+item+'吗？我想把它画下来。',choose(['要不把'+F[q.family].house+'也画进去？','我看着它，就想起'+F[q.family].house+'那条老路。','画完给我看看。等闲下来，我想'+q.hobby+'。'],5)]
  if(topic<.84)return ['说起各自的住处','从'+F[p.family].house+'过来，我最喜欢经过老榕树。',choose(['从我家走过来，路也不远。','我住在'+F[q.family].house+'，换条路走就能遇见你。','天刚亮的时候，我也爱走那条路。'],6)]
  return ['聊起了闲下来的打算','要是能歇半天，我想'+p.hobby+'。','我呢，想'+q.hobby+'。']
 }
 function scene(w,t,record){
  const block=Math.floor(t/5)
  if(t%5!==Math.floor(rand(block,100)*5))return
  const active=[]
  for(const p of P){
   const a=status(p,t,w)
   if(a.kind!=='sleep'&&a.kind!=='walk'&&a.kind!=='meal')active.push({p,...a})
  }
  // 只按当时人数稀疏采样见闻。生理变化、日程执行、练习积累始终独立运行。
  if(!active.length||rand(t,505)>Math.max(.14,active.length/88))return
  function weight({p}){
   const l=w.life[p.id],miss=Math.min(1,(t-(w.last[p.id]??start-360))/360)
   return (.15+miss)*(.65+rand(t,450+p.id)*.7)/(1+l.scenes*.018)
  }
  let a=active[0],best=weight(a)
  for(const b of active){const v=weight(b);if(v>best){best=v;a=b}}
  const p=a.p,l=w.life[p.id],loc=a.place,now=l.active,project=projects[w.project%projects.length],m=t%DAY
  l.scenes++
  if(now.key!=='rest'&&loc===project[1]&&m>420&&m<1120&&age(p,t)>=15&&w.stock[2]>0&&w.days[0].contributions<9&&rand(t,63)<(now.key==='care'?.76:l.traits[4]/220)){
   w.done++;w.stock[2]--;w.stats.work++;w.days[0].contributions++
   if(w.done===project[2]){
    record('落成',loc,[p.id],p.name+'做完最后一道工序。'+project[5],{project:project[0]})
    w.completed.unshift([project[0],t]);w.project++;w.done=0
   }else record('共建',loc,[p.id],p.name+project[4]+'。'+project[0]+'，已完成 '+w.done+' / '+project[2]+' 道工序。')
   l.spirit=limit(l.spirit+5)
   return
  }
  const others=active.filter(b=>b.place===loc&&b.p.id!==p.id&&w.life[b.p.id].active.key!=='rest')
  const approach=l.grudge!==null&&others.find(b=>b.p.id===l.grudge)
  const other=approach&&now.key==='meet'?approach:pick(others.flatMap(b=>relation(w,p.id,b.p.id).bond>=60?[b,b]:[b]),t,12)
  const chance=now.key==='meet'?.98:now.key==='quiet'?.12:.16+l.traits[1]/250+l.alone/310
  if(other&&now.key!=='rest'&&rand(t,15)<chance){
   const q=other.p,b=q.id,key=pairKey(p.id,b),r=relation(w,p.id,b)
   const dispute=w.unresolved[key]
   const grumpy=l.spirit<44||l.hunger>64||l.energy<31
   const quarrel=!dispute&&rand(t,10)<.05+(grumpy?.14:0)+(100-l.traits[1])/2200&&age(p,t)>=12&&age(q,t)>=12
   const peace=dispute&&rand(t,60)<.25+l.traits[1]/200+(now.key==='meet'?.3:0)
   const wonder=!dispute&&!quarrel&&l.skills.atlas>=6&&l.traits[0]>=62&&
     ['star','lake','port','old'].includes(loc)&&t-(l.pondered||0)>=7*DAY&&rand(t,72)<.15
   if(wonder)l.pondered=t
   const oral=!wonder&&!dispute&&!quarrel&&rand(t,35)<.12+l.traits[0]/500?tell(w,p,q,t):null
   const type=peace?'和解':quarrel?'争执':oral?'口述':wonder?'追问':'交谈'
   const lines=wonder?pick([
    ['谈起潮汐的规律','昨夜水涨得比前夜晚。一直往前推，第一回涨潮是什么时候？','没准没有第一回。明晚咱们再记一次。'],
    ['聊起了岛的来处','老水簿的第一页就有二十户人。第一页之前呢？','要不去问问长辈，看谁还记得更早的说法。'],
    ['谈起夜空','祖辈看到的星星和我们的一样吗？','要是能找到最早的星图，咱们就能对一对。']
   ],t,p.id):oral?.lines||talk(w,p,q,t,loc,type,r)
   const delta=quarrel?-7:peace?6:dispute?0:1+Math.floor(rand(t,16)*3)
   w.unresolved[key]=!!(quarrel||dispute&&!peace)
   const bond=clamp(r.bond+delta,0,100)
   w.rels[key]={n:r.n+1,bond,t,place:dispute?r.place||loc:loc}
   w.stats.encounters++;w.days[0].bonds++
   respond(w,p,q,type);respond(w,q,p,type)
   w.life[b].scenes++
   record(type,loc,[p.id,b],p.name+'和'+q.name+lines[0]+'。',{dialog:lines.slice(1),change:bond-r.bond,...(oral?{trail:oral.trail}:{})})
  }else{
   if(now.key==='atlas')w.insight[p.id]++
   const early=now.t!==undefined&&t-now.t<25
   let text=p.name+(early?'开始':'正在')+now.act+'。'
   if(now.key==='meet'&&!others.length)text=p.name+'等了一阵，暂时还没等到伴。'
   else if(now.key==='duty'&&!early&&rand(t,23)<.58)text=p.name+solo(w,p,t,loc)+'。'
   record(now.kind==='work'?'当值':now.key==='rest'?'歇息':'日常',loc,[p.id],text,{thought:now.why,intent:now.key,feeling:mood(l)})
  }
 }
 return {start,init,step,scene,stage,axes,names,character,mood,concern,decide}
}
if(typeof module!=='undefined')module.exports=createLife
else root.createLife=createLife
})(globalThis)
