'use strict'
// 静态发布包仅由网页入口、前端代码和原画构建，无需访问 data/ 或启动服务。
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
process.chdir(__dirname)
const url = 'https://q-78.github.io/huiyu-island/'
const description = '一座与北京时间同步的孤岛。走进二十户人家，跟随一百名岛民的日常，听他们讲起旧日的洄屿。'
const read = path => fs.readFileSync(path, 'utf8')
fs.mkdirSync('docs/assets', {recursive:true})
fs.writeFileSync('docs/.nojekyll','')
fs.copyFileSync('assets/mark.svg','docs/assets/mark.svg')
for(const name of ['day','dusk','0','1','2','3']){
  execFileSync('cwebp',['-quiet','-q','88','-m','5','assets/'+name+'.png','-o','docs/assets/'+name+'.webp'])
}
const meta = [
  '<meta name="description" content="'+description+'">',
  '<link rel="canonical" href="'+url+'">',
  '<meta property="og:title" content="洄屿 · 岛屿观察志">',
  '<meta property="og:type" content="website">',
  '<meta property="og:url" content="'+url+'">',
  '<meta property="og:description" content="'+description+'">',
  '<meta property="og:image" content="'+url+'huiyu-night.jpg">',
  '<meta name="twitter:card" content="summary_large_image">'
]
const scripts = []
const html = read('洄屿.html')
  .replace('</head>',()=>meta.join('\n')+'\n</head>')
  .replace('<link href="src/style.css" rel="stylesheet">',()=>'<style>\n'+read('src/style.css')+'</style>')
  .replace(/<script src="((?:src|vendor)\/[a-z0-9.]+\.js)"><\/script>/g,(_,path)=>{
    scripts.push(path)
    const code = path==='vendor/three.min.js'?'/*!\n'+read('vendor/three-LICENSE.txt')+'*/\n'+read(path):read(path)
    assert(!/<\/script/i.test(code))
    return '<script>\n'+code+'</script>'
  })
  .replaceAll('.png','.webp')
  .replace('<body>','<body>\n<noscript>请开启 JavaScript，才能查看岛上的实时生活。</noscript>')
assert.deepEqual(scripts,['src/people.js','src/life.js','src/world.js','src/icons.js','src/map.js','vendor/three.min.js','src/land.js','src/village.js','src/people3d.js','src/model.js','src/app.js'])
assert(!html.includes('/Users/'))
fs.writeFileSync('docs/index.html',html)
console.log('已生成 docs/index.html')
