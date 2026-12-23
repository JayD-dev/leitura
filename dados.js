'use strict';
/* O formato vem no começo do id: epub-, pdf- ou cbz- */
const formatoDe=l=>/^(pdf|cbz)-/.exec(l.id)?.[1]||'epub';
/* Tudo mora no aparelho, em IndexedDB. Cada item leva a hora da última mudança (mudou).
   Juntar duas cópias é sempre a mesma regra: item por item, vale a mudança mais recente.
   Apagar deixa uma marca (apagado), para o item não voltar por uma cópia antiga. */
const Dados=(()=>{
  const itens=new Map();let banco;
  const pedir=r=>new Promise((ok,ruim)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>ruim(r.error)});
  async function abrir(){
    if(!banco){
      const r=indexedDB.open('minha-leitura',2);
      r.onupgradeneeded=()=>{for(const [n,k] of [['itens',{keyPath:'id'}],['arquivos',undefined]])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,k)};
      banco=await pedir(r);
      banco.onclose=()=>{banco=null};banco.onversionchange=()=>{banco.close();banco=null}
    }
    return banco}
  async function carregar(){
    const todos=await pedir((await abrir()).transaction('itens').objectStore('itens').getAll());
    itens.clear();todos.forEach(i=>itens.set(i.id,i))}
  /* Os EPUBs ficam à parte: são grandes e só abrem quando o livro é lido */
  const comArquivos=async(modo,f)=>f((await abrir()).transaction('arquivos',modo).objectStore('arquivos'));
  const guardarArquivo=async(id,bytes)=>{const tx=(await abrir()).transaction('arquivos','readwrite');tx.objectStore('arquivos').put(bytes,id);await new Promise((ok,ruim)=>{tx.oncomplete=ok;tx.onabort=tx.onerror=()=>ruim(tx.error||Error('gravação'))})};
  const lerArquivo=id=>comArquivos('readonly',a=>pedir(a.get(id)));
  const idsArquivos=()=>comArquivos('readonly',a=>pedir(a.getAllKeys()));
  const tirarArquivo=id=>comArquivos('readwrite',a=>pedir(a.delete(id)));
  /* Ou grava tudo, ou nada. A memória só muda depois de gravado. */
  async function gravar(lista){
    const tx=(await abrir()).transaction('itens','readwrite');
    lista.forEach(i=>tx.objectStore('itens').put(i));
    await new Promise((ok,ruim)=>{tx.oncomplete=ok;tx.onabort=tx.onerror=()=>ruim(tx.error||Error('gravação'))});
    lista.forEach(i=>itens.set(i.id,i))}
  const agora=antes=>Math.max(Date.now(),(antes||0)+1);
  let avisarMudanca=()=>{};
  const salvar=(...novos)=>gravar(novos.map(n=>{const a=itens.get(n.id);return{...a,...n,apagado:false,mudou:agora(a?.mudou)}})).then(()=>avisarMudanca());
  const apagar=(...ids)=>gravar(ids.map(id=>itens.get(id)).filter(Boolean).map(({id,tipo,mudou})=>({id,tipo,apagado:true,mudou:agora(mudou)}))).then(()=>avisarMudanca());
  const vivos=t=>[...itens.values()].filter(i=>i.tipo===t&&!i.apagado);
  const ver=id=>{const i=itens.get(id);return i&&!i.apagado?i:null};

  const paraTexto=b=>{const u=new Uint8Array(b);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  const deTexto=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer;
  const exportar=()=>JSON.stringify({app:'minha-leitura',versao:1,feita:Date.now(),itens:[...itens.values()].map(i=>i.bytes?{...i,bytes:paraTexto(i.bytes)}:i)});

  /* Nada de fora entra sem passar por aqui */
  const texto=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  const inteiro=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:0;
  const hora=v=>inteiro(v,Date.now()+864e5);
  const lugar=v=>typeof v==='string'&&/^(epubcfi\([^<>"]{1,1500}\)|pg:\d{1,5}(\|[\d.,;]{1,3000})?)$/.test(v)?v:'';
  function limpar(i){
    if(!i||typeof i.id!=='string'||!/^[\w-]{1,80}$/.test(i.id)||!['livro','trecho','capa'].includes(i.tipo))return null;
    const b={id:i.id,tipo:i.tipo,mudou:hora(i.mudou),apagado:i.apagado===true};
    if(b.apagado)return b;
    if(i.tipo==='livro'){const total=inteiro(i.total,99999);if(!texto(i.titulo,300).trim()||!total)return null;
      return{...b,titulo:texto(i.titulo,300),autora:texto(i.autora,200),sinopse:texto(i.sinopse,5000),total,pagina:Math.min(total,inteiro(i.pagina,99999)),aberto:hora(i.aberto),lido:hora(i.lido),criado:hora(i.criado),epub:i.epub===true,estado:['','naolido','lendo','lido','parei'].includes(i.estado)?i.estado:'',cfi:lugar(i.cfi)}}
    if(i.tipo==='trecho'){if(!texto(i.texto,20000)||typeof i.livro!=='string')return null;
      return{...b,livro:texto(i.livro,80),texto:texto(i.texto,20000),nota:texto(i.nota,5000),pagina:inteiro(i.pagina,99999)||null,cfi:lugar(i.cfi),criado:hora(i.criado)}}
    try{const bytes=typeof i.bytes==='string'?deTexto(i.bytes):i.bytes instanceof ArrayBuffer?i.bytes:null;return bytes&&bytes.byteLength<4e6?{...b,bytes}:null}catch{return null}}
  async function juntar(json){
    let c;try{c=JSON.parse(json)}catch{}
    if(c?.app!=='minha-leitura'||!Array.isArray(c.itens))throw RangeError('Este arquivo não é uma cópia deste app.');
    if(c.versao>1)throw RangeError('Esta cópia é de uma versão mais nova. Atualize o app primeiro.');
    const n=await receber(c.itens);if(n)avisarMudanca();return n}
  /* Vale sempre a mudança mais recente de cada item */
  async function receber(lista){
    const novos=new Map();
    lista.map(limpar).forEach(i=>{if(i&&i.mudou>Math.max(itens.get(i.id)?.mudou??-1,novos.get(i.id)?.mudou??-1))novos.set(i.id,i)});
    if(novos.size)await gravar([...novos.values()]);
    return novos.size}
  const novoId=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  return{receber,bruto:id=>itens.get(id),brutos:()=>[...itens.values()],set aoMudar(f){avisarMudanca=f},guardarArquivo,lerArquivo,idsArquivos,tirarArquivo,carregar,salvar,apagar,vivos,ver,exportar,juntar,novoId}
})();
