/* Aplicació instal·lable (PWA) i funcionament sense connexió */
(()=>{
  if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{}));
  /* S'instal·la des del menú del navegador: sense botó ni avís a la pàgina */
  addEventListener("beforeinstallprompt",e=>e.preventDefault());
  /* Si s'ha obert sense connexió, el botó de Google Drive es torna a carregar quan n'hi ha */
  addEventListener("online",()=>{if(window.google?.accounts?.oauth2)return;const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;document.head.append(s)});
  /* Botó «Actualitza»: torna a carregar l'última versió. No surt mentre es fa un test, perquè es perdria */
  const b=document.getElementById("actu"),fent=()=>!!window.fentExercici?.();
  if(b){b.onclick=()=>{if(fent())return;b.classList.add("gira");location.reload()};
    new MutationObserver(()=>b.hidden=fent()).observe(document.getElementById("app"),{childList:true})}
})();
