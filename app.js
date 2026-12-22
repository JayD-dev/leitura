'use strict';
{
const $=i=>document.getElementById(i);
const ua=navigator.userAgent;
const apple=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
const instalado=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
const lembrar={ler(k){try{return localStorage.getItem(k)}catch{return null}},por(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
let editando=null,todos=false,relogio,livro=null,pulou=false,telaAtual='';

/* Luz: segue o aparelho até a pessoa escolher */
const escuro=matchMedia('(prefers-color-scheme:dark)');
const noite=()=>{const l=lembrar.ler('luz');return l?l==='noite':escuro.matches};
function pintarLuz(){const n=noite();document.documentElement.style.colorScheme=n?'dark':'light';document.querySelector('[name=theme-color]').content=n?'#271c15':'#f8f1d6';
  document.querySelectorAll('.luz').forEach(b=>b.textContent=n?'Luz do dia':'Luz de abajur')}
document.querySelectorAll('.luz').forEach(b=>b.onclick=()=>{lembrar.por('luz',noite()?'dia':'noite');pintarLuz()});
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
const situacao=l=>l.pagina>=l.total?'Livro terminado':l.pagina?`Página ${l.pagina} de ${l.total}`:`${l.total} páginas pela frente`;
const trechosDe=id=>Dados.vivos('trecho').filter(t=>t.livro===id).sort((a,b)=>b.criado-a.criado);

function pintarLeitura(){
  $('titulo').textContent=$('capaTitulo').textContent=livro.titulo;$('autora').textContent=livro.autora;
  $('onde').textContent=situacao(livro);$('quando').textContent=livro.lido?'Você parou '+dataCurta(livro.lido):'';
  const u=capaDe(livro.id),f=$('capaFoto');f.hidden=!u;if(u){if(f.src!==u)f.src=u;f.alt='Capa de '+livro.titulo}
  $('sinopse').textContent=livro.sinopse||'Sem sinopse ainda.';
  desenharMiolo();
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
    const li=document.createElement('li'),b=document.createElement('button'),c=document.createElement('div'),s=document.createElement('strong'),m=document.createElement('small'),u=capaDe(l.id);
    b.type='button';c.className='capa';
    if(u){const im=document.createElement('img');im.src=u;im.alt='';c.append(im)}else{const sp=document.createElement('span'),bb=document.createElement('b');bb.textContent=l.titulo;sp.setAttribute('aria-hidden','true');sp.append(bb);c.append(sp)}
    s.textContent=l.titulo;m.textContent=situacao(l);b.append(c,s,m);
    b.onclick=async()=>{try{await Dados.salvar({id:l.id,aberto:Date.now()});todos=false;location.hash=''}catch(e){avisar(motivo(e))}};
    li.append(b);return li}));
  const c=Number(lembrar.ler('copia'));
  $('ultimaCopia').textContent=c?'Última cópia: '+dataCurta(c)+'.':'Seus livros estão só neste aparelho. Guarde uma cópia de vez em quando, no app Arquivos ou no Drive.';
  $('guardarCopia').disabled=!ls.length}

function pintar(){
  const ls=Dados.vivos('livro').sort((a,b)=>b.aberto-a.aberto);livro=ls[0]||null;
  const tela=apple&&!instalado&&!livro&&!pulou?'comeco':!livro||location.hash==='#estante'?'estante':'leitura';
  for(const t of['comeco','estante','leitura'])$(t).hidden=t!==tela;
  if(tela==='leitura')pintarLeitura();if(tela==='estante')pintarEstante(ls);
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
    await Dados.salvar({id:livro.id,pagina:p,lido:Date.now()})}))avisar('Página salva')};

/* Trecho: o rascunho sobrevive se o app fechar no meio */
const campos=['txTrecho','txPagina','txNota'];
function abrirTrecho(t){editando=t||null;let r=null;if(!t)try{r=JSON.parse(lembrar.ler('rascunho'))}catch{}
  const v=t?[t.texto,t.pagina||'',t.nota||'']:Array.isArray(r)?r:['',livro.pagina||'',''];campos.forEach((c,i)=>$(c).value=v[i]??'');
  $('dt').textContent=t?'Editar trecho':'Guardar trecho';$('apagarTrecho').hidden=!t;$('dica').hidden=!apple;mostrar($('dTrecho'));if(!t)$('txTrecho').focus()}
$('abrirTrecho').onclick=()=>abrirTrecho();
$('fTrecho').oninput=()=>{if(!editando)lembrar.por('rascunho',JSON.stringify(campos.map(c=>$(c).value)))};
$('fTrecho').onsubmit=async e=>{e.preventDefault();const t=editando;
  if(await enviar(e.target,async()=>{const texto=$('txTrecho').value.trim(),pg=$('txPagina').value.trim();
    if(!texto)throw RangeError('Escreva ou escaneie o trecho primeiro.');
    if(pg&&!(numero(pg)>=0))throw RangeError('A página precisa ser um número.');
    await Dados.salvar({id:t?.id||Dados.novoId(),tipo:'trecho',livro:t?.livro||livro.id,texto,nota:$('txNota').value.trim(),pagina:pg?Number(pg):null,criado:t?.criado||Date.now()});
    if(!t)lembrar.por('rascunho',null)})){avisar('Trecho salvo');pedirPermanencia()}};
async function apagarCom(form,texto,guardados){
  try{await Dados.apagar(...guardados.map(g=>g.id));form.closest('dialog').close();pintar();
    avisar(texto,async()=>{try{await Dados.salvar(...guardados);pintar()}catch(e){avisar('Não deu para desfazer.')}})}
  catch(e){form.querySelector('.erro').textContent='Não apagou. Tente de novo.'}}
$('apagarTrecho').onclick=()=>apagarCom($('fTrecho'),'Trecho apagado',[editando]);

/* Livro */
function abrirLivro(l){editando=l||null;$('dl').textContent=l?'Editar livro':'Adicionar livro';$('lvTitulo').value=l?.titulo||'';$('lvAutor').value=l?.autora||'';$('lvTotal').value=l?.total||'';$('lvSinopse').value=l?.sinopse||'';
  $('apagarLivro').hidden=!l;mostrar($('dLivro'));if(!l)$('lvTitulo').focus()}
$('novoLivro').onclick=()=>abrirLivro();$('editarLivro').onclick=()=>abrirLivro(livro);
$('fLivro').onsubmit=async e=>{e.preventDefault();const l=editando;
  if(await enviar(e.target,async()=>{const titulo=$('lvTitulo').value.trim(),total=numero($('lvTotal').value);
    if(!titulo)throw RangeError('Escreva o título.');
    if(!(total>0))throw RangeError('Escreva o total de páginas, só com números.');
    if(l&&l.pagina>total)throw RangeError(`Você já está na página ${l.pagina}. O total precisa ser maior.`);
    const d={id:l?.id||Dados.novoId(),tipo:'livro',titulo,autora:$('lvAutor').value.trim(),total,sinopse:$('lvSinopse').value.trim()};
    if(!l)Object.assign(d,{pagina:0,lido:0,criado:Date.now(),aberto:Date.now()});
    await Dados.salvar(d);todos=false;if(location.hash)history.replaceState(null,'',location.pathname)})){avisar('Livro salvo');pedirPermanencia()}};
$('apagarLivro').onclick=()=>{const c=Dados.ver('capa-'+editando.id);apagarCom($('fLivro'),'Livro apagado',[editando,...trechosDe(editando.id),...(c?[c]:[])])};

/* Capa: reduz a foto e guarda no aparelho */
$('capaArquivo').onchange=async e=>{const f=e.target.files[0],id=livro.id;e.target.value='';if(!f)return;const url=URL.createObjectURL(f);
  try{const im=new Image();im.src=url;await im.decode();const k=Math.min(1,900/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.86));
    await Dados.salvar({id:'capa-'+id,tipo:'capa',bytes:await blob.arrayBuffer()});pintar();avisar('Capa salva')}
  catch{avisar('A capa não foi salva. Tente outra foto.')}finally{URL.revokeObjectURL(url)}};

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
$('guardarCopia').onclick=async()=>{if(await entregar('minha-leitura-'+dia()+'.json',Dados.exportar(),'application/json')){lembrar.por('copia',Date.now());pintar();avisar('Confira se o arquivo foi salvo')}};
$('trazerCopia').onclick=()=>$('arquivoCopia').click();
$('arquivoCopia').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const n=await Dados.juntar(await f.text());pintar();avisar(n?'Cópia trazida. Nada do que já estava aqui se perdeu.':'Tudo dessa cópia já estava aqui.')}catch(er){avisar(motivo(er))}};

/* Abre sem internet e avisa quando há versão nova */
if('serviceWorker'in navigator){let trocando=false;
  navigator.serviceWorker.register('sw.js').then(r=>{
    const oferecer=()=>{if(r.waiting&&navigator.serviceWorker.controller)avisar('Tem versão nova do app',()=>{trocando=true;r.waiting?.postMessage('trocar')},'Atualizar')};
    oferecer();r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',oferecer))}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(trocando)location.reload()})}

const recarregar=()=>Dados.carregar().then(pintar);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.querySelector('dialog[open]'))recarregar().catch(()=>{})});
recarregar().catch(()=>{$('estante').hidden=false;$('novoLivro').disabled=true;$('semLivro').textContent='Não consegui abrir os dados neste navegador. Se estiver em aba anônima, abra em uma aba normal.'});
}
