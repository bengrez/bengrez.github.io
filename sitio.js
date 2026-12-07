/* El título de la portada se encoge con el scroll: --k va de 0 (grande) a 1 (compacto) en los primeros
   píxeles, con la curva común (lento al partir, rápido y llegada suave, suave()) a lo largo de D = 160 px × --lento (047), y se queda compacto. Sólo depende de la posición,
   salvo al saltar a una sección: la portada se compacta antes de medir, porque si no se encogiera en
   pleno salto la sección quedaría más arriba de lo calculado y escondida tras la figura fija. */
/* Curva común de los movimientos en JS (la misma de linear() en el CSS): p en [0,1] → avance en [0,1]. Lenta al partir
   (pendiente v hasta 35 %), cinco veces más rápida hasta 70 % y frenada cuadrática hasta 100 %; v = 1/2,85. */
function suave(p){
  var K1=.35,K2=.7,v=1/2.85,L=1-K2,u;
  if(p<=0) return 0; if(p>=1) return 1;
  if(p<K1) return v*p;
  if(p<K2) return v*K1+5*v*(p-K1);
  u=p-K2; return v*K1+5*v*(K2-K1)+5*v*(u-u*u/(2*L));
}
var portada=(function(){
  var hero=document.querySelector('.hero'); if(!hero) return {saltar:function(el){ el.scrollIntoView(); }};
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LENTO=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lento'))||1, D=160*LENTO, ult=-1, raf=0, forzado=false, ft=0;
  function poner(v){ if(v!==0&&v!==1&&Math.abs(v-ult)<.004) return; ult=v; hero.style.setProperty('--k',v.toFixed(3)); }
  function aplicar(){ raf=0; poner(forzado?1:suave((window.pageYOffset||0)/D)); }
  function soltar(){ forzado=false; aplicar(); }
  // El salto con ancla se anima a mano con la misma curva que el resto (suave(): lento, rápido y llegada suave). Se recalcula el destino en cada cuadro porque la portada y la figura cambian
  // de alto; con movimiento reducido el salto es inmediato.
  var anim=0;
  function destino(el){
    var cs=getComputedStyle(el), pad=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0;
    var y=el.getBoundingClientRect().top+(window.pageYOffset||0)-(parseFloat(cs.scrollMarginTop)||0)-pad;
    return Math.max(0,Math.min(y,document.documentElement.scrollHeight-window.innerHeight));
  }
  function parar(){ if(anim){ cancelAnimationFrame(anim); anim=0; } }
  ['wheel','touchstart','keydown','mousedown'].forEach(function(ev){ window.addEventListener(ev,parar,{passive:true}); });
  function saltar(el){
    forzado=true; poner(1); clearTimeout(ft); ft=setTimeout(soltar,500); parar();
    if(reduce){ el.scrollIntoView({behavior:'auto',block:'start'}); return; }
    var y0=window.pageYOffset||0, d0=Math.abs(destino(el)-y0), dur=Math.min(1500,Math.max(800,d0*.42))*Math.min(1.5,LENTO), t0=performance.now();
    var puesto=y0;
    function paso(now){
      // si otra cosa movió la página (un foco, otro salto), se suelta
      if(Math.abs((window.pageYOffset||0)-puesto)>3){ anim=0; ft=setTimeout(soltar,160); return; }
      var t=Math.min(1,(now-t0)/dur), p=suave(t);
      forzado=true; clearTimeout(ft);
      window.scrollTo({top:y0+(destino(el)-y0)*p,behavior:'instant'}); puesto=window.pageYOffset||0;
      if(t<1) anim=requestAnimationFrame(paso); else { anim=0; window.scrollTo({top:destino(el),behavior:'instant'}); ft=setTimeout(soltar,160); }
    }
    anim=requestAnimationFrame(paso);
  }
  window.addEventListener('scroll',function(){ if(forzado){ clearTimeout(ft); ft=setTimeout(soltar,160); } if(!raf) raf=requestAnimationFrame(aplicar); },{passive:true});
  // Los enlaces con ancla pasan por saltar() (salvo «saltar al contenido» y el nombre, que van arriba).
  document.addEventListener('click',function(e){
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    var a=e.target.closest&&e.target.closest('a[href^="#"]'); if(!a) return;
    var id=a.getAttribute('href').slice(1), el=id&&id!=='contenido'&&document.getElementById(id); if(!el) return;
    e.preventDefault(); saltar(el);
    if(window.history&&history.pushState) history.pushState(null,'',a.getAttribute('href'));
  });
  // Con un enlace con ancla ya compacto: el salto se calcula con la portada chica y no queda desfasado.
  // Las tipografías llegan tarde y mueven el texto: se vuelve a la sección en la carga y al llegar las fuentes,
  // mientras la persona no haya movido la página.
  var h=location.hash, movio=false;
  if(h.length>1) poner(1);
  ['wheel','touchstart','keydown','mousedown'].forEach(function(ev){ window.addEventListener(ev,function(){ movio=true; },{once:true,passive:true}); });
  function reanclar(){ var t=h.length>1&&document.getElementById(decodeURIComponent(h.slice(1))); if(t&&!movio) t.scrollIntoView({behavior:'instant',block:'start'}); }
  window.addEventListener('load',function(){ aplicar(); reanclar(); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(reanclar); });
  return {saltar:saltar};
})();

/* Las figuras, desde la 013 (un panel por caso desde la 014): tres SVG en línea (.hoja) y se ve la del caso
   que se está leyendo. La figura queda fija bajo la barra mientras se recorren los tres casos (.escena). Cuál
   se muestra sale de en qué sección está la «línea de lectura» (35 % del espacio visible bajo la figura):
   Data science → 1; Ecología → 2; Docencia → 3; antes de la primera, 1. Cada vez que cambia, la figura nueva
   se traza (clase .traza, que se quita y se vuelve a poner para reiniciar las animaciones del CSS; con
   prefers-reduced-motion el CSS no anima), pero sólo cuando la figura está a la vista: si al cargar queda
   bajo el pliegue, se traza al llegar a ella. Cuando la escena sale por arriba (Agentes, Recorrido, Contacto)
   se olvida la figura mostrada, así que al volver a un caso se vuelve a trazar. Sin JS se ve el gráfico de
   Data science, suelto y completo. No hay botones: se navega con la barra y el scroll. Desde 960 px la figura
   está en la columna izquierda y no tapa nada de la derecha, así que la línea de lectura sólo descuenta la barra. */
(function(){
  var fig=document.getElementById('serie'); if(!fig) return;
  var hojas=[].slice.call(fig.querySelectorAll('.hoja')),
      dos=window.matchMedia?window.matchMedia('(min-width:960px)'):{matches:false},
      bar=document.querySelector('.barra'), escena=document.getElementById('escena'),
      secs=['ingenieria','investigacion','educacion'].map(function(id){ return document.getElementById(id); }),
      kAct=-1, raf=0, pendiente=false;
  if(hojas.length!==3||!escena||secs.some(function(x){ return !x; })) return;
  function medir(){ document.documentElement.style.setProperty('--fig-h',fig.offsetHeight+'px'); }
  // 047: el título de la sección que se va hacia arriba se desvanece al llegar al borde inferior de la figura (desde 960 px, donde la figura no tiene fondo y comparte columna con los títulos)
  var rieles=[].slice.call(document.querySelectorAll('#escena .riel')), cortes=rieles.map(function(){ return null; });
  function cortar(){
    var fb=fig.getBoundingClientRect().bottom, k, c, r, on;
    for(k=0;k<rieles.length;k++){ r=rieles[k];
      c=dos.matches?Math.round(fb-r.getBoundingClientRect().top):-1e4; on=c>-30;                      // 30 px: el ancho del desvanecimiento; con el título pegado (2 rem bajo la figura) no se aplica
      if(!on){ if(cortes[k]!==null){ cortes[k]=null; r.classList.remove('corta'); r.style.removeProperty('--corte'); } continue; }
      if(cortes[k]!==c){ cortes[k]=c; r.classList.add('corta'); r.style.setProperty('--corte',c+'px'); } }
  }
  function trazar(h){
    // Sólo la variante visible (.w o .n): si la otra se activara al cambiar de ancho, arrancaría sola.
    var svgs=[].slice.call(h.querySelectorAll('svg.fig'));
    svgs.forEach(function(s){ s.classList.remove('traza'); });
    void h.offsetWidth; // reinicia las animaciones
    svgs.forEach(function(s){ if(s.getClientRects().length) s.classList.add('traza'); });
  }
  function aLaVista(){ var r=fig.getBoundingClientRect(); return r.bottom<=window.innerHeight+2; }
  function mostrar(k){
    if(k===kAct) return; kAct=k; pendiente=true;
    hojas.forEach(function(h,j){ h.hidden=j!==k; });
    fig.setAttribute('data-figura',k+1); medir();
  }
  // dónde está la lectura: la última sección cuyo borde superior pasó la línea de lectura
  function estado(){
    var base=(bar?bar.offsetHeight:52)+(dos.matches?0:fig.offsetHeight), linea=base+.35*(window.innerHeight-base), k=0;
    secs.forEach(function(s,j){ if(s.getBoundingClientRect().top<=linea) k=j; });
    return k;
  }
  function evaluar(){
    raf=0; cortar();
    var base=(bar?bar.offsetHeight:52)+fig.offsetHeight;
    if(escena.getBoundingClientRect().bottom<=base){ kAct=-1; pendiente=false; return; } // la escena salió por arriba
    mostrar(estado());
    if(pendiente&&aLaVista()){ pendiente=false; trazar(hojas[kAct]); }
  }
  // Celular (023): la figura de la franja va en su tamaño chico (76 % del ancho). 056: fijo y todo en el CSS (.js .serie .plot), sin encogerse ni aclararse con el
  // scroll (antes bajaba hasta 56 % y 45 % de opacidad entre 260 y 1460 px): los rótulos quedan legibles y el scroll ya no recalcula el ancho de la figura en cada cuadro.
  function pedirEval(){ if(!raf) raf=requestAnimationFrame(evaluar); }
  window.addEventListener('scroll',pedirEval,{passive:true});
  window.addEventListener('resize',function(){ medir(); pedirEval(); });
  fig.classList.add('fijo'); medir();
  if(window.ResizeObserver) new ResizeObserver(medir).observe(fig);
  window.addEventListener('load',function(){ medir(); pedirEval(); });
  evaluar();
})();

/* Celular (022): la descripción de cada gráfico queda plegada, para que la lectura empiece por el gráfico. Se decide al
   cargar; sin JS, o en pantallas anchas, el párrafo se ve completo. */
(function(){
  if(!window.matchMedia||!window.matchMedia('(max-width:639px)').matches) return;
  [].slice.call(document.querySelectorAll('.grafico')).forEach(function(p){
    var d=document.createElement('details'), t=document.createElement('summary');
    d.className='mas grafico-d'; t.textContent=p.getAttribute('data-resumen')||'Cómo leer el gráfico';
    p.parentNode.insertBefore(d,p); d.appendChild(t); d.appendChild(p);
  });
})();

/* Contenido ligado al scroll (019), respaldo para navegadores sin animation-timeline: view() (el CSS hace lo mismo donde
   hay soporte). Cada bloque de la columna derecha sube hasta 1,75 rem según cuánto ha entrado: p = scroll desde que asoma
   por abajo / su rango (12 rem + 2 rem por posición en el grupo, hasta 28 rem), con la curva común. Quieto con movimiento
   reducido. */
(function(){
  if(!window.matchMedia||window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if(window.CSS&&CSS.supports&&CSS.supports('animation-timeline','view()')) return;
  var els=[].slice.call(document.querySelectorAll('.dos>div:not(.riel)>*,.dos>.ruta')), raf=0;
  var lento=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lento'))||1,
      rangos=els.map(function(e){ var i=e.parentNode.classList.contains('dos')?0:[].indexOf.call(e.parentNode.children,e); return (12+2*Math.min(i,8))*lento; });
  function poner(){
    raf=0; var vh=window.innerHeight, rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
    els.forEach(function(e,j){ var top=e.getBoundingClientRect().top-(e._o||0), p=(vh-top)/(rangos[j]*rem), o=1.75*rem*(1-suave(p));
      e._o=o; e.style.transform=o>0.01?'translateY('+o.toFixed(2)+'px)':''; });
  }
  function pedir(){ if(!raf) raf=requestAnimationFrame(poner); }
  window.addEventListener('scroll',pedir,{passive:true}); window.addEventListener('resize',pedir); poner();
})();

/* Fondo con quimiotaxis (024), sólo escritorio: puntero fino, 1024 px o más, sin movimiento reducido ni ahorro de datos. Si no se
   cumple, no se descarga nada (ni el script ni el canvas). Se carga al terminar la página, aparte de este archivo. */
(function(){
  try{
    var mm=window.matchMedia; if(!mm||!mm('(pointer: fine)').matches||window.innerWidth<1024||mm('(prefers-reduced-motion: reduce)').matches) return;
    var cx=navigator.connection; if(cx&&cx.saveData) return;
    function cargar(){ if(!document.querySelector('.hero')) return; var s=document.createElement('script'); s.src='/quimiotaxis.min.js?v=ec5f095658'; s.async=true; s.onload=function(){ var e=document.createElement('script'); e.src='/empuje.min.js?v=a83003fa8d'; e.async=true; document.head.appendChild(e); }; document.head.appendChild(s); }   /* 056: se carga el .min.js que genera scripts/version-js.sh (la fuente legible es quimiotaxis.js). 063: empuje.js es nuevo y no usa Pretext: aparta palabras sueltas del cuerpo del nematodo, sin rehacer el párrafo */
    if(document.readyState==='complete') cargar(); else window.addEventListener('load',function(){ setTimeout(cargar,300); });
  }catch(e){}
})();


/* Tema claro u oscuro: parte del sistema; el botón lo cambia y lo recuerda en este navegador. */
(function(){
  var b=document.getElementById('tema'), root=document.documentElement; if(!b||!window.matchMedia) return;
  function oscuro(){ var t=root.getAttribute('data-theme'); return t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function rotular(){ b.setAttribute('aria-label',oscuro()?'Cambiar a tema claro':'Cambiar a tema oscuro'); }
  b.addEventListener('click',function(){
    var t=oscuro()?'light':'dark'; root.setAttribute('data-theme',t);
    try{ localStorage.setItem('tema',t); }catch(e){}
    rotular();
  });
  rotular(); b.hidden=false;
})();

/* 056: pausa del movimiento (WCAG 2.2.2). El estado vive en <html data-pausa> (lo pone el script del <head> si quedó guardado) y cada animación lo consulta:
   el fondo (quimiotaxis.js) y el empuje del párrafo (empuje.js) se detienen. Se recuerda en este navegador ('pausa' = '1'). */
(function(){
  var b=document.getElementById('pausa'), root=document.documentElement; if(!b) return;
  if(root.classList.contains('sin-mov')) return;   // movimiento reducido o ahorro de datos (lo decide el script del <head>): nada se mueve y el botón no hace falta
  function marcar(){ b.setAttribute('aria-pressed',root.hasAttribute('data-pausa')?'true':'false'); }
  b.addEventListener('click',function(){
    var p=!root.hasAttribute('data-pausa');
    if(p) root.setAttribute('data-pausa',''); else root.removeAttribute('data-pausa');
    try{ localStorage.setItem('pausa',p?'1':'0'); }catch(e){}
    marcar();
  });
  marcar(); b.hidden=false;
})();

/* 055: Recorrido desplegable. El nombre de cada hito pasa a ser un botón (aria-expanded) que abre una o dos frases; cada hito se abre y se cierra por su cuenta. Sin JS el texto queda a la vista. */
(function(){
  var ruta=document.querySelector('.ruta'); if(!ruta) return;
  [].forEach.call(ruta.children,function(it,i){
    var dt=it.querySelector('dt'), mas=it.querySelector('.rec-mas'); if(!dt||!mas) return;
    var b=document.createElement('button'), t=document.createElement('span'), ind=document.createElement('span');
    mas.id='rec-mas-'+(i+1); b.type='button'; b.className='rec-btn'; b.setAttribute('aria-expanded','false'); b.setAttribute('aria-controls',mas.id);
    t.className='rec-t'; while(dt.firstChild) t.appendChild(dt.firstChild); ind.className='rec-ind'; ind.setAttribute('aria-hidden','true'); ind.textContent='+';
    b.appendChild(t); b.appendChild(ind); dt.appendChild(b);
    b.addEventListener('click',function(){ var a=!it.classList.contains('rec-abierto'); it.classList.toggle('rec-abierto',a); b.setAttribute('aria-expanded',a?'true':'false'); });
  });
  ruta.classList.add('rec-js');
})();

(function () {
  const menu = document.querySelector('.menu-explorar');
  if (!menu) return;
  document.addEventListener('click', (event) => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest('.menu-explorar a'))) {
      menu.open = false;
    }
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    event.preventDefault();
    menu.open = false;
    menu.querySelector('summary').focus();
  });
})();

(function () {
  const image = document.getElementById('panel-tima');
  const button = document.querySelector('button[aria-controls="panel-tima"]');
  if (!image || !button) return;
  const still = image.getAttribute('src');
  const animation = image.dataset.animacion;

  button.hidden = false;
  button.addEventListener('click', () => {
    const playing = image.getAttribute('src') === animation;
    image.src = playing ? still : animation;
    button.textContent = playing ? 'Reproducir animación' : 'Detener animación';
  });
})();
