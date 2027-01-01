/* Estudi Bombers */
const KEY="estudi_bombers_v1",SK="estudi_bombers_sync_v1";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const NIV=[["Mirar","La làmina completa, per llegir-la"],["Arrossegar","Només les fitxes bones"],["Amb trampes","Hi sobren fitxes que es confonen"],["Escriure","De memòria, sense fitxes"]];
/* Un color per branca, sempre el mateix */
const COL=["#1f5fbf","#1f7a3d","#b35300","#7a3db8","#0b7285","#a8246a","#6b5a00","#455a75","#c62828","#5d4037","#8f6b00"];const ICO={};
const ic=t=>ICO[t]?`<i class="ic" aria-hidden="true">${ICO[t]}</i>`:"";
const ajuda=()=>run.niv<2||run.fet;
let TEMES=[],LAM={},run=null,vista="estudi",temaSel=null,confirma=false;
try{const v=+localStorage.getItem(KEY+"_tema");if(v)temaSel=v}catch(e){}
let store={runs:[],clr:0};
try{store=Object.assign(store,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const desa=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}};
const save=()=>{desa();if(sync.linked&&tokenOk()){clearTimeout(pushT);pushT=setTimeout(syncNow,1500)}};

/* ---------- MODEL: cada làmina és un arbre de nodes; una taula és un node fix per casella ---------- */
const slug=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
function prepara(l){
  l.items=[];
  const visita=(ns,cami,c)=>ns.forEach((x,i)=>{x.c=x.k??c??(l.color==="fills"&&x.f?7:i%8);x.id=l.id+":"+slug(x.t);x.cami=cami;if(!x.fix)l.items.push(x);if(x.f)l.color==="fills"?x.f.forEach((y,j)=>visita([y],x.t,j%7)):visita(x.f,x.t,x.c)});
  if(l.tipus==="calcul")l.items=l.problemes.map((p,i)=>({id:l.id+":"+p.k,t:p.t,cami:"Càlcul",p,c:i%8}));
  else if(l.tipus==="arbre")visita(l.nodes,l.arrel);
  else l.cel=l.files.map((f,r)=>f.map((c,k)=>{
    if(typeof c==="string"&&c[0]==="=")return{t:c.slice(1),fix:1,c:l.ks?.[r]??r%8};
    const x=typeof c==="string"?{t:c}:Object.assign({},c);x.c=l.ks?.[r]??r%8;x.id=l.id+":"+(l.idf?.[r]??r)+"-"+k;x.cami=f[0].slice(1)+(l.cols.length>2?" · "+l.cols[k]:"");l.items.push(x);return x}));
  LAM[l.id]=l;
}
/* Càlculs: cada intent tria dades noves de les llistes de l'enunciat */
const num=v=>v.toLocaleString("ca-ES",{maximumFractionDigits:2,useGrouping:"always"});
function genera(p){const v={};for(const k in p.v)v[k]=p.v[k][Math.floor(Math.random()*p.v[k].length)];
  const r=Function(...Object.keys(v),"return "+p.f)(...Object.values(v)),om=s=>s.replace(/\{(\w+)\}/g,(m,k)=>num(k==="r"?r:v[k]));return{q:om(p.q),s:om(p.s),r}}
const llegeix=s=>parseFloat(String(s).replace(/\s/g,"").replace(/\.(?=\d{3}(\D|$))/g,"").replace(",","."));
/* ---------- COMPARACIÓ ---------- */
const TIPUS=/^(subdireccio general|direccio general|area|unitats?|divisio|serveis?|grup de recolzament|grup)\s+/;
const norm=s=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/l·l|l\.l/g,"ll").replace(/['’`]/g," ").replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(w=>!/^(de|del|dels|d|la|les|el|els|l|i|en|a)$/.test(w)).join(" ");
function dist(a,b){let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]}
const ALTRES=x=>{const l=LAM[x.id.split(":")[0]];return l?l.escrits??=new Set([...(l.items||[]).map(y=>y.t),...(l.trampes||[])].map(norm)):new Set()};
function igualEscrit(v,x){
  /* sigles i valors curts: exactes, però amb els separadors lliures */
  const curt=s=>(/^[<>≈\s]*[-–−]\s*\d/.test(s)?"m":"")+s.replace(/[µμ]/g,"u").replace(/[ΩΩω]/g,"ohm").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/(\d)\.(\d{3})(?!\d)/g,"$1$2").replace(/(\d)[.,](\d)/g,(m,a,b)=>a+"d"+b).replace(/d0+(?!\d)/g,"").replace(/[^a-z0-9]+/g,"");
  /* fórmules: compten els signes, però no els espais, els parèntesis ni el punt de multiplicar */
  const esF=t=>/[·\/×÷½πµ=+√ρ]/.test(t)&&!/[<>≤≥]|[a-zà-ú]{3}/i.test(t)&&!/^\d+\/\d+$/.test(t);
  const form=s=>s.replace(/[µμ]/g,"u").replace(/π/g,"pi").replace(/ρ|rho/gi,"ro").replace(/√|sqrt|arrel( de)?/gi,"sq").replace(/^\s*[×x*]\s*(?=\d)/i,"per").replace(/½/g,"1/2").normalize("NFKD").toLowerCase().replace(/[÷⁄:]/g,"/").replace(/[−–]/g,"-").replace(/→|[-=]>/g,"=").replace(/(\d)[.,](\d)/g,"$1d$2").replace(/[·×*.^()\s]/g,"");
  const a=norm(v);if(!a&&!curt(v))return false;
  const estricte=LAM[x.id.split(":")[0]]?.majuscules;
  return [x.t,...(x.alt||[])].some(t=>{
    if(estricte&&t.length<=2&&/[a-z]/i.test(t))return v.trim()===t;
    if(esF(t))return form(t)===form(v);
    if(/^\s*[÷\/]/.test(v))return false;
    if(t.length<=7||/^[A-F](, | i )/.test(t)){const sg=s=>/[<≤]/.test(s)?1:/[>≥]/.test(s)?2:0;return curt(t)===curt(v)&&(!sg(t)||!sg(v)||sg(t)===sg(v))}
    let b=norm(t);if(!TIPUS.test(a+" "))b=b.replace(TIPUS,"");
    const xf=t=>(t.match(/\d+/g)||[]).join();if(a===b)return true;
    /* si és, lletra per lletra, una altra resposta de la làmina, no és un error de tecleig */
    if(ALTRES(x).has(a))return false;return xf(a)===xf(b)&&dist(a,b)<=Math.min(3,Math.floor(b.length*.12))});
}
const igual=(v,x)=>!v?false:run.niv===3?igualEscrit(v,x):v===x.t;
/* ---------- CORRECCIÓ: els germans iguals es poden posar en qualsevol ordre ---------- */
const obert=x=>run.buits.has(x.id);
/* la pista «Àrea», «Unitat», «Servei»… només surt als organigrames del tema 7: en altres làmines donaria part de la resposta */
const menaT=x=>(x.t.match(/^(Subdirecció General|Direcció General|Secretaria General|Àrea|Unitats?|Divisió|Serveis?|Parcs)/)||[""])[0].replace("Unitats","Unitat").replace("Serveis","Servei");
/* i només si tots els germans són del mateix tipus: si no, delataria quin va a cada lloc, i entre germans l'ordre no compta */
const BARREJA=new WeakSet();
const mena=x=>run?.l.tipus==="arbre"&&run.l.tema===7&&!BARREJA.has(x)?menaT(x):"";
const forma=x=>(run.niv<2?x.pista||"":"")+(obert(x)?"?":"="+x.t)+"("+(x.f||[]).map(forma).sort().join(",")+")";
function perms(a){if(a.length<2)return[a];return a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p]))}
function encaixa(S,T){ /* S: forats, T: respostes; retorna {n, m:[[forat,resposta,bé]]} */
  const out={n:0,m:[]},gs={},gt={};
  S.forEach(x=>(gs[forma(x)]??=[]).push(x));T.forEach(x=>(gt[forma(x)]??=[]).push(x));
  for(const k in gs){const s=gs[k],t=gt[k];
    if(!s[0].f){
      const lliu=t.slice(),pend=[];
      s.forEach(a=>{if(!obert(a))return;const i=lliu.findIndex(b=>igual(run.val[a.id],b));if(i>=0){out.n++;out.m.push([a,lliu[i],true]);lliu.splice(i,1)}else pend.push(a)});
      pend.forEach(a=>{const j=lliu.indexOf(a),i=j>=0?j:0;out.m.push([a,lliu[i],false]);lliu.splice(i,1)});
    }else{
      let best=null;
      for(const p of perms(t)){const r={n:0,m:[]};
        s.forEach((a,i)=>{const b=p[i];if(obert(a)){const ok=igual(run.val[a.id],b);if(ok)r.n+=1;r.m.push([a,b,ok])}const c=encaixa(a.f,b.f);r.n+=c.n;r.m.push(...c.m)});
        if(!best||r.n>best.n)best=r}
      out.n+=best.n;out.m.push(...best.m)}}
  return out;
}
/* ---------- ESTADÍSTICA: surt tota dels intents desats ---------- */
const runs=()=>store.runs.filter(r=>r.t>store.clr);
function histo(id){const h=[];const lam=id.split(":")[0];for(const r of runs())if(r.l===lam){if(r.ok.includes(id))h.push(1);else if(r.ko.includes(id))h.push(0)}return h}
const pct=h=>h.length?Math.round(100*h.reduce((a,b)=>a+b,0)/h.length):null;
const fluix=id=>histo(id).slice(-2).includes(0);
const fluixos=l=>l.items.filter(x=>fluix(x.id));
const resum=l=>{const h=l.items.flatMap(x=>histo(x.id).slice(-5));return pct(h)};
const darrer=(l,n)=>{const r=runs().filter(r=>r.l===l.id&&r.n===n&&!r.p).pop();return r?Math.round(100*r.ok.length/(r.ok.length+r.ko.length)):null};
const col=p=>p==null?"var(--mute)":p>=85?"var(--ok)":p>=60?"var(--mid)":"var(--ko)";

/* ---------- VISTES ---------- */
const app=$("#app"),bar=$("#bar");
function pestanya(v){vista=v;run=null;confirma=false;$$("button.tab").forEach(t=>t.setAttribute("aria-selected",t.dataset.v===v));bar.hidden=true;document.body.classList.remove("fent","lat");document.body.style.paddingBottom="";$("#syncTop").hidden=false;mostraVista();scrollTo(0,0)}
function mostraVista(){({estudi:vEstudi,lleis:vLleis,alea:vAlea,errors:vErrors,stats:vStats})[vista]();comptaErrors()}
/* Llista de temes: grups, ordre i sentit (es recorden al dispositiu) */
const GRUPS=[["molt","Molt vàlids"],["mig","Mig vàlids"],["poc","No recomanats"]];
const ORDRES={tema:["Número de tema","De l'1 al 34","Del 34 a l'1"],pes:["Pes a l'examen","De menys a més preguntat","De més a menys preguntat"],feina:["Treballat","De menys a més treballat","De més a menys treballat"]};
let CAT=[],ll={grup:"tots",per:"tema",desc:false};
try{const v=JSON.parse(localStorage.getItem(KEY+"_llista"));if(v&&ORDRES[v.per]&&["tots","molt","mig"].includes(v.grup))ll={grup:v.grup,per:v.per,desc:!!v.desc}}catch(e){}
function ordenaTemes(T){
  const s=ll.desc?-1:1,k={tema:t=>t.tema,pes:t=>t.pes,feina:t=>t.L?t.prog:null}[ll.per];
  /* sense dada, sempre al final; si empaten, primer el que més surt a l'examen */
  return T.slice().sort((a,b)=>{const x=k(a),y=k(b);return (x==null)-(y==null)||(x==null?0:s*(x-y))||(b.pes??-1)-(a.pes??-1)||a.tema-b.tema});
}
/* Cops que s'ha fet una làmina: una boleta verda per cada un fins a 10; a partir d'11, escrit */
const boles=n=>{const t=`Feta ${n} ${n===1?"vegada":"vegades"}`;return n>10?`<span class="molts">${t}</span>`:`<span class="boles" role="img" aria-label="${t}" title="${t}">${"<i></i>".repeat(n)}</span>`};
/* Progrés d'un tema: làmines corregides almenys un cop i encerts del que ja s'ha fet */
/* p: l'últim cop de cada quadre (el que es veu a dins); ph: els 5 últims intents de cada casella (Estadístiques) */
function progres(t){const L=t.lamines,ids=new Set(L.map(l=>l.id)),fets=new Set(),ult={};
  for(const r of runs())if(ids.has(r.l)){fets.add(r.l);if(!r.p)ult[r.l+"|"+r.n]=r}
  const U=Object.values(ult),bo=U.reduce((a,r)=>a+r.ok.length,0),tot=U.reduce((a,r)=>a+r.ok.length+r.ko.length,0);
  return{L,fetes:fets.size,prog:fets.size/L.length,p:tot?Math.floor(100*bo/tot):null,ph:pct(L.flatMap(l=>l.items.flatMap(x=>histo(x.id).slice(-5))))}}
function llistaTemes(){
  const T=CAT.map(c=>{const t=TEMES.find(t=>t.tema===c.tema);if(!t)return c;
    
    return{...c,...progres(t),titol:t.titol,fl:t.lamines.reduce((a,l)=>a+fluixos(l).length,0)}});
  const pes=t=>t.pes==null?"Sense dades d'exàmens":`${t.pes} preguntes d'examen`;
  const targeta=t=>t.L?`<button class="card temac" data-t="${t.tema}"><span class="tn">${t.tema}</span><span class="tt"><b>${esc(t.titol)}</b><small>${pes(t)}${t.fl?` · <em>${t.fl} casell${t.fl===1?"a fluixa":"es fluixes"}</em>`:""}</small><span class="trk tpr"><i style="width:${100*t.prog}%"></i></span><small>${t.fetes} de ${t.L.length} làmines treballades</small></span><span class="tp" style="color:${col(t.p)}">${t.p==null?"–":`${t.p}%<small>encerts</small>`}</span><span class="ta" aria-hidden="true">›</span></button>`
    :`<div class="card temac buit"><span class="tn">${t.tema}</span><span class="tt"><b>${esc(t.titol)}</b><small>${pes(t)} · Encara sense làmines</small></span></div>`;
  const tria=(n,o,v)=>`<div class="tria" role="group" aria-label="${n}">${o.map(([k,e])=>`<button data-${v}="${k}" aria-pressed="${ll[v]===k}">${e}</button>`).join("")}</div>`;
  app.innerHTML=`<div class="card ord"><div class="ordf"><span>Mostra</span>${tria("Mostra",[["tots","Tots"],["molt","Molt vàlids"],["mig","Mig vàlids"]],"grup")}</div><div class="ordf"><span>Ordena per</span>${tria("Ordena per",Object.entries(ORDRES).map(([k,o])=>[k,o[0]]),"per")}<button class="btn s" id="sentit" title="Canvia el sentit"><b aria-hidden="true">${ll.desc?"↓":"↑"}</b> ${ORDRES[ll.per][ll.desc?2:1]}</button></div></div>`+
    GRUPS.filter(g=>ll.grup==="tots"||ll.grup===g[0]).map(([g,n])=>`<section class="sec"><h2>${n}</h2><div class="temesg">${ordenaTemes(T.filter(t=>t.grup===g)).map(targeta).join("")}</div></section>`).join("");
  const posa=o=>{ll={...ll,...o};try{localStorage.setItem(KEY+"_llista",JSON.stringify(ll))}catch(e){}llistaTemes()};
  $$("[data-grup]").forEach(b=>b.onclick=()=>posa({grup:b.dataset.grup}));
  $$("[data-per]").forEach(b=>b.onclick=()=>{if(ll.per!==b.dataset.per)posa({per:b.dataset.per,desc:b.dataset.per==="pes"})});
  $("#sentit").onclick=()=>posa({desc:!ll.desc});
  $$("[data-t]").forEach(b=>b.onclick=()=>{temaSel=+b.dataset.t;try{localStorage.setItem(KEY+"_tema",temaSel)}catch(e){}vEstudi();scrollTo(0,0)});
}
const comptes=()=>{const veg={};for(const r of runs())if(!r.p)veg[r.l]=(veg[r.l]||0)+1;return[Object.fromEntries(errorsActuals().flatMap(o=>o.L.map(x=>[x.l.id,x.E.length]))),veg]};
/* Un apartat plegable amb les seves làmines. k: clau per recordar si és obert; un: és l'únic de la pàgina */
function apartat(b,L,k,un,err,veg){const q=progres({lamines:L}),e=L.reduce((a,l)=>a+(err[l.id]||0),0);

    return `<details class="bloc" data-bl="${esc(k)}" ${blocOb.has(k)||un?"open":""}><summary><span class="dcap"><h2>${esc(b)}</h2><i class="fl" aria-hidden="true">›</i></span><span class="dres">${q.fetes?`<span class="trk"><i style="width:${100*q.prog}%"></i></span>`:""}<span class="dl"><span>${q.fetes?`${q.fetes} de ${L.length} làmines fetes`:`${L.length} ${L.length===1?"làmina":"làmines"} · Encara no començat`}</span>${q.p==null?"":`<b style="color:${col(q.p)}">${q.p}% d'encerts</b>`}${e?`<b class="de">🔴 ${e} error${e===1?"":"s"}</b>`:""}</span></span></summary><div class="lams">${L.map(l=>{const f=fluixos(l).length;const e=err[l.id];return `<article class="card lam${e?" amberr":""}">${e?`<span class="cerr" role="img" aria-label="${e} error${e===1?"":"s"}" title="${e} error${e===1?"":"s"}">${e}</span>`:""}<h3>${esc(l.titol)}</h3><p class="hint">${etq(l)} ${l.items.length} ${l.tipus==="calcul"?"càlculs":"caselles"} · pàg. ${l.p}</p><p class="vegades ${veg[l.id]?"":"cap0"}">${veg[l.id]?boles(veg[l.id]):"Encara no feta"}</p><div class="nivs">${NIV.map((n,i)=>{if(l.tipus==="calcul"&&(i===1||i===2))return"";const d=i?darrer(l,i):null;const q=!i?["",""]:d==null?["nofet","encara no fet"]:d===100?["net","fet sense errors"]:["ambko","fet amb errors"];return `<button class="niv ${q[0]}" data-l="${l.id}" data-n="${i}" title="${l.tipus==="calcul"&&i?"Problemes amb números nous cada cop":n[1]}${q[1]?` (${q[1]})`:""}">${nomNiv(l,i)}${i?`<small style="color:${col(d)}">${d==null?"–":d+"%"}</small>`:"<small>&nbsp;</small>"}</button>`}).join("")}</div>${f?`<button class="lnk" data-rep="${l.id}">Repassa ${f===1?"la casella fluixa":`les ${f} caselles fluixes`}</button>`:""}</article>`}).join("")}</div></details>`}
function lligaApartats(){$$("[data-bl]").forEach(d=>d.ontoggle=()=>{blocOb[d.open?"add":"delete"](d.dataset.bl);try{localStorage.setItem(KB,JSON.stringify([...blocOb]))}catch(e){}});}
const quadreProg=(g,n="làmines fetes")=>`<div class="card ptema"><div class="pt"><div class="ptl"><b>${g.fetes} de ${g.L.length}</b> ${n}<span>${Math.round(100*g.prog)}%</span></div><div class="trk"><i style="width:${100*g.prog}%"></i></div></div><div class="ptp" style="color:${col(g.p)}"><b>${g.p==null?"–":g.p+"%"}</b><small>${g.p==null?"sense dades":"d'encerts"}</small></div></div>`;
/* Pestanya «Lleis»: les làmines marcades amb «llei» (objecte i definicions), per tema i per llei. Són les mateixes que surten dins de cada tema */
function vLleis(){
  const G=TEMES.map(T=>[T,T.lamines.filter(l=>l.llei)]).filter(g=>g[1].length),[err,veg]=comptes();
  app.innerHTML=`<div class="cap"><div><h2>Lleis: objecte i definicions</h2><p class="hint">El que més pregunten de les lleis, tema per tema.</p></div></div>${quadreProg(progres({lamines:G.flatMap(g=>g[1])}))}`+
  G.map(([T,L])=>`<section class="sec lleis"><h2 class="tllei"><span class="tn">${T.tema}</span>${esc(T.titol)}</h2>${[...new Set(L.map(l=>l.bloc))].map(b=>apartat(b,L.filter(l=>l.bloc===b),"L"+T.tema+"|"+b,false,err,veg)).join("")}</section>`).join("");
  lligaApartats();lligaLams();
}
function vEstudi(){
  const T=TEMES.find(t=>t.tema===temaSel);
  if(!T){ /* Nivell 1: llista de temes */
    temaSel=null;llistaTemes();
    return;
  }
  /* Nivell 2: dins el tema */
  const blocs=[...new Set(T.lamines.map(l=>l.bloc))],g=progres(T);
  /* vegades: intents sencers corregits, de qualsevol nivell; els repassos de només els errors no compten */
  const[err,veg]=comptes();
  app.innerHTML=`<div class="cap"><button class="btn s torna" id="temes">‹ Temes</button><div><h2>Tema ${T.tema} · ${esc(T.titol)}</h2></div></div>
  ${quadreProg(g)}`+
  blocs.map(b=>apartat(b,T.lamines.filter(l=>l.bloc===b),T.tema+"|"+b,blocs.length===1,err,veg)).join("");
  lligaApartats();
  $("#temes").onclick=()=>{temaSel=null;try{localStorage.removeItem(KEY+"_tema")}catch(e){}vEstudi();scrollTo(0,0)};
  lligaLams();
}
function lligaLams(){$$("[data-l]").forEach(b=>b.onclick=()=>comenca(LAM[b.dataset.l],+b.dataset.n));$$("[data-rep]").forEach(b=>b.onclick=()=>{const l=LAM[b.dataset.rep];comenca(l,1,fluixos(l).map(x=>x.id))})}
/* apartats desplegats dins de cada tema: es recorden en aquest dispositiu; d'entrada, plegats */
const KB="estudi_apartats_v1";let blocOb=new Set();try{blocOb=new Set(JSON.parse(localStorage.getItem(KB)||"[]"))}catch(e){}
const statOb=new Set(); /* temes desplegats a Estadístiques: es mantenen en tornar d'una làmina */
function vStats(){
  const R=runs(),nE=Object.fromEntries(errorsActuals().map(o=>[o.T.tema,o.n]));
  if(!R.length){app.innerHTML=`<div class="card empty">Encara no hi ha dades. Quan corregeixis una làmina, aquí veuràs quines caselles falles més.</div>`;return}
  const tot=R.reduce((a,r)=>[a[0]+r.ok.length,a[1]+r.ko.length],[0,0]);
  const pitjors=Object.values(LAM).flatMap(l=>l.items.map(x=>{const h=histo(x.id);return{l,x,h,e:h.filter(v=>!v).length,p:pct(h.slice(-5))}})).filter(o=>o.e&&fluix(o.x.id)).sort((a,b)=>a.p-b.p||b.e-a.e);
  app.innerHTML=`<div class="kpis"><div class="kpi"><b>${R.length}</b><span>làmines corregides</span></div><div class="kpi"><b style="color:${col(pct([].concat(Array(tot[0]).fill(1),Array(tot[1]).fill(0))))}">${Math.round(100*tot[0]/(tot[0]+tot[1]))}%</b><span>encerts en total</span></div><div class="kpi"><b>${pitjors.length}</b><span>caselles fluixes</span></div></div>
  <section class="card sec" id="control">${control()}</section>
  ${TEMES.map(T=>{const ls=T.lamines.map(l=>({l,p:resum(l),f:fluixos(l).length})).sort((a,b)=>(a.p??101)-(b.p??101));const g=progres(T),e=nE[T.tema]||0,pj=ls.find(o=>o.p!=null&&o.p<100);
    return `<details class="card dtema" data-dt="${T.tema}" ${statOb.has(T.tema)?"open":""}><summary><span class="dcap"><h2>Tema ${T.tema} · ${esc(T.titol)}</h2><i class="fl" aria-hidden="true">›</i></span>
      <span class="dres">${g.fetes?`<span class="trk"><i style="width:${100*g.prog}%"></i></span>`:""}<span class="dl">${g.fetes?`<span>${g.fetes} de ${g.L.length} làmines fetes</span>`:`<span class="hint">Encara no començat</span>`}${g.ph==null?"":`<b style="color:${col(g.ph)}">${g.ph}% d'encerts en els 5 últims intents</b>`}${e?`<b class="de">${e} error${e===1?"":"s"}</b>`:""}</span>${pj?`<span class="hint">On falles més: ${esc(pj.l.titol)} (${pj.p}%)</span>`:""}</span></summary><p class="hint">On falles més. Percentatge d'encerts dels 5 últims intents de cada casella.</p>${ls.map(o=>`<div class="srow"><div class="sn"><b>${etq(o.l)} ${esc(o.l.titol)}</b><div class="trk"><i style="width:${o.p??0}%;background:${col(o.p)}"></i></div></div><strong style="color:${col(o.p)}">${o.p==null?"–":o.p+"%"}</strong>${o.f?`<button class="btn s pet" data-rep="${o.l.id}">Repassa ${o.f}</button>`:o.p==null?`<button class="btn s pet" data-l="${o.l.id}" data-n="1">Comença</button>`:`<span class="pet okk">Bé</span>`}</div>`).join("")}</details>`}).join("")}
  ${pitjors.length?`<section class="card sec"><h2>Caselles que més falles</h2>${pitjors.slice(0,20).map(o=>`<div class="srow"><div class="sn"><b>${esc(o.x.t)}</b><span class="hint">${esc(o.x.cami||"")}. ${esc(o.l.titol)} ${etq(o.l)}</span></div><strong style="color:${col(o.p)}">${o.e} de ${o.h.length}</strong></div>`).join("")}<p class="hint">El número són les vegades que l'has fallada. Una casella deixa de ser fluixa quan l'encertes dues vegades seguides.</p></section>`:""}
  <button class="btn s" id="clr">${confirma?"Segur? Prem un altre cop per esborrar":"Esborra les estadístiques"}</button>`;
  $$("[data-dt]").forEach(d=>d.ontoggle=()=>statOb[d.open?"add":"delete"](+d.dataset.dt));
  $("#clr").onclick=()=>{if(!confirma){confirma=true;vStats();return}confirma=false;store.clr=Date.now();store.runs=[];save();vStats()};
  lligaControl();
}
/* ---------- ERRORS: només per veure'ls. Hi són les caselles que vas fallar l'últim cop que les vas fer ---------- */
let errTema=0;
function errorsActuals(){
  const u=new Map();for(const r of runs()){r.ok.forEach(i=>u.delete(i));r.ko.forEach(i=>u.set(i,r))}
  return TEMES.map(T=>({T,L:T.lamines.map(l=>({l,E:l.items.filter(x=>u.has(x.id)).map(x=>({x,r:u.get(x.id)}))})).filter(o=>o.E.length)})).filter(o=>o.L.length).map(o=>({...o,n:o.L.reduce((a,b)=>a+b.E.length,0)}));
}
function comptaErrors(){const n=errorsActuals().reduce((a,o)=>a+o.n,0),b=$("#nErr");if(b){b.textContent=n;b.hidden=!n}}
function vErrors(){
  const T=errorsActuals(),tot=T.reduce((a,o)=>a+o.n,0);
  if(!tot){app.innerHTML=`<div class="card empty">${runs().length?"Ara mateix no tens cap error pendent.":"Encara no hi ha errors. Quan corregeixis una làmina, aquí veuràs les caselles que has fallat."}</div>`;return}
  if(!T.some(o=>o.T.tema===errTema))errTema=0;
  const dia=t=>new Date(t).toLocaleDateString("ca-ES",{day:"numeric",month:"short"});
  const fila=({x,r},l)=>{const v=r.v?.[x.id];
    return l.tipus==="calcul"?`<li>${esc(x.t)}</li>`:`<li><small>${esc(x.cami||l.titol)}</small><b>${esc(x.t)}</b>${r.v?`<span class="teva">${v?`Vas posar: <s>${esc(v)}</s>`:"La vas deixar buida"}</span>`:""}</li>`};
  app.innerHTML=`<div class="card ord"><div class="ordf"><span>Tema</span><div class="tria" role="group" aria-label="Filtra per tema"><button data-et="0" aria-pressed="${!errTema}">Tots (${tot})</button>${T.map(o=>`<button data-et="${o.T.tema}" aria-pressed="${errTema===o.T.tema}" title="${esc(o.T.titol)}">${o.T.tema} (${o.n})</button>`).join("")}</div></div><p class="hint">Les caselles que vas fallar l'últim cop. Quan n'encertes una, surt de la llista.</p></div>`+
  T.filter(o=>!errTema||o.T.tema===errTema).map(o=>`<section class="sec"><h2>Tema ${o.T.tema} · ${esc(o.T.titol)}</h2>${o.L.map(({l,E})=>{const u=E.reduce((a,e)=>e.r.t>a.t?e.r:a,E[0].r);
    return `<article class="card errl"><h3>${esc(l.titol)}</h3><p class="hint">${etq(l)} ${E.length} error${E.length===1?"":"s"} · ${nomNiv(l,u.n)} · ${dia(u.t)} · pàg. ${l.p}</p><ul>${E.map(e=>fila(e,l)).join("")}</ul><div class="acc"><button class="btn s" data-l="${l.id}" data-n="0">Obre la làmina</button><button class="btn s" data-er="${l.id}" data-n="${u.n}">Repeteix ${E.length===1?"l'error":`els ${E.length} errors`}</button></div></article>`}).join("")}</section>`).join("");
  $$("[data-et]").forEach(b=>b.onclick=()=>{errTema=+b.dataset.et;vErrors()});
  $$("[data-er]").forEach(b=>b.onclick=()=>{const o=T.flatMap(o=>o.L).find(o=>o.l.id===b.dataset.er);comenca(o.l,+b.dataset.n,o.E.map(e=>e.x.id))});
  lligaLams();
}
/* ---------- ALEATORI: làmines a l'atzar dels temes triats, només per arrossegar o amb trampes ---------- */
/* cops: intents sencers corregits de cada làmina, de qualsevol nivell (els repassos de només els errors no compten) */
function recompte(){const m={};for(const r of runs())if(!r.p){const o=m[r.l]??={n:0,t:0,niv:[0,0,0,0]};o.n++;o.niv[r.n]++;o.t=Math.max(o.t,r.t)}return m}
let al={temes:[],niv:1,mode:"menys"},ses=null;
try{const v=JSON.parse(localStorage.getItem(KEY+"_aleatori"));if(v)al={temes:(v.temes||[]).filter(Number.isInteger),niv:v.niv===2?2:1,mode:v.mode==="atzar"?"atzar":"menys"}}catch(e){}
const alLams=()=>TEMES.filter(t=>al.temes.includes(t.tema)).flatMap(t=>t.lamines).filter(l=>l.tipus!=="calcul");
function alSeguent(){
  let L=alLams().filter(l=>!ses.vistes.has(l.id));
  if(!L.length){const u=run?.l.id;ses.vistes.clear();L=alLams();if(L.length>1)L=L.filter(l=>l.id!==u)} /* ja han sortit totes: torna a començar */
  if(al.mode==="menys"){const c=recompte(),n=l=>c[l.id]?.n||0,m=Math.min(...L.map(n));L=L.filter(l=>n(l)===m)}
  const l=L[Math.floor(Math.random()*L.length)];ses.vistes.add(l.id);ses.k++;comenca(l,al.niv);
}
function vAlea(){
  const L=alLams(),c=recompte(),no=L.filter(l=>!c[l.id]).length,tots=al.temes.length===TEMES.length;
  const tria=(n,k,o)=>`<div class="ordf"><span>${n}</span><div class="tria" role="group" aria-label="${n}">${o.map(([v,e])=>`<button data-ak="${k}" data-av="${v}" aria-pressed="${String(al[k])===String(v)}">${e}</button>`).join("")}</div></div>`;
  const fets=ses?runs().filter(r=>r.t>=ses.t&&r.al&&!r.p):[],bo=fets.reduce((a,r)=>a+r.ok.length,0),tt=fets.reduce((a,r)=>a+r.ok.length+r.ko.length,0);
  app.innerHTML=`${fets.length?`<div class="card asum" role="status"><b>${fets.length} ${fets.length===1?"làmina feta":"làmines fetes"}</b> en aquesta tanda · <b style="color:${col(100*bo/tt)}">${Math.floor(100*bo/tt)}% d'encerts</b></div>`:""}
  <div class="card ord">${tria("Nivell","niv",[[1,"Arrossegar"],[2,"Amb trampes"]])}${tria("Quines","mode",[["menys","Les que menys he fet"],["atzar","A l'atzar"]])}</div>
  <div class="card ord"><div class="ordf atem"><span>Temes</span><button class="btn s" id="alTots">${tots?"Treu-los tots":"Tria'ls tots"}</button></div>
  <div class="temesn" role="group" aria-label="Temes">${TEMES.map(t=>`<button data-at="${t.tema}" aria-pressed="${al.temes.includes(t.tema)}" title="${esc(t.titol)}"><b>${t.tema}</b><span>${esc(t.titol)}</span></button>`).join("")}</div></div>`;
  $$("[data-at]").forEach(b=>b.onclick=()=>{const t=+b.dataset.at;al.temes=al.temes.includes(t)?al.temes.filter(x=>x!==t):[...al.temes,t];alDesa()});
  $$("[data-ak]").forEach(b=>b.onclick=()=>{const k=b.dataset.ak;al[k]=k==="niv"?+b.dataset.av:b.dataset.av;alDesa()});
  $("#alTots").onclick=()=>{al.temes=tots?[]:TEMES.map(t=>t.tema);alDesa()};
  bar.hidden=false;
  $("#barIn").innerHTML=`<p class="hint alinfo">${al.temes.length?`${al.temes.length} ${al.temes.length===1?"tema":"temes"} · ${L.length} làmines · ${no?`${no} encara no ${no===1?"feta":"fetes"}`:"totes fetes almenys un cop"}`:"Tria com a mínim un tema."}</p><div class="acc"><button class="btn p" id="alGo" ${L.length?"":"disabled"}>Comença</button></div>`;
  $("#alGo").onclick=()=>{ses={t:Date.now(),k:0,vistes:new Set()};alSeguent()};
  document.body.style.paddingBottom=bar.offsetHeight+20+"px";
}
function alDesa(){try{localStorage.setItem(KEY+"_aleatori",JSON.stringify(al))}catch(e){}const y=scrollY;vAlea();scrollTo(0,y)}
/* ---------- CONTROL DE LÀMINES (a Estadístiques): les més fetes, les menys i les que falten ---------- */
let ctl={v:"mes",tema:0,n:10};
function control(){
  const c=recompte(),T=TEMES.filter(t=>!ctl.tema||t.tema===ctl.tema),L=T.flatMap(t=>t.lamines),q=l=>c[l.id]?.n||0,t=l=>c[l.id]?.t||0;
  const fe=L.filter(q),no=L.filter(l=>!q(l)),O={mes:()=>fe.sort((a,b)=>q(b)-q(a)||t(b)-t(a)),menys:()=>fe.sort((a,b)=>q(a)-q(b)||t(a)-t(b)),no:()=>no}[ctl.v]();
  const quants=[["Cap cop",no.length],["1 cop",fe.filter(l=>q(l)===1).length],["2 o 3 cops",fe.filter(l=>q(l)>1&&q(l)<4).length],["4 o més",fe.filter(l=>q(l)>3).length]];
  const dia=x=>new Date(x).toLocaleDateString("ca-ES",{day:"numeric",month:"short"});
  const niv=o=>[1,2,3].filter(i=>o.niv[i]).map(i=>`${NIV[i][0]} ${o.niv[i]}`).join(" · ");
  return `<h2>Control de làmines</h2><div class="ordf"><label for="ctT">Tema</label><select id="ctT"><option value="0">Tots els temes</option>${TEMES.map(t=>`<option value="${t.tema}" ${ctl.tema===t.tema?"selected":""}>${t.tema} · ${esc(t.titol)}</option>`).join("")}</select></div>
  <div class="ctq">${quants.map(([n,k])=>`<div><b>${k}</b><span>${n}</span></div>`).join("")}</div>
  <div class="tria" role="group" aria-label="Quines làmines">${[["mes","Més fetes"],["menys","Menys fetes"],["no","No fetes"]].map(([k,e])=>`<button data-ct="${k}" aria-pressed="${ctl.v===k}">${e}</button>`).join("")}</div>
  ${O.length?O.slice(0,ctl.n).map(l=>{const o=c[l.id];return `<div class="srow"><div class="sn"><b>${etq(l)} ${esc(l.titol)}</b><span class="hint">${o?`${l.tipus==="calcul"?`Calcular ${o.n}`:niv(o)} · últim cop, ${dia(o.t)}`:`Tema ${l.tema} · ${esc(l.bloc)}`}</span>${o?`<span class="vegades">${boles(o.n)}</span>`:""}</div><button class="btn s pet" data-l="${l.id}" data-n="1">${o?"Fes-la":"Comença"}</button></div>`}).join(""):`<p class="hint">${ctl.v==="no"?"Les has fetes totes almenys un cop.":"Encara no n'has fet cap d'aquest tema."}</p>`}
  ${O.length>ctl.n?`<button class="btn s" id="ctM">Mostra'n més (${O.length-ctl.n})</button>`:""}`;
}
function lligaControl(){
  const re=()=>{$("#control").innerHTML=control();lligaControl()};
  $("#ctT").onchange=e=>{ctl.tema=+e.target.value;ctl.n=10;re()};
  $$("[data-ct]").forEach(b=>b.onclick=()=>{ctl.v=b.dataset.ct;ctl.n=10;re()});
  if($("#ctM"))$("#ctM").onclick=()=>{ctl.n+=30;re()};
  lligaLams();
}
/* ---------- EXERCICI ---------- */
function comenca(l,niv,nomes){
  if(l.tipus==="calcul"&&niv)niv=3;
  run={l,niv,buits:new Set(niv===0?[]:nomes||l.items.map(x=>x.id)),val:{},fet:null,sel:null,parcial:!!nomes,ord:l.cec&&niv?shuffle(l.cel.map((_,i)=>i)):null};
  if(l.tipus==="calcul")run.prob=Object.fromEntries(l.items.map(x=>[x.id,genera(x.p)]));
  const T=l.items.filter(obert).map(x=>x.t);
  run.pool=niv===1||niv===2?shuffle(niv===2?[...T,...l.trampes.filter(t=>!l.items.some(x=>x.t===t))]:T):[];
  $("#syncTop").hidden=true;document.body.classList.add("fent");vRun();scrollTo(0,0);
}
function casella(x){
  if(!obert(x))return `<div class="fixa ${x.id&&run.niv===0?"resp":""}" style="--c:${COL[x.c]}">${ic(x.t)}<span>${esc(x.t)}</span>${x.val&&run.niv===0?`<small class="val">${esc(x.val)}</small>`:""}</div>`;
  const v=run.val[x.id]||"",r=run.fet&&run.fet.get(x.id),m=mena(x);
  if(r)return `<div class="forat ${r.ok?"ok":"ko"}" style="--c:${COL[r.x.c]}">${r.ok?ic(r.x.t):""}<span class="mk" aria-hidden="true">${r.ok?"✓":"✗"}</span><span>${r.ok?esc(r.x.t):`${v?`<s>${esc(v)}</s>`:"<em>Buida</em>"}<b>${esc(r.x.t)}</b>${v&&run.niv===3?`<button class="lnk" data-bo="${x.id}">La meva era bona</button>`:""}`}</span>${r.x.val?`<small class="val">${esc(r.x.val)}</small>`:""}</div>`;
  if(run.niv===3)return `<input class="forat esc" data-s="${x.id}" value="${esc(v)}" placeholder="${m?m+"…":""}" aria-label="${esc(x.cami||"Casella")}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  return `<button class="forat ${v?"ple":""}" data-s="${x.id}" aria-label="${v?esc(v):"Casella buida"}${x.cami&&run.l.disseny==="esquema"?": "+esc(x.cami):""}">${v?ic(v)+`<span>${esc(v)}</span>`:`<span class="ph">${m}</span>`}</button>`;
}
/* Pista: capçalera de grup (o pregunta) a sobre de la casella; als nivells sense ajuda només surt un cop corregit */
/* Trucs per recordar: cada un és «**la regla.** com funciona» */
const trucs=t=>Array.isArray(t)&&t[0].startsWith("**")?`<div class="truc trucs"><i class="ic" aria-hidden="true">🧠</i><div><h3>Trucs per recordar-ho</h3><ul>${t.map(x=>`<li>${esc(x).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>")}</li>`).join("")}</ul></div></div>`:avis("truc","🧠","Truc",t);
const avis=(c,i,n,t)=>t?`<div class="${c}"><i class="ic" aria-hidden="true">${i}</i><span>${[].concat(t).map((x,k)=>`<p>${k?"":`<b>${n}</b> `}${esc(x)}</p>`).join("")}</span></div>`:"";
const pista=(ns,i)=>{if(!ajuda())return"";const x=ns[i];if(run.niv<2)return x.pista&&x.pista!==ns[i-1]?.pista?x.pista:"";return(run.fet.get(x.id)?.x||x).pista||""};
const arbre=(ns,n)=>`<ul class="ar n${n}">${new Set(ns.map(menaT)).size>1&&ns.forEach(x=>BARREJA.add(x))||""}${ns.map((x,i)=>{const p=pista(ns,i);return `<li class="${(obert(x)&&!run.fet?mena(x):menaT(run.fet?.get(x.id)?.x||x)).startsWith("Unitat")?"un":""} ${p?"amb":""}" style="--c:${ajuda()?COL[(run.fet?.get(x.id)?.x||x).c]:"var(--dash)"}">${p?`<small class="pista">${esc(p)}</small>`:""}${casella(x)}${x.f?arbre(x.f,n+1):""}</li>`}).join("")}</ul>`;
/* Codi fix de cada làmina (p. ex. T34-07), per poder dir on hi ha un error */
const codi=l=>`T${l.tema}-${String(l.cod).padStart(2,"0")}`,etq=l=>`<span class="codi">${codi(l)}</span>`;
const nomNiv=(l,i)=>l.tipus==="calcul"&&i===3?"Calcular":NIV[i][0];
function calculs(l){const m=run.niv===0;
  return `<div class="formules">${m||run.fet?l.formules.map(f=>`<p>${esc(f)}</p>`).join(""):""}</div>${l.items.filter(x=>m||obert(x)).map(x=>{const p=run.prob[x.id],f=run.fet?.get(x.id);
    return `<section class="prob" style="--c:${COL[x.c]}"><p>${esc(p.q)}</p>${m||f?`<div class="sol ${f?(f.ok?"ok":"ko"):""}">${f?`<b>${f.ok?"✓":"✗"}</b> ${f.ok?"":run.val[x.id]?`<s>${esc(run.val[x.id])}</s> `:"<em>Buida</em> "}`:""}${esc(p.s)}</div>`:`<label><input class="forat esc" inputmode="decimal" data-s="${x.id}" value="${esc(run.val[x.id]||"")}" aria-label="${esc(x.t)}" autocomplete="off"> ${esc(x.p.u)}</label>`}</section>`}).join("")}`}
/* Barres: el dibuix del rang només surt mirant o un cop corregit, perquè no doni les xifres */
function barres(l){const v=run.niv===0||run.fet,n=t=>parseFloat(t.replace(",","."));
  return `<div class="barres">${l.cel.map((f,i)=>`<section style="--c:${COL[i%8]}"><h3>${esc(f[0].t)}</h3><div class="cs">${f.slice(1).map((x,k)=>`<div><small>${esc(l.cols[k+1])}</small>${casella(x)}</div>`).join("")}</div>${v?`<div class="rang"><i style="left:${n(f[1].t)/.8}%;width:${(n(f[2].t)-n(f[1].t))/.8}%"></i></div>`:""}</section>`).join("")}</div>${v?`<div class="eix"><span>0 %</span><span>20</span><span>40</span><span>60</span><span>80 %</span></div>`:""}`}
/* Galeria: es veu la imatge i s'ha de dir què és. Amb «rot», el nom del dibuix surt escrit a sota. Una imatge és un fitxer o un SVG escrit a les dades */
const imatge=(v,alt)=>v.startsWith("<")?`<div class="im" role="img" aria-label="${esc(alt)}">${v}</div>`:`<div class="im"><img src="${v}" alt="${esc(alt)}" draggable="false"></div>`;
const galeria=l=>`<div class="galeria g${l.cols.length}">${files(l).map(([f,i])=>`<section>${imatge(l.img[i],f[0].t)}${l.rot?`<h3 class="rot">${esc(f[0].t)}</h3>`:""}${f.slice(1).map((x,k)=>`<div>${l.cols.length>2?`<small>${esc(l.cols[k+1])}</small>`:""}${casella(x)}</div>`).join("")}</section>`).join("")}</div>`;
/* Esquema: cada resposta es deixa al seu lloc del dibuix. A les dades, «esq» porta les caixes [x%, y px, ample%, color], les línies i els sí/no */
const esquema=l=>`<div class="esquema" style="height:${l.esq.h}px;--alt:${l.esq.alt}px"><svg viewBox="0 0 100 ${l.esq.h}" preserveAspectRatio="none" aria-hidden="true"><path d="${l.esq.lin}"/></svg>${l.esq.et.map(([x,y,t])=>`<span class="et" style="left:${x}%;top:${y}px" aria-hidden="true">${esc(t)}</span>`).join("")}${l.cel.map((f,i)=>{const[x,y,w,c]=l.esq.caixes[i];return `<div class="cx" style="left:${x}%;top:${y}px;width:${w}%;--cx:${c};--tx:${c==="#fbc02d"?"#111":"#fff"}">${casella(f[1])}</div>`}).join("")}</div>`;
/* Amb «cec», en fer l'exercici les files surten barrejades i en gris: ni el color ni l'ordre poden dir la resposta. El color torna en corregir */
const files=l=>(run.ord||l.cel.map((_,i)=>i)).map(i=>[l.cel[i],i]);
function tauler(l){
  if(l.tipus==="calcul")return calculs(l);
  if(l.disseny==="esquema")return esquema(l);
  if(l.disseny==="barres")return barres(l);
  if(l.disseny==="imatges")return galeria(l);
  if(l.tipus==="arbre")return `<div class="arrel">${ic(l.arrel)}<span>${esc(l.arrel)}</span></div>${arbre(l.nodes,0)}`;
  const cap=(f,i)=>`<span class="cp">${ajuda()&&l.ic?`<i class="ic" aria-hidden="true">${l.ic[i]}</i>`:""}<span>${esc(f[0].t)}</span></span>`;
  if(l.disseny)return `<div class="${l.disseny} ${l.id}">${l.cel.map((f,i)=>{const p=l.pos?.[i];return `<section style="--c:${COL[l.disseny==="escala"?0:i%8]};--i:${i};${l.disseny==="escala"&&l.ks?`--h:${COL[l.ks[i]]};--red:${COL[l.ks[i]]};`:""}${p?`grid-area:${p[0]}/${p[1]}/auto/span ${p[2]||1}`:""}"><h3>${cap(l.id==="sis"?[{t:"Nivell "+f[0].t}]:f,i)}</h3><div class="cs">${f.slice(1).map((x,k)=>`<div>${l.cols.length>2?`<small>${esc(l.cols[k+1])}</small>`:""}${casella(x)}</div>`).join("")}</div></section>`}).join("")}</div>`;
  return `<div class="tw"><table class="c${l.cols.length}"><thead><tr>${l.cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${files(l).map(([f,i])=>`<tr style="--c:${COL[run.ord&&!run.fet?7:l.ks?.[i]??l.k??i%8]}">${f.map((x,k)=>k?`<td data-c="${esc(l.cols[k])}">${casella(x)}</td>`:`<th scope="row">${cap(f,i)}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function vRun(){
  const {l,niv,fet}=run,bo=fet?[...fet.values()].filter(r=>r.ok).length:0,tot=run.buits.size;
  app.innerHTML=`<div class="cap"><button class="btn s torna" id="surt">Surt</button><div><h2>${esc(l.titol)}</h2><p class="hint">${etq(l)} Tema ${l.tema} · pàg. ${l.p} · ${vista==="alea"?`Aleatori ${ses.k} · `:""}${run.parcial?"Repàs · ":""}${nomNiv(l,niv)}</p>${l.ordre&&!run.ord?`<p class="hint ordre">↕ ${esc(l.ordre)}</p>`:""}</div></div>
  ${fet?`<div class="fb ${bo===tot?"ok":"ko"}" role="status"><b>${bo} de ${tot}</b> ${bo===tot?"Tot correcte.":"En vermell, el que has posat; a sota, la resposta bona."}</div>`:""}
  ${l.figura?`<div class="card dib fig"><img src="${l.figura}" alt="Figura del manual amb les parts numerades" draggable="false"></div>`:""}${l.dibuix&&(niv===0||fet)?`<div class="card dib">${l.dibuix}</div>`:""}<div class="card tauler ${l.tipus}${l.llei||l.defs?" defs":""}">${tauler(l)}</div>${niv===0||fet?trucs(l.truc)+avis("truc trampa","⚠️","Trampa",l.trampa):""}${niv===0||fet?(l.nota?`<p class="nota">${esc(l.nota)}</p>`:""):l.abans?`<p class="nota">${esc(l.abans)}</p>`:""}`;
  $("#surt").onclick=()=>pestanya(vista);
  $$("[data-bo]").forEach(b=>b.onclick=()=>daBona(b.dataset.bo));
  if(niv===3&&!fet)$$("input.esc").forEach((i,k,a)=>{i.oninput=()=>{run.val[i.dataset.s]=i.value.trim();peu(true)};i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();(a[k+1]||$("#cor")).focus()}}});
  if((niv===1||niv===2)&&!fet)$$("button.forat").forEach(lligaForat);
  peu();segonaFila();
}
function segonaFila(){const b=$$(".n0>li");b.forEach(x=>x.classList.toggle("baix",x.offsetTop>b[0].offsetTop+5))}
addEventListener("resize",segonaFila);
function peu(nomesText){
  bar.hidden=false;const {l,niv,fet}=run,falten=[...run.buits].filter(i=>!run.val[i]).length;
  if(nomesText){$("#cor").textContent=falten?`Corregeix (${falten} buides)`:"Corregeix";return}
  let h="";
  if(niv===0&&l.tipus==="calcul")h=`<div class="acc"><button class="btn p" data-go="3">Calcular</button><button class="btn s" data-go="0">Uns altres números</button></div>`;
  else if(niv===0)h=`<div class="acc"><button class="btn p" data-go="1">Arrossegar</button><button class="btn s" data-go="2">Amb trampes</button><button class="btn s" data-go="3">Escriure</button></div>`;
  else if(fet&&vista==="alea"){const ko=[...fet.values()].filter(r=>!r.ok).map(r=>r.x.id);run.ko=ko;h=`<div class="acc"><button class="btn p" id="seg">Següent làmina</button>${ko.length?`<button class="btn s" id="err">Repeteix ${ko.length===1?"l'error":`els ${ko.length} errors`}</button>`:""}<button class="btn s" id="tot">Torna-hi sencera</button></div>`}
  else if(fet){const ko=[...fet.values()].filter(r=>!r.ok).map(r=>r.x.id);run.ko=ko;h=`<div class="acc">${ko.length?`<button class="btn p" id="err">Repeteix els ${ko.length} errors</button>`:""}<button class="btn s" id="tot">Torna-hi sencera</button>${niv<3?`<button class="btn s" data-go="${niv+1}">${NIV[niv+1][0]}</button>`:""}</div>`}
  else{const g=new Map();run.pool.forEach(t=>g.set(t,(g.get(t)||0)+1));
    h=(niv<3?`<div class="pool" id="pool">${[...g].map(([t,n])=>`<button class="fx" data-f="${esc(t)}" aria-pressed="${run.sel===t}">${ic(t)}${esc(t)}${n>1?`<i>×${n}</i>`:""}</button>`).join("")||`<span class="hint">Ja has col·locat totes les fitxes.</span>`}</div>`:"")+
    `<div class="acc"><button class="btn p" id="cor">${falten?`Corregeix (${falten} buides)`:"Corregeix"}</button>${vista==="alea"&&!run.parcial?`<button class="btn s" id="seg">Salta-la</button>`:""}</div>`}
  const st=$("#pool")?.scrollTop||0;$("#barIn").innerHTML=h;if($("#pool"))$("#pool").scrollTop=st;
  $$("[data-go]").forEach(b=>b.onclick=()=>comenca(l,+b.dataset.go));
  if($("#cor"))$("#cor").onclick=corregeix;
  if($("#seg"))$("#seg").onclick=alSeguent;
  if($("#err"))$("#err").onclick=()=>comenca(l,niv,run.ko);
  if($("#tot"))$("#tot").onclick=()=>comenca(l,niv);
  $$(".fx").forEach(b=>lligaFitxa(b,b.dataset.f,null));
  document.body.classList.toggle("lat",!!$("#pool"));document.body.style.paddingBottom=bar.getBoundingClientRect().top>0?bar.offsetHeight+20+"px":"";
}
function lligaForat(b){const id=b.dataset.s;
  b.onclick=()=>{if(arr.just){arr.just=false;return}if(run.sel){posa(id,run.sel,null)}else if(run.val[id])treu(id)};
  if(run.val[id])lligaFitxa(b,run.val[id],id);
}
function pinta(id){const b=$(`button.forat[data-s="${CSS.escape(id)}"]`);const x=run.l.items.find(i=>i.id===id);b.outerHTML=casella(x);lligaForat($(`button.forat[data-s="${CSS.escape(id)}"]`))}
function treu(id){run.pool.push(run.val[id]);delete run.val[id];pinta(id);peu()}
function posa(id,t,de){
  if(de===id)return;const abans=run.val[id];
  if(de){if(abans)run.val[de]=abans;else delete run.val[de];pinta(de)}
  else{run.pool.splice(run.pool.indexOf(t),1);if(abans)run.pool.push(abans)}
  run.val[id]=t;run.sel=null;pinta(id);peu();
}
/* Arrossegar amb ratolí, dit o llapis */
const arr={just:false};
function lligaFitxa(b,t,de){
  b.addEventListener("pointerdown",e=>{
    if(e.button)return;arr.just=false;const x0=e.clientX,y0=e.clientY;let g=null,sobre=null,X=x0,Y=y0,raf=0;
    const mou=e=>{if(e.pointerId!==id)return;X=e.clientX;Y=e.clientY;
      if(!g){if(Math.hypot(X-x0,Y-y0)<7)return;g=document.createElement("div");g.className="fantasma";g.textContent=t;document.body.append(g);b.classList.add("fora");const roda=()=>{if(!g)return;const R=bar.getBoundingClientRect(),lim=R.top>0?R.top:innerHeight;if(Y<70)scrollBy(0,-9);else if(Y>lim-60&&Y<lim+10&&y0<lim-60)scrollBy(0,9);else if(Y>lim-34&&Y<=lim)scrollBy(0,7);mira();raf=requestAnimationFrame(roda)};raf=requestAnimationFrame(roda)}
      g.style.transform=`translate(${X}px,${Y}px) translate(-50%,-70%)`;e.preventDefault()};
    const mira=()=>{const s=document.elementFromPoint(X,Y)?.closest("button.forat")||null;if(s!==sobre){sobre?.classList.remove("sobre");s?.classList.add("sobre");sobre=s}};
    const fi=e=>{if(e.pointerId!==id)return;removeEventListener("pointermove",mou);removeEventListener("pointerup",fi);removeEventListener("pointercancel",fi);cancelAnimationFrame(raf);
      if(!g)return;g.remove();g=null;b.classList.remove("fora");sobre?.classList.remove("sobre");arr.just=true;setTimeout(()=>arr.just=false,60);
      if(e.type==="pointercancel")return;
      const el=document.elementFromPoint(X,Y),s=el?.closest("button.forat");
      if(s)posa(s.dataset.s,t,de);else if(de&&el?.closest("#bar"))treu(de)};
    const id=e.pointerId;addEventListener("pointermove",mou,{passive:false});addEventListener("pointerup",fi);addEventListener("pointercancel",fi)});
  if(!de)b.onclick=()=>{if(arr.just){arr.just=false;return}run.sel=run.sel===t?null:t;$$(".fx").forEach(f=>f.setAttribute("aria-pressed",f.dataset.f===run.sel))};
}
function corregeix(){
  const l=run.l,r=l.tipus==="arbre"?encaixa(l.nodes,l.nodes).m:l.tipus==="calcul"?l.items.filter(obert).map(x=>{const v=llegeix(run.val[x.id]||""),e=run.prob[x.id].r;return[x,x,Math.abs(v-e)<=Math.max(Math.abs(e)*.015,.006)]}):l.items.filter(obert).map(x=>[x,x,igual(run.val[x.id],x)]);
  run.fet=new Map(r.map(([s,x,ok])=>[s.id,{x,ok}]));
  run.reg={t:Date.now(),l:l.id,n:run.niv,ok:r.filter(q=>q[2]).map(q=>q[1].id),ko:r.filter(q=>!q[2]).map(q=>q[1].id)};if(run.parcial)run.reg.p=1;if(vista==="alea")run.reg.al=1;
  /* què s'havia posat a cada casella fallada, per veure-ho a «Errors» */
  if(run.reg.ko.length)run.reg.v=Object.fromEntries(r.filter(q=>!q[2]&&run.val[q[0].id]).map(q=>[q[1].id,run.val[q[0].id]]));
  store.runs.push(run.reg);save();comptaErrors();vRun();scrollTo(0,0);
}
function daBona(id){const r=run.fet.get(id);r.ok=true;run.reg.ko=run.reg.ko.filter(i=>i!==r.x.id);run.reg.ok.push(r.x.id);if(run.reg.v)delete run.reg.v[r.x.id];save();comptaErrors();const y=scrollY;vRun();scrollTo(0,y)}

/* ---------- SINCRONITZACIÓ AMB GOOGLE DRIVE (mateixa carpeta oculta que Test Bombers, un altre fitxer) ---------- */
const CLIENT_ID="351666353815-u6rpkdh4glnajjkt2bhn58joq76dkcs1.apps.googleusercontent.com",SCOPE="https://www.googleapis.com/auth/drive.appdata",FNAME="estudi-progres.json",DRV="https://www.googleapis.com/drive/v3/files",UPL="https://www.googleapis.com/upload/drive/v3/files";
var sync={linked:false,last:0},tok=null,tokExp=0,tokenClient=null,fileId=null,busy=false,pushT=null,syncMsg="";
try{sync=Object.assign(sync,JSON.parse(localStorage.getItem(SK)||"{}"))}catch(e){}
if(sync.linked)syncMsg="Pendent de sincronitzar";
const saveSync=()=>{try{localStorage.setItem(SK,JSON.stringify(sync))}catch(e){}};
function tokenOk(){return !!tok&&Date.now()<tokExp-60000}
function fusiona(a,b){const m=new Map();for(const r of [...(b.runs||[]),...(a.runs||[])])m.set(r.t+r.l,r);const clr=Math.max(a.clr||0,b.clr||0);return{clr,runs:[...m.values()].filter(r=>r.t>clr).sort((x,y)=>x.t-y.t)}}
const getToken=prompt=>new Promise((res,rej)=>{
  if(!window.google?.accounts?.oauth2)return rej(new Error("gis"));
  tokenClient??=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:SCOPE,callback:()=>{}});
  tokenClient.callback=r=>{if(r.error)return rej(r);tok=r.access_token;tokExp=Date.now()+(r.expires_in||3600)*1000;res()};
  tokenClient.error_callback=rej;tokenClient.requestAccessToken({prompt})});
async function api(url,opt={}){opt.headers=Object.assign({Authorization:"Bearer "+tok},opt.headers||{});const r=await fetch(url,opt);if(r.status===401){tok=null;throw new Error("401")}if(!r.ok)throw new Error("HTTP "+r.status);return r}
async function findFile(){if(fileId)return fileId;const j=await(await api(DRV+"?spaces=appDataFolder&fields=files(id,name)&q="+encodeURIComponent("name='"+FNAME+"'"))).json();return fileId=j.files?.[0]?.id||null}
async function push(){const body=JSON.stringify(store),id=await findFile();
  if(id){await api(UPL+"/"+id+"?uploadType=media",{method:"PATCH",headers:{"Content-Type":"application/json"},body});return}
  const b="b"+Math.random().toString(36).slice(2),mp=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:FNAME,parents:["appDataFolder"]})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
  fileId=(await(await api(UPL+"?uploadType=multipart&fields=id",{method:"POST",headers:{"Content-Type":"multipart/related; boundary="+b},body:mp})).json()).id}
async function syncNow(){if(busy||!tokenOk())return;busy=true;setSync("");
  try{const id=await findFile();if(id){store=fusiona(store,await(await api(DRV+"/"+id+"?alt=media")).json());desa()}
    await push();sync.last=Date.now();saveSync();if(!run)mostraVista()}
  catch(e){syncMsg=e?.message==="401"?"Sessió caducada: torna a sincronitzar":"Error en sincronitzar"}
  finally{busy=false;setSync(syncMsg)}}
const connect=()=>getToken(sync.linked?"":"consent").then(()=>{sync.linked=true;saveSync();return syncNow()}).catch(()=>setSync("No s'ha pogut connectar"));
function setSync(m){syncMsg=m;const w=sync.last?new Date(sync.last).toLocaleString("ca-ES",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
  $("#syncTop").innerHTML=`<div class="synctop ${sync.linked?"on":""}"><i class="dot"></i><div class="st"><b>${sync.linked?"Drive connectat":"Drive no connectat"}</b><span>${syncMsg?esc(syncMsg):sync.linked?"Sincronitzat: "+w:"Per tenir el progrés al PC i a la tablet"}</span></div><button class="btn s" id="syncBtn" ${busy?"disabled":""}>${busy?"Sincronitzant…":sync.linked?"Sincronitzar":"Connectar"}</button></div>`;
  $("#syncBtn").onclick=()=>tokenOk()?syncNow():connect()}
/* ---------- INICI ---------- */
(async()=>{
  try{
    let idx,fs;
    if(window.DADES){idx=DADES.idx;fs=DADES.temes}
    else{const j=u=>fetch(u,{cache:"no-cache"}).then(r=>{if(!r.ok)throw 0;return r.json()});idx=await j("data/index.json");fs=await Promise.all(idx.temes.map(t=>j("data/"+t.fitxer)))}
    TEMES=fs;CAT=idx.cataleg;fs.forEach(t=>Object.assign(ICO,t.icones));fs.forEach(t=>t.lamines.forEach(l=>{l.tema=t.tema;prepara(l)}));$("#ver").textContent="Versió "+idx.versio+" · "+Object.values(LAM).length+" làmines";
    $$("button.tab").forEach(t=>t.onclick=()=>pestanya(t.dataset.v));setSync(syncMsg);pestanya("estudi");
  }catch(e){console.error(e);app.innerHTML=`<div class="card empty">No s'han pogut carregar les làmines. Torna a carregar la pàgina.</div>`}
})();
/* per al botó «Actualitza» (pwa.js) */
window.fentExercici=()=>run!==null;
