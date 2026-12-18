import {build} from 'esbuild'
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises'
import http from 'node:http'
async function bundle(){
  const result=await build({entryPoints:['src/viewer.js'],bundle:true,minify:true,format:'iife',write:false})
  // Keep the offline viewer self-contained, including the original font notice.
  const font=await readFile('src/fonts/neodgm.woff2','base64')
  const license=await readFile('src/fonts/LICENSE.txt','utf8')
  return (await readFile('src/index.html','utf8'))
    .replace('/*NEODGM*/',font)
    .replace('<!--OFL-->',()=>license.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'))
    .replace('/*APP*/',()=>result.outputFiles[0].text)
}
await mkdir('dist',{recursive:true})
const html=await bundle()
await writeFile('dist/Dongguk.html',html)
await copyFile('node_modules/three/LICENSE','dist/THREE-LICENSE.txt')
await copyFile('src/footprints.js','dist/footprints.js')
await copyFile('src/relief.js','dist/relief.js')
// Publish only the viewer, its license and the link preview on GitHub Pages.
await mkdir('docs',{recursive:true})
await copyFile('dist/THREE-LICENSE.txt','docs/THREE-LICENSE.txt')
await copyFile('dist/Day.png','docs/Day.png')
await writeFile('docs/.nojekyll','')
await writeFile('docs/index.html',html.replace('</title>',`</title>
<meta property="og:title" content="동국대학교 서울캠퍼스 · 내 위치">
<meta property="og:description" content="3D 캠퍼스에서 내 위치와 교내 경로를 확인하세요. 비공식 디오라마입니다.">
<meta property="og:image" content="https://gomgi851.github.io/dongguk-location/Day.png">
<meta property="og:image:alt" content="가을 단풍과 연등이 있는 동국대학교 팔정도 디오라마">
<meta name="twitter:card" content="summary_large_image">`))
if(process.argv.includes('--serve')){
  http.createServer(async(req,res)=>{
    try{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await bundle())}
    catch(e){res.statusCode=500;res.end(String(e))}
  }).listen(28540,'127.0.0.1',()=>console.log('http://127.0.0.1:28540'))
}
