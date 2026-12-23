/* Guarda o app inteiro no aparelho. Mude VERSAO a cada atualização. */
const VERSAO='5';
const CAIXA='minha-leitura-app-'+VERSAO;
const ARQUIVOS=['./','index.html','estilo.css','dados.js','catalogo.js','motor.js','leitor.js','sinc.js','paginas.js','pdf-motor.js','pdf-trabalho.js','rar-trabalho.js','unrar.wasm','ponte.txt','ponte-manifesto.txt','app.js','app.webmanifest','literata.woff2','atkinson-400.woff2','atkinson-700.woff2','icone-180.png','icone-192.png','icone-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(CAIXA).then(c=>c.addAll(ARQUIVOS.map(a=>new Request(a,{cache:'reload'}))))));
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('minha-leitura-app-')&&k!==CAIXA)await caches.delete(k);await clients.claim()})()));
addEventListener('message',e=>{if(e.data==='trocar')skipWaiting()});
/* Android: recebe o EPUB que chega pelo botão Compartilhar */
async function receber(req){try{const fs=(await req.formData()).getAll('livros'),c=await caches.open('nisaba-chegou');
  await Promise.all(fs.map((f,i)=>c.put('./chegou/'+Date.now()+'-'+i,new Response(f,{headers:{'x-nome':encodeURIComponent(f.name||'livro.epub')}}))))}catch{}
  return Response.redirect('./?chegou=1',303)}
addEventListener('fetch',e=>{
  if(e.request.method==='POST'&&new URL(e.request.url).pathname.endsWith('/compartilhar')){e.respondWith(receber(e.request));return}
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(CAIXA);
    return(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'&&await c.match('index.html'))||fetch(e.request)})())});
