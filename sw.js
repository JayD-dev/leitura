/* Guarda o app inteiro no aparelho. Mude VERSAO a cada atualização. */
const VERSAO='1';
const CAIXA='minha-leitura-app-'+VERSAO;
const ARQUIVOS=['./','index.html','estilo.css','dados.js','app.js','app.webmanifest','literata.woff2','atkinson-400.woff2','atkinson-700.woff2','icone-180.png','icone-192.png','icone-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(CAIXA).then(c=>c.addAll(ARQUIVOS.map(a=>new Request(a,{cache:'reload'}))))));
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('minha-leitura-app-')&&k!==CAIXA)await caches.delete(k);await clients.claim()})()));
addEventListener('message',e=>{if(e.data==='trocar')skipWaiting()});
addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(CAIXA);
    return(await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'&&await c.match('index.html'))||fetch(e.request)})())});
