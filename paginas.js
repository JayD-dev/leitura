'use strict';
/* Leitor de página inteira, para PDF e quadrinhos */
const Paginas=(()=>{
  const IMAGEM=/\.(jpe?g|png|webp|gif|bmp|avif)$/i,TIPOS={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',bmp:'image/bmp',avif:'image/avif'};
  const no=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e};
  const natural=(a,b)=>a.localeCompare(b,'pt-BR',{numeric:true,sensitivity:'base'});

  /* ---- Quadrinho: um pacote de imagens em ordem ---- */
  const imagens=itens=>itens.filter(e=>IMAGEM.test(e.nome)&&!/(^|\/)(__MACOSX|\.)/.test(e.nome)).sort((a,b)=>natural(a.nome,b.nome));
  async function quadrinho(blob){
    const itens=await Motor.abrirZip(blob),im=imagens(itens);
    if(!im.length)throw RangeError('Não achei páginas dentro deste arquivo.');
    if(im[0].segredo)throw RangeError('Este arquivo pede senha. Abra e salve sem senha antes de importar.');
    const pastas=[];im.forEach((e,i)=>{const p=e.nome.split('/').slice(0,-1).pop()||'';if(!pastas.length||pastas.at(-1).label!==p)pastas.push({id:i,label:p,href:String(i)})});
    return{n:im.length,itens,toc:pastas.length>1&&pastas.length<im.length?pastas:[],imagem:i=>im[i].blob(TIPOS[im[i].nome.split('.').pop().toLowerCase()]),
      async peca(i){const url=URL.createObjectURL(await this.imagem(i)),g=new Image();g.alt='Página '+(i+1);g.draggable=false;g.src=url;
        try{await g.decode()}catch{URL.revokeObjectURL(url);const d=no('div','pv-falha');d.textContent=`A página ${i+1} está com defeito neste arquivo.`;return{el:d,w:2,h:3,soltar(){}}}
        return{el:g,w:g.naturalWidth,h:g.naturalHeight,soltar(){g.src='';URL.revokeObjectURL(url)}}},
      fechar(){}}}
  /* CBR vira CBZ na importação */
  function deRar(bytes){return new Promise((ok,ruim)=>{const t=new Worker('rar-trabalho.js');const fim=()=>{clearTimeout(r);t.terminate()},r=setTimeout(()=>{fim();ruim(RangeError('Este CBR demorou demais para abrir.'))},180000);
    t.onmessage=({data:d})=>{fim();if(d.ok)return ok(d.ok);ruim(RangeError(/PASSWORD|encrypt/i.test(d.erro)?'Este CBR pede senha.':d.erro==='vazio'?'Não achei páginas dentro deste arquivo.':'Não consegui abrir este CBR. O arquivo pode estar com defeito.'))};
    t.onerror=e=>{e.preventDefault();fim();ruim(RangeError('Não consegui abrir este CBR.'))};t.postMessage(bytes)})}

  /* ---- PDF ---- */
  let motorPdf;
  const pdfjs=()=>motorPdf??=import(new URL('pdf-motor.js',document.baseURI).href).then(m=>{m.GlobalWorkerOptions.workerSrc=new URL('pdf-trabalho.js',document.baseURI).href;return m}).catch(e=>{motorPdf=null;throw e});
  async function pdf(bytes){
    const m=await pdfjs();let d;
    try{d=await m.getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false,enableXfa:false}).promise}
    catch(e){if(e?.name==='PasswordException')throw RangeError('Este PDF pede senha. Salve uma versão sem senha antes de importar.');throw RangeError('Não consegui ler este PDF. O arquivo pode estar com defeito.')}
    const toc=[];let c=0;
    const paraIndice=async t=>{try{const a=typeof t==='string'?await d.getDestination(t):t;return typeof a?.[0]==='number'?a[0]:await d.getPageIndex(a[0])}catch{return null}};
    const por=async(l,fora,nivel)=>{for(const i of l||[]){if(++c>400)return;const p=await paraIndice(i.dest),s=[];if(nivel<3)await por(i.items,s,nivel+1);if(p!=null)fora.push({id:c+'-'+p,label:i.title,href:String(p),subitems:s});else fora.push(...s)}};
    return{n:d.numPages,doc:d,async indice(){try{await por(await d.getOutline(),toc,0)}catch{}return toc},
      async peca(i){const pg=await d.getPage(i+1),v=pg.getViewport({scale:1}),el=no('div','pv-pdf');let tela=null,texto=null,fator=0,tarefa=null;
        return{el,w:v.width,h:v.height,
          async desenhar(larg,zoom){
            const dpr=Math.min(devicePixelRatio||1,3);let q=larg/v.width*dpr*zoom;q=Math.min(q,Math.sqrt(12e6/(v.width*v.height)),4096/Math.max(v.width,v.height));
            el.style.setProperty('--scale-factor',larg/v.width);
            if(Math.abs(q-fator)>fator*.08){
              const vp=pg.getViewport({scale:q}),nova=no('canvas');nova.width=Math.max(1,Math.floor(vp.width));nova.height=Math.max(1,Math.floor(vp.height));
              tarefa?.cancel();const t=tarefa=pg.render({canvasContext:nova.getContext('2d',{alpha:false}),viewport:vp});
              try{await t.promise}catch(e){nova.width=0;if(e?.name==='RenderingCancelledException')return;throw e}
              if(tela){tela.replaceWith(nova);tela.width=0}else el.prepend(nova);tela=nova;fator=q}
            if(!texto){texto=no('div','textLayer');el.append(texto);try{await new m.TextLayer({textContentSource:pg.streamTextContent(),container:texto,viewport:v}).render()}catch{}}},
          soltar(){tarefa?.cancel();if(tela)tela.width=0;pg.cleanup()}}},
      fechar(){d.destroy()}}}

  /* ---- Identificar e examinar na importação ---- */
  async function capaPdf(f){const pg=await f.doc.getPage(1),v=pg.getViewport({scale:1}),vp=pg.getViewport({scale:Math.min(3,900/Math.max(v.width,v.height))}),c=no('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);await pg.render({canvasContext:c.getContext('2d',{alpha:false}),viewport:vp}).promise;const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));c.width=0;return b}
  const nomeLimpo=n=>n.replace(/\.(pdf|cbz|cbr|zip|rar)$/i,'').replace(/_+/g,' ').replace(/\s*[([][^)\]]*[)\]]/g,' ').replace(/\s+/g,' ').trim()||n;
  async function examinarPdf(bytes,nome){const f=await pdf(bytes);
    try{let t='',a='',s='';try{const{info}=await f.doc.getMetadata();t=String(info?.Title||'').trim();a=String(info?.Author||'').trim();s=String(info?.Subject||'').trim()}catch{}
      if(t.length<3||/^(microsoft|untitled|sem t[ií]tulo|documento?\s*\d*$|layout|print)|\.(docx?|indd|pdf|qxd|rtf|odt|cdr)$/i.test(t))t=nomeLimpo(nome);
      let capa=null;try{capa=await capaPdf(f)}catch{}
      return{titulo:t.slice(0,300),autora:a.slice(0,200),sinopse:s.length>80?s.slice(0,5000):'',total:f.n,capa}}finally{f.fechar()}}
  async function examinarCbz(bytes,nome){const f=await quadrinho(new Blob([bytes]));let x=null;
    const ci=f.itens.find(e=>/(^|\/)ComicInfo\.xml$/i.test(e.nome));if(ci)try{x=new DOMParser().parseFromString(await ci.texto(),'text/xml')}catch{}
    const v=k=>x?.querySelector(k)?.textContent.trim()||'',serie=v('Series'),num=v('Number');
    const titulo=(serie?serie+(num?' '+num:'')+(v('Title')&&v('Title')!==serie?': '+v('Title'):''):v('Title'))||nomeLimpo(nome);
    let capa=null;try{capa=await f.imagem(0)}catch{}
    return{titulo:titulo.slice(0,300),autora:v('Writer').slice(0,200),sinopse:v('Summary').slice(0,5000),total:f.n,capa}}

  /* ---- A página na tela: ajustar, ampliar, arrastar, virar ---- */
  class Vista{
    constructor(fonte,tipo,g){Object.assign(this,{fonte,tipo,g,ids:[],pecas:new Map(),marcas:new Map(),z:1,x:0,y:0,vez:0,duas:true,deslizar:false});
      this.raiz=no('div','pv pv-'+tipo);this.mesa=no('div','pv-mesa');this.raiz.append(this.mesa);this.dedos=new Map();
      const r=this.raiz;r.addEventListener('pointerdown',e=>this.desce(e));r.addEventListener('pointermove',e=>this.move(e));for(const t of['pointerup','pointercancel'])r.addEventListener(t,e=>this.sobe(e));
      r.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey){this.ampliar(this.z*Math.exp(-e.deltaY/200),e.clientX,e.clientY);this.afinarLogo()}else{this.x-=e.deltaX;this.y-=e.deltaY;this.aplicar()}},{passive:false});
      r.addEventListener('gesturestart',e=>e.preventDefault());r.addEventListener('contextmenu',e=>{if(tipo==='cbz')e.preventDefault()});
      this.olho=new ResizeObserver(()=>{const k=r.clientWidth+'x'+r.clientHeight;if(this.ids.length&&k!==this.medida){clearTimeout(this.tr);this.tr=setTimeout(()=>this.mostrar(this.ids[0],0,true),120)}});this.olho.observe(r)}
    peca(i){let p=this.pecas.get(i);if(!p){p=this.fonte.peca(i).then(q=>{const c=no('div','pv-pag');c.dataset.i=i;q.marcas=no('div','pv-marcas');c.append(q.el,q.marcas);q.caixa=c;this.pintar(i,q);return q});this.pecas.set(i,p);p.catch(()=>this.pecas.delete(i))}return p}
    async larga(i){const p=await this.peca(i);return p.w>p.h*1.05}
    get dupla(){const w=this.raiz.clientWidth,h=this.raiz.clientHeight;return this.duas&&w>h*1.15&&h>=500}
    async abertura(i){const n=this.fonte.n;i=Math.max(0,Math.min(n-1,i));if(!this.dupla||i===0||await this.larga(i)||i+1>=n||await this.larga(i+1))return[i];return[i,i+1]}
    async encaixe(i){if(!this.dupla||i<=0||i%2||await this.larga(i)||await this.larga(i-1))return i;return i-1}
    async mostrar(i,dir=0,mesmo=false){const v=++this.vez;if(!this.raiz.clientWidth)await new Promise(requestAnimationFrame);
      if(mesmo)i=await this.encaixe(i);const ids=await this.abertura(i),ps=await Promise.all(ids.map(k=>this.peca(k)));if(v!==this.vez)return;
      const W=this.raiz.clientWidth,A=this.raiz.clientHeight,ar=ps.reduce((s,p)=>s+p.w/p.h,0),deitado=ids.length===1&&W>A&&A<500;this.medida=W+'x'+A;
      const H=deitado?W/ar:Math.min(A,W/ar);this.larg=H*ar;this.alt=H;
      if(this.tipo==='pdf')await Promise.all(ps.map(p=>p.desenhar(H*p.w/p.h,this.z)));if(v!==this.vez)return;
      ps.forEach(p=>{p.caixa.style.width=H*p.w/p.h+'px';p.caixa.style.height=H+'px'});
      this.mesa.style.width=this.larg+'px';this.mesa.style.height=H+'px';this.mesa.replaceChildren(...ps.map(p=>p.caixa));this.ids=ids;
      if(this.tipo==='cbz'||mesmo)this.z=1;this.x=this.z>1?0:(W-this.larg)/2;this.y=0;this.aplicar();
      if(dir&&this.deslizar)this.mesa.animate([{translate:dir*60+'px 0',opacity:.2},{translate:'0 0',opacity:1}],{duration:180,easing:'ease-out'});
      const n=this.fonte.n,fim=ids.at(-1);this.g.andou({cfi:'pg:'+(ids[0]+1),fraction:(fim+1)/n,location:{current:fim,total:n},tocItem:this.capitulo(ids[0])});
      this.vizinhas(v)}
    capitulo(i){let a=null;const por=l=>(l||[]).forEach(t=>{if(Number(t.href)<=i&&(!a||Number(t.href)>=Number(a.href)))a=t;por(t.subitems)});por(this.toc);return a}
    async vizinhas(v){const a=this.ids[0],b=this.ids.at(-1),perto=[b+1,b+2,a-1,a-2].filter(i=>i>=0&&i<this.fonte.n);
      for(const[i,p]of[...this.pecas])if(!this.ids.includes(i)&&!perto.includes(i)){this.pecas.delete(i);p.then(q=>q.soltar()).catch(()=>{})}
      for(const i of perto.slice(0,this.dupla?4:3)){if(v!==this.vez)return;try{const p=await this.peca(i);if(v===this.vez&&this.tipo==='pdf')await p.desenhar(this.alt*p.w/p.h,1)}catch{}}}
    aplicar(){const W=this.raiz.clientWidth,A=this.raiz.clientHeight,w=this.larg*this.z,h=this.alt*this.z;
      this.x=w<=W+1?(W-w)/2:Math.min(0,Math.max(W-w,this.x));this.y=h<=A+1?(A-h)/2:Math.min(0,Math.max(A-h,this.y));this.mesa.style.transform=`translate(${this.x}px,${this.y}px) scale(${this.z})`}
    ampliar(z,cx,cy){z=Math.max(1,Math.min(6,z));const q=this.raiz.getBoundingClientRect(),px=cx-q.left,py=cy-q.top,k=z/this.z;this.x=px-(px-this.x)*k;this.y=py-(py-this.y)*k;this.z=z;this.aplicar()}
    afinarLogo(){if(this.tipo!=='pdf')return;clearTimeout(this.ta);this.ta=setTimeout(async()=>{const v=this.vez;for(const i of this.ids){const p=await this.peca(i);if(v!==this.vez)return;p.desenhar(this.alt*p.w/p.h,this.z).catch(()=>{})}},220)}
    marcando(){const s=getSelection();return!!s&&!s.isCollapsed&&this.raiz.contains(s.anchorNode)}
    desce(e){if(e.pointerType==='mouse'&&e.button)return;this.dedos.set(e.pointerId,{x:e.clientX,y:e.clientY});this.selAntes=this.marcando();
      if(this.dedos.size===1)this.t={x:e.clientX,y:e.clientY,ox:this.x,oy:this.y,h:performance.now(),andou:false,tipo:e.pointerType,letra:!!e.target.closest?.('.textLayer span')};
      else if(this.dedos.size===2){const[a,b]=[...this.dedos.values()];this.pinca={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:this.z,x:(a.x+b.x)/2,y:(a.y+b.y)/2};if(this.t)this.t.andou=true}}
    move(e){const d=this.dedos.get(e.pointerId);if(!d)return;d.x=e.clientX;d.y=e.clientY;
      if(this.pinca&&this.dedos.size>=2){const[a,b]=[...this.dedos.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;this.x+=mx-this.pinca.x;this.y+=my-this.pinca.y;this.pinca.x=mx;this.pinca.y=my;this.ampliar(this.pinca.z*Math.hypot(a.x-b.x,a.y-b.y)/this.pinca.d,mx,my);return}
      const t=this.t;if(!t)return;const dx=e.clientX-t.x,dy=e.clientY-t.y;if(Math.hypot(dx,dy)>9)t.andou=true;
      if(t.andou&&!this.marcando()&&!(t.tipo==='mouse'&&t.letra)){this.x=t.ox+dx;this.y=t.oy+dy;this.aplicar()}}
    sobe(e){if(!this.dedos.delete(e.pointerId))return;
      if(this.pinca){if(!this.dedos.size){this.pinca=null;this.t=null;if(this.z<1.08){this.z=1;this.aplicar()}this.afinarLogo()}return}
      const t=this.t;this.t=null;if(!t||e.type==='pointercancel')return;const dx=e.clientX-t.x,dy=e.clientY-t.y,ms=performance.now()-t.h;
      if(this.marcando()||this.selAntes)return;
      if(t.andou){if(t.tipo!=='mouse'&&this.z===1&&ms<700&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)this.g.virar(dx<0?1:-1);return}
      if(ms>450)return;const m=this.marcaEm(e.clientX,e.clientY);if(m){this.g.abrirMarca(m);return}
      const f=e.clientX/innerWidth;if(f<.28||f>.72){this.g.tocar(e.clientX);return}
      /* No meio: um toque abre o menu, dois ampliam */
      if(this.esperaToque){clearTimeout(this.esperaToque);this.esperaToque=null;if(this.z>1){this.z=1;this.aplicar()}else this.ampliar(2.3,e.clientX,e.clientY);this.afinarLogo();return}
      const x=e.clientX;this.esperaToque=setTimeout(()=>{this.esperaToque=null;this.g.tocar(x)},260)}
    /* Marcas do PDF: retângulos em proporção da página, para valer em qualquer tela */
    selecaoAtual(){const s=getSelection();if(this.tipo!=='pdf'||!s?.rangeCount||s.isCollapsed||!this.raiz.contains(s.anchorNode))return null;
      const r=s.getRangeAt(0),c=(r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement).closest('.pv-pag'),texto=s.toString().trim();if(!c||!texto)return null;
      const q=c.getBoundingClientRect(),linhas=[];
      for(const a of r.getClientRects()){if(a.width<2||a.height<2||a.height>q.height*.3||a.left>=q.right||a.right<=q.left)continue;const l=linhas.find(b=>Math.abs(b.t-a.top)<a.height*.5&&Math.abs(b.b-a.bottom)<a.height*.6);
        if(l){l.l=Math.min(l.l,a.left);l.r=Math.max(l.r,a.right)}else linhas.push({l:a.left,t:a.top,r:a.right,b:a.bottom})}
      const p=v=>Math.max(0,Math.min(1,v)).toFixed(4).replace(/0+$/,'').replace(/\.$/,'')||'0';
      const rs=linhas.slice(0,60).map(l=>[p((l.l-q.left)/q.width),p((l.t-q.top)/q.height),p((l.r-l.l)/q.width),p((l.b-l.t)/q.height)].join(','));
      return{cfi:'pg:'+(Number(c.dataset.i)+1)+(rs.length?'|'+rs.join(';'):''),texto,pagina:Number(c.dataset.i)+1}}
    static ler(v){const m=/^pg:(\d+)(?:\|(.*))?$/.exec(v||'');return m?{i:m[1]-1,rs:(m[2]||'').split(';').map(r=>r.split(',').map(Number)).filter(r=>r.length===4&&r.every(Number.isFinite))}:null}
    async addAnnotation({value}){const a=Vista.ler(value);if(!a||!a.rs.length)return;if(!this.marcas.has(a.i))this.marcas.set(a.i,new Map());this.marcas.get(a.i).set(value,a.rs);if(this.pecas.has(a.i))this.pintar(a.i,await this.peca(a.i))}
    async deleteAnnotation({value}){const a=Vista.ler(value);if(!a)return;this.marcas.get(a.i)?.delete(value);if(this.pecas.has(a.i))this.pintar(a.i,await this.peca(a.i))}
    pintar(i,p){p.marcas.replaceChildren(...[...(this.marcas.get(i)||new Map())].flatMap(([,rs])=>rs.map(([x,y,w,h])=>{const d=no('i');d.style.cssText=`left:${x*100}%;top:${y*100}%;width:${w*100}%;height:${h*100}%`;return d})))}
    marcaEm(cx,cy){for(const c of this.mesa.children){const q=c.getBoundingClientRect(),x=(cx-q.left)/q.width,y=(cy-q.top)/q.height;if(x<0||x>1||y<0||y>1)continue;for(const[v,rs]of this.marcas.get(Number(c.dataset.i))||[])if(rs.some(r=>x>=r[0]&&x<=r[0]+r[2]&&y>=r[1]&&y<=r[1]+r[3]))return v}return null}
    deselect(){getSelection()?.removeAllRanges()}
    async goRight(){const p=this.ids.at(-1)+1;if(p<this.fonte.n)await this.mostrar(p,1);else this.g.fim()}
    async goLeft(){const a=this.ids[0];if(a<=0)return;let p=a-1;if(this.dupla&&p>1&&!await this.larga(p)&&!await this.larga(p-1))p--;await this.mostrar(p,-1)}
    async goTo(v){const a=Vista.ler(v),i=a?a.i:Number(v);if(Number.isInteger(i))await this.mostrar(await this.encaixe(Math.max(0,Math.min(this.fonte.n-1,i))))}
    goToFraction(f){return this.goTo('pg:'+(Math.min(this.fonte.n-1,Math.floor(f*this.fonte.n))+1))}
    refazer(){if(this.ids.length)this.mostrar(this.ids[0],0,true)}
    close(){this.vez++;this.olho.disconnect();for(const t of['tr','ta','esperaToque'])clearTimeout(this[t]);for(const p of this.pecas.values())p.then(q=>q.soltar()).catch(()=>{});this.pecas.clear();this.fonte.fechar()}
  }
  async function abrir(tipo,bytes,g){const f=tipo==='pdf'?await pdf(bytes):await quadrinho(new Blob([bytes])),v=new Vista(f,tipo,g);v.toc=tipo==='pdf'?await f.indice():f.toc;return v}
  /* Que arquivo é este? Pelo conteúdo, não pelo nome */
  async function identificar(bytes){const u=new Uint8Array(bytes.slice(0,1024)),s=String.fromCharCode(...u);
    if(s.includes('%PDF-'))return'pdf';if(s.startsWith('Rar!'))return'cbr';
    if(s.startsWith('PK')){let l;try{l=await Motor.abrirZip(new Blob([bytes]))}catch{throw RangeError('Este arquivo está com defeito ou veio incompleto.')}
      if(l.some(e=>e.nome==='META-INF/container.xml'))return'epub';if(imagens(l).length)return'cbz'}
    throw RangeError('Não conheço este tipo de arquivo. Aceito EPUB, PDF, CBZ e CBR.')}
  return{abrir,identificar,examinarPdf,examinarCbz,deRar}
})();
