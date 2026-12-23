'use strict';
const Leitor=(()=>{
  const $=i=>document.getElementById(i);
  const lembrar={ler(k){try{return localStorage.getItem(k)}catch{return null}},por(k,v){try{localStorage.setItem(k,v)}catch{}}};
  const PAPEIS={branco:['#ffffff','#161616'],polen:['#f8f1d6','#2a2720'],sepia:['#ead9b5','#3a2a19'],noite:['#17100c','#d8c39b']};
  const parado=matchMedia('(prefers-reduced-motion:reduce)');
  let vista=null,livro=null,ganchos={},selecao=null,ocupado=false,esperaGravar,ultimo=null,primeiro=true,abertura=0,tipo='epub',ignorarToque=0,arrastando=false;
  const aj={get papel(){return lembrar.ler('papel')||'auto'},get letra(){return lembrar.ler('letra')||'literata'},get virar(){return lembrar.ler('virar')||'folha'},get tam(){return Number(lembrar.ler('tam'))||110},get dupla(){return lembrar.ler('dupla')||'duas'},get brilho(){return Number(lembrar.ler('brilho'))||100}};

  /* ---- Abrir o arquivo e ler o que ele diz de si ---- */
  const palavra=v=>!v?'':typeof v==='string'?v:typeof v==='object'?palavra(v.name??v.pt??v['pt-BR']??Object.values(v)[0]):'';
  /* Devolve também os bytes, porque o CBR é convertido */
  async function examinar(tipo,bytes,nome){if(tipo==='pdf')return Paginas.examinarPdf(bytes,nome);if(tipo==='cbz')return Paginas.examinarCbz(bytes,nome);return examinarEpub(bytes,nome)}
  async function examinarEpub(bytes,nome){
    let b;try{b=await Motor.makeBook(new File([bytes],'livro.epub',{type:'application/epub+zip'}))}catch(e){console.warn(e);throw RangeError('Não consegui ler este EPUB. O arquivo pode estar com defeito.')}
    const s=b.sections?.filter(x=>x.linear!=='no')||[];if(!s.length)throw RangeError('Este EPUB está vazio.');
    try{const d=await s[Math.min(1,s.length-1)].createDocument();if(!d?.documentElement||d.querySelector('parsererror')&&!d.body)throw 0}catch{throw RangeError('Este EPUB parece protegido contra cópia e só abre no app da loja.')}
    const tam=s.reduce((n,x)=>n+(x.size>0?x.size:0),0),md=b.metadata||{};
    let titulo=palavra(md.title).trim();if(!titulo||/\.epub$/i.test(titulo))titulo=nome.replace(/\.epub$/i,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim();
    const autores=(Array.isArray(md.author)?md.author:[md.author]).map(palavra).map(a=>a.trim().replace(/^([^,]+), ([^,]+)$/,'$2 $1')).filter(Boolean);
    let capa=null;try{capa=await b.getCover?.()}catch{}
    b.destroy?.();
    return{titulo:titulo.slice(0,300),autora:autores.slice(0,3).join(', ').slice(0,200),sinopse:Catalogo.semHtml(palavra(md.description)).slice(0,5000),total:Math.max(1,Math.ceil(tam/1500)),capa}}

  /* ---- Aparência ---- */
  const nomePapel=()=>PAPEIS[aj.papel]?aj.papel:document.documentElement.style.colorScheme==='dark'?'noite':'polen';
  const papel=()=>tipo==='cbz'?['#0f0b08','#e8ddc8']:PAPEIS[nomePapel()];
  const base=new URL('.',location.href).href;
  function estilos(){const[f,t]=papel(),l=aj.letra,fam=l==='atkinson'?'"Atkinson Hyperlegible",sans-serif':'Literata,Georgia,serif',escuro=f===PAPEIS.noite[0];
    return`@font-face{font-family:Literata;src:url(${base}literata.woff2) format("woff2");font-weight:200 900}
@font-face{font-family:"Atkinson Hyperlegible";src:url(${base}atkinson-400.woff2) format("woff2");font-weight:400}
@font-face{font-family:"Atkinson Hyperlegible";src:url(${base}atkinson-700.woff2) format("woff2");font-weight:700}
html{color-scheme:${escuro?'dark':'light'};background:${f}!important;color:${t}!important;font-size:${aj.tam}%!important;-webkit-text-size-adjust:none}
body{background:transparent!important;color:inherit!important}
body *:not(a){color:inherit!important;background-color:transparent!important;border-color:currentColor}
a{color:inherit!important;text-decoration:underline;text-underline-offset:3px}
p,li,blockquote,dd{line-height:1.6!important;hyphens:auto;-webkit-hyphens:auto;orphans:2;widows:2}
${l==='original'?'':`body,body *:not(pre):not(code):not(kbd){font-family:${fam}!important}`}
img,svg{max-width:100%}
@media(hover:none){html{cursor:pointer;-webkit-tap-highlight-color:transparent}}
::selection{background:${escuro?'#7d3e54':'#f9b3cb'}}`}
  function vestir(){const[f,t]=papel(),e=$('leitor').style;$('leitor').dataset.papel=nomePapel();e.setProperty('--fp',f);e.setProperty('--ft',t);$('sombra').style.opacity=(100-aj.brilho)/100*.85;$('tamanho').textContent=aj.tam+'%';
    if(!$('leitor').hidden)document.querySelector('[name=theme-color]').content=f;
    if(vista instanceof Object&&tipo!=='epub'){vista.deslizar=aj.virar==='desliza'&&!parado.matches;const d=aj.dupla==='duas';if(vista.duas!==d){vista.duas=d;vista.refazer()}return}
    if(vista?.renderer){vista.renderer.setStyles?.(estilos());vista.renderer.toggleAttribute('animated',aj.virar==='desliza'&&!parado.matches)}}

  /* ---- Virar a página ---- */
  async function virar(dir){
    if(ocupado||!vista)return;ocupado=true;barras(false);
    try{
      const ir=()=>dir>0?vista.goRight():vista.goLeft();
      if(aj.virar!=='folha'||parado.matches||!$('virada').animate){await ir();return}
      /* A folha entra cobrindo a página e sai revelando a próxima */
      const v=$('virada'),de=dir>0?'100%':'-100%',para=dir>0?'-100%':'100%';v.style.visibility='visible';
      await v.animate([{transform:`translateX(${de})`},{transform:'none'}],{duration:190,easing:'cubic-bezier(.5,0,.8,.6)',fill:'forwards'}).finished;
      await Promise.race([ir(),new Promise(r=>setTimeout(r,2500))]);
      const s=v.animate([{transform:'none'},{transform:`translateX(${para})`}],{duration:230,easing:'cubic-bezier(.2,.5,.4,1)',fill:'forwards'});await s.finished;
      v.style.visibility='hidden';v.getAnimations().forEach(a=>a.cancel())
    }finally{ocupado=false}}
  function tocar(x){if(performance.now()<ignorarToque)return;const w=innerWidth;if(!$('barraAlto').hidden){barras(false);return}if(x<w*.28)virar(-1);else if(x>w*.72)virar(1);else barras(true)}
  function barras(v){$('barraAlto').hidden=$('barraBaixo').hidden=!v}
  function teclas(e){if($('leitor').hidden||document.querySelector('dialog[open]')||e.target.matches?.('input,textarea'))return;
    if(['ArrowRight','PageDown',' '].includes(e.key)){if(e.key===' '&&e.target.matches?.('button'))return;e.preventDefault();virar(1)}else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();virar(-1)}else if(e.key==='Escape')fechar()}
  document.addEventListener('keydown',teclas);

  /* ---- Cada capítulo que abre ---- */
  function aoCarregar({detail:{doc,index}}){
    doc.addEventListener('keydown',teclas);
    doc.addEventListener('click',e=>{if(e.defaultPrevented||e.target.closest?.('a[href]'))return;const s=doc.getSelection();if(s&&!s.isCollapsed)return;
      const q=doc.defaultView.frameElement.getBoundingClientRect();setTimeout(()=>tocar(e.clientX+q.left))});
    let t;doc.addEventListener('selectionchange',()=>{clearTimeout(t);t=setTimeout(()=>{const s=doc.getSelection();
      if(!s||!s.rangeCount||s.isCollapsed||!s.toString().trim()){if(selecao)ignorarToque=performance.now()+250;selecao=null;$('marcar').hidden=true;return}
      try{selecao={cfi:vista.getCFI(index,s.getRangeAt(0)),texto:s.toString().replace(/[ \t]+/g,' ').replace(/\s*\n\s*/g,'\n').trim()};barras(false);$('marcar').hidden=false}catch{}},180)})}
  const bt=$('marcar').querySelector('button');bt.addEventListener('pointerdown',e=>e.preventDefault());
  bt.onclick=async()=>{const s=selecao;if(!s||!vista)return;selecao=null;$('marcar').hidden=true;vista.deselect();ignorarToque=performance.now()+400;
    const t=await ganchos.guardarTrecho({cfi:s.cfi,texto:s.texto.slice(0,20000),pagina:s.pagina||ultimo?.pagina||null});if(t)pintarMarca(s.cfi)};
  const pintarMarca=cfi=>vista?.addAnnotation({value:cfi}).catch(()=>{});
  const tirarMarca=cfi=>vista?.deleteAnnotation({value:cfi}).catch(()=>{});

  /* PDF: a seleção acontece na própria página do app */
  let ts;document.addEventListener('selectionchange',()=>{if(tipo!=='pdf'||!vista?.selecaoAtual)return;clearTimeout(ts);ts=setTimeout(()=>{if(tipo!=='pdf'||!vista?.selecaoAtual)return;const s=vista.selecaoAtual();
    if(!s){if(selecao)ignorarToque=performance.now()+250;selecao=null;$('marcar').hidden=true;return}
    selecao={...s,texto:s.texto.replace(/-\n(?=\p{Ll})/gu,'').replace(/\s*\n\s*/g,' ').replace(/[ \t]+/g,' ')};barras(false);$('marcar').hidden=false},180)});
  function aoAndar({detail:d}){
    if(!d.location)return;const total=Math.max(1,d.location.total),fim=d.fraction>=.9995,pagina=fim?total:Math.min(total,d.location.current+1);
    const p={pagina,total,cfi:d.cfi,fracao:d.fraction,capitulo:d.tocItem};
    $('lvOnde').textContent=`Página ${pagina} de ${total}`;if(!arrastando)$('andamento').value=Math.round((d.location.current/total)*1000);
    const mudou=ultimo&&ultimo.cfi!==p.cfi;ultimo=p;
    if(primeiro){primeiro=false;return}
    if(mudou){clearTimeout(esperaGravar);esperaGravar=setTimeout(gravarLugar,1200)}}
  async function gravarLugar(){clearTimeout(esperaGravar);esperaGravar=null;if(!livro||!ultimo)return;const{pagina,total,cfi}=ultimo;try{await ganchos.lugar(livro.id,{pagina,total,cfi})}catch{ganchos.avisar('Não consegui gravar sua página. Verifique o espaço do aparelho.')}}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&esperaGravar)gravarLugar()});addEventListener('pagehide',()=>{if(esperaGravar)gravarLugar()});

  function montarCapitulos(toc){
    const cap=$('capitulos');cap.replaceChildren();const por=(itens,n)=>(itens||[]).forEach(i=>{const li=document.createElement('li'),bo=document.createElement('button');bo.type='button';bo.textContent=(i.label||'Sem nome').trim();bo.style.paddingLeft=n*18+'px';bo.dataset.id=i.id;
        bo.onclick=()=>{$('dCapitulos').close();barras(false);vista.goTo(i.href)};li.append(bo);cap.append(li);por(i.subitems,n+1)});por(toc,0);$('abrirCapitulos').hidden=!cap.children.length;}
  async function abrirPaginas(l,bytes,g,lugar,vez){
    const v=await Paginas.abrir(tipo,bytes,{andou:d=>{if(vista===v)aoAndar({detail:d})},tocar,virar,abrirMarca:m=>g.abrirTrecho(m),fim:()=>g.avisar('Esta é a última página')});
    if(vez!==abertura){v.close();return}
    vista=v;$('folha').replaceChildren(v.raiz);vestir();montarCapitulos(v.toc);g.trechos(l.id).forEach(t=>pintarMarca(t.cfi));
    await v.goTo(/^pg:/.test(lugar||l.cfi)?(lugar||l.cfi):'pg:'+Math.max(1,l.pagina||1));
    $('lvCarregando').hidden=true;if(!lembrar.ler('viuGuiaPaginas')){lembrar.por('viuGuiaPaginas','1');g.avisar('Bordas viram a página. No meio, um toque abre o menu e dois ampliam.')}}
  async function abrir(l,bytes,g,lugar){
    const vez=++abertura;livro=l;tipo=formatoDe(l);ganchos=g;ultimo=null;primeiro=true;selecao=null;$('leitor').hidden=false;document.body.style.overflow='hidden';if(location.hash!=='#lendo')history.pushState(null,'','#lendo');barras(false);$('marcar').hidden=true;$('lvCarregando').hidden=false;$('lvNome').textContent=l.titulo;vestir();
    try{
      document.querySelectorAll('.so-epub').forEach(e=>e.hidden=tipo!=='epub');document.querySelectorAll('.nao-epub').forEach(e=>e.hidden=tipo==='epub');document.querySelectorAll('.nao-cbz').forEach(e=>e.hidden=tipo==='cbz');
      $('anotarPagina').hidden=tipo==='epub';$('telaCheia').hidden=!document.fullscreenEnabled;
      if(tipo!=='epub'){await abrirPaginas(l,bytes,g,lugar,vez);return}
      const b=await Motor.makeBook(new File([bytes],'livro.epub',{type:'application/epub+zip'}));if(vez!==abertura)return;
      vista=document.createElement('foliate-view');$('folha').replaceChildren(vista);
      vista.addEventListener('load',aoCarregar);vista.addEventListener('relocate',aoAndar);
      vista.addEventListener('click',e=>tocar(e.clientX));
      vista.addEventListener('external-link',e=>e.preventDefault());
      vista.addEventListener('draw-annotation',({detail:{draw}})=>draw(Motor.Overlayer.highlight,{color:'#e0528a'}));
      vista.addEventListener('create-overlay',()=>g.trechos(l.id).forEach(t=>pintarMarca(t.cfi)));
      vista.addEventListener('show-annotation',({detail:{value}})=>{ignorarToque=performance.now()+300;g.abrirTrecho(value)});
      await vista.open(b);if(vez!==abertura)return;
      const r=vista.renderer;r.setAttribute('gap','7%');r.setAttribute('margin','44px');r.setAttribute('max-inline-size','680px');r.setAttribute('max-column-count','2');vestir();
      montarCapitulos(b.toc);
      await vista.init({lastLocation:lugar||l.cfi||null,showTextStart:!l.cfi&&!lugar&&false});
      $('lvCarregando').hidden=true;if(!lembrar.ler('viuGuia')){lembrar.por('viuGuia','1');g.avisar('Toque nas bordas para virar e no meio para ver o menu')}
    }catch(e){console.error(e);fechar();g.avisar('Não consegui abrir este livro.')}}
  async function fechar(voltou){if($('leitor').hidden)return;abertura++;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(esperaGravar)await gravarLugar();try{vista?.close();vista?.book?.destroy?.()}catch{}vista=null;livro=null;$('folha').replaceChildren();$('leitor').hidden=true;document.body.style.overflow='';if(voltou!==true&&location.hash==='#lendo')history.back();ganchos.fechou?.()}
  addEventListener('popstate',()=>{if(!$('leitor').hidden&&location.hash!=='#lendo'){document.querySelectorAll('dialog[open]').forEach(d=>d.close());fechar(true)}});

  $('anotarPagina').onclick=()=>{barras(false);ganchos.anotar?.(ultimo?.pagina||null,'pg:'+(ultimo?.pagina||1))};
  $('telaCheia').onclick=()=>{barras(false);if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{})};
  document.addEventListener('fullscreenchange',()=>{$('telaCheia').textContent=document.fullscreenElement?'Sair da tela cheia':'Tela cheia'});
  $('fecharLeitor').onclick=()=>fechar();
  $('andamento').oninput=()=>{arrastando=true;if(ultimo)$('lvOnde').textContent=`Página ${Math.max(1,Math.round($('andamento').value/1000*ultimo.total))} de ${ultimo.total}`};
  $('andamento').onchange=async()=>{const f=$('andamento').value/1000;await vista?.goToFraction(f);arrastando=false};
  $('abrirAjustes').onclick=()=>{for(const n of['papel','letra','virar','dupla'])document.querySelector(`[name=${n}][value=${aj[n]}]`).checked=true;$('brilho').value=aj.brilho;$('dAjustes').showModal()};
  document.querySelectorAll('[data-ajuste]').forEach(f=>f.onchange=e=>{lembrar.por(f.dataset.ajuste,e.target.value);vestir()});
  $('menor').onclick=()=>{lembrar.por('tam',Math.max(70,aj.tam-10));vestir()};$('maior').onclick=()=>{lembrar.por('tam',Math.min(220,aj.tam+10));vestir()};
  $('brilho').oninput=()=>{lembrar.por('brilho',$('brilho').value);vestir()};
  $('abrirCapitulos').onclick=()=>{document.querySelectorAll('#capitulos button').forEach(b=>{if(String(ultimo?.capitulo?.id)===b.dataset.id)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});$('dCapitulos').showModal();$('capitulos').querySelector('[aria-current]')?.scrollIntoView({block:'center'})};
  return{get livroId(){return livro?.id||null},get lidoAoAbrir(){return livro?.lido||0},get cfi(){return ultimo?.cfi||''},ir:c=>vista?.goTo(c),examinar,abrir,fechar,tirarMarca,pintarMarca,vestir,get aberto(){return!$('leitor').hidden}}
})();
