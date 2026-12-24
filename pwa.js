/* Instal·lació com a aplicació (PWA) i funcionament sense connexió */
(()=>{
  if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{}));
  const b=document.getElementById("instala");if(!b)return;
  const dins=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  let ev=null;
  addEventListener("beforeinstallprompt",e=>{e.preventDefault();ev=e;b.hidden=false});
  addEventListener("appinstalled",()=>{ev=null;b.hidden=true});
  if(ios&&!dins)b.hidden=false;
  b.onclick=async()=>{
    if(ev){const e=ev;ev=null;b.hidden=true;e.prompt();return}
    alert("Per instal·lar-la a l'iPhone o l'iPad:\n\n1. Toca el botó Compartir.\n2. Tria «Afegir a la pantalla d'inici».\n3. Toca «Afegir».");
  };
  /* Si s'ha obert sense connexió, el botó de Google Drive es torna a carregar quan n'hi ha */
  addEventListener("online",()=>{if(window.google?.accounts?.oauth2)return;const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;document.head.append(s)});
})();
