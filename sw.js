/* Service worker: l'app es pot instal·lar i funciona sense connexió.
   Sempre es prova primer la xarxa (així es veu l'última versió) i, si falla o triga massa, es fa servir la còpia desada.
   La llista de fitxers surt sola de index.html i data/index.json: en publicar una versió nova només cal canviar "versio". */
const NOM="estudi-bombers",COPIA=NOM+"-v1",ESPERA=4000;
let lenta=0; /* fins quan es considera que la xarxa va massa lenta */
const BASE=self.registration.scope,LLETRES=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const abs=u=>new URL(u,BASE).href;
const baixa=u=>fetch(u,{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error(r.status+" "+u);return r});
const versio=async r=>{try{return r?(await r.clone().json()).versio:null}catch(e){return null}};

async function desaTot(){
  const c=await caches.open(COPIA),nous=new Map(),posa=async u=>{const r=await baixa(u);nous.set(u,r.clone());return r};
  const html=await(await posa(BASE)).text(),idx=await(await posa(abs("data/index.json"))).json();
  const fixos=[...html.matchAll(/(?:href|src)="([^":#]+\.(?:css|js|png|svg|webmanifest)(?:\?[^"]*)?)"/g)].map(m=>m[1]);
  const dades=[...idx.temes.map(t=>t.fitxer),...(idx.simulacres?[idx.simulacres]:[])].map(f=>"data/"+f);
  const imatges=new Set(["icona-192.png","icona-512.png"]);
  await Promise.all([...new Set([...fixos,...dades])].map(async f=>{
    const r=await posa(abs(f));
    if(f.endsWith(".json"))for(const m of (await r.text()).matchAll(/"(?:data\/)?((?:img|sims)\/[^"\\]+\.(?:jpe?g|png|svg|webp|gif))"/g))imatges.add("data/"+m[1]);
  }));
  /* Una imatge que falti no ha d'impedir desar la resta */
  await Promise.all([...imatges].map(f=>posa(abs(f)).catch(()=>{})));
  /* index.json es desa l'últim: si es talla a mitges, el proper cop es torna a provar */
  const ult=abs("data/index.json");
  for(const[u,r]of nous)if(u!==ult)await c.put(u,r);
  await c.put(ult,nous.get(ult));
  for(const k of await c.keys())if(!nous.has(k.url)&&!LLETRES.test(k.url))await c.delete(k);
  try{
    const css=html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1].replace(/&amp;/g,"&"),r=await fetch(css);
    if(r.ok){await c.put(css,r.clone());for(const m of (await r.text()).matchAll(/url\((https:[^)]+)\)/g))if(!await c.match(m[1]))await c.put(m[1],await fetch(m[1]))}
  }catch(e){}
}

self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(desaTot())});
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  /* Les dues apps comparteixen domini: només s'esborren còpies velles d'aquesta */
  for(const k of await caches.keys())if(k.startsWith(NOM+"-")&&k!==COPIA)await caches.delete(k);
  await self.clients.claim();
})()));

async function propi(e,clau){
  const c=await caches.open(COPIA),vell=await c.match(clau),esIdx=clau===abs("data/index.json");
  const xarxa=baixa(clau).then(async r=>{
    if(esIdx){if(await versio(r)!==await versio(vell))enSegonPla(e,desaTot())}
    else if(vell)await c.put(clau,r.clone());
    return r});
  if(!vell)return xarxa;
  let t;const limit=new Promise(s=>t=setTimeout(()=>{lenta=Date.now()+30000;s(vell)},Date.now()<lenta?0:ESPERA));
  e.waitUntil(xarxa.catch(()=>{}));
  return Promise.race([xarxa.catch(()=>vell),limit]).finally(()=>clearTimeout(t));
}
const enSegonPla=(e,p)=>{p=p.catch(()=>{});try{e.waitUntil(p)}catch(x){}};

self.addEventListener("fetch",e=>{
  const q=e.request;if(q.method!=="GET")return;
  if(LLETRES.test(q.url))return e.respondWith(caches.open(COPIA).then(async c=>await c.match(q.url)||fetch(q)));
  if(!q.url.startsWith(BASE))return; /* Google Drive i la resta: directes */
  const u=new URL(q.url);u.hash="";
  if(q.mode==="navigate"){if(u.pathname!==new URL(BASE).pathname&&!u.pathname.endsWith("/index.html"))return;return e.respondWith(propi(e,BASE))}
  e.respondWith(propi(e,u.href));
});
