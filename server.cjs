'use strict'
// 仅本机，可离线使用。运行时不安装依赖，也不访问外网。
const http=require('node:http')
const {DatabaseSync}=require('node:sqlite')
const {createReadStream,existsSync,mkdirSync,writeFileSync,readFileSync,unlinkSync}=require('node:fs')
const path=require('node:path')
const E=require('./src/world.js')
const port=41726,host='127.0.0.1',dir=path.resolve(__dirname,'data')
const files=['洄屿.html','vendor/three.min.js','src/land.js','src/village.js','src/people3d.js','src/model.js','src/app.js','src/life.js','src/world.js','src/people.js','src/map.js','src/icons.js','src/style.css','assets/mark.svg','assets/day.png','assets/dusk.png',...[0,1,2,3].map(n=>'assets/'+n+'.png')]
const types={'.html':'text/html; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}
let w,db,state,insert,interval,encoded,archived,shutting=false
function advance(){
 const t=E.minute()
 if(w.t>=t)return
 // 每个存档和与它对应的事件要么一起提交，要么一起回滚。
 db.exec('BEGIN IMMEDIATE')
 try{
  E.run(w,t,e=>insert.run(e.id,e.t,JSON.stringify(e)))
  encoded=JSON.stringify(w)
  state.run(t,encoded)
  db.exec('COMMIT')
 }catch(err){
  db.exec('ROLLBACK')
  throw err
 }
}
const server=http.createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-cache')
 if(req.headers.host!==host+':'+port||req.method!=='GET'){res.writeHead(403);return res.end()}
 let url
 try{url=new URL(req.url,'http://'+host);url.pathname= url.pathname||'/'}catch{res.writeHead(400);return res.end()}
 function json(text){
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(text)
 }
 if(url.pathname==='/api/world'){advance();return json(encoded)}
 if(url.pathname==='/api/status')return json(JSON.stringify({name:'huiyu-local-v1',pid:process.pid,minute:w.t}))
 if(url.pathname==='/api/day'){
  const day=Number(url.searchParams.get('d'))
  if(!Number.isSafeInteger(day)||day<Math.floor(E.epoch/1440)||day>Math.floor(w.t/1440)){res.writeHead(400);return res.end()}
  return json('['+archived.all(day*1440,day*1440+1439).map(row=>row.body).join(',')+']')
 }
 let f
 try{f=url.pathname==='/'?'洄屿.html':decodeURIComponent(url.pathname.slice(1))}catch{}
 if(!files.includes(f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',types[path.extname(f)])
 createReadStream(path.join(__dirname,f)).on('error',()=>{res.writeHead(404);res.end()}).pipe(res)
})
function close(){
 if(shutting)return
 shutting=true;clearInterval(interval);server.close(()=>process.exit(0))
 if(db)db.close()
 const pid=path.join(dir,'isle.pid')
 if(existsSync(pid)&&Number(readFileSync(pid))===process.pid)unlinkSync(pid)
}
server.on('error',err=>{console.error(err.message);process.exitCode=1})
server.listen(port,host,()=>{
 mkdirSync(dir,{recursive:true})
 db=new DatabaseSync(path.join(dir,'island.sqlite'))
 db.exec('PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY,t INTEGER,body TEXT); CREATE INDEX IF NOT EXISTS byTime ON events(t); CREATE TABLE IF NOT EXISTS saves(t INTEGER PRIMARY KEY, body TEXT)')
 const last=db.prepare('SELECT body FROM saves ORDER BY t DESC LIMIT 1').get()
 w=last?JSON.parse(last.body):E.empty()
 if(!E.compatible(w))throw Error('世界版本不同，原有档案已保留。')
 encoded=JSON.stringify(w)
 insert=db.prepare('INSERT INTO events VALUES (?,?,?)')
 // 每日一个存档槽。岛志事件单独完整保留。
 state=db.prepare('INSERT OR REPLACE INTO saves VALUES (CAST(? / 1440 AS INTEGER),?)')
 archived=db.prepare('SELECT body FROM events WHERE t BETWEEN ? AND ? ORDER BY t DESC,rowid DESC')
 advance();interval=setInterval(advance,12000)
 writeFileSync(path.join(dir,'isle.pid'),String(process.pid))
 console.log('洄屿正在运行 http://'+host+':'+port+'  '+E.stamp(w.t)+' '+E.time(w.t))
 process.on('SIGINT',close);process.on('SIGTERM',close)
})
