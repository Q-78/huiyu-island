(function(root){
'use strict'
const data=typeof module!=='undefined'?require('./people.js'):root.IsleData
const {people:P,sites:S,families:F}=data
const DAY=1440,offset=480,minute=(ms=Date.now())=>Math.floor(ms/60000)+offset
const epoch=minute(Date.UTC(2026,11,14,16)),launch=epoch+DAY*2
const pad=i=>String(i).padStart(2,'0'),time=t=>pad(Math.floor(t%DAY/60))+':'+pad(Math.floor(t%60))
const stamp=t=>new Date(t*60000).toISOString().slice(0,10)
const split=t=>stamp(t).split('-').map(Number)
const age=(p,t)=>{const [y,m,d]=split(t);return y-p.dob[0]-Number(m*100+d<p.dob[1]*100+p.dob[2])}
function rand(x,s=0){
 x=(Math.imul(x,0x45d9f3b)+Math.imul(s,0x7feb352d))|0
 x=Math.imul(x^x>>>16,0x7feb352d);x=Math.imul(x^x>>>15,0x846ca68b)
 return ((x^x>>>16)>>>0)/4294967296
}
function pick(xs,x,s=0){return xs[Math.floor(rand(x,s)*xs.length)]}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function tide(t){
 const phase=(t-epoch+124)*2*Math.PI/745.2
 return {level:1.85-1.3*Math.cos(phase),rising:Math.sin(phase)>0}
}
const weatherNames=['晴','多云','薄雾','小雨','阵雨']
function sky(t){
 const day=Math.floor(t/DAY),slot=Math.floor(t/240)
 const type=pick([0,0,0,0,1,1,1,2,3,4],slot,5)
 const annual=Math.cos((day-20657)/365.242*2*Math.PI)
 const temp=Math.round(21+annual*6+Math.cos((t%DAY-860)/DAY*Math.PI*2)*3+rand(day,23)*3-1-(type>=3?2:0))
 return {type,name:weatherNames[type],temp,wet:type>=3}
}
const focus={
 light:'擦拭灯室的弧形玻璃/校准转灯的摆锤/沿外廊逐个检查铜扣/给灯芯添油/把海面能见度写进交班簿/在风口听转轴的声音',
 port:'检查系船的绳结/数石堤边的归船/顺着木栈桥巡看/把湿缆绳卷回桩上/在水尺旁记潮高/清点挂在墙上的贝壳',
 star:'对照星历描摹天象/给镜片拂去细尘/抄录风向和云量/检查铜筒的刻度/翻查去年的潮历/核对星图上最暗的那一笔',
 farm:'顺着田埂查看水位/翻晒干燥的谷种/清理被落叶堵住的水口/在田边扎草绳/给种袋换上新木签/沿水渠补泥',
 old:'把树下的木凳排好/在榕下收集旧村的故事/听邻里闲谈/抄写公仓的木牌/看孩子们跳格子/守着树下的交换摊',
 lake:'看护水源/清扫桥面的落叶/对照岸边的水纹石/沿潭岸巡查/疏通山泉/观察水草的长势',
 tea:'看顾炉火/收拾窗下的矮桌/准备午后的茶点/用井水洗茶盏/揉一盆新面/照料刚煮开的甜汤',
 clinic:'整理药柜/核对药纸上的字/守着草木庐的门廊/换洗干净的布巾/整理出诊的布包/给来客留一壶温水',
 school:'读一段老岛志/校对上周的雨量记录/修补一本散页的书/描画岛屿的轮廓/临摹古老的贝纹/整理学堂的书架',
 craft:'把工具归拢到案边/琢磨祖传的纹样/清点小库里的物料/试用新做的工具/在院子里挑选材料/把客人订的物件包好'
}
for(const k in focus)focus[k]=focus[k].split('/')
const skilled={船匠:'刨平船骨的接头',画师:'为海湾的木船调蓝色',织网人:'在膝头补网眼',陶工:'给陶碗修坯',染布师:'翻动染缸里的棉布',岛史记录员:'誊写旧村口述',制纸人:'抄起一帘新纸',磨镜师:'细磨一块带气泡的镜坯',采茶人:'在阴凉处摊晾茶叶',稻农:'挑选下一季的稻种',竹匠:'把细竹削成篾条',木匠:'用刨子推一块榉木',学生:'默读昨天写的短文',织工:'往木梭上缠线',果农:'修剪田边的果树',教师:'给一摞习作写评语',医师:'问诊后记录脉象',厨师:'慢慢煨着一锅鱼汤',修帆匠:'在帆角补上厚布',点心师:'蒸刚发好的米糕',乐师:'给旧琴调弦',药师:'把干药材分装进小罐',茶师:'试一壶新茶',酿酒师:'揭开酒坛闻香',测候员:'记录风向的变化',育种人:'比较两批籽粒的大小',菜农:'移栽一畦菜苗',铁匠:'在砧旁修理锄头',抄书人:'誊清发黄的旧书页',木刻师:'替门楣的雀鸟添上翅膀',信使:'整理各家的信笺',灯具匠:'调整油灯的灯罩'}
const rest=['整理旧物','伏在窗边读书','给家里缝补衣物','洗净一小篮菜','在门口歇脚','把潮湿的鞋子摆到风口','坐在窗下发呆','翻看旧相册']
const free={old:'在榕树下散步',port:'在栈桥上看船',tea:'在茶寮听邻里聊天',lake:'在桥头看水纹',craft:'帮工坊收拾院子',farm:'顺着田埂散步',school:'翻阅学堂的藏书',star:'到望星台眺望',light:'在东岬看海'}
const cache=new Map()
function plan(p,day){
 const key=day*100+p.id
 if(cache.has(key))return cache.get(key)
 if(cache.size>600)cache.clear()
 const r=(n,span)=>Math.floor(rand(day+p.id*13469,n)*span)
 const h=p.home,w=p.site,delta=r(3,38),home=pick(rest,day,p.id)
 const student=p.job==='学生'||p.job==='幼童',elder=p.g===0
 const friend=P[p.friend]
 const roam=sky(day*DAY+1040).wet?pick(['tea',h,'craft'],day,p.id):pick(['old','tea','lake','port',friend.site==='clinic'?'old':friend.site,h],day,p.id+5)
 const out=free[roam]||'到邻里家串门'
 const job=skilled[p.job]||null
 const todo=a=>[w,job&&a===0?job:focus[w]?focus[w][r(a+6,6)]:'在家玩积木','work']
 const z=[h,'熟睡中','sleep'],meal=[h,'和家人吃饭','meal']
 const leisure=[roam,roam===h?home:out,'free']
 let a
 if(p.night){
  a=[[0,...todo(1)],[146+delta,...todo(2)],[305+delta,w,'整理值夜的交接簿','work'],[369+delta,...meal],[415+delta,...z],[855+delta,...meal],[925+delta,...leisure],[1090+delta,...meal],[1145+delta,h,home,'home'],[1210+delta,...todo(0)],[1338+delta,...todo(3)]]
 }else{
  const wake=(elder?316:student?393:353)+delta
  const dayoff=(day+p.family)%7===0&&!student||student&&[2,3].includes(day%7)
  const work=student&&p.job==='幼童'?[h,'在家玩积木','home']:todo(0)
  a=[[0,...z],[wake,h,'起床洗漱','home'],[wake+24,...meal],[460+delta,...(dayoff?leisure:work)],[593+delta,...(dayoff?[h,home,'home']:todo(1))],[698+delta,...meal],[748+delta,h,'午间小憩','home'],[795+delta,...(dayoff||elder?leisure:todo(2))],[970+delta,...leisure],[1071+delta,...meal],[1131+delta,...(r(17,3)===0?['old','在榕树下乘凉','free']:[h,home,'home'])],[(student?1230:elder?1250:1300)+delta+r(51,44),...z]]
 }
 cache.set(key,a);return a
}
// 已经发生的行程优先于基础作息，地图、档案和相遇使用同一条轨迹。
function itinerary(p,day,w){
 const l=w?.life?.[p.id]
 return l?.day===day?l.routine:plan(p,day)
}
function travel(from,to){
 return from===to?0:Math.ceil(Math.hypot(S[from].x-S[to].x,S[from].y-S[to].y)/118)+2
}
function status(p,t,w){
 const day=Math.floor(t/DAY),a=itinerary(p,day,w),m=t-day*DAY
 let i=a.length-1
 while(i>0&&a[i][0]>m)i--
 const [start,to,act,kind]=a[i],from=i?a[i-1][1]:to
 const duration=travel(from,to)
 const progress=duration?(m-start)/duration:1
 const moving=progress<1
 return {place:to,from,progress,kind:moving?'walk':kind,act:moving?'步行去'+S[to].name:act,since:day*DAY+start,duration}
}
const projects=[
 ['修补回帆港西堤','port',36,'风浪把西堤的碎石淘空了。趁着落潮，把凹陷处补回去。','填实了一段石缝','潮水再也没漫过西堤的第一阶。'],
 ['重开梯田引水沟','farm',32,'分出一道细渠，让最远的几畦田也能喝到山泉。','疏通了一段水沟','最远的石坎也漫起了一层薄水。'],
 ['重抄家藏水簿','school',35,'旧纸一碰就裂，学堂打算给写满名字的水簿留本副本。','誊清了水簿的一页','第一册水簿的副本被存进学堂。'],
 ['给老榕树架支柱','old',24,'最靠南的树枝垂得太低，木匠为它画了两种支架。','打磨了支架的榫头','老榕树有了新的支柱。'],
 ['更换灯塔窗棂','light',30,'灯室有一扇木窗开始漏风。','刨好一根窗条','夜里透进灯室的风停了。'],
 ['修整潭边石阶','lake',28,'石阶的青苔让挑水的人走不稳。','清理了一级石阶','桥下的小径重新通了。']
]
const scenes={
 light:['把一盏备用灯挪到了背风面','听见铜罩里传来一阵很轻的嗡鸣','从窗缝里取出一片卡住的松针','在海图的东角画了一个小圆圈','拧紧了有些松动的铰链','把旧灯芯折起来，留给下一班人看','隔着玻璃数了三遍水里的灯影','在窗沿发现一枚白色的鸟羽'],
 port:['把一只小船向避风处挪了半丈','捞起一只漂到岸边的木勺','在水尺旁添了一道粉笔线','把最外侧的缆绳又系了一遍','帮栈桥下的小蟹翻了个身','听见浪声从石堤的缝里钻出来','把船舷上积的水舀干净','发现浮标已经漂过了第三根桩'],
 star:['在星图空白处画了一条短弧','给旧星历补上一张夹页','把铜筒转向东岬上方','在观测簿上记下云移动的方向','把镜片上结的细露擦干','试着用两根细线确定正北','翻到了祖辈留下的一页观测笔记','把旧镜盖放在了手边'],
 clinic:['为下一班留好了一壶热水','把晒干的草叶按气味分进纸袋','在空白的药签上画了一枝花','查了查门口还剩多少干净布巾','给一盆快蔫的薄荷浇了水','把零散的药方装订成册'],
 farm:['把垂到水里的稻穗扶了起来','在泥地上发现一排小鸟的脚印','找到了堵住水口的碎石','用稻草给小树围了一圈','捡了一小把散落在地上的谷粒'],
 old:['给榕树下的猫留了一块鱼干','把一段断了的秋千绳重新接好','拾起一枚被风吹落的榕果','往交换摊上放了一把野花','在长椅底下找到了丢失的布鞋'],
 lake:['听了好一阵桥洞里的回声','把卷进泉眼的松针捞了出来','在岩石上发现了新长出的青苔','数清了潭边新生的几株树苗'],
 tea:['把靠窗的位置让给了来客','从灶上端下一笼米糕','换了一壶新沏的热茶','在炉边烤了几片橘皮'],
 school:['认出了旧书页上一幅熟悉的画','把一则海上的传说抄进了册子','替书架编了号','读到一首只剩半阕的歌谣'],
 craft:['在碎陶片上试了新纹样','把一把小刀磨得锃亮','用边角料做了一只小鸟','把散落的工具按大小排成一行']
}
const talks=[
 ['在想潮水的事','你说，潮水会记得自己来过多少趟吗？','要是记得，海滩上就不用留那么多贝壳了。'],
 ['提起了那年大雾','老人说，那年大雾里只听得见铃声。','我家也有人讲过。他说先听见的是划桨声。'],
 ['分了半块米糕','这一半给你，还温着。','下回我做了桂花馅的，给你留一块。'],
 ['说起家里的老物件','小时候嫌它占地方。现在要是找不着，反倒心里发空。','让我看看吧，没准我也认得它。'],
 ['聊起了海那一头','要是一直朝东划，最先看见的会是什么？','我猜是一群刚睡醒的鸟。'],
 ['约着去看榕树','老树最靠南的那根枝子，又低了一截。','等空下来，我跟你去量一量。'],
 ['说起故人','有时候听见背后的脚步，我还以为是从前那个人。','我也有过。别急着回头，就能多听一会儿。'],
 ['谈起明年的灯节','这回要不要把灯做成鱼的样子？','行。我先试着弯一根细竹。'],
 ['聊起了梦','我梦见潮水退得很远，露出一条长街。','下次你记得看看，街上有没有卖吃的。'],
 ['认错了一种鸟','那声叫的，一定是白鹭。','要是白鹭，怎么会躲在松树顶上？'],
 ['交换了一个小秘密','我在桥底的石头上刻了一道小小的记号。','那我先不去找，等你想告诉我的时候。'],
 ['谈到第一本水簿','能想象吗？那一页上的人全都在这里住过。','等我们老了，也会变成纸上一行字吧。']
]
const debates=[
 ['为公仓留种的事争了几句','公仓还够，为什么不多分一点？','总得留一些给没收成的时候。'],
 ['对石桥的修法各执一词','补了又裂，干脆把旧石全换掉。','旧桥还有人记得，别急着拆。'],
 ['没能说服对方','都说了明天再做，何必这么赶。','潮水哪会等到明天。']
]
const reconciliations=[['放下了上次的争执','上回我话说重了。','坐会儿吧，我也有不对的地方。']]
const questions=[['议论起星星的来处','星星绕着同一个地方转，最早是谁让它们走起来的？','也许本来就这样。先把看见的画下来吧。'],['谈起岛的来历','石桥是人砌的。那岛呢，会不会也是谁做的？','我不知道。山里有贝壳，这件事倒值得再去看看。']]
const impulses=['想把这件事记下来。','这会儿的风，和小时候一样。','有些事不急，等下一回潮。','忽然很想找人说说话。','这地方总有我没注意过的东西。','也许下次可以做得更好。','今天能记住的，又多了一件。']
// 见闻通过实际同地交谈传播。只携带讲述者已经学到的事，不读取听者不在场的对话。
function tell(w,p,q,t){
 const known=w.lore[p.id],heard=w.lore[q.id]
 const topics=Object.keys(known).map(Number).filter(k=>!heard[k])
 if(!topics.length)return null
 const k=pick(topics,t,p.id),source=known[k],f=F[k],item=f.item
 const chain=source.chain.concat(q.id)
 const reply=pick(['等下次走到'+f.house+'，我想自己去看一眼。','这还是我第一次听说。','原来如此。我得把这段记下来。','讲慢一些，刚才那一句我还想再听听。'],t,q.id)
 heard[k]={t,chain}
 return {lines:['谈起了'+f.house+'的'+item,source.chain.length>1?'我听'+P[source.chain.at(-2)].name+'说过一段旧事。'+f.history:f.history,reply],trail:{k,chain}}
}
function personal(w,p,q,t,loc){
 const memory=w.notes[p.id].find(e=>e.who.length===1&&e.thought&&e.place!==loc)
 const d=rand(t,67)
 if(memory&&d<.38){
  const phrase=memory.text.slice(p.name.length)
  return ['聊起了'+S[memory.place].name+'的事','我上回在'+S[memory.place].name+phrase,pick(['怪不得刚才你一直望着那边。','真想亲眼看一看。','这事我头一次听说。','你说得这么仔细，我都好像去过了。'],t,6)]
 }
 if(d<.61)return ['谈到彼此的消遣','闲下来的时候，我最爱'+p.hobby+'。','我倒喜欢'+q.hobby+'。']
 if(d<.81){
  const weather=sky(t)
  const reply=pick(['等我忙完这一阵，就去瞧瞧。','嗯，过一会儿再来对一遍吧。','我记得去年这时也差不多。'],t,37)
  return ['留意到'+(weather.wet?'雨脚变了':'水位的变化'),weather.wet?'雨脚一斜，屋檐底下也躲不住了。':'水尺有 '+tide(t).level.toFixed(2)+' 米了，潮水还在'+(tide(t).rising?'往上涨。':'往下落。'),reply]
 }
 return null
}
function solo(w,p,t,loc){
 const current=tide(t),hr=Math.floor(t%DAY/60)
 const opts=[...(scenes[loc]||rest)]
 const ext={
 port:['记下了 '+current.level.toFixed(2)+' 米的潮高','数过第'+(1+Math.floor(rand(t,1)*6))+'根木桩旁的浮球','把被风吹乱的绳结分成几束','俯下身去听船底的轻响','从木缝里剔出一粒碎贝壳','在湿沙上画下了水线'],
 light:['在第'+(1+Math.floor(rand(t,6)*39))+'级台阶上停下来听风','对着旧钟核了一遍灯的转速','在铜环上抹了薄薄一层油','用麻布包住了发烫的把手','从木箱里取出一截旧灯绳','隔海望了一会儿港湾的轮廓'],
 star:['在纸页边写下了 '+sky(t).temp+'℃ 的气温','调整了木架的水平','把磨花的底片翻到另一面','沿着刻度尺画了几道细线','在旧簿的封面认出一个熟悉的姓','在铜镜架上找到修过的痕迹'],
 clinic:['把干艾叶挂到了窗口','从旧药柜里取出一只青瓷罐','清点了干净的布卷','在墙角给小猫铺了一块软布','用热水烫洗药碗','把纸包上褪去的字重新描了一遍','从药箱里找到一张没有落款的旧字条']
 }
 opts.push(...(ext[loc]||[]))
 if(hr<6||hr>=20)opts.push('听见远处传来两声短促的鸟鸣','掩上了迎风的窗','把桌边的灯拨亮了些','起身去接了一杯温水','在安静的夜里想起了'+F[p.family].house+'的旧事','往交班簿上记下了此刻的风声')
 const recent=new Set(w.events.slice(0,45).filter(e=>e.who.length===1).map(e=>e.text.slice(P[e.who[0]].name.length,-1)))
 const fresh=opts.filter(s=>!recent.has(s)&&!w.notes[p.id].slice(0,7).some(e=>e.text.includes(s)))
 return pick(fresh.length?fresh:opts,t,p.id)
}

function empty(){
 return {version:2,lore:P.map(p=>({[p.family]:{t:epoch-1,chain:[p.id]}})),t:epoch-1,stock:[830,940,208],project:0,done:0,completed:[],rels:{},notes:P.map(()=>[]),events:[],days:[],first:{},stats:{encounters:0,work:0},last:{},unresolved:{},insight:P.map(()=>0)}
}
const pairKey=(a,b)=>a<b?a+'-'+b:b+'-'+a
function relation(w,a,b){return w.rels[pairKey(a,b)]||{n:0,bond:P[a].kin.some(k=>k.id===b)?74:P[a].friend===b||P[b].friend===a?66:37}}
function store(w,e,sink){
 const {t}=w
 e.t=t;e.id=t+'-'+e.type+'-'+e.who.join('.')
 w.events.unshift(e);if(w.events.length>1500)w.events.length=1500
 for(const a of e.who){
  w.notes[a].unshift(e);if(w.notes[a].length>16)w.notes[a].pop()
  w.last[a]=t
 }
 if(!w.first[e.type])w.first[e.type]=e
 if(sink)sink(e)
}
function cycle(w,t,sink,trace,legacy=false){
 w.t=t
 const m=t%DAY,day=Math.floor(t/DAY)
 const record=(type,place,who,text,extra)=>store(w,{type,place,who,text,...extra},sink)

 if(!m){
  const dayInfo={day,bonds:0,contributions:0,stock:w.stock.slice(),weather:sky(t+800).name}
  w.days.unshift(dayInfo);w.days.length=Math.min(35,w.days.length)
  const date=split(t)
  for(const p of P)if(p.dob[1]===date[1]&&p.dob[2]===date[2])record('生日',p.home,[p.id],p.name+' 今天满 '+age(p,t)+' 岁了。')
 }
 if(!legacy&&t>=Life.start)Life.step(w,t,sink,trace)
 if([430,730,1120].includes(m)){
  const need=[33,57,3]
  w.stock=w.stock.map((v,i)=>Math.max(0,v-need[i]))
  if(m===730)record('公仓','old',[],'公仓拨出午间的口粮和清水，库里还存着 '+w.stock[0]+' 份口粮。')
 }
 if(m===1010){
  const wet=sky(t).wet,high=tide(t).level>2
  const gain=[(wet?82:96)+Math.floor(rand(day,21)*20)+(high?6:0)+(w.project>0?4:0),wet?240:150+Math.floor(rand(day,56)*35)+(w.project>1?9:0),12+Math.floor(rand(day,2)*8)]
  w.stock=w.stock.map((v,i)=>Math.min([1600,2200,550][i],v+gain[i]))
  record('收成','port',[],'田里和港口今天交了 '+gain[0]+' 份口粮。水窖又蓄进 '+gain[1]+' 桶淡水。')
 }
 if(m%240===0&&sky(t).type!==sky(t-1).type)record('天候','star',[],'望星台记下天色变化，'+sky(t-1).name+'转'+sky(t).name+'，气温 '+sky(t).temp+'℃。')
 if(Math.abs(Math.sin((t-epoch+124)*2*Math.PI/745.2))<.00422){
  record('潮汐','port',[],tide(t).level>2?'潮水抵达高位，浪花漫过最下层的系缆石。':'潮水退到最低处，一片黑亮的礁石露了出来。')
 }
 if(!legacy&&t>=Life.start)return Life.scene(w,t,record)
 // V0.1 仅用于回放切换时刻之前的历史。
 // 每 5 分钟选出一件可归档的小事，具体发生在该时间窗中的哪一分钟由世界种子决定。
 const block=Math.floor(t/5)
 if(t%5!==Math.floor(rand(block,100)*5))return
 const active=P.map(p=>({p,...status(p,t)})).filter(a=>!['sleep','walk','meal'].includes(a.kind))
 if(!active.length)return
 const outside=active.filter(a=>!a.place.startsWith('h'))
 const pool=outside.length&&rand(t,11)<.84?outside:active
 pool.sort((a,b)=>(w.last[a.p.id]||epoch)-(w.last[b.p.id]||epoch))
 const a=pool[Math.floor(Math.pow(rand(t,37),2)*pool.length)],p=a.p,loc=a.place
 const other=active.filter(b=>b.place===loc&&b.p.id!==p.id)
 const project=projects[w.project%projects.length]
 if(loc===project[1]&&m>420&&m<1120&&age(p,t)>=15&&rand(t,63)<.68&&w.stock[2]>0){
  w.done++;w.stock[2]--;w.stats.work++;w.days[0].contributions++
  if(w.done===project[2]){
   record('落成',loc,[p.id],p.name+' 做完最后一道工序。'+project[5],{project:project[0]})
   w.completed.unshift([project[0],t]);w.project++;w.done=0
  }else record('共建',loc,[p.id],p.name+' '+project[4]+'。'+project[0]+'，已完成 '+w.done+' / '+project[2]+' 道工序。')
  return
 }
 // 熟悉的人更容易搭话，有隔阂的邻居偶尔会回避。
 const eligible=other.filter(o=>!w.unresolved[pairKey(o.p.id,p.id)]||rand(t,o.p.id+14)<.46)
 const next=pick(eligible.flatMap(o=>relation(w,p.id,o.p.id).bond>=60?[o,o]:[o]),t,12)
 if(next&&rand(t,15)<.42){
  const b=next.p.id,key=pairKey(p.id,b),r=relation(w,p.id,b)
  const quarrel=rand(t,10)<.11&&p.age0>=12&&P[b].age0>=12
  const ponder=w.insight[p.id]>=12&&['star','port','old'].includes(loc)&&!w.notes[p.id].some(e=>e.type==='追问')&&rand(t,13)<.012
  const patch=w.unresolved[key]&&!quarrel
  const oral=!patch&&!quarrel&&!ponder&&rand(t,35)<.15?tell(w,p,P[b],t):null
  const conversation=oral?.lines||(!patch&&!quarrel&&!ponder&&rand(t,71)<.56?personal(w,p,P[b],t,loc):null)
  const type=patch?'和解':quarrel?'争执':ponder?'追问':oral?'口述':'交谈'
  const lines=conversation||pick(patch?reconciliations:quarrel?debates:ponder?questions:talks,t,p.id)
  const delta=quarrel?-7:patch?6:1+Math.floor(rand(t,16)*4)
  w.unresolved[key]=quarrel
  const bond=clamp(r.bond+delta,0,100)
  w.rels[key]={n:r.n+1,bond,t}
  w.stats.encounters++;w.days[0].bonds++
  record(type,loc,[p.id,b],p.name+'和'+P[b].name+lines[0]+'。',{dialog:lines.slice(1),change:bond-r.bond,...(oral?{trail:oral.trail}:{})})
 }else{
  let action=solo(w,p,t,loc)
  if(loc==='star'||loc==='port'||loc==='lake')w.insight[p.id]++
  if(p.job==='幼童')action=pick(['把几颗小贝壳排成了一只船','在地上画了一个大大的圆','学着海鸟叫了两声'],t,1)
  record(a.kind==='work'?'当值':'日常',loc,[p.id],p.name+action+'。',{thought:pick([...impulses,'歇下来的时候，想去'+p.hobby+'。','明天路过'+S[P[p.friend].home].name+'，记得去看看'+P[p.friend].name+'。','不知道家里的'+F[p.family].item+'还放在老位置吗？'],t,p.id)})
 }
}
const Life=(typeof module!=='undefined'?require('./life.js'):root.createLife)({
 P,F,S,DAY,rand,pick,clamp,sky,age,plan,status,travel,relation,pairKey,projects,tell,store,solo
})
function compatible(w){
 return w&&Number.isSafeInteger(w.t)&&w.t>=epoch-1&&
  (w.version===2&&w.t<Life.start||w.version===3&&w.t>=Life.start&&w.changedAt===Life.start&&w.life?.length===P.length)
}
function run(w,to,sink,trace){
 if(!compatible(w))throw Error('不兼容的存档，已停止续写。')
 for(let t=w.t+1;t<=to;t++)cycle(w,t,sink,trace)
 return w
}
// 只给将来的决策层传递个人已知信息。没有观察者、屏幕状态、其他人的记忆或完整岛志。
function perception(w,id){
 const p=P[id],at=status(p,w.t,w),seen=at.kind==='walk'?[]:P.filter(q=>{const a=status(q,w.t,w);return q.id!==id&&a.kind!=='walk'&&a.place===at.place}).map(q=>q.name)
 const l=w.life?.[id]
 const mind=l?{mood:Life.mood(l),wish:l.goal.title,next:l.goal.steps[Life.stage(l.goal)],concern:Life.concern(p,l)}:{}
 return {...mind,name:p.name,role:p.job,traits:[...p.traits],stories:Object.keys(w.lore[id]).map(k=>F[k].history),activity:at.act,nearby:seen,memories:w.notes[id].slice(0,6).map(e=>({text:e.text,conversation:e.dialog?.slice(),t:e.t}))}
}
const api={Life,compatible,itinerary,DAY,epoch,launch,minute,time,stamp,age,rand,tide,sky,plan,status,projects,relation,empty,run,perception}
if(typeof module!=='undefined'){
 // 只供离线对照实验，从头新建一座使用原规则的岛。
 api.control=(to,sink)=>{
  const w=empty()
  for(let t=epoch;t<=to;t++)cycle(w,t,sink,null,true)
  return w
 }
 module.exports=api
}
else root.Isle=api
})(globalThis)
