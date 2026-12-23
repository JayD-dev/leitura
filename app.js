'use strict';
{
const $=i=>document.getElementById(i);
const ua=navigator.userAgent;
const apple=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
const instalado=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
const lembrar={ler(k){try{return localStorage.getItem(k)}catch{return null}},por(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
let editando=null,todos=false,relogio,livro=null,pulou=false,telaAtual='',comArquivo=new Set(),escolhido=null;
const completando=new Set();

/* Luz: segue o aparelho até a pessoa escolher */
const escuro=matchMedia('(prefers-color-scheme:dark)');
const noite=()=>{const l=lembrar.ler('luz');return l?l==='noite':escuro.matches};
function pintarLuz(){const n=noite();document.documentElement.style.colorScheme=n?'dark':'light';document.querySelector('[name=theme-color]').content=n?'#271c15':'#f8f1d6';
  document.querySelectorAll('.luz').forEach(b=>b.textContent=n?'Luz do dia':'Luz de abajur')}
document.querySelectorAll('.luz').forEach(b=>b.onclick=()=>{lembrar.por('luz',noite()?'dia':'noite');pintarLuz();Leitor.vestir()});
escuro.addEventListener('change',pintarLuz);pintarLuz();

function dataCurta(ms){const d=new Date(ms),h=new Date(),on=new Date();on.setDate(on.getDate()-1);
  return(d.toDateString()===h.toDateString()?'hoje':d.toDateString()===on.toDateString()?'ontem':d.toLocaleDateString('pt-BR'))+', '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}

/* Capas: um endereço temporário por foto, trocado só quando a foto muda */
const enderecos=new Map();
function capaDe(id){const c=Dados.ver('capa-'+id),a=enderecos.get(id);
  if(a&&a.mudou===c?.mudou)return a.url;
  if(a){URL.revokeObjectURL(a.url);enderecos.delete(id)}
  if(!c)return null;
  const url=URL.createObjectURL(new Blob([c.bytes],{type:'image/jpeg'}));enderecos.set(id,{mudou:c.mudou,url});return url}

/* Livro aberto visto de baixo: as folhas lidas passam para a esquerda */
function desenharMiolo(){
  const N=26,p=livro.pagina/livro.total,e=livro.pagina?Math.max(1,Math.min(N,Math.round(N*p))):0;let s='';
  const pilha=(n,lado)=>{for(let i=0;i<=n;i++){const y=66-i*1.9,x=160+lado*(150-(i*7%5));s+=`<path d="M160 72C${160+lado*12} ${y-8} ${160+lado*46} ${y-3} ${x} ${y}"/>`}};
  pilha(e,-1);pilha(N-e,1);
  $('miolo').innerHTML=s+'<path class="fita" d="M157 58h6v25l-3-4-3 4z"/>';
  $('miolo').setAttribute('aria-label',Math.round(p*100)+'% lido')}
/* Situação: vem da página, a não ser que a pessoa tenha escolhido outra */
const NOMES={naolido:'Não lido',lendo:'Lendo',lido:'Lido',parei:'Parei'};
const estadoDe=l=>l.estado||(l.pagina>=l.total?'lido':l.pagina?'lendo':'naolido');
const situacao=l=>l.estado==='lido'||l.pagina>=l.total?'Livro terminado':l.pagina?`Página ${l.pagina} de ${l.total}`:`${l.total} páginas pela frente`;
const trechosDe=id=>Dados.vivos('trecho').filter(t=>t.livro===id).sort((a,b)=>b.criado-a.criado);

function pintarLeitura(){
  $('titulo').textContent=$('capaTitulo').textContent=livro.titulo;$('autora').textContent=livro.autora;
  $('onde').textContent=situacao(livro);$('quando').textContent=livro.lido?'Você parou '+dataCurta(livro.lido):'';
  const u=capaDe(livro.id),f=$('capaFoto');f.hidden=!u;if(u){if(f.src!==u)f.src=u;f.alt='Capa de '+livro.titulo}
  $('sinopse').textContent=livro.sinopse||'Sem sinopse ainda.';
  desenharMiolo();
  const tem=comArquivo.has(livro.id);$('lerLivro').hidden=!livro.epub;$('abrirPagina').hidden=$('abrirTrecho').hidden=livro.epub===true;
  $('lerLivro').textContent=!tem?(Sinc.tem(livro.id)?'Baixar do Drive':'Trazer o arquivo para este aparelho'):livro.pagina>=livro.total?'Abrir o livro':livro.cfi||livro.pagina?'Continuar lendo':'Começar a ler';
  $('completar').hidden=!!(u&&livro.sinopse)||completando.has(livro.id);
  const ts=trechosDe(livro.id);
  $('semTrecho').hidden=ts.length>0;$('baixar').hidden=!ts.length;
  $('lista').replaceChildren(...ts.map((t,i)=>{
    const li=document.createElement('li'),b=document.createElement('button'),q=document.createElement('q');
    if(i){li.className='extra';li.style.display=todos?'':'none'}
    b.type='button';q.textContent=t.texto;b.append(q);
    if(t.nota){const n=document.createElement('span');n.textContent=t.nota;b.append(n)}
    const m=document.createElement('small');m.textContent=t.pagina?'Página '+t.pagina:'Sem página';b.append(m);
    b.onclick=()=>abrirTrecho(t);li.append(b);return li}));
  $('verTodos').hidden=ts.length<2;$('verTodos').textContent=todos?'Mostrar só o último':`Ver os ${ts.length} trechos`}
$('verTodos').onclick=()=>{todos=!todos;pintarLeitura()};

function pintarEstante(ls){
  $('semLivro').hidden=ls.length>0;$('voltar').style.visibility=ls.length?'':'hidden';
  $('livros').replaceChildren(...ls.map(l=>{
    const li=document.createElement('li'),b=document.createElement('button'),c=document.createElement('div'),r=document.createElement('div'),n=document.createElement('button'),s=document.createElement('strong'),m=document.createElement('small'),o=document.createElement('button'),u=capaDe(l.id),e=estadoDe(l);
    b.type=n.type=o.type='button';c.className='capa';b.setAttribute('aria-label','Abrir '+l.titulo+', '+NOMES[e].toLowerCase());
    if(u){const im=document.createElement('img');im.src=u;im.alt='';c.append(im)}else{const sp=document.createElement('span'),bb=document.createElement('b');bb.textContent=l.titulo;sp.append(bb);c.append(sp)}
    if(e!=='naolido'){const t=document.createElement('i');t.className='selo '+e;t.style.fontStyle='normal';t.textContent=e==='lendo'?'Lendo '+Math.round(l.pagina/l.total*100)+'%':NOMES[e];c.append(t)}
    s.textContent=l.titulo;m.textContent=e==='lendo'?`Página ${l.pagina} de ${l.total}`:e==='naolido'?'Não lido':l.autora||'';n.append(s,m);n.tabIndex=-1;
    o.className='mais';o.textContent='⋯';o.setAttribute('aria-label','Opções de '+l.titulo);o.onclick=()=>opcoes(l);
    b.append(c);r.className='rodape';r.append(n,o);
    b.onclick=n.onclick=async()=>{try{await Dados.salvar({id:l.id,aberto:Date.now()});todos=false;location.hash=''}catch(er){avisar(motivo(er))}};
    li.append(b,r);return li}));
  const c=Number(lembrar.ler('copia'));
  $('ultimaCopia').textContent=c?'Última cópia: '+dataCurta(c)+'.':(Sinc.ligado?'':'Seus livros estão só neste aparelho. ')+'Guarde uma cópia de vez em quando, no app Arquivos ou no Drive. Ela leva a estante, as capas e os trechos; os arquivos dos livros você traz de novo.';
  $('guardarCopia').disabled=!ls.length;pintarSinc()}

function pintar(){
  const ls=Dados.vivos('livro').sort((a,b)=>(b.aberto||0)-(a.aberto||0));livro=ls[0]||null;
  const tela=apple&&!instalado&&!livro&&!pulou?'comeco':!livro||location.hash==='#estante'?'estante':'leitura';
  for(const t of['comeco','estante','leitura'])$(t).hidden=t!==tela;
  if(tela==='leitura'){pintarLeitura();completarSozinho(livro)}if(tela==='estante')pintarEstante(ls);
  if(telaAtual&&telaAtual!==tela){scrollTo(0,0);$(tela).querySelector('h1').focus({preventScroll:true})}
  telaAtual=tela}
addEventListener('hashchange',pintar);
$('semInstalar').onclick=()=>{pulou=true;pintar()};

function avisar(texto,acao,rotulo='Desfazer'){clearTimeout(relogio);const a=$('aviso'),b=a.querySelector('button');a.querySelector('span').textContent=texto;b.hidden=!acao;b.textContent=rotulo;b.onclick=()=>{a.hidden=true;acao()};a.hidden=false;relogio=setTimeout(()=>a.hidden=true,acao?9000:3500)}
const motivo=e=>e instanceof RangeError?e.message:e?.name==='QuotaExceededError'?'O aparelho está sem espaço. Libere um pouco e tente de novo.':'Não gravou. Tente de novo; o que você escreveu continua aqui.';
async function enviar(form,fazer){const b=form.querySelector('.cheio'),er=form.querySelector('.erro');er.textContent='';b.disabled=true;
  try{await fazer();form.closest('dialog').close();pintar();return true}catch(e){er.textContent=motivo(e);return false}finally{b.disabled=false}}
const numero=v=>/^\d+$/.test(v.trim())?Number(v):NaN;
function mostrar(d){d.querySelector('.erro').textContent='';d.showModal()}
document.querySelectorAll('[data-fechar]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const pedirPermanencia=()=>navigator.storage?.persist?.().catch(()=>{});

/* Página */
$('abrirPagina').onclick=()=>{$('numPagina').value=livro.pagina||'';mostrar($('dPagina'));$('numPagina').focus();$('numPagina').select()};
$('fPagina').onsubmit=async e=>{e.preventDefault();
  if(await enviar(e.target,async()=>{const p=numero($('numPagina').value);
    if(!(p>=0))throw RangeError('Escreva o número da página.');
    if(p>livro.total)throw RangeError(`O livro tem ${livro.total} páginas. Se o seu tem mais, corrija em Editar livro.`);
    await Dados.salvar({id:livro.id,pagina:p,estado:'',lido:Date.now()})}))avisar('Página salva')};

/* Trecho: o rascunho sobrevive se o app fechar no meio */
const campos=['txTrecho','txPagina','txNota'];
let lugarNovo='';
function abrirTrecho(t,pagina,lugar){editando=t||null;lugarNovo=t?'':lugar||'';let r=null;if(!t)try{r=JSON.parse(lembrar.ler('rascunho'))}catch{}
  const v=t?[t.texto,t.pagina||'',t.nota||'']:Array.isArray(r)?r:['',livro.pagina||'',''];campos.forEach((c,i)=>$(c).value=v[i]??'');if(!t&&pagina)$('txPagina').value=pagina;
  $('dt').textContent=t?'Editar trecho':'Guardar trecho';$('apagarTrecho').hidden=!t;$('irAoTrecho').hidden=!(t?.cfi&&comArquivo.has(t.livro)&&!Leitor.aberto);$('dica').hidden=!apple;mostrar($('dTrecho'));if(!t)$('txTrecho').focus()}
$('abrirTrecho').onclick=()=>abrirTrecho();
$('fTrecho').oninput=()=>{if(!editando)lembrar.por('rascunho',JSON.stringify(campos.map(c=>$(c).value)))};
$('fTrecho').onsubmit=async e=>{e.preventDefault();const t=editando;
  if(await enviar(e.target,async()=>{const texto=$('txTrecho').value.trim(),pg=$('txPagina').value.trim();
    if(!texto)throw RangeError('Escreva ou escaneie o trecho primeiro.');
    if(pg&&!(numero(pg)>=0))throw RangeError('A página precisa ser um número.');
    await Dados.salvar({id:t?.id||Dados.novoId(),tipo:'trecho',livro:t?.livro||livro.id,texto,nota:$('txNota').value.trim(),pagina:pg?Number(pg):null,cfi:t?.cfi||lugarNovo,criado:t?.criado||Date.now()});
    if(!t)lembrar.por('rascunho',null)})){avisar('Trecho salvo');pedirPermanencia()}};
async function apagarCom(form,texto,guardados,depois){const er=form.closest('dialog').querySelector('.erro');
  try{await Dados.apagar(...guardados.map(g=>g.id));form.closest('dialog').close();pintar();
    avisar(texto,async()=>{try{await Dados.salvar(...guardados);pintar();depois?.()}catch(e){avisar('Não deu para desfazer.')}})}
  catch(e){er.textContent='Não apagou. Tente de novo.'}}
$('apagarTrecho').onclick=()=>{const t=editando;apagarCom($('fTrecho'),'Trecho apagado',[t],()=>{if(t.cfi)Leitor.pintarMarca(t.cfi)}).then(()=>{if(t.cfi&&!Dados.ver(t.id))Leitor.tirarMarca(t.cfi)})};
$('irAoTrecho').onclick=()=>{const t=editando;$('dTrecho').close();ler(Dados.ver(t.livro),t.cfi)};

/* Livro */
function abrirLivro(l){editando=l||null;escolhido=null;$('achados').replaceChildren();$('buscaDiz').textContent='';$('dl').textContent=l?'Editar livro':'Adicionar livro físico';$('lvTotal').parentElement.hidden=l?.epub===true;$('lvTitulo').value=l?.titulo||'';$('lvAutor').value=l?.autora||'';$('lvTotal').value=l?.total||'';$('lvSinopse').value=l?.sinopse||'';
  $('apagarLivro').hidden=!l;mostrar($('dLivro'));if(!l)$('lvTitulo').focus()}
$('novoLivro').onclick=()=>abrirLivro();$('editarLivro').onclick=()=>abrirLivro(livro);
$('fLivro').onsubmit=async e=>{e.preventDefault();const l=editando;
  if(await enviar(e.target,async()=>{const titulo=$('lvTitulo').value.trim(),total=numero($('lvTotal').value);
    if(!titulo)throw RangeError('Escreva o título.');
    if(!(total>0))throw RangeError('Escreva o total de páginas, só com números.');
    if(l&&l.pagina>total)throw RangeError(`Você já está na página ${l.pagina}. O total precisa ser maior.`);
    if(!l&&!await permitir({titulo,autora:$('lvAutor').value.trim()}))throw RangeError('Não adicionado: este livro já está na estante.');
    const d={id:l?.id||Dados.novoId(),tipo:'livro',titulo,autora:$('lvAutor').value.trim(),total,sinopse:$('lvSinopse').value.trim()};
    if(!l)Object.assign(d,{pagina:0,lido:0,criado:Date.now(),aberto:Date.now()});
    const capa=escolhido?.capaPronta?await escolhido.capaPronta:null;
    await Dados.salvar(d,...(capa?[{id:'capa-'+d.id,tipo:'capa',bytes:capa}]:[]));if(l?.titulo!==titulo)lembrar.por('procurado-'+d.id,null);if(!l){todos=false;if(location.hash)history.replaceState(null,'',location.pathname)}})){avisar('Livro salvo');pedirPermanencia()}};
const tudoDe=l=>{const c=Dados.ver('capa-'+l.id);return[l,...trechosDe(l.id),...(c?[c]:[])]};
$('apagarLivro').onclick=()=>apagarCom($('fLivro'),'Livro excluído',tudoDe(editando));

/* Opções na estante */
let opcao=null;
function opcoes(l){opcao=l;$('dop').textContent=l.titulo;document.querySelector(`[name=estado][value=${estadoDe(l)}]`).checked=true;
  const n=trechosDe(l.id).length;$('opExcluir').textContent=n?`Excluir o livro e ${n===1?'1 trecho':n+' trechos'}`:'Excluir livro';mostrar($('dOpcoes'))}
$('opEstado').onchange=async e=>{try{await Dados.salvar({id:opcao.id,estado:e.target.value});pintar();$('dOpcoes').close()}catch(er){$('dOpcoes').querySelector('.erro').textContent=motivo(er)}};
$('opEditar').onclick=()=>{$('dOpcoes').close();abrirLivro(Dados.ver(opcao.id))};
$('opExcluir').onclick=()=>apagarCom($('opExcluir'),'Livro excluído',tudoDe(Dados.ver(opcao.id)));

/* Livro repetido: avisa antes de adicionar */
function permitir(novo,menos){const g=Dados.vivos('livro').find(x=>x.id!==menos&&Catalogo.mesmo(novo,x));if(!g)return Promise.resolve(true);
  $('repetidoDiz').textContent=`“${g.titulo}” já está lá como ${g.epub?{epub:'EPUB',pdf:'PDF',cbz:'quadrinho'}[formatoDe(g)]:'livro físico'}, ${NOMES[estadoDe(g)].toLowerCase()}.`;
  return new Promise(ok=>{const d=$('dRepetido');let v=false;$('repSim').onclick=()=>{v=true;d.close()};$('repNao').onclick=()=>d.close();d.onclose=()=>ok(v);d.showModal()})}

/* Busca no catálogo enquanto a pessoa cadastra */
$('buscar').onclick=async()=>{const q=$('lvTitulo').value.trim(),a=$('lvAutor').value.trim();if(!q){$('buscaDiz').textContent='Escreva o título primeiro.';return}
  $('buscar').disabled=true;$('achados').replaceChildren();$('buscaDiz').textContent='Buscando…';
  try{const rs=(await Catalogo.buscar(q,a)).slice(0,5);$('buscaDiz').textContent=rs.length?'Qual é o seu?':'Não achei. Preencha os campos abaixo.';
    $('achados').replaceChildren(...rs.map(x=>{const li=document.createElement('li'),b=document.createElement('button'),im=document.createElement('img'),d=document.createElement('div'),t=document.createElement('strong'),s=document.createElement('small');b.type='button';im.alt='';if(x.capa)im.src=x.capa;t.textContent=x.titulo;s.textContent=x.autora;d.append(t,s);b.append(im,d);
      b.onclick=async()=>{escolhido=x;x.capaPronta=Catalogo.baixarCapa(x.capa).then(f=>f?reduzir(f):null).catch(()=>null);$('lvTitulo').value=x.titulo;$('lvAutor').value=x.autora;$('lvSinopse').value=x.sinopse;$('achados').replaceChildren();
        $('buscaDiz').textContent='Preenchido. Conferindo o número de páginas…';if(!$('lvTotal').value){const n=await Catalogo.paginas(x);if(escolhido===x&&n&&!$('lvTotal').value)$('lvTotal').value=n}
        $('buscaDiz').textContent=$('lvTotal').value?'Preenchido. Confira se o total de páginas bate com o seu exemplar.':'Preenchido. Falta só o total de páginas do seu exemplar.';if(!$('lvTotal').value&&!$('lvTotal').parentElement.hidden)$('lvTotal').focus()};
      li.append(b);return li}))}
  catch{$('buscaDiz').textContent='A busca não respondeu. Confira a internet ou preencha à mão.'}finally{$('buscar').disabled=false}};
$('lvTitulo').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('buscar').click()}};

/* Completa capa e sinopse que faltarem. Nunca troca o que já existe. */
async function completar(id,mostrar){const l=Dados.ver(id);if(!l||completando.has(id))return;completando.add(id);
  try{const x=await Catalogo.achar(l);lembrar.por('procurado-'+id,'1');if(!x){if(mostrar)avisar('Não achei este livro no catálogo. Você pode pôr a foto da capa.');return}
    const f=!Dados.ver('capa-'+id)&&x.capa?await Catalogo.baixarCapa(x.capa).then(b=>b?reduzir(b):null).catch(()=>null):null,h=Dados.ver(id);if(!h)return;
    const n=[];if(!h.sinopse&&x.sinopse)n.push({id,sinopse:x.sinopse});if(f&&!Dados.ver('capa-'+id))n.push({id:'capa-'+id,tipo:'capa',bytes:f});
    if(n.length)await Dados.salvar(...n);if(mostrar)avisar(n.length?'Capa e sinopse atualizadas':'Não achei nada novo para este livro.')}
  catch{if(mostrar)avisar('A busca não respondeu. Confira a internet.')}finally{completando.delete(id);if(!document.querySelector('dialog[open]'))pintar()}}
function completarSozinho(l){if(navigator.onLine&&!lembrar.ler('procurado-'+l.id)&&!completando.has(l.id)&&!(l.sinopse&&Dados.ver('capa-'+l.id))){lembrar.por('procurado-'+l.id,'1');completar(l.id)}}
$('completar').onclick=()=>{const id=livro.id;completar(id,true);pintar()};

/* EPUB: o próprio arquivo traz título, autor, capa e sinopse */
const digital=async(tipo,b)=>tipo+'-'+[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('');
async function importar(arquivos){let ultimo=null,n=0,recusados=0;const ruins=[];
  for(const f of arquivos){avisar('Importando '+f.name.slice(0,60)+'…');clearTimeout(relogio);
    try{if(f.size>400*1024*1024)throw RangeError('Este arquivo passa de 400 MB.');
      let bytes=await f.arrayBuffer(),tipo=await Paginas.identificar(bytes);const rar=tipo==='cbr';if(rar)tipo='cbz';
      const id=await digital(tipo,bytes),ja=Dados.ver(id);if(rar){avisar('Abrindo o CBR…');clearTimeout(relogio);bytes=await Paginas.deRar(bytes)}
      if(ja){await Dados.guardarArquivo(id,bytes);await Dados.salvar({id,aberto:Date.now()})}
      else{const x=await Leitor.examinar(tipo,bytes,f.name);if(!await permitir(x)){recusados++;continue}let capa=null;if(x.capa)try{capa=await reduzir(x.capa)}catch{}
        await Dados.guardarArquivo(id,bytes);
        await Dados.salvar({id,tipo:'livro',epub:true,titulo:x.titulo,autora:x.autora,sinopse:x.sinopse,total:x.total,pagina:0,cfi:'',lido:0,criado:Date.now(),aberto:Date.now()},...(capa?[{id:'capa-'+id,tipo:'capa',bytes:capa}]:[]))}
      comArquivo.add(id);ultimo=id;n++}
    catch(e){console.warn(e);ruins.push(e instanceof RangeError?e.message:motivo(e))}}
  if(ultimo){pedirPermanencia();todos=false;if(location.hash)history.replaceState(null,'',location.pathname);pintar()}
  if(!n&&recusados&&!ruins.length){avisar('Nada foi adicionado');return}
  avisar(ruins.length?ruins[0]:n>1?n+' livros na estante':'Livro na estante')}
/* No celular, o seletor esconde os tipos que não conhece, como .cbr */
if(navigator.maxTouchPoints>0)$('arquivoLivro').removeAttribute('accept');
$('importar').onclick=()=>$('arquivoLivro').click();
$('arquivoLivro').onchange=e=>{const fs=[...e.target.files];e.target.value='';if(fs.length)importar(fs)};
async function receber(){if(!new URLSearchParams(location.search).has('chegou'))return;history.replaceState(null,'',location.pathname);
  try{const c=await caches.open('nisaba-chegou'),fs=[];for(const k of await c.keys()){const r=await c.match(k);fs.push(new File([await r.blob()],decodeURIComponent(r.headers.get('x-nome')||'livro.epub')));await c.delete(k)}if(fs.length)await importar(fs)}catch(e){avisar('Não consegui receber o arquivo.')}}

/* Ler */
async function ler(l,lugar){if(!comArquivo.has(l.id)&&Sinc.tem(l.id)){avisar('Baixando do Drive…');try{if(await Sinc.baixarLivro(l.id))avisar('Livro pronto para ler');else avisar('O arquivo não está mais no Drive.')}catch(e){avisar(e.message)}return}
  if(!comArquivo.has(l.id)){$('arquivoLivro').click();return}
  let b;try{b=await Dados.lerArquivo(l.id)}catch{}if(!b){comArquivo.delete(l.id);pintar();avisar('O arquivo deste livro não está neste aparelho.');return}
  Leitor.abrir(l,b,{avisar,trechos:id=>trechosDe(id).filter(t=>t.cfi),lugar:(id,d)=>Dados.salvar({id,...d,estado:'',lido:Date.now()}),
    guardarTrecho:async t=>{const d={id:Dados.novoId(),tipo:'trecho',livro:l.id,nota:'',criado:Date.now(),...t};
      try{await Dados.salvar(d);avisar('Trecho salvo',()=>abrirTrecho(Dados.ver(d.id)),'Comentar');return true}catch(e){avisar(motivo(e));return false}},
    anotar:(p,c)=>abrirTrecho(null,p,c),
    abrirTrecho:cfi=>{const t=trechosDe(l.id).find(x=>x.cfi===cfi);if(t)abrirTrecho(t)},
    fechou:()=>{pintarLuz();pintar();Sinc.logo(1500)}},lugar)}
$('lerLivro').onclick=()=>ler(livro);

/* Capa: reduz a foto e guarda no aparelho */
async function reduzir(arquivo){const url=URL.createObjectURL(arquivo);
  try{const im=new Image();im.src=url;await im.decode();const k=Math.min(1,900/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
    return await(await new Promise(r=>c.toBlob(r,'image/jpeg',.86))).arrayBuffer()}finally{URL.revokeObjectURL(url)}}
$('capaArquivo').onchange=async e=>{const f=e.target.files[0],id=livro.id;e.target.value='';if(!f)return;
  try{await Dados.salvar({id:'capa-'+id,tipo:'capa',bytes:await reduzir(f)});pintar();avisar('Capa salva')}catch{avisar('A capa não foi salva. Tente outra foto.')}};

/* Arquivos: no celular abre o menu de compartilhar; no computador, baixa */
async function entregar(nome,conteudo,tipo){
  const f=new File([conteudo],nome,{type:tipo});
  if(navigator.maxTouchPoints>0&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return true}catch(e){if(e.name==='AbortError')return false}}
  const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=nome;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return true}
const semAcento=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'livro';
const dia=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')};
$('baixar').onclick=()=>{const l=[livro.titulo,livro.autora,''];
  trechosDe(livro.id).sort((a,b)=>(a.pagina??1e9)-(b.pagina??1e9)||a.criado-b.criado).forEach(t=>{l.push('==========',(t.pagina?'Página '+t.pagina+', ':'')+'guardado em '+new Date(t.criado).toLocaleDateString('pt-BR'),'',t.texto);if(t.nota)l.push('','O que pensei: '+t.nota);l.push('')});
  entregar('trechos-'+semAcento(livro.titulo)+'.txt','\ufeff'+l.join('\r\n'),'text/plain')};
$('guardarCopia').onclick=async()=>{if(await entregar('nisaba-'+dia()+'.json',Dados.exportar(),'application/json')){lembrar.por('copia',Date.now());pintar();avisar('Confira se o arquivo foi salvo')}};
$('trazerCopia').onclick=()=>$('arquivoCopia').click();
$('arquivoCopia').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const n=await Dados.juntar(await f.text());pintar();avisar(n?'Cópia trazida. Nada do que já estava aqui se perdeu.':'Tudo dessa cópia já estava aqui.')}catch(er){avisar(motivo(er))}};

/* Abre sem internet e avisa quando há versão nova */
if('serviceWorker'in navigator){let trocando=false;
  navigator.serviceWorker.register('sw.js').then(r=>{
    const oferecer=()=>{if(r.waiting&&navigator.serviceWorker.controller)avisar('Tem versão nova do app',()=>{trocando=true;r.waiting?.postMessage('trocar')},'Atualizar')};
    oferecer();r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',oferecer))}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(trocando)location.reload()})}

/* Sincronização entre aparelhos */
function pintarSinc(){const l=Sinc.ligado,e=Sinc.estado;$('sincNao').hidden=l;$('sincSim').hidden=!l;$('sincAgora').disabled=e.fase==='indo';
  $('sincDiz').textContent=!l?'Ligue ao seu Google Drive para ter os mesmos livros, a página e os trechos no celular e no tablet. É opcional.':e.fase==='indo'||e.fase==='erro'||e.fase==='espera'?e.texto:Sinc.quando?'Tudo em dia. Última vez: '+dataCurta(Sinc.quando)+'.':'Ligado.'}
$('temCodigo').onclick=()=>{$('txCodigo').value='';mostrar($('dCodigo'));$('txCodigo').focus()};
$('criarPonte').onclick=()=>mostrar($('dPonte'));
$('fCodigo').onsubmit=async e=>{e.preventDefault();if(await enviar(e.target,()=>Sinc.ligarPorCodigo($('txCodigo').value))){$('txCodigo').value='';avisar('Ligado. Trazendo seus livros…')}};
$('fPonte').onsubmit=async e=>{e.preventDefault();if(await enviar(e.target,()=>Sinc.ligar($('txUrl').value)))avisar('Ligado ao seu Google Drive')};
const copiar=async(t,ok)=>{try{await navigator.clipboard.writeText(await t);avisar(ok)}catch{avisar('Não consegui copiar. Tente de novo.')}};
let ponte='',manifesto='';
Promise.all([Sinc.textoPonte(),Sinc.textoManifesto()]).then(([a,b])=>{ponte=a;manifesto=b}).catch(()=>{});
const marcarCopiado=(b,t)=>{const a=b.textContent;b.textContent=t;setTimeout(()=>b.textContent=a,2500)};
$('copiarPonte').onclick=e=>{copiar(ponte,'Código copiado');marcarCopiado(e.target,'Copiado')};
$('copiarManifesto').onclick=e=>{copiar(manifesto,'Manifesto copiado');marcarCopiado(e.target,'Copiado')};
$('outroAparelho').onclick=()=>$('dOutro').showModal();
$('copiarCodigo').onclick=e=>{copiar(Sinc.codigo(),'Código copiado');marcarCopiado(e.target,'Copiado')};
$('sincAgora').onclick=()=>Sinc.agora();
$('sincDesligar').onclick=()=>{Sinc.desligar();pintar();avisar('Desligado. Seus livros continuam neste aparelho.')};
Dados.aoMudar=()=>Sinc.logo();
const redesenhar=()=>{if(!Leitor.aberto&&!document.querySelector('dialog[open]'))pintar()};
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',redesenhar));

const recarregar=()=>Dados.carregar().then(async()=>{comArquivo=new Set(await Dados.idsArquivos())}).then(pintar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.querySelector('dialog[open]')&&!Leitor.aberto)recarregar().catch(()=>{})});
recarregar().then(()=>{for(const id of comArquivo)if(!Dados.ver(id))Dados.tirarArquivo(id).catch(()=>{});Sinc.iniciar({lendo:()=>Leitor.aberto,mudou:()=>{if(telaAtual==='estante')pintarSinc()},
    chegou:id=>{if(id)comArquivo.add(id);redesenhar()},
    lugar:i=>{if(Leitor.livroId===i.id&&i.lido>Leitor.lidoAoAbrir&&i.cfi!==Leitor.cfi)avisar(`No outro aparelho você parou na página ${Number(i.pagina)}`,()=>Leitor.ir(i.cfi),'Ir para lá')}});
  return receber()}).catch(()=>{$('estante').hidden=false;$('novoLivro').disabled=$('importar').disabled=true;$('semLivro').textContent='Não consegui abrir os dados neste navegador. Se estiver em aba anônima, abra em uma aba normal.'});
}
