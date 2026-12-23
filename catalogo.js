'use strict';
/* Busca capa e sinopse no catálogo da Apple Books do Brasil e páginas na Open Library.
   Só o título e o autor saem do aparelho, e só quando há internet. */
const Catalogo=(()=>{
  const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const semHtml=h=>{const d=new DOMParser().parseFromString(String(h||'').replace(/<br\s*\/?>|<\/p>/gi,'\n'),'text/html');return d.body.textContent.replace(/[ \t\u00a0]+/g,' ').replace(/\n\s*\n+/g,'\n\n').trim()};
  async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000),credentials:'omit'});if(!r.ok)throw Error('catálogo '+r.status);return r.json()}
  async function buscar(titulo,autor=''){
    const r=await json('https://itunes.apple.com/search?media=ebook&country=br&limit=8&term='+encodeURIComponent((titulo+' '+autor).trim().slice(0,200)));
    return(r.results||[]).filter(x=>x.trackName).map(x=>({titulo:String(x.trackName).slice(0,300),autora:String(x.artistName||'').slice(0,200),sinopse:semHtml(x.description).slice(0,5000),
      capa:/^https:\/\/[\w.-]+\.mzstatic\.com\/.+\/100x100bb\.jpg$/.test(x.artworkUrl100)?x.artworkUrl100.replace(/100x100bb\.jpg$/,'600x900bb.jpg'):''}))}
  /* Mesmo livro: título igual, com ou sem subtítulo, e algum nome do autor em comum */
  const curto=t=>normal(String(t).split(/[:(–—]/)[0]);
  function mesmo(a,b){const t=normal(a.titulo)===normal(b.titulo)||(curto(a.titulo).length>3&&curto(a.titulo)===curto(b.titulo));
    if(!t)return false;const x=normal(a.autora).split(' ').filter(n=>n.length>2),y=normal(b.autora).split(' ');return!x.length||x.some(n=>y.includes(n))}
  async function paginas(l){try{const r=await json('https://openlibrary.org/search.json?limit=5&fields=title,author_name,number_of_pages_median&title='+encodeURIComponent(l.titulo)+(l.autora?'&author='+encodeURIComponent(l.autora):''));
    const a=(r.docs||[]).find(d=>d.number_of_pages_median&&mesmo({titulo:d.title,autora:(d.author_name||[]).join(' ')},l));return a?a.number_of_pages_median:0}catch{return 0}}
  async function baixarCapa(url){if(!url)return null;const r=await fetch(url,{signal:AbortSignal.timeout(15000),credentials:'omit'});return r.ok?r.blob():null}
  async function achar(l){let r=(await buscar(l.titulo,l.autora)).find(x=>mesmo(l,x));if(!r&&l.autora)r=(await buscar(l.titulo)).find(x=>mesmo(l,x));return r||null}
  return{mesmo,buscar,achar,paginas,baixarCapa,semHtml}
})();
