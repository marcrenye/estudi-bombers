/* Aplicació instal·lable (PWA) i funcionament sense connexió */
(()=>{
  if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).catch(()=>{}));
  /* S'instal·la des del menú del navegador: sense botó ni avís a la pàgina */
  addEventListener("beforeinstallprompt",e=>e.preventDefault());
  /* Si s'ha obert sense connexió, el botó de Google Drive es torna a carregar quan n'hi ha */
  addEventListener("online",()=>{if(window.google?.accounts?.oauth2)return;const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;document.head.append(s)});
})();
