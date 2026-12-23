'use strict';
/* Sincronização opcional pela ponte no Google Drive da própria pessoa.
   Sem ela, ou sem internet, o app funciona igual. */
const Sinc=(()=>{
  const PASSO=3145728,GRANDE=40*1024*1024;
  const L={ler(k,p){try{return JSON.parse(localStorage.getItem('sinc-'+k))??p}catch{return p}},por(k,v){try{v==null?localStorage.removeItem('sinc-'+k):localStorage.setItem('sinc-'+k,JSON.stringify(v))}catch{}}};
  let g={mudou(){},chegou(){},lugar(){},lendo:()=>false},rodando=null,denovo=false,espera,remoto=new Map(),estado={fase:'parado',texto:''};
  const cfg=()=>L.ler('ligacao',null);
  const urlBoa=u=>/^https:\/\/script\.google\.com\/(a\/)?macros\/([\w.-]+\/)?s\/[\w-]{20,200}\/exec$/.test(u)||/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/.test(u);
  const novaChave=()=>[...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,'0')).join('');
  class Falha extends Error{constructor(tipo,msg){super(msg);this.tipo=tipo}}
  async function chamar(a,dados={},c=cfg(),extra={}){
    let r;try{r=await fetch(c.u,{method:'POST',body:JSON.stringify({k:c.k,a,...dados}),headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',redirect:'follow',signal:AbortSignal.timeout(120000),...extra})}catch{throw new Falha('rede','Sem resposta do Google. Tento de novo quando a internet voltar.')}
    let j;try{j=await r.json()}catch{throw new Falha('ponte','A ponte respondeu algo estranho. Confira se “Quem pode acessar” está em “Qualquer pessoa”.')}
    if(j.erro==='chave')throw new Falha('chave','O código de ligação não vale mais. Pegue um novo no outro aparelho.');
    if(j.erro==='versao')throw new Falha('versao','A ponte no Google está desatualizada.');
    if(j.erro==='falha')throw new Falha('ponte','O Google recusou o pedido: '+(j.detalhe||''));
    return j}
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  const des=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
  const dizer=(fase,texto='')=>{estado={fase,texto};g.mudou()};

  async function subir(chave,nome,tipo,bytes){const u=new Uint8Array(bytes);await chamar('inicio',{chave,nome,tipo});
    for(let de=0;de<u.length;de+=PASSO){const r=await chamar('parte',{chave,de,tam:u.length,dados:b64(u.subarray(de,de+PASSO))});if(r.erro)throw new Falha('ponte','O envio parou no meio. Tento de novo depois.')}
    remoto.set(chave,u.length)}
  async function descer(chave,andamento){let u=null,de=0;
    do{const r=await chamar('baixar',{chave,de,passo:PASSO});if(r.erro)return null;u??=new Uint8Array(r.tam);const p=des(r.dados);if(!p.length||de+p.length>u.length)throw new Falha('ponte','O arquivo chegou incompleto.');u.set(p,de);de+=p.length;andamento?.(de/u.length)}while(de<u.length);
    return u.buffer}

  async function trocar(lista){
    const c=cfg(),mapa=L.ler('mapa',{}),r=await chamar('trocar',{serie:L.ler('serie',''),desde:L.ler('rev',0),itens:lista});
    if(!Array.isArray(r.itens)||!Array.isArray(r.arquivos))throw new Falha('ponte','A ponte respondeu algo estranho.');
    if(cfg()?.k!==c.k)return true;
    if(r.serie!==L.ler('serie','')){const era=L.ler('serie','');L.por('serie',r.serie);if(era){L.por('mapa',{});L.por('rev',0);return false}}
    lista.forEach(i=>{mapa[i.id]=i.mudou});
    const chegaram=r.itens.filter(i=>i.tipo!=='capa'||i.apagado),aceitos=await Dados.receber(chegaram);
    chegaram.forEach(i=>{const a=Dados.bruto(i.id);if(a&&a.mudou===i.mudou)mapa[i.id]=i.mudou});
    L.por('mapa',mapa);L.por('rev',r.rev);remoto=new Map(r.arquivos);
    chegaram.forEach(i=>{if(i.tipo==='livro'&&!i.apagado&&i.cfi)g.lugar(i)});
    if(aceitos)g.chegou();
    return true}
  const semBytes=({bytes,...i})=>i;
  const pendentes=()=>{const m=L.ler('mapa',{});return Dados.brutos().filter(i=>m[i.id]!==i.mudou)};

  async function rodada(){
    if(!cfg())return;if(!navigator.onLine){dizer('espera','Sem internet. O que mudou fica guardado e sobe depois.');return}
    dizer('indo','Sincronizando…');
    let n=0;for(;;){const p=pendentes().filter(i=>i.tipo!=='capa'||i.apagado).slice(0,300);const ok=await trocar(p);if(ok&&p.length<300)break;if(++n>100)break}
    for(const c of pendentes().filter(i=>i.tipo==='capa'&&!i.apagado)){const id=c.id.slice(5);if(!Dados.ver(id))continue;const ch=`capa:${id}:${c.mudou}`;if(!remoto.has(ch))await subir(ch,'Capa - '+nomeDe(id)+'.jpg','image/jpeg',c.bytes);await trocar([semBytes(c)])}
    const meus=new Set(await Dados.idsArquivos());
    for(const[ch,tam]of[...remoto]){const[t,id,m]=ch.split(':');if(t!=='capa'||!Dados.ver(id))continue;const mudou=Number(m),a=Dados.bruto('capa-'+id);if(a&&a.mudou>=mudou)continue;
      const b=tam<4e6?await descer(ch):null;if(b&&await Dados.receber([{id:'capa-'+id,tipo:'capa',mudou,bytes:b}])){const mp=L.ler('mapa',{});mp['capa-'+id]=mudou;L.por('mapa',mp);g.chegou()}}
    for(const l of Dados.vivos('livro').filter(l=>l.epub).sort((a,b)=>(b.aberto||0)-(a.aberto||0))){const ch='livro:'+l.id;
      if(meus.has(l.id)&&!remoto.has(ch)){dizer('indo','Enviando “'+l.titulo+'”…');const b=await Dados.lerArquivo(l.id);if(b)await subir(ch,nomeDe(l.id)+'.'+formatoDe(l),{epub:'application/epub+zip',pdf:'application/pdf',cbz:'application/vnd.comicbook+zip'}[formatoDe(l)],b)}
      else if(!meus.has(l.id)&&remoto.has(ch)&&remoto.get(ch)<=GRANDE)await baixarLivro(l.id)}
    L.por('quando',Date.now());dizer('certo')}
  const nomeDe=id=>(Dados.ver(id)?.titulo||'livro').replace(/[\\/:*?"<>|\n\r]+/g,' ').trim().slice(0,120);
  async function baixarLivro(id){const l=Dados.ver(id),b=await descer('livro:'+id,f=>dizer('indo','Baixando “'+(l?.titulo||'')+'”, '+Math.round(f*100)+'%'));if(!b||!Dados.ver(id))return false;await Dados.guardarArquivo(id,b);g.chegou(id);return true}

  function agora(){clearTimeout(espera);espera=null;if(!cfg())return Promise.resolve();if(rodando){denovo=true;return rodando}
    rodando=rodada().catch(e=>{console.warn(e);dizer(e.tipo==='rede'?'espera':'erro',e.message||'Não sincronizou.')}).finally(()=>{rodando=null;if(denovo){denovo=false;agora()}});return rodando}
  function logo(ms){if(!cfg())return;clearTimeout(espera);espera=setTimeout(agora,ms??(g.lendo()?20000:5000))}
  document.addEventListener('visibilitychange',()=>{if(!cfg())return;if(!document.hidden)logo(300);
    else if(espera&&!rodando){clearTimeout(espera);espera=null;const p=pendentes().filter(i=>i.tipo!=='capa');const corpo=p.slice(0,40);if(corpo.length)chamar('trocar',{serie:L.ler('serie',''),desde:L.ler('rev',0),itens:corpo},cfg(),{keepalive:true}).catch(()=>{})}});
  addEventListener('online',()=>logo(500));
  setInterval(()=>{if(!document.hidden&&cfg()&&!rodando&&!espera)agora()},90000);

  const esquecer=()=>{for(const k of['ligacao','mapa','rev','serie','quando'])L.por(k,null);remoto=new Map();clearTimeout(espera)};
  async function ligar(u,k){u=u.trim();if(!urlBoa(u))throw new RangeError('Este endereço não parece o do app da Web. Ele começa com https://script.google.com/macros/s/ e termina em /exec.');
    if(!/^[0-9a-f]{64}$/.test(k))throw new RangeError('A chave está incompleta.');
    let r;try{r=await chamar('oi',{},{u,k})}catch(e){throw new RangeError(e.tipo==='chave'?'A ponte existe, mas foi feita com outra chave. Copie o código de novo, cole no Google e implante uma nova versão.':e.message)}
    if(r.app!=='nisaba')throw new RangeError('Esse endereço não é da ponte da Nisaba.');
    esquecer();L.por('ligacao',{u,k});agora()}
  const codigo=()=>{const c=cfg();return c?'nisaba1.'+btoa(JSON.stringify(c)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):''};
  async function ligarPorCodigo(t){let c;try{const m=/nisaba1\.([\w-]+)/.exec(t.replace(/\s+/g,''));c=JSON.parse(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')))}catch{throw new RangeError('Código incompleto. Copie ele inteiro no outro aparelho; começa com nisaba1.')}return ligar(String(c.u),String(c.k))}
  /* A chave nasce neste aparelho e vai só para a sua conta do Google */
  function rascunho(){let k=L.ler('chaveNova',null);if(!k){k=novaChave();L.por('chaveNova',k)}return k}
  async function textoPonte(){return(await(await fetch('ponte.txt')).text()).replace('__CHAVE__',rascunho())}
  const textoManifesto=async()=>(await fetch('ponte-manifesto.txt')).text();
  return{iniciar(x){g={...g,...x};if(cfg())logo(400)},agora,logo,ligar:u=>ligar(u,rascunho()),ligarPorCodigo,desligar(){esquecer();dizer('parado')},codigo,textoPonte,textoManifesto,baixarLivro,tem:id=>remoto.has('livro:'+id),get ligado(){return!!cfg()},get estado(){return estado},get quando(){return L.ler('quando',0)}}
})();
