"use strict";
/* ========== utilitaires ========== */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app');
// formats de date créés une seule fois (même résultat que toLocaleDateString, mais ~50× plus rapide : des milliers d'appels pour les graphiques RL)
const dfmt=o=>{const f=new Intl.DateTimeFormat('fr-FR',{...TZ,...o});return s=>{const d=new Date(s);return isNaN(d)?'Invalid Date':f.format(d)}};
const fdate0=dfmt({day:'numeric',month:'short',year:'numeric'}),fhm0=dfmt({day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),fshort0=dfmt({day:'numeric',month:'short'});
const fdate=s=>s?fdate0(s):'—';
const fhm=s=>s?fhm0(s).replace(',',' à'):'—'; // date + heure réelle (heure de Paris)
/* alerte « relevé en retard » : le créneau en cours (ou le précédent) n'a pas de relevé après le délai de grâce — snapOverdue (core.js) */
const snapBanner=(kind,at)=>{const o=snapOverdue(kind,Date.parse(at),Date.now());if(!o)return'';
  return `<p class="pill warn" id="snap-late" role="status">⚠️ Relevé ${kind=='steam'?'Steam':'Valorant'} en retard : rien depuis le ${fhm(at)}. Le créneau ouvert le ${fhm(new Date(o.slot).toISOString())} n'a pas encore de relevé (GitHub retarde parfois le robot) ; il sera rattrapé automatiquement au prochain passage.</p>`};
const fshort=s=>s?fshort0(s):'—';
const ago=t=>{const d=Math.floor((Date.now()-t)/864e5);return d<=0?"aujourd'hui":d==1?'hier':d<30?`il y a ${d} j`:d<365?`il y a ${Math.round(d/30)} mois`:`il y a ${Math.round(d/365)} an(s)`};
// Clé de cache = empreinte des données (build.json, régénéré par les robots à chaque changement) : un seul fichier en cache par version,
// et les nouvelles données s'affichent dès qu'elles sont publiées. build.json lui-même est toujours relu sans cache.
// build.json.f = empreinte de chaque fichier : fichier?h=<empreinte> -> un fichier inchangé reste en cache quand un autre change
// (le service worker sert directement ces fichiers depuis son cache) ; sinon ?v=<empreinte globale> comme avant.
let BV=null,BF={};const vq=f=>f&&BF[f]?'?h='+BF[f]:'?v='+(BV||Date.now());
async function stamp(){try{let j=null;const pre=window.GT_BJ;window.GT_BJ=null;if(pre)j=await pre; // 1er chargement : build.json déjà demandé par index.html
  if(!j){const r=await fetch('build.json',{cache:'no-store'});if(r.ok)j=await r.json()}{if(j&&j.v){BV=String(j.v).replace(/[^\w.-]/g,'');const F={};if(j.f&&typeof j.f=='object')for(const[k,v]of Object.entries(j.f))if(typeof v=='string'&&/^[0-9a-f]{6,16}$/.test(v))F[k]=v;BF=F}}}catch(e){}}
// préchargement (index.html) raté (réseau, HTTP ≠ 200, réponse tronquée) : une seconde requête avant de renoncer
const get=async(f,j=true)=>{const u=f+vq(f),pre=window.GT_PRE&&GT_PRE[u];if(pre)delete GT_PRE[u];
  for(const p of pre?[pre,null]:[null]){try{const r=await (p||fetch(u));if(!r.ok){if(p)continue;return null}return j?await r.json():await r.text()}catch(e){if(!p)return null}}return null};
const jlParse=t=>(t||'').trim().split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch(e){return null}}).filter(Boolean);
const jl=async f=>jlParse(await get(f,false));
const COL={cy:'#22d3ee',vi:'#a855f7',gr:'#4ade80',pk:'#e879f9',warn:'#fbbf24',bad:'#fb7185',bl:'#60a5fa',or:'#fb923c',rlA:'#3b82f6',rlB:'#22c55e'};
COL.val='#ff4655';
document.addEventListener('touchstart',()=>{},{passive:true});
{const up=()=>document.querySelectorAll('.press').forEach(e=>e.classList.remove('press'));document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest(document.body.dataset.skin=='px'?'.px,.back':'.px');if(b&&e.pointerType!='mouse')b.classList.add('press')},{passive:true});['pointerup','pointercancel','scroll'].forEach(t=>document.addEventListener(t,up,{passive:true,capture:true}))}
const COL0={...COL},THC={rl1:{cy:'#ff9fd2',vi:'#b57bff',pk:'#ffc6e6',bl:'#c3a6ff',or:'#f3e6f0',gr:'#7ee0b5',rlA:'#ff9fd2',rlB:'#b57bff'},
 rl2:{cy:'#ff3fb4',vi:'#62d0ff',pk:'#ff7fcf',bl:'#62d0ff',or:'#ff9a3c',rlA:'#ff3fb4',rlB:'#62d0ff'},
 cod:{cy:'#4fd3ff',vi:'#ff8a3d',pk:'#9be7ff',bl:'#4fd3ff',or:'#ff8a3d'},
 omen:{cy:'#a594ff',vi:'#7c5cff',pk:'#c9a8ff',bl:'#6f8bff',val:'#a594ff'},
 sage:{cy:'#3ee6b8',vi:'#2cc4d9',pk:'#8ff5d6',bl:'#2cc4d9',gr:'#3ee6b8',val:'#3ee6b8'}},THM={rl1:['#d6c2d4','rgba(255,159,210,.13)'],rl2:['#b8bcc8','rgba(255,63,180,.12)'],cod:['#a9bfd0','rgba(79,211,255,.12)'],omen:['#b8b0dc','rgba(165,148,255,.12)'],sage:['#a8cfc5','rgba(62,230,184,.12)']};
const rlCar=()=>localStorage.getItem('gt-rl-car')=='2'?2:1;
// RL : un seul thème « rl » (règles communes) + data-car (1 = Huracán rose/nacre/violet, 2 = Fennec noir carbone/rose néon/bleu phares)
function setTheme(t){const b=document.body,car=t=='rl'?String(rlCar()):'';if(b.dataset.theme==(t||'')&&(b.dataset.car||'')==car)return;b.dataset.theme=t||'';if(car)b.dataset.car=car;else delete b.dataset.car;const k=t=='rl'?'rl'+car:t;Object.assign(COL,COL0,THC[k]||{});if(window.Chart){Chart.defaults.color=THM[k]?.[0]||'#9692c2';Chart.defaults.borderColor=THM[k]?.[1]||'rgba(160,150,255,.1)'}}
const AGENTS=[{id:'omen',n:'Omen',d:'assets/val-omen.webp',m:'assets/val-omen-m.webp',av:'assets/val-omen-av.webp',q:'Ombres et téléportation',alt:'Omen, agent de l\'ombre violet, orbe lumineux'},{id:'sage',n:'Sage',d:'assets/val-sage.webp',m:'assets/val-sage-m.webp',av:'assets/val-sage-av.webp',q:'Soins et murs de cristal',alt:'Sage, visage partagé entre peau et cristal turquoise'}];
const valAgent=()=>localStorage.getItem('gt-val-agent')=='sage'?'sage':'omen';
function valHero(A,M){const c=valAgent();return `<div class="garage vhero" id="vhero" role="group" aria-label="Agent du thème Valorant">${AGENTS.map(x=>`<picture><source media="(max-width:700px)" srcset="${x.m}" width="760" height="465"><img src="${x.d}" width="1100" height="460" alt="${esc(x.alt)}" decoding="async" ${x.id==c?'class="on" fetchpriority="high"':'loading="lazy"'} data-ag="${x.id}"></picture>`).join('')}<div class="sw">${AGENTS.map(x=>`<button type="button" data-agb="${x.id}" aria-pressed="${x.id==c}"><img src="${x.av}" width="24" height="30" alt="">${x.n}</button>`).join('')}</div><div class="ov">${A.card?`<img class="vcard" src="${esc(A.card)}" width="52" height="52" alt="">`:''}<div><h3>Valorant</h3><span class="pill">${esc(A.name)}#${esc(A.tag)}</span><span class="pill">Niv. ${fnum(A.level)}</span><span class="pill">${esc((A.region||'').toUpperCase())}</span><span class="pill vq">${esc(AGENTS.find(x=>x.id==c).q)}</span></div></div></div>`}
function bindValHero(){const g=$('#vhero');if(!g)return;const set=id=>{localStorage.setItem('gt-val-agent',id);g.querySelectorAll('img[data-ag]').forEach(i=>i.classList.toggle('on',i.dataset.ag==id));g.querySelectorAll('[data-agb]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.agb==id));const q=g.querySelector('.vq');if(q)q.textContent=AGENTS.find(x=>x.id==id).q;setTheme(id);charts.forEach(ch=>{try{ch.destroy()}catch(e){}});charts=[];valPage()};
 g.onclick=e=>{const b=e.target.closest('[data-agb]');if(b){e.stopPropagation();if(b.dataset.agb!=valAgent())set(b.dataset.agb);return}set(valAgent()=='omen'?'sage':'omen')}}
const CARS=[{id:1,n:'Huracán STO',d:'assets/rl-car1.webp',m:'assets/rl-car1-m.webp',alt:'Lamborghini Huracán STO rose et blanche, étoiles et cœurs, jantes violettes'},{id:2,n:'Fennec',d:'assets/rl-car2.webp',m:'assets/rl-car2-m.webp',alt:'Fennec noir déco Gentle Mates, roues Torque roses, chapeau cactus'}];
function rlGarage(){const c=+(localStorage.getItem('gt-rl-car')||1);return `<div class="garage" id="garage" role="group" aria-label="Mon garage Rocket League">${CARS.map(x=>`<picture><source media="(max-width:700px)" srcset="${x.m}" width="760" height="465"><img src="${x.d}" width="1029" height="430" alt="${esc(x.alt)}" decoding="async" ${x.id==c?'class="on" fetchpriority="high"':'loading="lazy"'} data-car="${x.id}"></picture>`).join('')}<div class="sw">${CARS.map(x=>`<button type="button" data-carb="${x.id}" aria-pressed="${x.id==c}">${esc(x.n)}</button>`).join('')}</div><div class="ov"><h3>Rocket League</h3><span class="pill">443Blood · Epic</span><span class="pill">🚗 Mon garage · touche pour changer</span></div></div>`}
let carT=0;
function bindGarage(){const g=$('#garage');if(!g)return;const set=id=>{if(String(id)==String(rlCar()))return;localStorage.setItem('gt-rl-car',id);g.querySelectorAll('img').forEach(i=>i.classList.toggle('on',i.dataset.car==id));g.querySelectorAll('[data-carb]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.carb==id));
  // fondu des couleurs (transitions limitées à quelques éléments, ~0,5 s) puis graphiques recolorés ; la bannière garage est conservée pour son fondu d'image
  const B=document.body;B.classList.add('carfx');clearTimeout(carT);carT=setTimeout(()=>B.classList.remove('carfx'),700);setTheme('rl');
  const y=scrollY;charts.forEach(ch=>{try{ch.destroy()}catch(e){}});charts=[];rlManual();const n=$('#garage');if(n&&n!==g){n.replaceWith(g)}scrollTo(0,y)};
 g.onclick=e=>{const b=e.target.closest('[data-carb]');if(b){e.stopPropagation();return set(b.dataset.carb)}const cur=+(localStorage.getItem('gt-rl-car')||1);set(cur==1?2:1)}}
const PAL=[COL.cy,COL.vi,COL.gr,COL.pk,COL.warn,COL.bl,COL.or,COL.bad];
/* Chart.js chargé à la demande (premier graphique affiché) ; mis en cache par le service worker pour le hors-ligne. */
// empreinte SRI de Chart.js 4.4.4 (identique dans index.html) : un fichier du CDN modifié est refusé par le navigateur
const CHART_SRI='sha384-NrKB+u6Ts6AtkIhwPixiKTzgSKNblyhlk0Sohlgar9UHUBzai/sgnNNWWd291xqt';
let chartP=null;const loadChart=()=>window.Chart?Promise.resolve():chartP||(chartP=new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js';sc.integrity=CHART_SRI;sc.crossOrigin='anonymous';sc.async=true;sc.onload=()=>{try{chartDefaults();const b=document.body,t=b.dataset.theme||'',k=t=='rl'?'rl'+(b.dataset.car||''):t;if(THM[k]){Chart.defaults.color=THM[k][0]||'#9692c2';Chart.defaults.borderColor=THM[k][1]||'rgba(160,150,255,.1)'}}catch(e){}ok()};sc.onerror=()=>{chartP=null;sc.remove();ko(new Error('Chart.js indisponible'))};document.head.appendChild(sc)}));
function chartDefaults(){Chart.defaults.color='#9692c2';Chart.defaults.borderColor='rgba(160,150,255,.1)';Chart.defaults.font.family='Rajdhani,system-ui';Chart.defaults.font.size=12;Chart.defaults.maintainAspectRatio=false;Chart.defaults.plugins.legend.labels.boxWidth=10;Chart.defaults.plugins.legend.position='bottom';Chart.defaults.interaction={mode:'index',intersect:false,axis:'x'};Chart.defaults.plugins.tooltip={enabled:true,mode:'index',intersect:false,axis:'x',position:'nearest',caretSize:8,padding:10,titleFont:{size:13,weight:'bold'},bodyFont:{size:13},callbacks:{label:c=>` ${c.dataset.label?c.dataset.label+' : ':''}${c.parsed&&c.parsed.y!=null?fnum(c.parsed.y,Number.isInteger(c.parsed.y)?0:2):c.formattedValue}`}};Chart.defaults.elements.point.hitRadius=18;Chart.defaults.elements.point.hoverRadius=7;Chart.register({id:'gtCross',afterDatasetsDraw(ch){if(['doughnut','pie','polarArea','radar'].includes(ch.config.type))return;const a=ch.getActiveElements&&ch.getActiveElements()[0];if(!a||!a.element)return;const{ctx,chartArea:{top,bottom}}=ch,x=a.element.x;ctx.save();ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.lineWidth=1;ctx.strokeStyle='rgba(235,230,255,.6)';ctx.setLineDash([4,4]);ctx.stroke();ctx.restore()}})}
let charts=[];
const chart=(el,cfg)=>{if(!el)return;try{
  cfg.options=cfg.options||{};const type=cfg.type||cfg.data?.datasets?.[0]?.type||'line',arc=['doughnut','pie','polarArea'].includes(type);
  cfg.options.interaction=arc?{mode:'nearest',intersect:true,axis:'xy'}:{mode:'index',intersect:false,axis:'x'};
  cfg.options.plugins=cfg.options.plugins||{};cfg.options.plugins.tooltip={...(cfg.options.plugins.tooltip||{}),enabled:false};
  const read=document.createElement('div');read.className='chart-read';read.innerHTML='<span class="mut">👆 Glisse sur le graphique (ou touche un point / une part) pour voir ses valeurs.</span>';const host=el.closest('.chart')||el.parentNode;
  // Dans une grille (.two : 2 colonnes sur ordinateur) le cadre de lecture ne doit PAS être un frère du graphique : il deviendrait une 3e cellule
  // (grand cadre vide à côté du beignet, check-up du 7 déc. 2026). Il est alors rangé dans la carte, au-dessus du canvas.
  const card=host.classList.contains('chart')&&!!host.parentNode&&/grid|flex/.test(getComputedStyle(host.parentNode).display);
  if(card){host.querySelectorAll(':scope>.chart-read').forEach(x=>x.remove());host.classList.add('in-card');host.classList.toggle('arc',arc);
    let cv=el.parentNode;if(!cv.classList.contains('chart-cv')){cv=document.createElement('div');cv.className='chart-cv';el.parentNode.insertBefore(cv,el);cv.appendChild(el)}
    host.insertBefore(read,cv)}
  else{if(host.previousElementSibling?.classList.contains('chart-read'))host.previousElementSibling.remove();host.parentNode.insertBefore(read,host);if(arc&&host.offsetHeight<300)host.style.height='300px'}
  cfg.options.layout={padding:{top:2,bottom:2},...(cfg.options.layout||{})};
  cfg.options.plugins.legend={...(cfg.options.plugins.legend||{}),labels:{usePointStyle:true,pointStyle:'circle',boxWidth:7,boxHeight:7,padding:10,font:{size:11},...((cfg.options.plugins.legend||{}).labels||{})}};
  if(cfg.options.scales)for(const[k,v]of Object.entries(cfg.options.scales)){v.ticks={font:{size:11},maxTicksLimit:k=='x'?6:8,...(v.ticks||{})}}
  const mk=()=>{if(!el.isConnected||!read.isConnected)return;Chart.getChart(el)?.destroy();const ch=new Chart(el,cfg);ch.$read=read;charts.push(ch);bindCursor(ch,arc);
  // valeur par défaut : dernier point, pour que le cadre ne soit jamais vide (pas pour un beignet : « dernière part » n'a pas de sens)
  if(arc)return;
  const n=Math.max(0,...cfg.data.datasets.map(d=>(d.data||[]).length));for(let i=n-1;i>=0;i--){const els=cfg.data.datasets.map((d,di)=>({datasetIndex:di,index:i})).filter(e=>cfg.data.datasets[e.datasetIndex].data[i]!=null);if(els.length){ch.setActiveElements(els);showRead(ch,els);ch.draw();break}}};
  const q=()=>{chartQ.push(()=>{try{mk()}catch(e){console.error(e)}});if(!chartQ.t)chartQ.t=requestAnimationFrame(()=>setTimeout(chartRun,0))},start=()=>{if(window.Chart)q();else loadChart().then(q,()=>{if(read.isConnected)read.innerHTML='<span class="mut">Graphique indisponible hors connexion.</span>'})};
  // top 15 n°8 : le graphique n'est construit que lorsque son canvas approche de l'écran (une page RL en compte une dizaine)
  // graphique créé à l'approche de l'écran ; la bibliothèque, elle, est préchargée au repos pour qu'il apparaisse sans attente
  if(chartIO){el.$mk=start;chartIO.observe(el);if(!window.Chart)(window.requestIdleCallback||setTimeout)(()=>loadChart().catch(()=>{}))}else start();
 }catch(e){console.error(e)}};
const chartIO='IntersectionObserver' in window?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){chartIO.unobserve(e.target);const f=e.target.$mk;e.target.$mk=null;if(f)f()}},{rootMargin:'600px 0px'}):null;
const chartQ=[];function chartRun(){const f=chartQ.shift();if(f)f();if(chartQ.length)chartQ.t=requestAnimationFrame(()=>setTimeout(chartRun,0));else chartQ.t=0}
const mkDP=(ch,di,idx)=>{const ds=ch.data.datasets[di],raw=ds.data[idx];return{dataset:ds,datasetIndex:di,dataIndex:idx,label:ch.data.labels?ch.data.labels[idx]:'',raw,parsed:{y:raw&&typeof raw=='object'?raw.y:raw,x:raw&&typeof raw=='object'?raw.x:idx},formattedValue:raw==null?'—':(typeof raw=='object'?String(raw.y??''):String(raw))}};
function showRead(ch,els){if(!ch.$read||!els.length)return;const cb=ch.config.options?.plugins?.tooltip?.callbacks||{};
  const dps=els.map(e=>mkDP(ch,e.datasetIndex,e.index));let title='';
  if(cb.title){try{title=cb.title(dps)}catch(e){}} if(!title)title=dps[0].raw&&dps[0].raw.x?fdate(dps[0].raw.x):String(dps[0].label||'');
  const lines=dps.map(dp=>{let lab='';if(cb.label){try{lab=cb.label(dp)}catch(e){}}
    if(!lab){const v=dp.parsed.y;lab=`${dp.dataset.label?dp.dataset.label+' : ':''}${v==null?'—':fnum(v,Number.isInteger(v)?0:2)}`}
    let col=dp.dataset.borderColor||dp.dataset.backgroundColor;if(Array.isArray(col))col=col[dp.dataIndex];
    return `<span class="cri"><i style="background:${safeCol(col||'#aab')}"></i>${esc(String(lab).trim())}</span>`}).join('');
  if(title&&lines.replace(/<[^>]+>/g,'').trim().startsWith(String(title).trim()))title='';
  ch.$read.innerHTML=`${title?`<b>${esc(String(title))}</b> `:''}${lines}`}
function bindCursor(ch,arc){const c=ch.canvas;let down=false;
  const pick=e=>{const els=ch.getElementsAtEventForMode(e,arc?'nearest':'index',{intersect:arc,axis:arc?'xy':'x'},true);if(els.length){ch.setActiveElements(els);showRead(ch,els);ch.draw()}};
  c.addEventListener('pointerdown',e=>{down=true;pick(e)});
  c.addEventListener('pointermove',e=>{if(e.pointerType=='mouse'||down)pick(e)});
  const end=()=>{down=false};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);c.addEventListener('pointerleave',()=>{ch.setActiveElements([]);ch.draw()});
}
const lineDS=(label,data,color,extra={})=>({label,data,borderColor:color,backgroundColor:color+'2a',fill:true,tension:.35,pointRadius:3,pointHoverRadius:6,borderWidth:2,spanGaps:true,...extra});
const bar=(p,cls='')=>p==null?'':`<div class="bar ${cls}"><i data-w="${Math.max(0,Math.min(100,p))}"></i></div>`;
const animBars=()=>setTimeout(()=>$$('.bar i[data-w]').forEach(i=>i.style.width=i.dataset.w+'%'),80);
const stat=(k,v,d='',cls='')=>`<div class="glass stat ${cls}"><div class="k">${esc(k)}</div><div class="v">${v}</div>${d?`<div class="d">${d}</div>`:''}</div>`;
const toast=m=>{const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2200)};

const SETUP_ISSUE='https://github.com/Blood63/gaming-tracker/issues/new?template=setup.yml';
const RTIERS=['Novice','Vétéran','Élite','Pro','Maître','Grand Maître','Légendaire'],RICON=['🔰','🥉','🥈','🥇','💎','👑','🔥'];
/* Échelle COD Mobile (vérifiée oct. 2026) : divisions I–V de Novice à Pro, puis points seuls. Seuils = points de rang. */
const codBtn=(cls='')=>`<a class="btn ${cls}" href="#/cod/ajouter">📸 Ajouter une partie COD</a>`;

/* ========== données ========== */
/* Chargement : home.json (résumé compact généré par les robots) suffit pour l'accueil ; les fichiers détaillés sont chargés
   à la demande, page par page (NEED). Sans home.json (ancienne version des données), tout est chargé comme avant. */
const SRC={steamH:['history/steam.jsonl',1],store:['store.json'],val:['history/valorant.jsonl',1],rl:['history/rocket_league.jsonl',1],cod:['cod_mobile.json'],codp:['cod_profile.json'],codr:['cod_ranks.json'],setup:['setup.json'],vh:['valorant.json'],gj:['goals.json'],rlm:['rocket_league.json'],bc:['ballchasing_app.json'],bca:['ballchasing_analysis.json'],rll:['rl_local/summary.json'],rlld:['rl_local/deep.json'],sach:['steam_achievements.json'],guides:['steam_guides.json']};
const CHART_R=['rl','valorant','profil','cod','steam','wrapped','comparer'];
const NEED={steam:['steamH','store','sach','guides'],valorant:['vh'],rl:['bc','rll'],setup:['setup'],bilan:['vh','bc','bca','steamH'],comparer:['vh','bc','steamH'],activite:['vh','bc','steamH','val','rl'],profil:['vh','steamH','store'],wrapped:['vh','bc','steamH','sach']};
/* rll = index LÉGER (rl_local/summary.json, sans les blocs d_*, format « tableau » décodé par untabFile), rlld = détails (deep.json) chargés après l'affichage ;
   bc = ballchasing_app.json (= ballchasing_latest.json sans les conseils par replay, format tableau), bca = ces conseils (chargés à la demande : bcA()).
   ALT = repli sur le fichier d'origine complet si le dérivé n'existe pas (encore). */
const ALT={rll:'rl_local/index.json',bc:'ballchasing_latest.json'};
const RAW={},FULL=new Set(),FAILED=new Set(),INFLIGHT={};
function fetchKeys(keys){return Promise.all(keys.filter(k=>!FULL.has(k)).map(k=>INFLIGHT[k]||(INFLIGHT[k]=(async()=>{const [f,isJl]=SRC[k];let t=await get(f,!isJl);if(t==null&&ALT[k])t=await get(ALT[k],!isJl);
  if(t!=null){RAW[k]=isJl?jlParse(t):untabFile(t);FULL.add(k)}else if(!(k in RAW))RAW[k]=isJl?[]:null})().finally(()=>{delete INFLIGHT[k]}))))}
async function load(){
  await stamp();
  // fichiers de la page demandée lancés tout de suite, en parallèle de home.json (au lieu d'attendre l'accueil), + Chart.js pour les pages à graphiques
  const r0=location.hash.replace(/^#\/?/,'').split('/')[0],early=(NEED[r0]||[]).filter(k=>!FULL.has(k));
  if(early.length){fetchKeys(early).catch(()=>{});if(CHART_R.includes(r0))setTimeout(()=>loadChart().catch(()=>{}),0)}
  const h=await get('home.json');
  if(h&&h.lite){for(const k of Object.keys(SRC))if(!FULL.has(k))RAW[k]=k in h?h[k]:(SRC[k][1]?[]:null);['cod','codp','codr','gj','rlm'].forEach(k=>{if(h[k]!=null)FULL.add(k)})}
  else await fetchKeys(Object.keys(SRC));
  build();
}
function build(){
  const {steamH,store,val,rl,cod,codp,codr,setup,vh,gj,rlm,bc,sach,rll,guides}=RAW;
  D.steamH=(steamH||[]).filter(x=>x.games&&x.games.length);D.steam=D.steamH.at(-1)||null;D.store=(store&&store.apps)||{};D.storeAt=store&&store.fetched_at;
  D.val=val||[];D.rl=rl||[];D.codRepo=((cod&&cod.matches)||[]);D.cod=[];
  D.games=(D.steam?.games||[]).map(g=>{const s=D.store[g.appid]||{};return{...g,st:s,pct:g.ach_total?Math.round(100*(g.ach_unlocked||0)/g.ach_total):null,
    img:s.header_image||`https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg`,genres:s.genres||[],last:g.rtime_last_played?g.rtime_last_played*1000:null}});
  D.codCard=(codp&&codp.player_card)||null;{const p=LS.get('gt-cod-card',null);if(p&&D.codCard&&p.level==D.codCard.level&&p.clan==D.codCard.clan&&p.likes==D.codCard.likes)localStorage.removeItem('gt-cod-card')}D.codP=((codp&&codp.history)||[]).sort((a,b)=>a.date<b.date?-1:1);D.cp=D.codP.at(-1)||null;
  D.ranksRepo={MP:(codr?.MP||[]).slice().sort((a,b)=>a.date<b.date?-1:1),BR:(codr?.BR||[]).slice().sort((a,b)=>a.date<b.date?-1:1)};D.ranks={MP:[],BR:[]};for(const m of['MP','BR'])D.ranksRepo[m]=D.ranksRepo[m].map(codRankNorm);codRankRefresh();
  D.setup=setup;D.vh=vh&&vh.mmr?vh:null;D.goals=(gj&&gj.goals)||[];codRefresh();D.rlm=rlOverlay(rlm&&rlm.playlists?rlm:null);D.bc=bc||null;D.rll=rllClean(rll&&rll.replays,RLL_MIN,[...RLL_EXCL,...((bc&&bc.excluded)||[])]);D.sach=sach&&sach.games?sach:null;D.guides=guides&&guides.games?guides:null;rllMerge();
  D.totalH=D.games.reduce((a,x)=>a+(x.hours||0),0);
  D.ach=D.games.reduce((a,x)=>a+(x.ach_unlocked||0),0);D.achT=D.games.reduce((a,x)=>a+(x.ach_total||0),0);
  D.vOk=trnOk(D.val);D.rOk=trnOk(D.rl);
  const last=[D.steam?.fetched_at,D.vh?.fetched_at,D.val.at(-1)?.fetched_at,D.rl.at(-1)?.fetched_at].filter(Boolean).sort().at(-1);
  if(last){$('#upd').innerHTML=`MAJ<br>${fshort(last)}`;$('#upd').title=`Dernier relevé réel : ${fhm(last)} (heure de Paris)`}
  computeXP();
}
/* COD */
/* tracker.gg */
const trnOk=h=>h.filter(x=>x.status=='ok'&&x.raw&&x.raw.data);
const segs=x=>(x?.raw?.data?.segments||[]);
const overview=x=>segs(x).find(s=>s.type=='overview')||segs(x)[0];
const S=(seg,k)=>seg&&seg.stats&&seg.stats[k];
const sv=(x,k)=>num(S(overview(x),k)?.value);

/* ========== niveau / XP ========== */
const TIERS=[{n:'Recrue',e:'🥚',l:1},{n:'Apprenti',e:'🎮',l:5},{n:'Soldat',e:'🪖',l:10},{n:'Vétéran',e:'🛡️',l:15},{n:'Élite',e:'⚔️',l:22},{n:'Champion',e:'🏆',l:30},{n:'Maître',e:'💠',l:40},{n:'Grand Maître',e:'👑',l:50},{n:'Légende',e:'🔥',l:65}];
const needXP=L=>75*L*(L-1); // XP cumulée pour atteindre le niveau L
function computeXP(){
  const perfect=D.games.filter(g=>g.ach_total&&g.ach_unlocked==g.ach_total).length;
  const vl=D.vOk.at(-1),rl=D.rOk.at(-1);
  const src=[
    ['⏱️ Temps de jeu Steam',`${fnum(D.totalH,1)} h × 10`,Math.round(D.totalH*10)],
    ['🏆 Succès Steam',`${D.ach} × 25`,D.ach*25],
    ['💯 Jeux complétés à 100 %',`${perfect} × 500`,perfect*500],
    ['⭐ Niveau Steam',`${D.steam?.level??0} × 100`,(D.steam?.level||0)*100],
    ['🔫 Parties COD Mobile',`${D.cod.length} × 20 + victoires × 30 + kills × 2`,D.cod.length*20+D.cod.filter(m=>m.result=='win').length*30+sum(D.cod,'kills')*2]];
  if(D.cp){const mp=D.cp.multiplayer||{},br=D.cp.battle_royale||{};src.push(['🪖 Carrière COD Mobile',`(${fnum((mp.matches||0)+(br.matches||0))} parties) × 2 + victoires BR × 10 + meilleur joueur × 5`,Math.round(((mp.matches||0)+(br.matches||0))*2+(br.wins||0)*10+((mp.mvp||0)+(br.mvp||0))*5)])}
  if(D.vh){const se=D.vh.mmr.seasons,g=se.reduce((a,x)=>a+(x.games||0),0),w=se.reduce((a,x)=>a+(x.wins||0),0),nc=D.vh.matches.filter(x=>x.mode!='Competitive').length;src.push(['🎯 Valorant',`(${fnum(g)} parties classées + ${nc} autres) × 20 + ${fnum(w)} victoires × 30 + niv. ${D.vh.account.level} × 20`,(g+nc)*20+w*30+(D.vh.account.level||0)*20])}
  else if(vl)src.push(['🎯 Valorant',`parties × 20 + victoires × 30`,Math.round((sv(vl,'matchesPlayed')||0)*20+(sv(vl,'matchesWon')||0)*30)]);
  if(rl)src.push(['⚽ Rocket League',`victoires × 30`,Math.round((sv(rl,'wins')||0)*30)]);
  const xp=src.reduce((a,x)=>a+x[2],0);let L=1;while(needXP(L+1)<=xp)L++;
  const tier=[...TIERS].reverse().find(t=>L>=t.l),next=TIERS[TIERS.indexOf(tier)+1];
  D.xp={xp,src,L,tier,next,cur:xp-needXP(L),span:needXP(L+1)-needXP(L)};
}
const ring=(p,size=96)=>{const r=42,c=2*Math.PI*r;return `<svg viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${COL.cy}"/><stop offset="1" stop-color="${COL.vi}"/></linearGradient></defs><circle cx="48" cy="48" r="${r}" stroke="rgba(255,255,255,.08)" stroke-width="8" fill="none"/><circle class="rg" cx="48" cy="48" r="${r}" stroke="url(#g)" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${c*(1-p/100)}" style="transition:stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1);filter:drop-shadow(0 0 6px ${COL.cy})"/></svg>`};
const animRings=()=>setTimeout(()=>$$('circle.rg').forEach(c=>c.style.strokeDashoffset=c.dataset.off),80);
const levelCard=(link=true)=>{const x=D.xp,p=100*x.cur/x.span;return `<${link?'a href="#/profil"':'div'} class="glass prof" style="color:var(--txt)"><div class="lvl">${ring(p)}<div class="c"><small>NIV.</small><b>${x.L}</b></div></div>
 <div style="flex:1;min-width:0"><div class="tiername">${x.tier.e} ${x.tier.n}</div><div class="mut" style="font-size:.85rem">${fnum(x.xp)} XP · ${fnum(x.span-x.cur)} XP avant le niv. ${x.L+1}</div>${bar(p,'big')}
 ${x.next?`<div class="mut" style="font-size:.78rem;margin-top:.3rem">Prochain rang : ${x.next.e} ${x.next.n} (niv. ${x.next.l})</div>`:''}</div>${link?'<span class="chev">›</span>':''}</${link?'a':'div'}>`};

/* ========== genres / styles ========== */
const SKIP_GENRES=['Free-to-Play','Free To Play','Indépendant','Accès anticipé','Gratuit'];
const STYLES=['Action','Aventure / Narratif','RPG','Tir / FPS','Stratégie','Sport / Course','Social / Multi'];
const isShooter=g=>/call of duty|counter-strike|valorant|battlefield|apex|overwatch/i.test(g.name||'');
function tastes(){
  const genres={},styles=Object.fromEntries(STYLES.map(s=>[s,0]));const notes=[];
  const add=(k,h)=>genres[k]=(genres[k]||0)+h;
  for(const g of D.games){if(!(g.hours>0))continue;
    const gs=g.genres.filter(x=>!SKIP_GENRES.includes(x));const list=gs.length?gs:['Autre'];
    list.forEach(x=>add(x,g.hours/list.length));
    const st=new Set();gs.forEach(x=>{if(/action/i.test(x))st.add('Action');if(/aventure/i.test(x))st.add('Aventure / Narratif');if(/rpg/i.test(x))st.add('RPG');if(/strat|simul/i.test(x))st.add('Stratégie');if(/sport|course/i.test(x))st.add('Sport / Course');if(/massivement|occasionnel/i.test(x))st.add('Social / Multi')});
    if(isShooter(g))st.add('Tir / FPS');if((g.st.categories||[]).some(c=>/JcJ|multijoueur en ligne/i.test(c)))st.add('Social / Multi');
    if(!st.size)st.add('Action');st.forEach(s=>styles[s]+=g.hours/st.size);}
  const ext=[];
  const v=D.vOk.at(-1),r=D.rOk.at(-1);
  if(D.vh){const se=D.vh.mmr.seasons,g=se.reduce((a,x)=>a+(x.games||0),0)+D.vh.matches.filter(x=>x.mode!='Competitive').length,L=D.vh.matches.filter(x=>x.length_s),ml=L.length?L.reduce((a,x)=>a+x.length_s,0)/L.length/3600:0.6,h=g*ml;if(h){add('FPS tactique',h);styles['Tir / FPS']+=h;styles['Social / Multi']+=h/3;notes.push(`Valorant : ${fnum(g)} parties × ${fnum(ml*60,0)} min en moyenne ≈ ${fnum(h,0)} h (estimation)`)}}
  else if(v){const h=(sv(v,'timePlayed')||0)/3600||(sv(v,'matchesPlayed')||0)*0.6;if(h){add('FPS tactique',h);styles['Tir / FPS']+=h;ext.push('Valorant')}}
  if(r){const m=segs(r).filter(s=>s.type=='playlist').reduce((a,s)=>a+(num(S(s,'matchesPlayed')?.value)||0),0)||(sv(r,'wins')||0)*2;const h=m*0.1;if(h){add('Sport / Voiture',h);styles['Sport / Course']+=h;ext.push('Rocket League')}}
  const codH=D.cp?.recap_2025?.online_hours_2025;
  if(codH){add('FPS',codH);styles['Tir / FPS']+=codH;styles['Social / Multi']+=codH/2;notes.push(`COD Mobile : ${codH} h en ligne en 2025 (rétrospective en jeu)`)}
  else if(D.cod.length){const h=D.cod.length*0.15;add('FPS',h);styles['Tir / FPS']+=h;styles['Social / Multi']+=h/2;notes.push('COD Mobile : ≈9 min par partie (estimation)')}
  if(ext.length)notes.push(ext.join(', ')+' : temps estimé à partir des parties');
  return{genres:Object.entries(genres).sort((a,b)=>b[1]-a[1]),styles,notes};
}

/* ========== badges ========== */
function badges(){
  const g=D.games,maxH=Math.max(0,...g.map(x=>x.hours||0)),played=g.filter(x=>x.hours>0||x.last),gen=new Set(g.filter(x=>x.hours>0).flatMap(x=>x.genres.filter(y=>!SKIP_GENRES.includes(y))));
  const perfect=g.filter(x=>x.ach_total&&x.ach_unlocked==x.ach_total).length,last10=D.cod.slice(-10),goalsDone=goals().filter(x=>goalProg(x).p>=100).length;
  const B=[['🎮','Première manette','Jouer 1 h',D.totalH,1],['💯','Centurion','100 h de jeu au total',D.totalH,100],['🌋','Millénaire','1 000 h de jeu',D.totalH,1000],
   ['📚','Collectionneur','Posséder 15 jeux',g.length,15],['🏃','Marathonien','50 h sur un même jeu',maxH,50],['🏆','Chasseur de trophées','100 succès débloqués',D.ach,100],
   ['🎖️','Perfectionniste','Un jeu à 100 % des succès',perfect,1],['🧭','Explorateur','Jouer à 6 genres différents',gen.size,6],
   ['🔥','En forme','Jouer dans les 2 dernières semaines',(D.steam?.recent?.games||[]).length,1],['🧹','Zéro backlog','Lancer tous ses jeux',played.length,g.length||1],
   ['🔫','Premier sang','1ʳᵉ partie COD Mobile enregistrée',D.cod.length,1],['📈','Régulier','10 parties COD Mobile',D.cod.length,10],
   ['💀','Machine à tuer','K/D ≥ 1,5 sur les 10 dernières parties COD',last10.length>=10?kdOf(last10)||0:0,1.5],
   ['🎖️','Vétéran COD','10 000 parties COD Mobile (carrière)',(D.cp?.multiplayer?.matches||0)+(D.cp?.battle_royale?.matches||0),10000],['💥','Faucheur','100 000 éliminations COD Mobile',(D.cp?.multiplayer?.kills||0)+(D.cp?.battle_royale?.kills||0),100000],['🐔','Survivant','500 victoires Battle Royale',D.cp?.battle_royale?.wins||0,500],['👑','Légendaire','Atteindre le grade Légendaire en classé',(/l[ée]gendaire/i.test(D.cp?.recap_2025?.best_rank_ever||'')||[...D.ranks.MP,...D.ranks.BR].some(x=>x.tier=='Légendaire'))?1:0,1],
   ['🎯','Agent','Valorant connecté',D.vh?1:D.vOk.length,1],['🚗','Pilote','Rocket League connecté',D.rOk.length,1],['🎯','Déterminé','Atteindre un objectif',goalsDone,1]];
  return B.map(([e,n,d,c,t])=>({e,n,d,c,t,ok:c>=t,p:Math.min(100,100*c/t)}));
}

/* ========== objectifs (stockés sur l'appareil) ========== */
const GK='gt-goals',PK='gt-pending',SK='gt-sync-at',GH_NEW='https://github.com/Blood63/gaming-tracker/issues/new';
/* Lien d'issue robuste : les données sont dans le corps ET en fin de titre (gt:{…}), car l'appli GitHub mobile ne garde que le titre (ni modèle, ni étiquette, ni corps). */
const ghNew=(title,data,label)=>{const j=JSON.stringify(data);return `${GH_NEW}?labels=${label}&title=${encodeURIComponent(title+' gt:'+j)}&body=${encodeURIComponent('Créée par l\'app Gaming Tracker — ne rien modifier, valide simplement.\n\n```json\n'+j+'\n```\n')}`};
const ghTitleOk=(title,data)=>(title+' gt:'+JSON.stringify(data)).length<=250;
// Local d'abord : un objectif ajouté est enregistré tout de suite sur l'appareil (sans expiration) et s'affiche immédiatement.
// La synchro (goals.json dans le dépôt, identique sur tous les appareils) passe par un formulaire GitHub pré-rempli ; les copies locales disparaissent quand goals.json les contient.
const LS={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
const repoIds=()=>new Set((D.goals||[]).map(g=>g.id));
const localGoals=()=>{const ids=repoIds(),L=LS.get(GK,[]).map(g=>({...g,id:+g.id})).filter(g=>g.id&&g.type);
  // reprise de l'ancienne file « en attente » (version précédente de l'app)
  const old=LS.get(PK,{});if(old&&old.adds&&old.adds.length){old.adds.forEach(g=>{if(!L.some(x=>x.id==g.id))L.push(gClean(g))});old.adds=[];LS.set(PK,old)}
  const same=(a,b)=>a.type==b.type&&a.target==b.target&&(a.playlist||'')==(b.playlist||'')&&(a.mode||'')==(b.mode||'')&&(a.appid||0)==(b.appid||0)&&(a.div||1)==(b.div||1);
  const r=L.filter(g=>!ids.has(g.id)&&!(D.goals||[]).some(x=>same(x,g)));LS.set(GK,r);return r};
const pendDels=()=>{const ids=repoIds(),old=LS.get(PK,{}),d=[...new Set([...(LS.get('gt-dels',[])),...((old.dels||[]).map(x=>x.id))])].filter(id=>ids.has(id));LS.set('gt-dels',d);if(old.dels){old.dels=[];LS.set(PK,old)}return d};
const goals=()=>{const del=new Set(pendDels());return[...(D.goals||[]).map(g=>del.has(g.id)?{...g,pending:3}:g),...localGoals().map(g=>({...g,pending:2}))]};
const unsynced=()=>({adds:localGoals(),dels:pendDels()});
const gClean=g=>Object.fromEntries(Object.entries(g).filter(([k,v])=>v!==undefined&&v!==''&&v!==null&&!['pending','_t'].includes(k)));
const goalData=u=>u.dels.length&&!u.adds.length?{action:'delete',ids:u.dels}:{action:'sync',goals:u.adds.map(gClean),...(u.dels.length?{delete:u.dels}:{})};
const syncURLs=()=>{const u=unsynced(),n=u.adds.length+u.dels.length;if(!n)return [];
  const data=goalData(u);
  const resume=[u.adds.length?`ajouter ${u.adds.length} objectif${u.adds.length>1?'s':''}`:'',u.dels.length?`supprimer ${u.dels.length} objectif${u.dels.length>1?'s':''}`:''].filter(Boolean).join(' et ');
  if(ghTitleOk('Objectifs – '+resume,data))return [ghNew('Objectifs – '+resume,data,'objectif')];
  // trop long pour le titre : une demande par changement
  return [...u.adds.map(g=>ghNew('Objectifs – ajouter 1 objectif',{action:'sync',goals:[gClean(g)]},'objectif')),...(u.dels.length?[ghNew(`Objectifs – supprimer ${u.dels.length}`,{action:'delete',ids:u.dels},'objectif')]:[])]};
const syncURL=()=>syncURLs()[0]||null;
function addGoal(o){if(goals().some(x=>x.type==o.type&&x.target==o.target&&(x.playlist||'')==(o.playlist||'')&&(x.mode||'')==(o.mode||'')&&(x.appid||0)==(o.appid||0)&&(x.div||1)==(o.div||1)&&x.pending!=3)){toast('ℹ️ Cet objectif existe déjà');return false}const g=gClean({id:Date.now(),created:new Date().toISOString(),...o}),L=LS.get(GK,[]);L.push(g);
  if(!LS.set(GK,L)){toast('⚠️ Impossible d\'enregistrer sur cet appareil (stockage bloqué / navigation privée ?)');return false}
  toast('✅ Objectif ajouté sur cet appareil — touche « Synchroniser » pour l\'avoir partout');return true}
function delGoal(id){const g=goals().find(x=>x.id==id);if(!g)return;
  if(g.pending==2){LS.set(GK,LS.get(GK,[]).filter(x=>+x.id!=id));toast('Objectif supprimé');return}
  const d=LS.get('gt-dels',[]);if(!d.includes(id))d.push(id);LS.set('gt-dels',d);toast('Objectif masqué ici — touche « Synchroniser » pour le supprimer partout')}

/* ========== Synchronisation « un geste » (objectifs, parties COD, rangs COD, carte de joueur) ==========
   Avec un jeton GitHub à grain fin (dépôt Blood63/gaming-tracker uniquement, Contents : lecture/écriture), stocké SEULEMENT sur cet appareil :
   un seul envoi (repository_dispatch « gt-sync »), traité par le robot avec les mêmes scripts que les demandes GitHub
   (validations + fusion idempotente : rien n'est jamais écrasé, renvoyer deux fois ne crée pas de doublon).
   Sans jeton : demandes GitHub pré-remplies, comme avant. Le jeton n'est jamais affiché, journalisé ni envoyé ailleurs qu'à api.github.com. */
const TOKK='gt-gh-token',GH_API='https://api.github.com/repos/Blood63/gaming-tracker',SYNC_WF='Synchro app';
const ghTok=()=>{try{return localStorage.getItem(TOKK)||''}catch(e){return ''}};
const ghH=t=>({Authorization:'Bearer '+t,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'});
const ghErr=c=>c==401?'Jeton invalide ou expiré : crée-en un nouveau (étapes ci-dessous).':c==403?'Jeton sans le droit « Contents : Read and write » sur ce dépôt.':c==404?'Jeton sans accès au dépôt Blood63/gaming-tracker.':c==422?'Envoi refusé par GitHub (données trop volumineuses ?).':'Erreur GitHub '+c+'.';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let syncShown=false,syncRun=false,SYNC=null; // SYNC = {st:'run'|'ok'|'err',msg,url}
function pendingItems(){const it=[];
  const u=unsynced();if(u.adds.length||u.dels.length)it.push({k:'goal',n:u.adds.length+u.dels.length,lab:'objectif',d:goalData(u),urls:syncURLs()});
  const c=codPend();if(c.length)it.push({k:'cod',n:c.length,lab:'partie COD',d:{action:'add',c:c.map(codRow)},urls:codSyncURLs().map(x=>x[1])});
  codRankURLs().forEach(([m,r,url])=>it.push({k:'rank',n:1,lab:'rang COD',d:codRankData(m,r),urls:[url]}));
  rlRankPend().forEach(r=>it.push({k:'rlrank',n:1,lab:'rang RL',d:{action:'rlrank',playlist:r.playlist,tier:r.tier,div:r.div||1,mmr:r.mmr??null,date:r.date},urls:[ghNew(`Rocket League – rang ${r.playlist} ${RL_T[r.tier]} (${fshort(r.date)})`,{action:'rlrank',playlist:r.playlist,tier:r.tier,div:r.div||1,mmr:r.mmr??null,date:r.date},'rl-rank')]}));
  const v=LS.get('gt-cod-card',null);if(v)it.push({k:'profile',n:1,lab:'carte de joueur',d:{action:'profile',level:v.level,clan:v.clan,likes:v.likes,season:v.ranked_season||null,date:v.date,legendary_count:v.legendary_count||null},
    urls:[ghNew('COD – profil ('+new Date(v.date).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+')',{action:'profile',level:v.level,clan:v.clan,likes:v.likes,season:v.ranked_season||null,date:v.date,legendary_count:v.legendary_count||null},'cod-profil')]});
  return it}
const plural=(n,w)=>n+' '+(n>1?w.replace(/^(\S+)/,'$1s'):w);
function syncInner(){const it=pendingItems(),n=it.reduce((a,x)=>a+x.n,0),tok=ghTok();
  if(!n&&SYNC?.st!='run')return '';
  const det=it.map(x=>plural(x.n,x.lab)).join(', ');
  const st=SYNC?.st=='run'?`<p class="mut" style="font-size:.85rem;margin:.3rem 0" role="status">⏳ ${esc(SYNC.msg)}</p>`:SYNC?.st=='err'?`<p class="down" style="font-size:.85rem;margin:.3rem 0" role="alert">⚠️ ${esc(SYNC.msg)}${SYNC.url?` <a href="${esc(SYNC.url)}" target="_blank" rel="noopener">Voir le détail ›</a>`:''}</p>`:'';
  if(tok){return `<b>📲 ${n?`${n} changement${n>1?'s':''} seulement sur cet appareil`:'Synchronisation'}</b>${det?`<br><small class="mut">${esc(det)}</small>`:''}${st}
   <p class="mut" style="font-size:.85rem;margin:.3rem 0 .6rem">Un seul geste : tout part vers GitHub avec le jeton enregistré sur cet appareil, puis l'app se met à jour (~1 min).</p>
   <button type="button" class="btn full" id="gtsyncbtn"${SYNC?.st=='run'?' disabled aria-busy="true"':''}>${SYNC?.st=='run'?'⏳ Synchronisation…':'🔄 Synchroniser'}</button>`}
  const urls=it.flatMap(x=>x.urls),done=new Set(JSON.parse(sessionStorage.getItem('gt-sync-open')||'[]')),i=urls.findIndex(u=>!done.has(u)),next=i<0?urls[0]:urls[i];
  return `<b>📲 ${n} changement${n>1?'s':''} seulement sur cet appareil</b><br><small class="mut">${esc(det)}</small>${st}
   <p class="mut" style="font-size:.85rem;margin:.3rem 0 .6rem">${i<0?'Toutes les demandes ont été ouvertes : valide-les sur GitHub (« Create ») ; mise à jour sous ~2 min.':`Touche « Synchroniser », connecte-toi à GitHub si besoin, puis valide avec <b>« Create »</b> sans rien modifier${urls.length>1?` (demande ${i+1}/${urls.length})`:''}.`} Astuce : ajoute un jeton GitHub dans <a href="#/profil" data-synctok>Profil › Synchronisation</a> pour tout envoyer en un geste.</p>
   <a class="btn full" id="gtsyncbtn" href="${esc(next)}" target="_blank" rel="noopener">🔄 Synchroniser${urls.length>1?` (${i<0?urls.length:i+1}/${urls.length})`:''}</a>`}
/* Une seule boîte par page, quel que soit le nombre d'endroits qui la demandent. */
function syncAll(){if(syncShown)return '';const h=syncInner();if(!h)return '';syncShown=true;return `<div class="glass pad" id="gtsync" style="border-color:var(--warn);margin:.6rem 0">${h}</div>`}
const syncBox=syncAll,codSyncBox=syncAll,codRankSyncBox=syncAll;
function syncPaint(){const b=$('#gtsync');if(!b)return;const h=syncInner();if(!h){b.remove();return}b.innerHTML=h;bindSyncBox()}
function bindSyncBox(){$$('[data-synctok]').forEach(a=>a.onclick=()=>sessionStorage.setItem('gt-goto','sync'));const b=$('#gtsyncbtn');if(!b||b.dataset.bound)return;b.dataset.bound=1;
  if(b.tagName=='A')b.addEventListener('click',()=>{const o=new Set(JSON.parse(sessionStorage.getItem('gt-sync-open')||'[]'));o.add(b.getAttribute('href'));sessionStorage.setItem('gt-sync-open',JSON.stringify([...o]));LS.set(SK,Date.now());toast('📝 Valide la demande GitHub (« Create » / « Submit ») pour terminer');setTimeout(syncPaint,400)});
  else b.addEventListener('click',runSync)}
const bindSync=bindSyncBox,codSyncBind=bindSyncBox,codRankBind=bindSyncBox;
function setSync(st,msg,url){SYNC=st?{st,msg,url}:null;syncPaint();const t=$('#toktest');if(t&&st=='err'&&/Jeton/.test(msg))t.textContent='⚠️ '+msg}
async function lastSyncRun(t){const q=GH_API+'/actions/runs?event=repository_dispatch&per_page=10';
  for(const h of [t?ghH(t):null,null]){try{const r=await fetch(q,{cache:'no-store',...(h?{headers:h}:{})});if(r.ok)return(await r.json()).workflow_runs||[]}catch(e){}}return null}
async function runSync(){const tok=ghTok(),items=pendingItems();if(!tok||!items.length||syncRun)return;syncRun=true;setSync('run','Envoi vers GitHub…');
  try{const before=await lastSyncRun(tok),last=Math.max(0,...(before||[]).map(x=>x.id));
    let r;try{r=await fetch(GH_API+'/dispatches',{method:'POST',headers:{...ghH(tok),'Content-Type':'application/json'},body:JSON.stringify({event_type:'gt-sync',client_payload:{items:items.map(x=>({k:x.k,d:x.d}))}})})}catch(e){throw new Error('Pas de connexion : tes changements restent sur cet appareil, réessaie plus tard.')}
    if(r.status!=204)throw new Error(ghErr(r.status));
    setSync('run','Envoyé : le robot GitHub intègre tes changements…');
    let run=null;const t0=Date.now();
    while(Date.now()-t0<24e4){await sleep(run?6000:5000);const L=await lastSyncRun(tok);if(!L)continue;run=L.filter(x=>x.id>last&&x.name==SYNC_WF).sort((a,b)=>a.id-b.id)[0]||run;if(run&&run.status=='completed')break}
    if(!run||run.status!='completed')throw new Error('Le robot GitHub n\'a pas encore terminé. Rien n\'est perdu : réessaie dans quelques minutes (renvoyer ne crée pas de doublon).');
    await syncPull(tok);build();
    const left=pendingItems().reduce((a,x)=>a+x.n,0);
    if(run.conclusion!='success'||left){SYNC={st:'err',msg:left?`${plural(left,'élément')} non intégré${left>1?'s':''} par le robot (refusé ou invalide).`:'Le robot a signalé une erreur.',url:run.html_url};rerender();return}
    SYNC=null;LS.set(SK,0);sessionStorage.removeItem('gt-sync-open');toast('✅ Synchronisé sur tous tes appareils');rerender()}
  catch(e){setSync('err',e.message)}finally{syncRun=false;const b=$('#gtsyncbtn');if(b&&SYNC?.st!='run'){b.disabled=false;b.removeAttribute('aria-busy')}}}
/* Relit les fichiers modifiés directement dans le dépôt (API Contents, sans attendre la publication du site). */
async function syncPull(t){let ok=0;await Promise.all([['gj','goals.json'],['cod','cod_mobile.json'],['codp','cod_profile.json'],['codr','cod_ranks.json'],['rlm','rocket_league.json']].map(async([k,f])=>{try{const r=await fetch(GH_API+'/contents/'+f+'?ref=main',{cache:'no-store',headers:{...ghH(t),Accept:'application/vnd.github.raw+json'}});if(r.ok){RAW[k]=await r.json();FULL.add(k);ok++}}catch(e){}}));return ok}
function rerender(){const y=scrollY;render();scrollTo(0,y)}
/* Réglage du jeton (page Profil) */
function syncSettingsHTML(){const t=ghTok();return `<h2 id="sync">🔄 Synchronisation GitHub</h2><div class="glass pad" id="tokbox">
  <p style="margin:0 0 .5rem">${t?'<span class="pill ok">Jeton enregistré sur cet appareil</span> Synchro en un geste activée.':'<span class="pill warn">Aucun jeton</span> Synchro par demande GitHub (formulaire à valider).'}</p>
  ${/^gh[pous]_/.test(t)?'<p class="down" role="alert" style="font-size:.85rem;margin:0 0 .5rem">⚠️ Le jeton enregistré est un jeton classique (accès à tous tes dépôts). Remplace-le par un jeton à grain fin limité à ce dépôt (étapes ci-dessous), puis retire l’ancien sur GitHub.</p>':''}
  <form class="form" id="tokf" style="padding:0" autocomplete="off"><label>Jeton GitHub à grain fin<input id="tokin" type="password" name="gt-token" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${t?'•••••••• (enregistré)':'github_pat_…'}" aria-describedby="toktest"></label>
   <div class="two" style="margin:0"><button class="btn" type="submit">💾 Enregistrer</button><button class="btn ghost" type="button" id="tokt"${t?'':' disabled'}>🧪 Tester</button></div>
   ${t?'<button class="btn ghost full" type="button" id="tokdel">🗑️ Retirer le jeton de cet appareil</button>':''}</form>
  <p class="mut" id="toktest" role="status" style="font-size:.85rem;margin:.5rem 0 0"></p>
  <details style="margin-top:.6rem"><summary>Créer le jeton (2 min, une seule fois par appareil)</summary><ol style="font-size:.88rem;padding-left:1.2rem;margin:.5rem 0">
   <li>Sur <b>github.com</b> (connecté en Blood63) : ta photo de profil en haut à droite → <b>Settings</b> → tout en bas du menu de gauche <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b> (lien direct : <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>).</li>
   <li><b>Token name</b> : « Gaming Tracker » · <b>Expiration</b> : 90 jours (ou plus) · <b>Resource owner</b> : Blood63.</li>
   <li><b>Repository access</b> : <b>Only select repositories</b> → choisis <b>Blood63/gaming-tracker</b> (et rien d'autre).</li>
   <li><b>Permissions</b> → <b>Repository permissions</b> → <b>Contents</b> : <b>Read and write</b> (« Metadata : Read-only » s'ajoute tout seul). Facultatif : <b>Actions</b> : <b>Read-only</b> pour un suivi plus précis. Ne coche rien d'autre.</li>
   <li><b>Generate token</b>, copie le jeton (<code>github_pat_…</code>, affiché une seule fois), colle-le ici, puis <b>Enregistrer</b> et <b>Tester</b>.</li></ol>
   <p class="mut" style="font-size:.8rem;margin:0">Le jeton reste uniquement dans ce navigateur (jamais dans le dépôt, jamais affiché). À l'expiration, recrée-en un de la même façon. Sur un appareil partagé, retire-le après usage.</p></details></div>`}
function bindSyncSettings(){const f=$('#tokf');if(!f)return;const out=$('#toktest');
  f.onsubmit=e=>{e.preventDefault();const v=$('#tokin').value.trim();if(!v){out.textContent='Colle d\'abord le jeton.';return}
    if(/^(ghp|gho|ghu|ghs)_/.test(v)){out.textContent='⚠️ Jeton classique refusé : il ouvre l’accès à tous tes dépôts. Crée un jeton à grain fin (il commence par github_pat_), limité au dépôt Blood63/gaming-tracker : étapes ci-dessous.';return}
    if(!/^github_pat_[A-Za-z0-9_]{20,}$/.test(v)){out.textContent='⚠️ Ce texte ne ressemble pas à un jeton GitHub à grain fin (il commence par github_pat_).';return}
    try{localStorage.setItem(TOKK,v)}catch(e){out.textContent='⚠️ Stockage bloqué sur cet appareil (navigation privée ?)';return}
    $('#tokin').value='';toast('🔑 Jeton enregistré sur cet appareil');rerender();setTimeout(()=>$('#tokt')?.click(),50)};
  const d=$('#tokdel');if(d)d.onclick=()=>{if(confirm('Retirer le jeton de cet appareil ? (la synchro repassera par les demandes GitHub)')){localStorage.removeItem(TOKK);toast('Jeton retiré');rerender()}};
  const t=$('#tokt');if(t)t.onclick=async()=>{const k=ghTok();if(!k)return;t.disabled=true;out.textContent='⏳ Test en cours…';
    try{const r=await fetch(GH_API+'/dispatches',{method:'POST',headers:{...ghH(k),'Content-Type':'application/json'},body:JSON.stringify({event_type:'gt-ping'})});
      out.textContent=r.status==204?'✅ Jeton valide : accès en écriture au dépôt Blood63/gaming-tracker.':'⚠️ '+ghErr(r.status)}
    catch(e){out.textContent='⚠️ Pas de connexion à GitHub.'}finally{t.disabled=false}}}

/* ========== objectifs de rang ========== */


/* ========== timeline ========== */
function timeline(){
  const ev=[];
  D.games.forEach(g=>{if(g.last)ev.push({t:g.last,c:COL.cy,i:'🕹️',h:`Session sur <b>${esc(g.name)}</b>`,link:`#/steam/${g.appid}`})});
  const byDay=[];D.steamH.forEach(s=>{const d=s.fetched_at.slice(0,10);if(byDay.length&&byDay.at(-1).fetched_at.slice(0,10)==d)byDay[byDay.length-1]=s;else byDay.push(s)});
  for(let i=1;i<byDay.length;i++){const a=byDay[i-1],b=byDay[i];
    b.games.forEach(g=>{const o=a.games.find(x=>x.appid==g.appid);
      if(!o){ev.push({t:new Date(b.fetched_at).getTime(),c:COL.gr,i:'🆕',h:`Nouveau jeu : <b>${esc(g.name)}</b>`,link:`#/steam/${g.appid}`});return}
      const dh=(g.hours||0)-(o.hours||0),da=(g.ach_unlocked||0)-(o.ach_unlocked||0);
      if(dh>=0.1)ev.push({t:new Date(b.fetched_at).getTime(),c:COL.vi,i:'⏱️',h:`+${fnum(dh,1)} h sur <b>${esc(g.name)}</b> cette semaine`,link:`#/steam/${g.appid}`});
      if(da>0)ev.push({t:new Date(b.fetched_at).getTime(),c:COL.warn,i:'🏆',h:`+${da} succès sur <b>${esc(g.name)}</b>`,link:`#/steam/${g.appid}`});});}
  D.cod.forEach(m=>{const br=m.type=='BR',res=m.result||(br&&m.placement!=null?(m.placement==1?'win':'loss'):null),score=br?(m.placement!=null?'#'+m.placement:''):(m.kills!=null||m.deaths!=null?`${m.kills??'?'}–${m.deaths??'?'}`:'');
    ev.push({t:new Date(m.date).getTime(),c:COL.or,i:{win:'✅',loss:'❌',draw:'➖'}[m.result]||'🔫',h:`COD Mobile${m.mode?' · '+esc(m.mode):''}${m.map?' · '+esc(m.map):''} — ${m.kills??'?'}/${m.deaths??'?'}${m.kd!=null?' (K/D '+fnum(m.kd,2)+')':''}`,link:m.id!=null?'#/cod/'+encodeURIComponent(codKey(m)):'#/cod',game:'cod',gameLabel:'COD Mobile',res,score,detail:[m.mode,m.map,m.kd!=null?'K/D '+fnum(m.kd,2):'',br&&m.placement!=null?'place '+m.placement:''].filter(Boolean).join(' · '),timed:/\dT\d/.test(String(m.date||''))})});
  if(D.vh){D.vh.matches.forEach(x=>ev.push({t:new Date(x.date).getTime(),c:'#ff4655',i:{win:'✅',loss:'❌',draw:'➖'}[x.result]||'🎯',h:`Valorant · ${esc(vMode(x.mode))} · ${esc(x.map||'')} — ${esc(x.agent||'')} ${x.kills}/${x.deaths}/${x.assists}${x.rr_change!=null?` (${x.rr_change>0?'+':''}${x.rr_change} RR)`:''}`,link:'#/valorant/'+x.id,game:'valorant',gameLabel:'Valorant',res:x.result||null,score:x.rounds_won!=null&&x.rounds_lost!=null?`${x.rounds_won}–${x.rounds_lost}`:'',detail:[vMode(x.mode),x.map,x.agent,x.kills!=null?`${x.kills}/${x.deaths}/${x.assists}`:'',x.rr_change!=null?`${x.rr_change>0?'+':''}${x.rr_change} RR`:''].filter(Boolean).join(' · '),timed:/\dT\d/.test(String(x.date||''))}));const Hh=D.vh.mmr_history;for(let i=1;i<Hh.length;i++)if(Hh[i].tier!=Hh[i-1].tier)ev.push({t:new Date(Hh[i].date).getTime(),c:COL.pk,i:'📊',h:`Valorant : rang <b>${esc(vTier(Hh[i].tier))}</b> (avant ${esc(vTier(Hh[i-1].tier))})`,link:'#/valorant'})}
  (D.bc?.replays||[]).filter(r=>r.date&&r.m&&!r.bots).forEach(x=>ev.push({t:new Date(x.date).getTime(),c:'#3b82f6',i:'🚗',h:`Rocket League · ${esc(x.playlist||'')} · ${esc(x.map||'')} — ${x.team_goals}-${x.opp_goals} (${x.goals??0} but${(x.goals||0)>1?'s':''}, ${x.assists??0} passe${(x.assists||0)>1?'s':''}, ${x.saves??0} arrêt${(x.saves||0)>1?'s':''})`,link:'#/rl/'+x.id,game:'rl',gameLabel:'Rocket League',res:x.result||(x.team_goals>x.opp_goals?'win':x.team_goals<x.opp_goals?'loss':x.team_goals!=null?'draw':null),score:x.team_goals!=null&&x.opp_goals!=null?`${x.team_goals}–${x.opp_goals}`:'',detail:[x.playlist,x.map,`${x.goals??0} but${(x.goals||0)>1?'s':''}`,`${x.assists??0} passe${(x.assists||0)>1?'s':''}`,`${x.saves??0} arrêt${(x.saves||0)>1?'s':''}`].filter(Boolean).join(' · '),timed:/\dT\d/.test(String(x.date||''))}));
  ['MP','BR'].forEach(m=>{const a=D.ranks[m]||[];a.forEach((x,i)=>ev.push({t:new Date(x.date).getTime(),c:COL.or,i:'🎖️',h:`COD Mobile ${m=='BR'?'Battle Royale':'Multijoueur'} : rang <b>${esc(x.label)}</b>${i&&a[i-1].label!=x.label?` (avant ${esc(a[i-1].label)})`:''}${x.points!=null?' · '+fnum(x.points)+' pts':''}`,link:'#/cod'}))});
  goals().forEach(x=>{if(x.created)ev.push({t:new Date(x.created).getTime(),c:COL.vi,i:'🎯',h:`Objectif fixé : <b>${esc(goalProg(x).label)}</b>`,link:'#/objectifs'})});
  [[D.vh?[]:D.vOk,'Valorant','#/valorant',x=>S(overview(x),'rank')?.metadata?.tierName],[D.rOk,'Rocket League','#/rl',x=>segs(x).filter(s=>s.type=='playlist').map(s=>S(s,'tier')?.metadata?.tierName).filter(Boolean)[0]]].forEach(([h,n,l,f])=>{
    for(let i=1;i<h.length;i++){const a=f(h[i-1]),b=f(h[i]);if(b&&a!=b)ev.push({t:new Date(h[i].fetched_at).getTime(),c:COL.pk,i:'📊',h:`${n} : rang <b>${esc(b)}</b>${a?' (avant '+esc(a)+')':''}`,link:l})}});
  return ev.filter(e=>e.t&&!isNaN(e.t)).sort((a,b)=>b.t-a.t);
}
const resPill=e=>{const L=matchLetter(e.res);return L?`<span class="vres ${e.res}">${L}</span>`:`<span class="vres">${e.i||'•'}</span>`};
const matchRow=(e,when)=>`<a class="glass ev match" style="--c:${e.c};color:var(--txt)" href="${esc(e.link)}">${resPill(e)}<span class="mb"><span class="mt"><b class="msc">${esc(e.score||'—')}</b><span class="md">${esc(e.detail||'')}</span></span><span class="d">${when}</span></span></a>`;
const plainRow=(e,when)=>`<a class="glass ev" style="--c:${e.c};display:block;color:var(--txt)" href="${esc(e.link)}"><div class="d">${when}</div>${e.i} ${e.h}</a>`;
function sessionHTML(s,when){
  const bits=[s.w?s.w+'V':'',s.l?s.l+'D':'',s.d?s.d+'N':''].filter(Boolean).join(' ');
  const fr=s.items.map(e=>`<span class="vres ${e.res||''}">${matchLetter(e.res)||'·'}</span>`).join('');
  return `<details class="glass sess"><summary><span class="sh"><b>${esc(s.label)}</b><small>${esc(when(s.t))} · ${s.items.length} parties${bits?` · <span class="srec">${esc(bits)}</span>`:''}</small></span><span class="frise" aria-hidden="true">${fr}</span></summary><div class="slist">${s.items.map(e=>matchRow(e,when(e.t))).join('')}</div></details>`}
function tlListHTML(ev,when){
  if(!ev.length)return '<div class="glass empty">Aucune activité pour le moment.</div>';
  return `<div class="tl">${groupActivity(ev).map(g=>g.type=='session'?sessionHTML(g,when):g.e.game&&g.e.res?matchRow(g.e,when(g.e.t)):plainRow(g.e,when(g.e.t))).join('')}</div>`}
const tlHTML=ev=>tlListHTML(ev,t=>`${fdate(t)} · ${ago(t)}`);

/* ========== Valorant (HenrikDev) ========== */
/* t141 : « Ce que j'ai amélioré la semaine dernière » + « Ce que je dois faire pour m'améliorer » (calculs purs dans core.js : valWeekly, valTips) */
const fwd=d=>{const[y,m,j]=d.split('-').map(Number);return fdate0(new Date(Date.UTC(y,m-1,j,12))).replace(/ \d{4}$/,'')}; // « 16 nov. » (jour calendaire Paris)
const vUnitD=u=>u==' %'?' pt':u; // un écart de pourcentage s'exprime en points
const vCell=(v,ref,verdict,d,u)=>{if(ref==null)return '<span class="mut">—</span>';const x=v-ref,cls=verdict=='up'?'up':verdict=='down'?'down':'mut';
  return `<span class="${cls}">${verdict=='up'?'▲':verdict=='down'?'▼':'≈'} ${x>0?'+':''}${fnum(x,d)}${esc(vUnitD(u))}</span> <small class="mut">(${fnum(ref,d)}${esc(u)})</small>`};
const vRankTxt=h=>h?`${esc(vTier(h.tier))} · ${fnum(h.rr)} RR`:'—';
function valWeekHTML(V){const W=valWeekly(V.matches,V.mmr_history,Date.now());
  let h=`<h2 id="vweek">📈 Ce que j'ai amélioré la semaine dernière</h2><p class="mut" style="font-size:.8rem">Semaine du lundi ${fwd(W.from)} au dimanche ${fwd(W.to)} (heure de Paris), parties classées uniquement. Comparée à la semaine d'avant (${fwd(W.pfrom)} – ${fwd(W.pto)}) et à ta moyenne avant cette semaine.</p>`;
  if(!W.ok)return h+`<div class="glass empty" id="vweek-few">${W.n?`Seulement ${W.n} partie${W.n>1?'s':''} classée${W.n>1?'s':''}`:'Aucune partie classée'} la semaine dernière : il en faut au moins ${W.min} pour une comparaison fiable.${W.cur.n?` Semaine en cours : ${W.cur.n} partie${W.cur.n>1?'s':''} classée${W.cur.n>1?'s':''} pour l'instant.`:''}</div>`;
  const ref=W.pok?'la semaine d’avant':'ta moyenne',it=(r,good)=>{const b=W.pok?r.p:r.b,x=r.v-b;return `<li><b>${esc(r.l)}</b> : ${fnum(r.v,r.d)}${esc(r.u)} <span class="${good?'up':'down'}">(${x>0?'+':''}${fnum(x,r.d)}${esc(vUnitD(r.u))} vs ${ref})</span></li>`};
  h+=`<div class="glass pad" id="vweek-sum"><div class="stats">${stat('Parties classées',fnum(W.n),`${fnum(W.s.w)} victoire${W.s.w>1?'s':''} · semaine d'avant : ${W.np}`)}${W.rank&&W.rank.net!=null?stat('Rang',`<span class="${W.rank.net>0?'up':W.rank.net<0?'down':''}">${W.rank.net>0?'+':''}${fnum(W.rank.net)} RR</span>`,`${vRankTxt(W.rank.start)} → ${vRankTxt(W.rank.end)}${W.rank.prevNet!=null?` · semaine d'avant : ${W.rank.prevNet>0?'+':''}${fnum(W.rank.prevNet)} RR`:''}`):W.s.rr!=null?stat('RR',`${W.s.rr>0?'+':''}${fnum(W.s.rr)}`,'somme des parties'):''}${stat('Victoires',fnum(W.s.wr,0)+' %',W.pok?`semaine d'avant : ${fnum(W.p.wr,0)} %`:'')}</div>
   ${W.better.length?`<p style="margin:.6rem 0 .2rem"><b>✅ En progrès</b></p><ul class="vlist">${W.better.map(r=>it(r,true)).join('')}</ul>`:''}
   ${W.worse.length?`<p style="margin:.6rem 0 .2rem"><b>⚠️ En baisse</b></p><ul class="vlist">${W.worse.map(r=>it(r,false)).join('')}</ul>`:''}
   ${!W.better.length&&!W.worse.length?`<p class="mut" style="margin:.6rem 0 0">Pas de changement net par rapport à ${ref} : niveau stable.</p>`:''}</div>
  <div class="glass tbl" id="vweek-tbl"><table><tr><th>Indicateur</th><th>Sem. dernière</th><th>vs sem. d'avant</th><th>vs ta moyenne</th></tr>${W.rows.map(r=>`<tr><td>${esc(r.l)}</td><td><b>${fnum(r.v,r.d)}${esc(r.u)}</b></td><td>${W.pok?vCell(r.v,r.p,r.vp,r.d,r.u):'<span class="mut">trop peu de parties</span>'}</td><td>${vCell(r.v,r.b,r.vb,r.d,r.u)}</td></tr>`).join('')}</table></div>`;
  const ag=[...W.agents.map(a=>({...a,t:'Agent'})),...W.maps.map(a=>({...a,t:'Carte'}))],okA=ag.filter(a=>a.ok),hid=ag.length-okA.length;
  if(okA.length)h+=`<div class="glass tbl" id="vweek-am"><table><tr><th>Agent / carte</th><th>Parties</th><th>Vict.</th><th>ACS vs avant</th></tr>${okA.map(a=>`<tr><td><small class="mut">${a.t}</small> ${esc(a.name)}</td><td>${a.n}</td><td>${fnum(a.wr,0)} % <small class="mut">(${fnum(a.wrb,0)} %)</small></td><td>${vCell(a.acs,a.acsb,a.verdict,0,'')}</td></tr>`).join('')}</table></div>`;
  h+=`<p class="mut" style="font-size:.76rem">▲/▼ = écart net (au-delà d'un petit seuil, sinon ≈). Agents et cartes : seulement avec au moins ${W.min} parties la semaine dernière et avant${hid?` (${hid} autre${hid>1?'s':''} masqué${hid>1?'s':''}, trop peu de parties)`:''}. Valeur entre parenthèses = référence. ${W.cur.n?`Semaine en cours (depuis le ${fwd(W.cur.from)}) : ${W.cur.n} partie${W.cur.n>1?'s':''} classée${W.cur.n>1?'s':''}, ${fnum(W.cur.s.wr,0)} % de victoires, K/D ${fnum(W.cur.s.kd,2)}.`:''} L'API ne fournit pas le KAST, l'économie, l'attaque/défense ni les premières morts : ils ne sont donc pas comparés.</p>`;
  return h}
function valTipsHTML(V,M){const gl=goals().filter(g=>g.type=='val_rank'&&g.target>M.tier_id).sort((a,b)=>a.target-b.target)[0],goal=gl?gl.target:Math.min(27,M.tier_id+1);
  const T=valTips(V.matches,{goalTier:goal});let h=`<h2 id="vtips">🎯 Ce que je dois faire pour m'améliorer</h2>`;
  if(T.few)return h+`<div class="glass empty">Seulement ${T.n} partie${T.n>1?'s':''} classée${T.n>1?'s':''} enregistrée${T.n>1?'s':''} : il en faut au moins ${T.min} pour des conseils fiables.</div>`;
  const gn=T.goal?vTier(T.goal.n):'';
  h+=`<p class="mut" style="font-size:.8rem">D'après tes ${T.n} dernières parties classées${T.main?` (surtout ${esc(T.main)}${T.role?', '+T.role:''})`:''}${gl?`, pour ton objectif ${esc(gn)}`:`, en visant ${esc(gn)}`}. Classés du plus au moins prioritaire.</p>`;
  h+=T.tips.length?`<div class="list" id="vtips-list">${T.tips.map((t,i)=>`<div class="glass pad" style="border-color:var(--warn)"><b>${i+1}. ${esc(t.title)}</b>
    <p style="margin:.35rem 0"><span class="pill warn">Ta stat : ${fnum(t.stat,t.d)}${esc(t.u)}</span>${t.ref!=null?` <span class="pill">Repère : ${fnum(t.ref,t.d)}${esc(t.ru??t.u)}</span>`:''} <span class="pill ok">Objectif : ${t.op||'≥'} ${fnum(t.target,t.d)}${esc(t.ru??t.u)}</span></p>
    ${t.refLab?`<p class="mut" style="font-size:.76rem;margin:0 0 .3rem">Repère : ${esc(t.refLab)}.${t.sub?' '+esc(t.sub)+'.':''}</p>`:t.sub?`<p class="mut" style="font-size:.76rem;margin:0 0 .3rem">${esc(t.sub)}.</p>`:''}
    <p style="margin:.3rem 0">${esc(t.txt)}</p><p class="mut" style="margin:0">🏋️ ${esc(t.drill)}</p></div>`).join('')}</div>`:'<div class="glass empty">Rien de marquant à corriger sur tes dernières parties : continue comme ça. 👍</div>';
  if(T.strong.length)h+=`<div class="list" style="margin-top:.5rem">${T.strong.map(s=>`<div class="glass pad">✅ <b>${esc(s.label)}</b> <span class="mut">(${fnum(s.v,s.d)}${esc(s.u)} · repère ${fnum(s.ref,s.d)}${esc(s.u)})</span></div>`).join('')}</div>`;
  return h+`<p class="mut" style="font-size:.76rem">Repères calculés : moyennes des autres joueurs ${T.refN?`${esc(vTier(T.goal.n.split(' ')[0]))} `:''}de tes propres tableaux des scores (${T.refN?T.refN+' lignes, sans aucun pseudo':'trop peu de joueurs de ce rang : repères de stats non affichés'}) ou tes propres moyennes. Ce sont des joueurs de ton niveau de parties, pas une moyenne officielle. Exercices = avis automatique, à adapter à ton ressenti.</p>`}
const vRes=x=>({win:'✅',loss:'❌',draw:'➖'}[x.result]||'—');
function valPage(){
  const V=D.vh,M=V.mmr,A=V.account,all=V.matches,f=sessionStorage.getItem('valQ')||'Competitive';
  const m=f=='all'?all:all.filter(x=>x.mode==f),g=vAgg(m),H=V.mmr_history,last=all.at(-1);
  const modes=[...new Set(all.map(x=>x.mode))];
  let h=`${valHero(A,M)}${snapBanner('valorant',V.fetched_at)}
  <div class="glass pad" style="display:flex;gap:1rem;align-items:center;margin-top:.7rem">${vIcon(M.tier_id,64)}<div style="flex:1;min-width:0"><div class="mut" style="font-size:.8rem">RANG ACTUEL</div><div style="font-size:1.4rem;font-weight:800">${esc(vTier(M.tier))} · ${fnum(M.rr)} RR</div>${bar(M.rr)}
   <div class="mut" style="font-size:.85rem;margin-top:.3rem">Dernier match : <b class="${M.last_change>0?'up':M.last_change<0?'down':''}">${M.last_change>0?'+':''}${fnum(M.last_change)} RR</b> · Rang max : ${vIcon(M.peak_id,20)} <b>${esc(vTier(M.peak))}</b>${M.peak_season?' ('+esc(M.peak_season.toUpperCase())+')':''}</div></div></div>
  <h2>Statistiques</h2><div class="seg" id="vq">${[['Competitive','Compétition'],['all','Tout'],...modes.filter(x=>x!='Competitive').map(x=>[x,vMode(x)])].map(([k,n])=>`<button class="${k==f?'on':''}" data-q="${esc(k)}">${esc(n)} (${k=='all'?all.length:all.filter(x=>x.mode==k).length})</button>`).join('')}</div>
  <div class="stats">${stat('Parties',fnum(g.n),fnum(g.w)+' victoires')}${stat('Victoires',g.wr!=null?fnum(g.wr,0)+' %':'—')}${stat('K/D',fnum(g.kd,2),`${fnum(g.k)} / ${fnum(g.d)} / ${fnum(g.a)}`)}${stat('KDA',fnum(g.kda,2))}${stat('Headshots',g.hs!=null?fnum(g.hs,1)+' %':'—')}${stat('ADR',fnum(g.adr,0),'dégâts / manche')}${stat('ACS',fnum(g.acs,0),'score / manche')}${g.fk!=null?stat('Premières élim.',fnum(g.fk),'sur '+g.fkn+' parties détaillées'):''}</div>
  <p class="mut" style="font-size:.78rem">Calculé à partir des ${fnum(all.length)} parties récupérées depuis ${fdate(all[0]?.date)} (historique conservé et complété à chaque relevé).</p>
  ${valWeekHTML(V)}${valTipsHTML(V,M)}
  <h2>Évolution du rang</h2><div class="glass chart"><canvas id="v1"></canvas></div>
  ${valTrendHTML()}
  <h2>Saisons</h2><div class="glass tbl"><table><tr><th>Acte</th><th>Parties</th><th>Victoires</th><th>Rang final</th></tr>${M.seasons.slice().reverse().map(s=>`<tr><td>${esc((s.season||'').toUpperCase())}</td><td>${fnum(s.games)}</td><td>${fnum(s.wins)} (${s.games?fnum(100*s.wins/s.games,0):'—'} %)</td><td>${vIcon(s.end_tier_id,20)} ${esc(vTier(s.end_tier))}${s.end_rr!=null?' · '+s.end_rr+' RR':''}</td></tr>`).join('')}</table></div>
  <div class="glass chart"><canvas id="v2"></canvas></div>`;
  const grp=k=>{const o={};m.forEach(x=>(o[x[k]||'?']??=[]).push(x));return Object.entries(o).map(([n,a])=>[n,vAgg(a)]).sort((a,b)=>b[1].n-a[1].n)};
  const tb=(t,k)=>`<h2>${t}</h2><div class="glass tbl"><table><tr><th>${t=='Par agent'?'Agent':'Carte'}</th><th>Parties</th><th>Vict.</th><th>K/D</th><th>HS</th><th>ADR</th><th>ACS</th></tr>${grp(k).map(([n,a])=>`<tr><td>${esc(n)}</td><td>${a.n}</td><td>${a.wr!=null?fnum(a.wr,0)+' %':'—'}</td><td>${fnum(a.kd,2)}</td><td>${a.hs!=null?fnum(a.hs,0)+' %':'—'}</td><td>${fnum(a.adr,0)}</td><td>${fnum(a.acs,0)}</td></tr>`).join('')}</table></div>`;
  h+=tb('Par agent','agent')+tb('Par carte','map');
  h+=`<h2>Parties récentes</h2><p class="mut" style="font-size:.8rem">Touche une partie pour le détail.</p><div class="glass tbl"><table><tr><th>Date</th><th>Mode</th><th>Carte</th><th>Agent</th><th>Rés.</th><th>Score</th><th>K/D/A</th><th>RR</th></tr>${m.slice().reverse().slice(0,40).map(x=>`<tr data-v="${esc(x.id)}" style="cursor:pointer"><td>${fdate(x.date)}${x.pending?' <span class="pill warn" title="Pas encore synchronisée">📲</span>':''}</td><td>${esc(vMode(x.mode))}</td><td>${esc(x.map||'—')}</td><td>${esc(x.agent||'—')}</td><td>${vRes(x)}</td><td>${x.rounds_won??'—'}-${x.rounds_lost??'—'}</td><td>${x.kills??'—'}/${x.deaths??'—'}/${x.assists??'—'}</td><td class="${x.rr_change>0?'up':x.rr_change<0?'down':''}">${x.rr_change!=null?(x.rr_change>0?'+':'')+x.rr_change:''}</td></tr>`).join('')}</table></div>
  <p class="mut" style="font-size:.78rem">Source : ${esc(V.source)} · relevé réel le ${fhm(V.fetched_at)} (heure de Paris) · visé à 18 h et 1 h ; GitHub peut retarder le relevé de quelques heures. ADR/ACS/HS % = calculés.</p>`;
  const nx=[1,3].map(k=>VAL_T.find(t=>t.id==Math.min(27,M.tier_id+k))).filter(Boolean);
  h=h.replace('<h2>Statistiques</h2>',goalsBlock(['val_rank'])+`<div class="seg" style="margin-top:.5rem">${nx.map(t=>`<button data-vg="${t.id}">🎯 ${esc(vTier(t.n))}</button>`).join('')}</div><h2>Statistiques</h2>`);
  app.innerHTML=h;bindValHero();bindGoalDel(valPage);animBars();
  $$('[data-vg]').forEach(b=>b.onclick=()=>{if(addGoal({type:'val_rank',target:+b.dataset.vg,start:(M.tier_id-3)*100+(M.rr||0)}))valPage()});
  $$('#vq button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('valQ',b.dataset.q);valPage()});
  $$('tr[data-v]').forEach(r=>r.onclick=()=>go('#/valorant/'+r.dataset.v));
  app.insertAdjacentHTML('beforeend',`<details class="glass pad" style="margin-top:.7rem"><summary><b>Comment ces chiffres sont calculés</b></summary><p class="mut" style="font-size:.85rem">K/D, HS %, ADR et ACS sont calculés depuis le détail de tes parties HenrikDev (balles tête/corps/jambes, dégâts et rounds). Les RR viennent de l'historique MMR. Touche un point d'un graphique pour voir la date et la valeur exacte.</p></details>`);chart($('#v1'),{type:'line',data:{labels:H.map(x=>fshort(x.date)),datasets:[lineDS('Points de rang (elo)',H.map(x=>x.elo),COL.val)]},options:{plugins:{legend:{display:false},title:{display:true,text:'Elo (100 = 1 palier) — dernières parties classées'},tooltip:{callbacks:{label:c=>`${vTier(H[c.dataIndex].tier)} · ${H[c.dataIndex].rr} RR (${H[c.dataIndex].change>0?'+':''}${H[c.dataIndex].change})`}}}}});
  chart($('#v2'),{type:'bar',data:{labels:M.seasons.map(s=>(s.season||'').toUpperCase()),datasets:[{label:'Victoires %',data:M.seasons.map(s=>s.games?100*s.wins/s.games:null),backgroundColor:COL.val+'99',borderRadius:6}]},options:{scales:{y:{min:0,max:100}},plugins:{legend:{display:false},title:{display:true,text:'Taux de victoire par acte (%)'}}}});
  valTrendBind();
}
function valTrendHTML(){const n=valRanked(D.vh&&D.vh.matches).length;if(n<2)return `<h2>Progression glissante</h2><div class="glass empty">Les courbes (victoires, KDA, tirs à la tête, ACS) apparaîtront à partir de 2 parties classées.</div>`;
  const cur=['wr','kda','hs','acs'].includes(sessionStorage.getItem('valK'))?sessionStorage.getItem('valK'):'wr';
  return `<h2>Progression glissante</h2><p class="mut" style="font-size:.8rem">Chaque point est une partie classée. La courbe est la moyenne des 10 dernières (les parties sans la stat sont ignorées).</p><div class="seg" id="seg-vtr">${[['wr','Victoires'],['kda','KDA'],['hs','Tirs à la tête'],['acs','ACS']].map(([k,l])=>`<button type="button" data-k="${k}" class="${k==cur?'on':''}" aria-pressed="${k==cur}">${l}</button>`).join('')}</div><div class="glass chart"><canvas id="vtr"></canvas></div>`}
function valTrendBind(){const el=$('#vtr');if(!el)return;const list=valRanked(D.vh.matches),specs={wr:{l:'Victoires (100 = victoire)',fn:winMatch},kda:{l:'KDA de la partie',fn:kdaMatch},hs:{l:'Tirs à la tête %',fn:hsMatch},acs:{l:'ACS',fn:acsMatch}};
  const draw=k=>{if(!specs[k])k='wr';sessionStorage.setItem('valK',k);$$('#seg-vtr button').forEach(b=>{const on=b.dataset.k==k;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});if(window.Chart)Chart.getChart(el)?.destroy();
    const ser=trendOf(list,specs[k].fn,10);chart(el,{type:'line',data:{labels:ser.map(p=>fshort(p.date)),datasets:[lineDS(specs[k].l,ser.map(p=>p.v),COL.val,{fill:false,showLine:false,pointRadius:3}),lineDS('Moyenne glissante (10)',ser.map(p=>p.roll),COL.cy)]},options:{plugins:{title:{display:true,text:specs[k].l}}}})};
  $$('#seg-vtr button').forEach(b=>b.onclick=()=>draw(b.dataset.k));draw(sessionStorage.getItem('valK')||'wr')}
function valMatch(id){
  const x=D.vh.matches.find(m=>m.id==id);if(!x){go('#/valorant');return}
  const r=x.rounds,sh=(x.head||0)+(x.body||0)+(x.leg||0);
  let h=`<div class="cover glass solid" style="background:radial-gradient(120% 120% at 0 0,${x.result=='win'?'#22c55e66':x.result=='loss'?'#ff465566':'#94a3b866'},transparent 65%)"><div class="ttl"><h3>${esc(x.map||'Partie')} · ${x.rounds_won??'?'}-${x.rounds_lost??'?'}</h3><span class="pill">${esc(vMode(x.mode))}</span><span class="pill">${{win:'Victoire',loss:'Défaite',draw:'Égalité'}[x.result]||'—'}</span><span class="pill">${fdate(x.date)}</span></div></div>
  <div class="stats">${stat('Agent',esc(x.agent||'—'))}${stat('K / D / A',`${x.kills}/${x.deaths}/${x.assists}`,'K/D '+fnum(x.deaths?x.kills/x.deaths:x.kills,2))}${stat('ACS',r?fnum(x.score/r,0):'—','score '+fnum(x.score))}${stat('ADR',r&&x.dmg!=null?fnum(x.dmg/r,0):'—','dégâts '+fnum(x.dmg))}${stat('Headshots',sh?fnum(100*x.head/sh,1)+' %':'—',`${x.head||0} tête · ${x.body||0} corps · ${x.leg||0} jambes`)}${x.first_kills!=null?stat('Premières élim.',fnum(x.first_kills)):''}${x.rr_change!=null?stat('RR',`<span class="${x.rr_change>0?'up':x.rr_change<0?'down':''}">${x.rr_change>0?'+':''}${x.rr_change}</span>`,x.tier_after?'→ '+vTier(x.tier_after):''):''}${x.length_s?stat('Durée',Math.round(x.length_s/60)+' min'):''}${x.mvp?stat('MVP','🏅','de l\'équipe'):''}</div>`;
  if(x.scoreboard){const tm=[...new Set(x.scoreboard.map(p=>p.team))].sort((a,b)=>(b==x.team)-(a==x.team));
    h+=tm.map(t=>`<h2>${t==x.team?'Ton équipe':'Adversaires'}</h2><div class="glass tbl"><table><tr><th>Joueur</th><th>Agent</th><th>Rang</th><th>ACS</th><th>K/D/A</th><th>HS</th></tr>${(()=>{let n=0;return x.scoreboard.filter(p=>p.team==t).map(p=>{const s=p.hs+p.bs+p.ls;return `<tr${p.me?' style="background:rgba(255,70,85,.15);font-weight:700"':''}><td>${valPName(p,t==x.team,p.me?0:++n)}</td><td>${esc(p.agent)}</td><td>${esc(vTier(p.tier))}</td><td>${r?fnum(p.score/r,0):'—'}</td><td>${p.k}/${p.d}/${p.a}</td><td>${s?fnum(100*p.hs/s,0)+' %':'—'}</td></tr>`}).join('')})()}</table></div>`).join('')}
  else h+=`<p class="mut" style="font-size:.85rem;margin-top:1rem">Tableau des scores complet disponible uniquement pour les parties récentes (relevées après leur fin).</p>`;
  app.innerHTML=h+`<a class="btn ghost" style="margin-top:1rem" href="#/valorant">‹ Retour Valorant</a>`;
}


/* ========== Rocket League (données manuelles) ========== */
const rlIcon=t=>['🟤','⚪','🟡','🔷','💎','🟣','🔴','🌟'][Math.min(7,Math.floor(t/3))]||'🚗';
const rlNext=pl=>Math.min(RL_T.length-1,pl.tier+1);


/* ========== RL : analyse des replays ========== */
const BCM={shooting_pct:['Précision de tir','%'],avg_boost:['Boost moyen',''],pct_zero_boost:['Temps à 0 boost','%'],pct_full_boost:['Temps à 100 boost','%'],pct_supersonic:['Temps supersonique','%'],pct_slow:['Temps lent','%'],pct_behind_ball:['Derrière la balle','%'],pct_def_third:['Tiers défensif','%'],pct_off_third:['Tiers offensif','%'],pct_most_forward:['Joueur le plus avancé','%'],pct_most_back:['Dernier défenseur','%'],pct_closest_ball:['Plus près de la balle','%'],bpm:['Boost ramassé / min',''],overfill_pct:['Boost gaspillé','%'],pct_high_air:['Temps haut dans les airs','%'],demos:['Démolitions',''],clears:['Dégagements',''],aerial_hits:['Touches aériennes','']};
const bcv=(k,v)=>v==null?'—':fnum(v,BCM[k]?.[1]=='%'?1:0)+(BCM[k]?.[1]||'');
/* conseils d'un replay : dans le replay (fichier d'origine) ou dans ballchasing_analysis.json (chargé à la demande) */
const bcA=x=>x&&(x.analysis||RAW.bca?.a?.[x.id])||null;
const bcReps=()=>(D.bc?.replays||[]).filter(r=>r.m&&!r.bots);
function bcWeekly(){const W=(D.bc?.weekly||[]).at(-1);if(!W)return '';const f=W.focus;
  return `<h2>Bilan de la semaine</h2><div class="glass pad"><div class="stats">${stat('Parties',W.matches,'semaine du '+fdate(W.start))}${stat('Victoires',fnum(100*W.wins/W.matches,0)+' %',W.wins+' / '+W.matches)}${stat('Précision',bcv('shooting_pct',W.avg.shooting_pct))}${stat('Boost moyen',bcv('avg_boost',W.avg.avg_boost))}${stat('Supersonique',bcv('pct_supersonic',W.avg.pct_supersonic))}${stat('Derrière la balle',bcv('pct_behind_ball',W.avg.pct_behind_ball))}</div>
   ${f?`<div class="glass pad" style="margin-top:.6rem;border-color:var(--cy)"><b>🎯 Focus de la semaine : ${esc(f.label)}</b><p style="margin:.3rem 0">${esc(f.txt)}</p><p class="mut" style="margin:0">🏋️ ${esc(f.drill)}</p></div>`:''}</div>`}
function bcProgress(){const R=bcReps();if(R.length<2)return R.length?`<h2>Progression</h2><p class="mut" style="font-size:.85rem">Les courbes de progression apparaîtront à partir de 2 replays analysés.</p>`:'';
  const ks=['shooting_pct','avg_boost','pct_zero_boost','pct_supersonic','pct_behind_ball','pct_def_third','pct_most_forward','bpm','goals','saves','shots','demos'],cur=sessionStorage.getItem('bcK')||'shooting_pct';
  const lab=k=>k=='wr'?'Victoires':(BCM[k]||BC_EXTRA[k]||[''])[0];
  return `<h2>Progression</h2><div class="seg" id="bck">${ks.map(k=>`<button class="${k==cur?'on':''}" data-k="${k}">${esc(lab(k))}</button>`).join('')}<button class="${cur=='wr'?'on':''}" data-k="wr">Victoires</button></div><div class="glass chart"><canvas id="bc1"></canvas></div>
  ${(D.bc.weekly||[]).length>1?`<div class="glass tbl"><table><tr><th>Semaine</th><th>Parties</th><th>Vict.</th><th>Précision</th><th>Boost</th><th>Supersonique</th><th>Derrière balle</th><th>Arrêts/m</th></tr>${D.bc.weekly.slice().reverse().map(w=>`<tr><td>${esc(w.week)}</td><td>${w.matches}</td><td>${fnum(100*w.wins/w.matches,0)} %</td><td>${bcv('shooting_pct',w.avg.shooting_pct)}</td><td>${bcv('avg_boost',w.avg.avg_boost)}</td><td>${bcv('pct_supersonic',w.avg.pct_supersonic)}</td><td>${bcv('pct_behind_ball',w.avg.pct_behind_ball)}</td><td>${fnum(w.saves,1)}</td></tr>`).join('')}</table></div>`:''}`}
const BC_EXTRA={goals:['Buts',''],saves:['Arrêts',''],shots:['Tirs',''],demos:['Démolitions','']};
function bcPoint(r,k){if(k=='wr')return r.result=='win'?100:r.result?0:null;if(k=='goals')return num(r.goals);if(k=='saves')return num(r.saves);if(k=='shots')return num(r.shots);if(k=='demos')return num(r.m&&r.m.demos);return num(r.m&&r.m[k])}
function bcProgressChart(){const c=$("#bc1");if(!c)return;if(window.Chart)Chart.getChart(c)?.destroy();const R=bcReps(),k=sessionStorage.getItem('bcK')||'shooting_pct';
  const v=R.map(r=>bcPoint(r,k)),roll=v.map((_,i)=>{const a=v.slice(Math.max(0,i-4),i+1).filter(x=>x!=null);return a.length?a.reduce((s,x)=>s+x,0)/a.length:null});
  const title=k=='wr'?'Taux de victoire':(BCM[k]||BC_EXTRA[k]||['Progression'])[0];
  chart(c,{type:'line',data:{labels:R.map(r=>fshort(r.date)),datasets:[lineDS(k=='wr'?'Résultat (100 = victoire)':title,v,COL.rlA,{fill:false,showLine:false,pointRadius:5}),lineDS('Moyenne glissante (5)',roll,COL.cy)]},options:{plugins:{title:{display:true,text:title+' par replay'}}}});
  $$('#bck button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('bcK',b.dataset.k);$$('#bck button').forEach(x=>x.classList.toggle('on',x==b));bcProgressChart()})}
function rlReplay(id){const x=(D.bc?.replays||[]).find(r=>r.id==id);if(!x){go('#/rl');return}const m=x.m||{},A=bcA(x)||{weaknesses:[],strengths:[]};
  const grp=(t,ks)=>`<h2>${t}</h2><div class="stats">${ks.filter(k=>m[k]!=null).map(k=>stat(BCM[k][0],bcv(k,m[k]))).join('')}</div>`;
  app.innerHTML=`<div class="cover glass solid" style="background:radial-gradient(120% 120% at 0 0,${x.result=='win'?'#22c55e66':'#ff465566'},transparent 65%)"><div class="ttl"><h3>${esc(x.map||'Replay')} · ${x.team_goals}-${x.opp_goals}</h3><span class="pill">${esc(x.playlist)}</span><span class="pill">${x.result=='win'?'Victoire':'Défaite'}</span><span class="pill">${fdate(x.date)}</span></div></div>
  <div class="stats">${stat('Buts',x.goals)}${stat('Passes',x.assists)}${stat('Arrêts',x.saves)}${stat('Tirs',x.shots,'précision '+bcv('shooting_pct',m.shooting_pct))}${stat('Score',x.score,x.mvp?'🏅 MVP':'')}${stat('Démolitions',m.demos??'—','subies : '+(m.demos_taken??'—'))}</div>
  <h2>Points forts</h2>${A.strengths.length?`<div class="list">${A.strengths.map(s=>`<div class="glass pad">✅ <b>${esc(s.txt)}</b> <span class="mut">(${esc(s.label)} : ${bcv(s.k,s.value)})</span></div>`).join('')}</div>`:'<p class="mut">—</p>'}
  <h2>À travailler</h2>${A.weaknesses.length?`<div class="list">${A.weaknesses.map(w=>`<div class="glass pad" style="border-color:var(--warn)">⚠️ <b>${esc(w.label)} : ${bcv(w.k,w.value)}</b> <span class="mut">(repère Or : ${w.bench[0]!=null?'≥ '+w.bench[0]:''}${w.bench[0]!=null&&w.bench[1]!=null?' et ':''}${w.bench[1]!=null?'≤ '+w.bench[1]:''})</span><p style="margin:.3rem 0">${esc(w.txt)}</p><p class="mut" style="margin:0">🏋️ ${esc(w.drill)}</p></div>`).join('')}</div>`:'<p class="mut">Rien de marquant : bon match !</p>'}
  ${grp('Boost',['avg_boost','bpm','pct_zero_boost','pct_full_boost','overfill_pct'])}${grp('Placement',['pct_behind_ball','pct_def_third','pct_off_third','pct_most_back','pct_most_forward','pct_closest_ball'])}${grp('Mouvement',['pct_supersonic','pct_slow','pct_high_air','aerial_hits','clears'])}
  <p class="mut" style="font-size:.78rem">${esc(D.bc.bench_note||'')} Conseils générés automatiquement (avis). Données : ${x.src=='local'?'analyse locale du replay (ton PC)':'ballchasing.com'}.</p>
  <div id="rlldet"><p class="mut" style="font-size:.85rem">⏳ Chargement de l'analyse locale…</p></div>
  ${x.src=='local'?'':`<a class="btn ghost" href="https://ballchasing.com/replay/${esc(x.id)}" target="_blank" rel="noopener">Voir sur ballchasing ›</a> `}<a class="btn ghost" href="#/rl">‹ Retour</a>`;rllDetail(x)}
function bcHTML(){const B=D.bc;
  if(!B)return '';
  if(!B.replays_count)return `<h2>Replays ballchasing.com</h2><div class="glass wait"><div class="ico">🎬</div><h3>En attente de replays</h3><p class="mut">Ta clé ballchasing.com est connectée ✅ (vérifiée le ${fdate(B.fetched_at)}), mais aucun replay de 443Blood n'a encore été envoyé. Dès les premiers envois, tes stats détaillées par playlist (buts, tirs, arrêts, passes, boost, victoires) apparaîtront ici, relevées 2 fois par jour.</p>
   <div style="text-align:left;font-size:.85rem;margin-top:.6rem"><b>Activer l'envoi automatique (PC, une seule fois) :</b><ol style="margin:.3rem 0 0 1.1rem;padding:0"><li>Installe BakkesMod (bakkesplugins.com) et lance-le avant Rocket League.</li><li>Dans le jeu, touche F2 › Plugins › Plugin Manager › active « AutoReplayUploader » (ou installe « Ballchasing.com auto upload »).</li><li>Dans ses réglages, coche Ballchasing.com et colle ta clé API (ballchasing.com › Upload › API key).</li><li>Choisis « Ranked + Casual », joue une partie : le replay est envoyé automatiquement.</li></ol></div></div>`;
  const P=B.playlists,R=B.replays.slice().reverse().slice(0,15);
  return `<h2>Replays ballchasing.com</h2><p class="mut" style="font-size:.8rem">${fnum(B.replays_count)} replays analysés · relevé le ${fdate(B.fetched_at)} · ratios calculés.</p>
  <div class="glass tbl"><table><tr><th>Playlist</th><th>Parties</th><th>Vict.</th><th>Buts</th><th>Tirs</th><th>Préc.</th><th>Passes</th><th>Arrêts</th><th>Score moy.</th><th>Boost moy.</th><th>Rang</th></tr>${Object.entries(P).map(([k,a])=>`<tr><td>${esc(k)}</td><td>${a.matches}</td><td>${fnum(a.win_rate,0)} %</td><td>${a.goals}</td><td>${a.shots}</td><td>${a.shot_pct!=null?fnum(a.shot_pct,0)+' %':'—'}</td><td>${a.assists}</td><td>${a.saves}</td><td>${fnum(a.score_avg,0)}</td><td>${fnum(a.boost_avg,0)}</td><td>${esc(a.rank||'—')}</td></tr>`).join('')}</table></div>
  ${bcWeekly()}${bcProgress()}
  <h2>Derniers replays</h2><p class="mut" style="font-size:.8rem">Touche un replay pour son analyse et des conseils.</p><div class="glass tbl"><table><tr><th>Date</th><th>Playlist</th><th>Carte</th><th>Rés.</th><th>B/P/A/T</th><th>Score</th><th></th></tr>${R.map(x=>`<tr data-bc="${esc(x.id)}" style="cursor:pointer"><td>${fdate(x.date)}</td><td>${esc(x.playlist||'—')}</td><td>${esc(x.map||'—')}</td><td>${x.result=='win'?'✅':'❌'} ${x.team_goals}-${x.opp_goals}</td><td>${x.goals}/${x.assists}/${x.saves}/${x.shots}</td><td>${x.score}${x.mvp?' 🏅':''}</td><td>${x.lid?'🔬 ':''}›</td></tr>`).join('')}</table></div>`}
/* ========== RL : analyse locale (replays analysés sur le PC par rl-analyzer ; dossier rl_local/) ========== */
const RLL_MIN='2026-10-01',RLL_EXCL=['7db888fc-1480-4a66-a78c-788b60e97856'];
const rllT=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const rllP=(v,d=1)=>v==null?'—':fnum(v,d)+' %';
const RLL_M={avg_boost:['Boost moyen','',0],bpm:['Boost ramassé / min','',0],pct_zero_boost:['Temps à 0 boost','%',1],pct_full_boost:['Temps à 100 boost','%',1],overfill_pct:['Boost gaspillé','%',1],big_pads:['Gros boosts pris','',1],small_pads:['Petits boosts pris','',1],stolen:['Boost volé','',0],stolen_big:['Gros boosts volés','',1],
 avg_speed:['Vitesse moyenne','uu/s',0],pct_supersonic:['Temps supersonique','%',1],pct_slow:['Temps lent','%',1],pct_boost_speed:['Temps vitesse boost','%',1],pct_ground:['Temps au sol','%',1],pct_low_air:['Temps en l’air (bas)','%',1],pct_high_air:['Temps haut dans les airs','%',1],powerslides:['Dérapages','',0],dodges:['Sauts / flips','',0],
 pct_behind_ball:['Derrière la balle','%',1],pct_def_third:['Tiers défensif','%',1],pct_neu_third:['Tiers milieu','%',1],pct_off_third:['Tiers offensif','%',1],role1:['1er homme','%',1],role2:['2e homme','%',1],role3:['3e homme','%',1],double_commits:['Doubles engagements','',1],double_commit_s:['Durée des doubles engagements','s',1],pct_closest_ball:['Plus près de la balle','%',1],pct_most_back:['Dernier défenseur','%',1],pct_most_forward:['Joueur le plus avancé','%',1],dist_ball:['Distance moyenne à la balle','uu',0],dist_mates:['Distance aux coéquipiers','uu',0],
 shooting_pct:['Précision de tir','%',1],shot_speed_avg:['Vitesse moyenne des tirs','uu/s',0],shot_speed_max:['Tir le plus fort','uu/s',0],shots:['Tirs','',1],goals:['Buts','',2],saves:['Arrêts','',1],centers:['Centres','',1],clears:['Dégagements','',1],
 touches:['Touches de balle','',0],touches_pm:['Touches / min','',1],touch_speed:['Vitesse de frappe moyenne','uu/s',0],touch_def_pct:['Touches dans ton camp','%',1],touch_power_max:['Frappe max','uu/s',0],poss_me_pct:['Possession (toi)','%',1],poss_team_pct:['Possession (équipe)','%',1],ball_opp_half_pct:['Balle dans le camp adverse','%',1],
 aerials:['Aériens','',1],aerial_hits:['Touches aériennes','',1],aerial_goal:['Buts aériens','',2],aerial_h_avg:['Hauteur moyenne des aériens','uu',0],epic_saves:['Arrêts décisifs','',1],demos:['Démolitions','',1],demos_taken:['Démolitions subies','',1],first_touches:['Premiers contacts','',1]};
const RLL_G={tirs:['shooting_pct','shot_speed_avg','shot_speed_max','shots','goals','saves','centers','clears'],air:['aerials','aerial_hits','aerial_goal','aerial_h_avg','dodges','epic_saves'],touch:['touches_pm','touch_speed','touch_def_pct','touch_power_max','poss_me_pct','poss_team_pct','ball_opp_half_pct','demos','demos_taken'],
 boost:['avg_boost','bpm','pct_zero_boost','pct_full_boost','overfill_pct','big_pads','small_pads','stolen','stolen_big'],speed:['avg_speed','pct_supersonic','pct_slow','pct_boost_speed','pct_ground','pct_low_air','pct_high_air','powerslides'],
 pos:['pct_behind_ball','pct_def_third','pct_neu_third','pct_off_third','role1','role2','role3','double_commits','double_commit_s','pct_closest_ball','pct_most_back','pct_most_forward','dist_ball','dist_mates']};
const rllV=(k,v)=>v==null?'—':fnum(v,RLL_M[k][2])+(RLL_M[k][1]?(RLL_M[k][1]=='%'?' %':' '+RLL_M[k][1]):'');
const RLL_FIRST={moi:'Toi',equipe:'Équipier',adverse:'Adversaire',aucun:'Personne'};
const RLL_COL={but:'#4ade80',arret:'#fbbf24',cadre:'#22d3ee',hors:'#fb7185'},RLL_OL={but:'But',arret:'Arrêté',cadre:'Cadré',hors:'Hors cadre'};
const rllSel=()=>{const L=D.rll||[],p=sessionStorage.getItem('rllP')||'all',w=sessionStorage.getItem('rllW')||'all';let a=p=='all'?L:L.filter(r=>r.team_size==+p);if(w!='all')a=a.slice(-(+w));return a};
const rllZone=yi=>yi<7?'tiers défensif':yi<13?'milieu de terrain':'tiers offensif';
/* terrain 160×200 (haut = but adverse), repère équipe ; tirets = limites des tiers */
const rllX=x=>(x+4096)/8192*160,rllY=y=>(5120-y)/10240*200;
function rllPitch(id,inner){return `<svg class="rll-pitch" id="${id}" viewBox="-6 -8 172 216" role="img" aria-label="Terrain vu de dessus, but adverse en haut"><rect x="0" y="0" width="160" height="200" rx="3" class="rp-bg"/>${inner}
 <g class="rp-l"><line x1="0" y1="100" x2="160" y2="100"/><circle cx="80" cy="100" r="14" fill="none"/><line x1="0" y1="66.7" x2="160" y2="66.7" class="rp-th"/><line x1="0" y1="133.3" x2="160" y2="133.3" class="rp-th"/><rect x="62" y="-6" width="36" height="6" class="rp-goal"/><rect x="62" y="200" width="36" height="6" class="rp-goal me"/></g>
 <rect class="rp-hi" width="10" height="10" style="display:none"/><g class="rp-pt"></g></svg>`}
/* lissage léger (noyau 1-2-1 dans les 2 sens) pour l'affichage uniquement ; l'échelle de couleur est plafonnée au 97e centile (les cases de coup d'envoi, où la voiture reste longtemps, écraseraient tout le reste) */
function rllSmooth(c){const o=c.slice(),W=16,H=20,k=[1,2,1];for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,w=0;for(let d=-1;d<=1;d++){const xx=x+d;if(xx<0||xx>=W)continue;s+=c[y*W+xx]*k[d+1];w+=k[d+1]}o[y*W+x]=s/w}
  const p=o.slice();for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,w=0;for(let d=-1;d<=1;d++){const yy=y+d;if(yy<0||yy>=H)continue;s+=o[yy*W+x]*k[d+1];w+=k[d+1]}p[y*W+x]=s/w}return p}
function rllHeatSvg(id,h){const sm=rllSmooth(h.cells),nz=sm.filter(v=>v>0).sort((a,b)=>a-b),mx=Math.max(1e-9,nz[Math.floor(nz.length*.97)]||nz.at(-1)||1);let r='';for(let yi=0;yi<20;yi++)for(let xi=0;xi<16;xi++){const v=sm[yi*16+xi];if(v>mx*.01)r+=`<rect x="${xi*10}" y="${(19-yi)*10}" width="10.2" height="10.2" fill="var(--cy)" opacity="${(.04+.92*Math.pow(Math.min(1,v/mx),.7)).toFixed(2)}"/>`}return rllPitch(id,`<g class="rp-heat">${r}</g>`)}
/* lecture au doigt / souris sur une carte de chaleur : zone, part du temps, secondes par match */
function rllBindHeat(id,h){const s=$('#'+id);if(!s)return;const rd=s.parentNode.querySelector('.rll-read'),hi=s.querySelector('.rp-hi');
  const f=e=>{const r=s.getBoundingClientRect(),vx=-6+(e.clientX-r.left)/r.width*172,vy=-8+(e.clientY-r.top)/r.height*216,xi=Math.floor(vx/10),yr=Math.floor(vy/10);if(xi<0||xi>15||yr<0||yr>19)return;
    const yi=19-yr,v=h.cells[yi*16+xi]||0,sec=v/10/Math.max(1,h.n);hi.setAttribute('x',xi*10);hi.setAttribute('y',yr*10);hi.style.display='';
    rd.innerHTML=`<span class="cri"><b>${rllZone(yi)}</b></span><span class="cri">${fnum(h.total?100*v/h.total:0,1)} % du temps</span><span class="cri">${fnum(sec,1)} s${h.n>1?' / replay':''}</span>`};
  s.addEventListener('pointermove',f);s.addEventListener('pointerdown',f);s.addEventListener('pointerleave',()=>{hi.style.display='none'})}
/* carte de points (tirs, touches) avec lecture du point le plus proche */
function rllBindDots(id,pts,txt){const s=$('#'+id);if(!s)return;const g=s.querySelector('.rp-pt'),rd=s.parentNode.querySelector('.rll-read');
  g.innerHTML=pts.map((p,i)=>`<circle data-i="${i}" cx="${rllX(p.x).toFixed(1)}" cy="${rllY(p.y).toFixed(1)}" r="${p.r||2.4}" fill="${p.c}" fill-opacity=".85" stroke="#000" stroke-opacity=".5" stroke-width=".4"/>`).join('');
  const f=e=>{const r=s.getBoundingClientRect(),vx=-6+(e.clientX-r.left)/r.width*172,vy=-8+(e.clientY-r.top)/r.height*216;let b=-1,bd=1e9;pts.forEach((p,i)=>{const d=Math.hypot(rllX(p.x)-vx,rllY(p.y)-vy);if(d<bd){bd=d;b=i}});if(b<0||bd>14)return;
    g.querySelectorAll('circle').forEach((c,i)=>{c.setAttribute('stroke',i==b?'#fff':'#000');c.setAttribute('stroke-width',i==b?1.2:.4);c.setAttribute('stroke-opacity',i==b?1:.5)});rd.innerHTML=txt(pts[b]);const c=g.children[b];if(c)g.appendChild(c)};
  s.addEventListener('pointermove',f);s.addEventListener('pointerdown',f)}
const rllLegend=a=>`<div class="rll-leg">${a.map(([c,n])=>`<span><i style="background:${safeCol(c)}"></i>${esc(n)}</span>`).join('')}</div>`;
const rllMapBox=(svg,hint,leg='')=>`<div class="glass pad rll-map">${svg}<div class="chart-read rll-read"><span class="mut">${hint}</span></div>${leg}</div>`;
/* graphique par replay d'une métrique choisie (barres/points + moyenne glissante), curseur glissant comme les autres graphiques */
function rllMetricChart(group,cid){const keys=RLL_G[group],sk='rllM'+group,k=keys.includes(sessionStorage.getItem(sk))?sessionStorage.getItem(sk):keys[0],A=rllSel(),v=A.map(r=>num(r.s[k])),el=$('#'+cid);if(!el)return;
  if(window.Chart)Chart.getChart(el)?.destroy();
  chart(el,{type:'line',data:{labels:A.map(r=>fshort(r.date)),datasets:[lineDS(RLL_M[k][0],v,COL.rlA,{fill:false,showLine:false,pointRadius:A.length>40?3:5}),lineDS('Moyenne glissante (5)',rllRoll(v,5),COL.cy)]},options:{scales:{x:{ticks:{maxTicksLimit:7,maxRotation:0}}},plugins:{title:{display:true,text:RLL_M[k][0]+' par replay'},tooltip:{callbacks:{label:c=>` ${c.dataset.label} : ${rllV(k,c.parsed.y)}`}}}}});
  $$('#seg-'+cid+' button').forEach(b=>{b.onclick=()=>{sessionStorage.setItem(sk,b.dataset.k);$$('#seg-'+cid+' button').forEach(x=>x.classList.toggle('on',x==b));rllMetricChart(group,cid)}})}
const rllSeg=(group,cid)=>{const keys=RLL_G[group],cur=keys.includes(sessionStorage.getItem('rllM'+group))?sessionStorage.getItem('rllM'+group):keys[0];return `<div class="seg" id="seg-${cid}">${keys.map(k=>`<button class="${k==cur?'on':''}" data-k="${k}">${esc(RLL_M[k][0])}</button>`).join('')}</div><div class="glass chart"><canvas id="${cid}"></canvas></div>`};
const rllCards=(A,keys)=>`<div class="stats">${keys.map(k=>stat(RLL_M[k][0],rllV(k,avg(A.map(r=>r.s),k)),'moyenne par replay')).join('')}</div>`;
const rllCoachHTML=(c,title,sub)=>`<h2>${title}</h2><p class="mut" style="font-size:.8rem">${sub}</p>${c.weak.length?`<div class="list">${c.weak.map(w=>`<div class="glass pad" style="border-color:var(--warn)">⚠️ <b>${esc(w.label)} : ${w.value!=null?fnum(w.value,w.unit==' s'?2:w.unit==' %'||w.unit==' uu/s'?0:1)+esc(w.unit||''):''}</b>${w.bench?` <span class="mut">(repère : ${w.bench[0]!=null?'≥ '+w.bench[0]:''}${w.bench[1]!=null?'≤ '+w.bench[1]:''}${esc(w.unit||'')})</span>`:w.ref!=null?` <span class="mut">(avant : ${fnum(w.ref,0)}${esc(w.unit||'')})</span>`:''}<p style="margin:.3rem 0">${esc(w.txt)}</p><p class="mut" style="margin:0">🏋️ ${esc(w.drill)}</p></div>`).join('')}</div>`:'<p class="mut">Rien de marquant à corriger sur cette période. 👍</p>'}
 ${c.strong.length?`<div class="list" style="margin-top:.5rem">${c.strong.map(s=>`<div class="glass pad">✅ <b>${esc(s.label)}</b> <span class="mut">(${fnum(s.value,s.unit==' s'?2:s.unit==' %'||s.unit==' uu/s'?0:1)}${esc(s.unit||'')} · meilleur que le repère)</span></div>`).join('')}</div>`:''}`;
const RLL_KRT=(o,l)=>`<tr><td>${esc(l)}</td><td>${o.n}</td><td>${o.rate!=null?fnum(o.rate,0)+' %':'—'}</td><td>${o.n?fnum(100*o.first.moi/o.n,0)+' %':'—'}</td><td>${o.teamFirst!=null?fnum(o.teamFirst,0)+' %':'—'}</td><td>${o.reactAvg!=null?fnum(o.reactAvg,2)+' s':'—'}</td></tr>`;
const rllKickTable=k=>`<div class="glass tbl"><table><tr><th>Coup d'envoi</th><th>Nb</th><th>Gagnés</th><th>1er contact : toi</th><th>Ton équipe</th><th>Réaction</th></tr>${RLL_KRT(k,'Tous')}${['centre','decale','diagonale'].filter(s=>k.bySpawn[s]).map(s=>RLL_KRT(k.bySpawn[s],RLL_GT[s])).join('')}${['prend','suit'].filter(s=>k.byRole[s]).map(s=>RLL_KRT(k.byRole[s],s=='prend'?'Tu y vas':'Tu suis')).join('')}</table></div><p class="mut" style="font-size:.78rem">« Gagné » = ton équipe prend l'avantage sur la balle après le coup d'envoi (ou marque) ; réaction = temps pour atteindre 500 uu/s.</p>`;
const rllAfterTable=(af)=>{const row=(l,k,f,u)=>`<tr><td>${l}</td>${['conceded','scored'].map(s=>`<td>${af[s].n?`${f(af[s].before[k])} → <b>${f(af[s].after[k])}</b>`:'—'}</td>`).join('')}</tr>`,fm=(d,u='')=>v=>v==null?'—':fnum(v,d)+u;
  return `<div class="glass tbl"><table><tr><th>30 s avant → 30 s après</th><th>But encaissé (${af.conceded.n})</th><th>But marqué (${af.scored.n})</th></tr>${row('Vitesse moyenne','speed',fm(0,' uu/s'))}${row('Supersonique','sup',fm(1,' %'))}${row('Boost moyen','boost',fm(0))}${row('Derrière la balle','behind',fm(0,' %'))}${row('Dans ton camp','def',fm(0,' %'))}${row('Touches / min','touches_min',fm(1))}
  <tr><td>But suivant</td>${['conceded','scored'].map(s=>{const n=af[s].next,t=n.me+n.opp;return `<td>${t?`pour toi ${fnum(100*n.me/t,0)} % · contre ${fnum(100*n.opp/t,0)} %`:'—'}</td>`}).join('')}</tr></table></div>`};
/* Fusionne les détails (deep.json) dans les entrées légères. D.rllDeep : true = détails présents, false = en cours de chargement, 'fail' = indisponibles */
function rllMerge(){const dp=RAW.rlld&&RAW.rlld.deep,L=D.rll||[];if(dp)for(const r of L){const d=dp[r.id];if(d)Object.assign(r,d)}
  D.rllDeep=!!(dp||!L.length||L.some(r=>r.d_heat))}
let rllDK=0;
function rllDeepKick(){if(D.rllDeep!==false||rllDK||!(D.rll||[]).length)return;rllDK=1;
  // gros fichier (détails) demandé après Chart.js, pour ne pas ralentir l'affichage des graphiques sur mobile
  (window.Chart?Promise.resolve():loadChart().catch(()=>{})).then(()=>fetchKeys(['rlld'])).then(()=>{rllDK=0;if(FULL.has('rlld'))rllMerge();else D.rllDeep='fail';
    // top 15 n°8 : à l'arrivée des détails, seule la section « Replays analysés » est reconstruite (pas toute la page ni ses autres graphiques)
    if(/^#\/rl\/?$/.test(location.hash)&&D.rlm&&!$('form')){const y=scrollY,sec=$('#rllsec');
      if(sec){charts=charts.filter(ch=>{if(sec.contains(ch.canvas)){try{ch.destroy()}catch(e){}return false}return true});if(chartIO)sec.querySelectorAll('canvas').forEach(c=>chartIO.unobserve(c));sec.innerHTML=rllHTML();rllBind()}
      else{charts.forEach(ch=>{try{ch.destroy()}catch(e){}});charts=[];rlManual()}
      scrollTo(0,y)}})}
function rllHTML(){
  const L=D.rll;if(!L||!L.length)return `<h2>🔬 Replays analysés</h2><div class="glass wait"><div class="ico">🔬</div><h3>En attente des premiers replays analysés</h3><p class="mut">À la fin d'un match, choisis <b>« Sauvegarder le replay »</b> dans Rocket League : l'outil de ton PC l'analyse (sur ton ordinateur) puis envoie seulement tes statistiques ici, en quelques minutes. Cartes de chaleur, coups d'envoi, tirs, boost, rotations… apparaîtront sur cette page. Installation : <a href="https://github.com/Blood63/gaming-tracker/blob/main/tools/rl-uploader/README.md" target="_blank" rel="noopener">guide README</a>.</p></div>`;
  const dp=D.rllDeep===true,sk=c=>`<div class="glass rll-sk sk-${c}${D.rllDeep=='fail'?' fail':''}" role="status"><span class="mut">${D.rllDeep=='fail'?'Détails indisponibles pour le moment (réseau ?). Recharge la page pour réessayer.':'Chargement des détails…'}</span></div>`,
  dstat=(l,v,sub)=>stat(l,dp?v:'…',dp?sub:'chargement');
  const A=rllSel(),p=sessionStorage.getItem('rllP')||'all',w=sessionStorage.getItem('rllW')||'all',cnt=n=>L.filter(r=>n=='all'||r.team_size==+n).length;
  const wins=A.filter(r=>r.result=='win').length,k=rllKick(A),sh=rllShots(A),g=rllGoals(A),hh=rllHeat(A),hz=rllHeatZones(hh),pe=rllPeriods(A),af=rllAfter(A),last=A.slice(-20),co=rllCoach(last);
  const play=rllTot(A,'play_s')/60,tot=(key)=>rllTot(A,key);
  let h=`<h2>🔬 Replays analysés</h2><p class="mut" style="font-size:.82rem">Calculée sur ton PC à partir de tes fichiers .replay (aucun site tiers) · ${fnum(L.length)} replays depuis le ${fdate(L[0].date)}. Seules tes statistiques sont publiées.</p>
  <div class="seg" id="rllp">${[['all','Toutes'],['1','1v1'],['2','2v2'],['3','3v3']].filter(([x])=>x=='all'||cnt(x)).map(([x,n])=>`<button class="${x==p?'on':''}" data-p="${x}">${n} (${cnt(x)})</button>`).join('')}</div>
  <div class="seg" id="rllw">${[['all','Tout'],['50','50 derniers'],['20','20 derniers'],['10','10 derniers']].map(([x,n])=>`<button class="${x==w?'on':''}" data-w="${x}">${n}</button>`).join('')}</div>`;
  if(!A.length)return h+'<p class="mut">Aucun replay pour ce filtre.</p>';
  h+=`<div class="stats">${stat('Replays',fnum(A.length),fnum(wins)+' victoires ('+fnum(100*wins/A.length,0)+' %)')}${dstat('Coups d\'envoi gagnés',k.rate!=null?fnum(k.rate,0)+' %':'—',fnum(k.n)+' coups d\'envoi')}${dstat('Réaction',k.reactAvg!=null?fnum(k.reactAvg,2)+' s':'—','au coup d\'envoi')}${dstat('Tirs cadrés',sh.onPct!=null?fnum(sh.onPct,0)+' %':'—',fnum(sh.n)+' tirs · '+fnum(sh.goals)+' buts')}${dstat('Vitesse des tirs',sh.avgSpeed!=null?fnum(sh.avgSpeed,0):'—','uu/s en moyenne · max '+fnum(sh.maxSpeed,0))}${dstat('Buts aériens',fnum(g.me.air),'sur '+fnum(g.me.n)+' buts')}${stat('Supersonique',rllP(rllSv(A,'pct_supersonic')),'vitesse moy. '+fnum(rllSv(A,'avg_speed'),0))}${stat('Boost moyen',fnum(rllSv(A,'avg_boost'),0),'0 boost : '+rllP(rllSv(A,'pct_zero_boost')))}${stat('Derrière la balle',rllP(rllSv(A,'pct_behind_ball'),0),'doubles engagements : '+fnum(play?tot('double_commits')/play:null,2)+' / min')}</div>`;
  h+=dp?rllCoachHTML(co,'🧠 Conseils d\'après tes replays analysés','Basés sur tes '+last.length+' derniers replays du filtre (repères indicatifs, avis automatique).'):`<h2>🧠 Conseils d'après tes replays analysés</h2>${sk('coach')}`;
  h+=`<h2>🔥 Cartes de chaleur</h2><div class="seg" id="rllh">${[['heat','🚗 Ma voiture'],['heat_ball','⚽ La balle']].map(([x,n],i)=>`<button class="${(sessionStorage.getItem('rllH')||'heat')==x?'on':''}" data-h="${x}">${n}</button>`).join('')}</div><div id="rllheat">${dp?'':sk('heat')}</div>`;
  h+=`<h2>🏁 Coups d'envoi</h2>${dp?`${rllKickTable(k)}<div class="glass chart"><canvas id="rllk1"></canvas></div>`:sk('kick')}`;
  h+=`<h2>🎯 Tirs et buts</h2>${dp?`<div class="two">${rllMapBox(rllPitch('rllshots',''),'👆 Touche ou glisse sur un tir pour le détail.',rllLegend(Object.keys(RLL_COL).map(x=>[RLL_COL[x],RLL_OL[x]])))}<div class="glass pad"><div class="kv"><span>Tirs</span><span>${fnum(sh.n)} (${fnum(sh.n/A.length,1)} / replay)</span><span>Cadrés</span><span>${rllP(sh.onPct,0)}</span><span>Buts / tirs</span><span>${rllP(sh.goalPct,0)}</span><span>Arrêtés</span><span>${fnum(sh.saved)}</span><span>Hors cadre</span><span>${fnum(sh.off)}</span><span>Aériens</span><span>${fnum(sh.air)}</span><span>Vitesse moy. / max</span><span>${fnum(sh.avgSpeed,0)} / ${fnum(sh.maxSpeed,0)} uu/s</span><span>Buts marqués (toi)</span><span>${g.me.n}${g.me.speed!=null?' · '+fnum(g.me.speed,0)+' uu/s':''}</span><span>Buts de l'équipe</span><span>${g.team.n}</span><span>Buts encaissés</span><span>${g.opp.n}${g.opp.speed!=null?' · '+fnum(g.opp.speed,0)+' uu/s':''}</span></div></div></div>
  <div class="glass chart"><canvas id="rllg1"></canvas></div>`:sk('shots')}${rllSeg('tirs','rllc-tirs')}`;
  h+=`<h2>🚀 Aériens et touches</h2>${rllCards(A,['aerials','aerial_hits','aerial_h_avg','touches_pm','touch_speed','touch_def_pct','poss_me_pct','demos','demos_taken'])}${rllSeg('air','rllc-air')}${rllSeg('touch','rllc-touch')}`;
  h+=`<h2>⚡ Boost</h2>${rllCards(A,['avg_boost','bpm','pct_zero_boost','pct_full_boost','overfill_pct','big_pads','small_pads','stolen'])}${rllSeg('boost','rllc-boost')}`;
  h+=`<h2>💨 Vitesse</h2>${rllCards(A,['avg_speed','pct_supersonic','pct_slow','pct_boost_speed','pct_ground','pct_low_air','pct_high_air','powerslides'])}${rllSeg('speed','rllc-speed')}`;
  h+=`<h2>🔄 Placement et rotations</h2>${rllCards(A,['role1','role2','role3','pct_behind_ball','double_commits','pct_closest_ball','pct_most_back','pct_most_forward'])}<div class="stats" style="margin-top:.6rem">${stat('Dans ton camp',rllP(hz&&hz.def,0),'tiers défensif (carte de chaleur)')}${stat('Milieu',rllP(hz&&hz.neu,0),'')}${stat('Camp adverse',rllP(hz&&hz.off,0),'tiers offensif')}</div>${rllSeg('pos','rllc-pos')}`;
  h+=`<h2>⏱️ Évolution dans le match</h2>${!dp?sk('pe'):pe.length>=2?`<div class="seg" id="rllpe">${[['sup','Supersonique %'],['boost','Boost moyen'],['behind','Derrière la balle %'],['speed','Vitesse moy.'],['def','Dans ton camp %'],['ball_opp','Balle camp adverse %']].map(([x,n])=>`<button class="${(sessionStorage.getItem('rllPe')||'sup')==x?'on':''}" data-k="${x}">${n}</button>`).join('')}</div><div class="glass chart"><canvas id="rllpe1"></canvas></div>
  <div class="glass tbl"><table><tr><th>Minute</th><th>Replays</th><th>Buts pour</th><th>Buts contre</th><th>Tirs</th><th>Arrêts</th><th>Touches</th></tr>${pe.map(x=>`<tr><td>${x.n}</td><td>${x.cnt}</td><td>${fnum(x.gf,2)}</td><td>${fnum(x.ga,2)}</td><td>${fnum(x.shots,2)}</td><td>${fnum(x.saves,2)}</td><td>${fnum(x.touches,1)}</td></tr>`).join('')}</table></div><p class="mut" style="font-size:.78rem">Moyennes par minute de jeu (les minutes jouées dans moins de 3 replays sont masquées).</p>`:'<p class="mut">Pas assez de replays pour cette vue.</p>'}
  <h2>💥 Après un but</h2>${dp?`${rllAfterTable(af)}<p class="mut" style="font-size:.78rem">Comparaison de ton jeu dans les 30 secondes avant puis après chaque but, et qui marque le but suivant.</p>`:sk('after')}`;
  h+=`<details class="glass pad" style="margin-top:.7rem"><summary><b>Comment ces chiffres sont calculés</b></summary><p class="mut" style="font-size:.85rem">Chaque replay est lu sur ton PC (image par image, 30 par seconde) par un analyseur maison. Terrain en repère « équipe » : ton but est en bas, le but adverse en haut. Supersonique ≥ 2200 uu/s, lent &lt; 1410 uu/s ; tiers de terrain à ±1707 uu. Buts, passes, arrêts, tirs, dégagements, centres… sont identiques à ballchasing sur les replays comparés ; boost, rôles et distances peuvent différer de quelques points (voir <a href="https://github.com/Blood63/gaming-tracker/blob/main/tools/rl-analyzer/VALIDATION.md" target="_blank" rel="noopener">VALIDATION.md</a>). Le replay d'avril 2026 (débutant) et tout ce qui précède octobre 2026 sont exclus.</p></details>`;
  return h}
function rllBind(){
  const A=rllSel();if(!A.length){bindRllFilters();return}
  bindRllFilters();
  const hk=sessionStorage.getItem('rllH')||'heat',drawHeat=()=>{const hk=sessionStorage.getItem('rllH')||'heat',hm=rllHeat(A,hk=='heat'?'d_heat':'d_heat_ball'),hz=rllHeatZones(hm),box=$('#rllheat');if(!box||D.rllDeep!==true)return;
    box.innerHTML=`<div class="two"><div class="glass pad rll-map">${rllHeatSvg('rllhm',hm)}<div class="chart-read rll-read"><span class="mut">👆 Touche ou glisse sur la carte pour lire une zone.</span></div></div><div class="glass pad"><div class="kv"><span>Tiers défensif</span><span>${rllP(hz&&hz.def,0)}</span><span>Milieu</span><span>${rllP(hz&&hz.neu,0)}</span><span>Tiers offensif</span><span>${rllP(hz&&hz.off,0)}</span><span>Ton camp (moitié)</span><span>${rllP(hz&&hz.defH,0)}</span><span>Camp adverse (moitié)</span><span>${rllP(hz&&hz.offH,0)}</span></div><p class="mut" style="font-size:.8rem;margin-top:.5rem">${hk=='heat'?'Temps passé par ta voiture à chaque endroit (en marche, hors coup d\'envoi figé).':'Temps passé par la balle à chaque endroit.'} Ton but est en bas, le but adverse en haut ; les tirets marquent les tiers.</p></div></div>`;rllBindHeat('rllhm',hm)};
  drawHeat();$$('#rllh button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('rllH',b.dataset.h);$$('#rllh button').forEach(x=>x.classList.toggle('on',x==b));drawHeat()});
  const sh=rllShots(A),pts=sh.pts.map(s=>({x:s[0],y:s[1],sp:s[2],on:s[3],air:s[4],o:s[5],c:RLL_COL[s[5]]||'#aaa'}));
  rllBindDots('rllshots',pts,p=>`<span class="cri"><i style="background:${safeCol(p.c)}"></i><b>${esc(RLL_OL[p.o]||p.o)}</b></span><span class="cri">${p.sp?fnum(p.sp,0)+' uu/s':'vitesse ?'}</span><span class="cri">${p.air?'aérien':'au sol'}</span>`);
  const k=rllKick(A),ks=rllKickSeries(A);if($('#rllk1'))chart($('#rllk1'),{type:'line',data:{labels:A.map(r=>fshort(r.date)),datasets:[lineDS('Coups d\'envoi gagnés (%)',ks,COL.rlA,{fill:false,showLine:false,pointRadius:A.length>40?3:5}),lineDS('Moyenne glissante (5)',rllRoll(ks,5),COL.cy)]},options:{scales:{y:{min:0,max:100},x:{ticks:{maxTicksLimit:7,maxRotation:0}}},plugins:{title:{display:true,text:'Coups d\'envoi gagnés par replay (%)'}}}});
  const g=rllGoals(A),tk=[...new Set([...Object.keys(g.me.types),...Object.keys(g.opp.types)])];
  if($('#rllg1'))chart($('#rllg1'),{type:'bar',data:{labels:tk.map(t=>RLL_GOAL[t]||t),datasets:[{label:'Marqués par toi',data:tk.map(t=>g.me.types[t]||0),backgroundColor:COL.gr+'cc',borderRadius:6},{label:'Marqués par l\'équipe',data:tk.map(t=>g.team.types[t]||0),backgroundColor:COL.cy+'99',borderRadius:6},{label:'Encaissés',data:tk.map(t=>g.opp.types[t]||0),backgroundColor:COL.bad+'cc',borderRadius:6}]},options:{plugins:{title:{display:true,text:'Types de buts'}}}});
  for(const[gr,id]of[['tirs','rllc-tirs'],['air','rllc-air'],['touch','rllc-touch'],['boost','rllc-boost'],['speed','rllc-speed'],['pos','rllc-pos']])rllMetricChart(gr,id);
  const pe=rllPeriods(A),drawPe=()=>{const k=sessionStorage.getItem('rllPe')||'sup',el=$('#rllpe1');if(!el)return;if(window.Chart)Chart.getChart(el)?.destroy();const u={sup:' %',boost:'',behind:' %',speed:' uu/s',def:' %',ball_opp:' %'}[k];
    chart(el,{type:'bar',data:{labels:pe.map(x=>'Min '+x.n),datasets:[{label:{sup:'Supersonique',boost:'Boost moyen',behind:'Derrière la balle',speed:'Vitesse moyenne',def:'Dans ton camp',ball_opp:'Balle camp adverse'}[k],data:pe.map(x=>x[k]),backgroundColor:COL.rlA+'bb',borderRadius:6}]},options:{plugins:{legend:{display:false},title:{display:true,text:'Par minute de jeu'},tooltip:{callbacks:{label:c=>` ${c.dataset.label} : ${fnum(c.parsed.y,k=='speed'?0:1)}${u}`}}}}})};
  if(pe.length>=2){drawPe();$$('#rllpe button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('rllPe',b.dataset.k);$$('#rllpe button').forEach(x=>x.classList.toggle('on',x==b));drawPe()})}}
function bindRllFilters(){$$('#rllp button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('rllP',b.dataset.p);rlManual()});$$('#rllw button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('rllW',b.dataset.w);rlManual()})}
/* ---- détail d'un replay (chargé à la demande : rl_local/<id>.json, ~25 Ko) ---- */
const RLL_OUTL={gagne:'Balle gagnée',perdu:'Balle perdue',neutre:'Neutre',but_pour:'But pour toi',but_contre:'But contre',inconnu:'—'};
async function rllDetail(x){const box=$('#rlldet');if(!box)return;
  if(!x.lid){box.innerHTML='<p class="mut" style="font-size:.85rem">Ce replay n\'a pas encore d\'analyse locale (il vient seulement de ballchasing). Les nouveaux replays sont analysés par l\'outil du PC.</p>';return}
  const f=await get('rl_local/'+encodeURIComponent(x.lid)+'.json');if(!box.isConnected)return;
  if(!f||!f.d){box.innerHTML='<p class="mut" style="font-size:.85rem">Analyse locale indisponible pour le moment (hors connexion ou fichier absent).</p>';return}
  const d=f.d,s=f.s||{},ent=(D.rll||[]).find(r=>r.id==x.lid)||null;let h='';
  const kk=rllKick([{d_kick:(d.kickoffs||[]).map(k=>[k.spawn,k.role,k.first,k.out,k.react,k.flip])}]);
  h+=`<h2>🔬 Analyse locale détaillée</h2><p class="mut" style="font-size:.8rem">Calculée sur ton PC à partir du fichier replay (moteur maison). Terrain : ton but en bas, le but adverse en haut.</p>`;
  if(f.goals_unseen>0)h+=`<div class="glass pad" id="rllpartial" style="border-color:var(--warn);margin:.6rem 0" role="note"><b>ℹ️ Enregistrement partiel</b><p class="mut" style="font-size:.85rem;margin:.3rem 0 0">Ce replay a commencé après ${f.goals_unseen} but${f.goals_unseen>1?'s':''} (score déjà de ${f.team_goals}-${f.opp_goals}) : leur détail (minute, type, coups d'envoi) n'existe pas dans le fichier. Les stats du match restent exactes.</p></div>`;
  if(ent)h+=rllCoachHTML(rllCoach([{...ent,...rllDeepOf(d)}]),'🧠 Conseils sur ce replay','Repères indicatifs (avis automatique, un seul match = peu de données).');
  h+=`<h2>Évolution pendant le match</h2><div class="glass chart"><canvas id="rlld1"></canvas></div><div class="glass chart"><canvas id="rlld2"></canvas></div>`;
  h+=`<h2>🔥 Cartes de chaleur</h2><div class="seg" id="rlldh">${[['heat','🚗 Ma voiture'],['heat_ball','⚽ La balle']].map(([k,n])=>`<button class="${k=='heat'?'on':''}" data-h="${k}">${n}</button>`).join('')}</div><div id="rlldheat"></div>`;
  h+=`<h2>🏁 Coups d'envoi (${(d.kickoffs||[]).length})</h2>${(d.kickoffs||[]).length?`<div class="glass tbl"><table><tr><th>Temps</th><th>Apparition</th><th>Rôle</th><th>Réaction</th><th>Flip</th><th>1er contact</th><th>Issue</th></tr>${d.kickoffs.map(k=>`<tr><td>${rllT(k.t)}</td><td>${esc(RLL_GT[k.spawn]||k.spawn||'—')}</td><td>${k.role=='prend'?'Tu y vas':'Tu suis'}</td><td>${k.react!=null?fnum(k.react,2)+' s':'—'}</td><td>${k.flip?'✅':'—'}</td><td>${esc(RLL_FIRST[k.first]||'—')}${k.first_t!=null?' ('+fnum(k.first_t,1)+' s)':''}</td><td>${esc(RLL_OUTL[k.out]||'—')}</td></tr>`).join('')}</table></div>`:'<p class="mut">Aucun coup d\'envoi détecté.</p>'}`;
  h+=`<h2>🎯 Tirs et buts</h2><div class="two">${rllMapBox(rllPitch('rlldshots',''),'👆 Touche ou glisse sur un point pour le détail.',rllLegend([...Object.keys(RLL_COL).map(k=>[RLL_COL[k],'Tir : '+RLL_OL[k]]),['#fff','Arrêt (toi)'],['#e879f9','Aérien']]))}<div class="glass pad"><div class="kv"><span>Tirs</span><span>${fnum(s.shots)} (${fnum(s.shots_on)} cadrés)</span><span>Vitesse moy. / max</span><span>${fnum(s.shot_speed_avg,0)} / ${fnum(s.shot_speed_max,0)} uu/s</span><span>Buts</span><span>${fnum(s.goals)}</span><span>Passes décisives</span><span>${fnum(s.assists)}</span><span>Arrêts</span><span>${fnum(s.saves)}${s.epic_saves?' · décisifs : '+s.epic_saves:''}</span><span>Centres</span><span>${fnum(s.centers)}</span><span>Dégagements</span><span>${fnum(s.clears)}</span><span>Tirs subis (équipe)</span><span>${fnum(s.shots_against)}</span></div></div></div>`;
  h+=`<div class="glass tbl"><table><tr><th>Temps</th><th>But</th><th>Auteur</th><th>Type</th><th>Vitesse</th><th>Distance</th><th>Note</th></tr>${(d.goals||[]).length?d.goals.map(g=>`<tr><td>${rllT(g.t)}</td><td>${g.for?'✅ Pour':'❌ Contre'}</td><td>${g.by=='moi'?'Toi':g.by=='equipier'?'Équipier':'Adversaire'}</td><td>${esc(RLL_GOAL[g.type]||g.type||'—')}${g.air?' ✈️':''}</td><td>${g.speed!=null?fnum(g.speed,0)+' uu/s':'—'}</td><td>${g.dist!=null?fnum(g.dist/100,1)+' m':'—'}</td><td>${g.assist_me?'passe de toi':''}${!g.for&&g.last_def?' tu étais dernier défenseur':''}</td></tr>`).join(''):'<tr><td colspan="7">Aucun but.</td></tr>'}</table></div>`;
  h+=`<h2>🚀 Aériens et touches</h2><div class="stats">${stat('Aériens',fnum(s.aerials),'hauteur moy. '+fnum(s.aerial_h_avg,0)+' uu · max '+fnum(s.aerial_h_max,0))}${stat('Touches',fnum(s.touches),fnum(s.touches_pm,1)+' / min')}${stat('Frappe moyenne',fnum(s.touch_speed,0),'uu/s · max '+fnum(s.touch_power_max,0))}${stat('Touches dans ton camp',rllP(s.touch_def_pct,0))}${stat('Possession',rllP(s.poss_me_pct,0),'équipe : '+rllP(s.poss_team_pct,0))}${stat('Démolitions',fnum(s.demos),'subies : '+fnum(s.demos_taken))}</div>
  ${rllMapBox(rllPitch('rlldtouch',''),'👆 Touche ou glisse sur une touche de balle.',rllLegend([['#22d3ee','Touche au sol'],['#e879f9','Touche en l\'air (&gt; 250 uu)'],['#4ade80','Aérien menant à un but']]))}`;
  h+=`<h2>⚡ Boost, vitesse et placement</h2><div class="stats">${['avg_boost','bpm','pct_zero_boost','pct_full_boost','overfill_pct','big_pads','small_pads','stolen','avg_speed','pct_supersonic','pct_slow','pct_boost_speed','pct_ground','pct_low_air','pct_high_air','powerslides','role1','role2','role3','pct_behind_ball','double_commits','pct_closest_ball','pct_most_back','pct_most_forward','dist_ball'].filter(k=>s[k]!=null).map(k=>stat(RLL_M[k][0],rllV(k,s[k]))).join('')}</div>`;
  const ts=d.team_stats;if(ts)h+=`<h2>🤝 Équipe contre adversaires</h2><div class="glass tbl"><table><tr><th></th><th>Ton équipe</th><th>Adversaires</th></tr><tr><td>Buts</td><td>${ts.goals}</td><td>${ts.goals_opp}</td></tr><tr><td>Tirs</td><td>${ts.shots}</td><td>${ts.shots_opp}</td></tr><tr><td>Touches</td><td>${ts.touches}</td><td>${ts.touches_opp}</td></tr><tr><td>Score total</td><td>${ts.score}</td><td>${ts.score_opp}</td></tr><tr><td>Possession</td><td>${rllP(ts.poss,0)}</td><td>${rllP(100-ts.poss,0)}</td></tr><tr><td>Boosts ramassés (équipe)</td><td>${ts.boost_pickups}</td><td>—</td></tr></table></div>`;
  if((d.periods||[]).length)h+=`<h2>⏱️ Minute par minute</h2><div class="glass tbl"><table><tr><th>Min</th><th>Vitesse</th><th>Supers.</th><th>Boost</th><th>Derrière balle</th><th>Buts</th><th>Tirs</th><th>Arrêts</th><th>Touches</th></tr>${d.periods.map(p=>`<tr><td>${p.n}</td><td>${fnum(p.speed,0)}</td><td>${fnum(p.sup,0)} %</td><td>${fnum(p.boost,0)}</td><td>${fnum(p.behind,0)} %</td><td>${p.gf}-${p.ga}</td><td>${p.shots}</td><td>${p.saves}</td><td>${p.touches}</td></tr>`).join('')}</table></div>`;
  if((d.after_goal||[]).length){const af=rllAfter([{d_after_goal:d.after_goal}]);h+=`<h2>💥 Après chaque but</h2>${rllAfterTable(af)}`}
  box.innerHTML=h;
  /* graphiques temporels : curseur glissant (comme les autres) */
  const tl=d.tl||{},T=(tl.t||[]).map(rllT),gs=(d.goals||[]),near=t=>{let b=0,bd=1e9;(tl.t||[]).forEach((v,i)=>{const e=Math.abs(v-t);if(e<bd){bd=e;b=i}});return b};
  const mark=(sel,y)=>{const a=(tl.t||[]).map(()=>null);gs.filter(sel).forEach(g=>{a[near(g.t)]=y});return a};
  if(T.length>3){
    chart($('#rlld1'),{type:'line',data:{labels:T,datasets:[lineDS('Vitesse (uu/s)',tl.speed,COL.cy,{fill:false,pointRadius:0,tension:.2,yAxisID:'y'}),lineDS('Boost',tl.boost,COL.warn,{fill:false,pointRadius:0,tension:.2,yAxisID:'y1'}),lineDS('But pour',mark(g=>g.for,2300),COL.gr,{fill:false,showLine:false,pointRadius:7,pointStyle:'triangle',yAxisID:'y'}),lineDS('But contre',mark(g=>!g.for,2300),COL.bad,{fill:false,showLine:false,pointRadius:7,pointStyle:'rectRot',yAxisID:'y'})]},options:{scales:{x:{ticks:{maxTicksLimit:8,maxRotation:0}},y:{min:0,suggestedMax:2400,title:{display:true,text:'uu/s'}},y1:{position:'right',min:0,max:100,grid:{drawOnChartArea:false},title:{display:true,text:'Boost'}}},plugins:{title:{display:true,text:'Vitesse et boost au fil du match'},tooltip:{callbacks:{label:c=>c.parsed.y==null?'':c.dataset.label.startsWith('But')?` ${c.dataset.label} (${gs.filter(g=>g.for==(c.dataset.label=='But pour'?1:0)).map(g=>rllT(g.t)).join(', ')})`:` ${c.dataset.label} : ${fnum(c.parsed.y,0)}`}}}}});
    chart($('#rlld2'),{type:'line',data:{labels:T,datasets:[lineDS('Ta position (m)',(tl.y||[]).map(v=>v/10),COL.rlA,{fill:false,pointRadius:0,tension:.2}),lineDS('Position de la balle (m)',(tl.by||[]).map(v=>v/10),COL.pk,{fill:false,pointRadius:0,tension:.2}),lineDS('Distance à la balle (m)',(tl.dball||[]).map(v=>v/10),COL.or,{fill:false,pointRadius:0,tension:.2,borderDash:[5,4]})]},options:{scales:{x:{ticks:{maxTicksLimit:8,maxRotation:0}},y:{title:{display:true,text:'mètres (0 = milieu, + = vers le but adverse)'}}},plugins:{title:{display:true,text:'Placement : toi, la balle et la distance entre vous'}}}})}
  else{$('#rlld1')?.closest('.chart')?.remove();$('#rlld2')?.closest('.chart')?.remove()}
  const dh=()=>{const k=$('#rlldh .on')?.dataset.h||'heat',hm=rllHeat([{d_heat:d.heat,d_heat_ball:d.heat_ball}],k=='heat'?'d_heat':'d_heat_ball'),hz=rllHeatZones(hm),bx=$('#rlldheat');
    bx.innerHTML=`<div class="two"><div class="glass pad rll-map">${rllHeatSvg('rlldhm',hm)}<div class="chart-read rll-read"><span class="mut">👆 Touche ou glisse sur la carte pour lire une zone.</span></div></div><div class="glass pad"><div class="kv"><span>Tiers défensif</span><span>${rllP(hz&&hz.def,0)}</span><span>Milieu</span><span>${rllP(hz&&hz.neu,0)}</span><span>Tiers offensif</span><span>${rllP(hz&&hz.off,0)}</span><span>Ton camp (moitié)</span><span>${rllP(hz&&hz.defH,0)}</span></div></div></div>`;rllBindHeat('rlldhm',hm)};
  dh();$$('#rlldh button').forEach(b=>b.onclick=()=>{$$('#rlldh button').forEach(x=>x.classList.toggle('on',x==b));dh()});
  const sp=[...(d.shots||[]).map(t=>({x:t.x,y:t.y,c:RLL_COL[t.o]||'#aaa',r:t.air?3.2:2.4,txt:`<span class="cri"><i style="background:${safeCol(RLL_COL[t.o]||'#aaa')}"></i><b>Tir : ${esc(RLL_OL[t.o]||t.o)}</b></span><span class="cri">${rllT(t.t)}</span><span class="cri">${t.sp?fnum(t.sp,0)+' uu/s':''}</span><span class="cri">${t.air?'aérien':'au sol'}</span><span class="cri">${t.d!=null?fnum(t.d/100,0)+' m du but':''}</span>`})),
    ...(d.saves||[]).map(t=>({x:t.x,y:t.y,c:'#fff',r:2.4,txt:`<span class="cri"><b>Arrêt</b></span><span class="cri">${rllT(t.t)}</span><span class="cri">${t.sp?fnum(t.sp,0)+' uu/s':''}</span>`}))];
  rllBindDots('rlldshots',sp,p=>p.txt);
  const aeg=new Set((d.aerials||[]).filter(a=>a.goal).map(a=>a.t)),tp=(d.touches||[]).map(t=>({x:t[1],y:t[2],c:aeg.has(t[0])?'#4ade80':t[3]>250?'#e879f9':'#22d3ee',r:1.8,t}));
  rllBindDots('rlldtouch',tp,p=>`<span class="cri"><b>Touche ${rllT(p.t[0])}</b></span><span class="cri">hauteur ${fnum(p.t[3],0)} uu</span><span class="cri">balle : ${fnum(p.t[4],0)} uu/s${p.t[5]>=0?' (+':' ('}${fnum(p.t[5],0)})</span>`)}
/* ---- Rangs RL saisis à la main : locaux d'abord (gt-rl-ranks), puis synchronisés (rocket_league.json › rank_log) comme les rangs COD ---- */
const RRK='gt-rl-ranks',rlRankKey=r=>Math.floor(new Date(r.date).getTime()/6e4)+'|'+r.playlist+'|'+r.tier+'|'+(r.div||1)+'|'+(r.mmr??'');
const rlRankPend=()=>{const have=new Set(((RAW.rlm&&RAW.rlm.rank_log)||[]).map(rlRankKey)),a=LS.get(RRK,[]).filter(r=>r&&r.date&&r.playlist&&Number.isInteger(r.tier)&&!have.has(rlRankKey(r)));if(LS.get(RRK,[]).length!=a.length)LS.set(RRK,a);return a};
function rlOverlay(R){if(!R)return null;const pend=rlRankPend();if(!pend.length)return R;const P=R.playlists.map(p=>({...p}));
  for(const r of pend.slice().sort((a,b)=>new Date(a.date)-new Date(b.date))){const p=P.find(x=>x.id==r.playlist);if(!p||new Date(r.date)<new Date(p.rank_at||0))continue;
    const old=p.rank_at||R.updated;p.tier=r.tier;p.tier_name=RL_T[r.tier];p.div=r.tier>=RL_T.length-1?1:(r.div||1);p.rank_at=r.date;p.pending=1;
    if(r.mmr!=null){p.mmr=r.mmr;delete p.mmr_at;if(r.mmr>(p.best_mmr||0))p.best_mmr=r.mmr}else if(!p.mmr_at)p.mmr_at=old}
  return{...R,playlists:P}}
const rlRankAt=(p,R)=>Date.parse(p.rank_at||R.updated)||0;
function rlRankForm(){const R=D.rlm,P=R.playlists,now=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16);
  app.innerHTML=`<h2>Mettre à jour mes rangs</h2><p class="mut" style="font-size:.88rem">Les rangs actuels sont déjà remplis : change seulement ce qui a changé (lis-les dans Rocket League ou sur tracker.gg). Enregistré tout de suite sur cet appareil, puis synchronisé vers GitHub (comme les objectifs et le COD). Le MMR est facultatif.</p>
  <form class="glass form" id="rrf" style="display:grid;gap:.9rem">
   ${P.map(p=>`<fieldset style="border:0;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:.5rem;align-items:end" data-p="${esc(p.id)}"><legend style="font-weight:700;margin-bottom:.35rem">${rlIcon(p.tier)} ${esc(p.name)} <small class="mut" style="font-weight:400">· actuel : ${esc(rlLbl(p.tier,p.div))}${p.mmr!=null?' · '+fnum(p.mmr)+' MMR':''} · saisi ${ago(rlRankAt(p,R))}</small></legend>
    <label>Rang<select name="t-${esc(p.id)}">${RL_T.map((n,i)=>`<option value="${i}"${i==p.tier?' selected':''}>${n}</option>`).join('')}</select></label>
    <label class="dvw">Division<select name="d-${esc(p.id)}">${RL_DIV.map((n,i)=>`<option value="${i+1}"${i+1==p.div?' selected':''}>${n}</option>`).join('')}</select></label>
    <label>MMR (optionnel)<input name="m-${esc(p.id)}" type="text" inputmode="numeric" value="${p.mmr!=null?p.mmr:''}"></label></fieldset>`).join('')}
   <label>Date et heure du relevé<input name="date" type="datetime-local" value="${now}" required></label>
   <div id="rrprev" class="mut" style="font-size:.85rem" role="status"></div>
   <button class="btn full" type="submit" id="rrsave">💾 Enregistrer les changements</button>
   <button class="btn full ghost" type="button" id="rrsame">✅ Mes rangs n'ont pas changé (confirmer aujourd'hui)</button></form>`;
  const f=$('#rrf'),chg=()=>P.map(p=>{const t=+f['t-'+p.id].value,d=t>=RL_T.length-1?1:+f['d-'+p.id].value,mv=f['m-'+p.id].value.replace(/\D/g,''),m=mv===''?null:parseInt(mv,10);
      return{p,t,d,m,rank:t!=p.tier||d!=(p.div||1),mmr:m!=null&&m!=p.mmr}}).filter(x=>x.rank||x.mmr);
  const upd=()=>{P.forEach(p=>{const t=+f['t-'+p.id].value;f.querySelector(`[data-p="${p.id}"] .dvw`).style.display=t>=RL_T.length-1?'none':''});const c=chg();
    $('#rrprev').textContent=c.length?'Changements : '+c.map(x=>`${x.p.id} → ${rlLbl(x.t,x.d)}${x.mmr?' · '+x.m+' MMR':''}`).join(' · '):'Aucun changement pour l’instant.';$('#rrsave').disabled=!c.length};
  f.onchange=upd;f.oninput=upd;upd();
  const save=(list)=>{const date=parisISO(f.date.value);if(!date)return toast('⚠️ Date invalide');if(new Date(date)>Date.now()+864e5)return toast('⚠️ Date dans le futur');
    const a=LS.get(RRK,[]);list.forEach(r=>a.push({...r,date}));if(!LS.set(RRK,a))return toast('⚠️ Enregistrement local impossible (navigation privée ?)');
    D.rlm=rlOverlay(RAW.rlm&&RAW.rlm.playlists?RAW.rlm:null);toast('✅ Rangs enregistrés — pense à « Synchroniser »');go('#/rl')};
  f.onsubmit=e=>{e.preventDefault();const c=chg();if(!c.length)return toast('Rien à enregistrer');save(c.map(x=>({playlist:x.p.id,tier:x.t,div:x.d,mmr:x.mmr?x.m:null})))};
  $('#rrsame').onclick=()=>save(P.map(p=>({playlist:p.id,tier:p.tier,div:p.div||1,mmr:null})))}
function rlManual(){
  const R=D.rlm,P=R.playlists,H=R.mmr_history,pf=R.performance||{};
  let h=`${rlGarage()}<div class="cover glass solid" style="background:radial-gradient(120% 120% at 0 0,color-mix(in srgb,var(--rl) 40%,transparent),transparent 65%)"><div class="ttl"><h3>Profil</h3><span class="pill">${esc(R.player)} · ${esc(R.platform)}</span><span class="pill">${esc(R.season)}</span>${R.reward_level?`<span class="pill">Récompenses : ${esc(R.reward_level)}</span>`:''}</div></div>
  ${rlLastHTML()}
  ${(()=>{const t=Math.max(...P.map(p=>rlRankAt(p,R))),d=Math.floor((Date.now()-t)/864e5);return `<div class="glass pad rlrk${d>=7?' old':''}" style="display:flex;flex-wrap:wrap;gap:.5rem .8rem;align-items:center;justify-content:space-between;margin-top:.5rem"><span style="font-size:.88rem">📸 Rangs saisis à la main (captures tracker.gg) · <b>dernière saisie ${ago(t)}</b> <span class="mut">(${fdate(t)})</span>${d>=7?'<br><small class="warn">Plus de 7 jours : tes rangs ont peut-être changé depuis.</small>':''}</span><a class="btn" id="rrup" href="#/rl/rang">✏️ Mettre à jour mes rangs</a></div>${syncAll()}`})()}
  <p class="mut" style="font-size:.8rem;margin-top:.5rem">Les stats détaillées viennent des replays analysés (ci-dessous) et de ballchasing.com.</p>
  <h2>Rangs classés</h2><div class="list">${P.map(p=>`<div class="glass row" style="align-items:center"><span class="ic" style="font-size:1.8rem;width:44px;text-align:center">${rlIcon(p.tier)}</span><span class="n"><b>${esc(p.name)}</b><br><span style="font-size:1.05rem;font-weight:700">${esc(p.tier_name)} · div. ${RL_DIV[p.div-1]}</span><br><small class="mut">Meilleur : ${fnum(p.best_mmr)} MMR (${esc(p.best_season)})${p.matches?' · '+fnum(p.matches)+' parties':''}${p.percentile&&!p.rank_at?' · '+esc(p.percentile):''}${p.streak&&!p.rank_at?` · <span class="${p.streak.type=='loss'?'down':'up'}">série de ${p.streak.count} ${p.streak.type=='loss'?'défaites':'victoires'}</span>`:''}<br>Saisi ${ago(rlRankAt(p,R))}${p.pending?' · <span class="pill warn">sur cet appareil</span>':''}</small></span><span class="p" style="text-align:right"><b style="font-size:1.2rem">${fnum(p.mmr)}</b><br><small class="mut">MMR${p.mmr_at?' du '+fshort(p.mmr_at):''}</small><br><small class="${p.mmr<p.best_mmr?'down':'up'}">${p.mmr-p.best_mmr} vs record</small></span></div>`).join('')}</div>
  <div class="stats" style="margin-top:.6rem">${(R.other||[]).map(o=>stat(o.name,o.mmr!=null?fnum(o.mmr):'≈ '+o.mmr_range.join('–'),o.note||'MMR')).join('')}</div>
  ${goalsBlock(['rl_rank'])}
  <div class="seg" style="margin-top:.5rem">${P.map(p=>`<button data-rg="${p.id}">🎯 ${esc(p.id)} → ${esc(RL_T[rlNext(p)])}</button>`).join('')}</div>
  <h2>Évolution du MMR (3v3)</h2><div class="glass chart"><canvas id="r1"></canvas></div>
  <h2>Sessions récentes</h2><div class="glass tbl"><table><tr><th>Date</th><th>Parties</th><th>Vict.</th><th>%</th><th>Buts / tirs</th><th>Passes</th><th>Arrêts</th><th>MMR</th></tr>${R.sessions.map(x=>`<tr><td>${fdate(x.date)}</td><td>${x.matches??(x.note?esc(x.note):'—')}</td><td>${x.wins??'—'}</td><td>${x.matches&&x.wins!=null?fnum(100*x.wins/x.matches,1)+' %':'—'}</td><td>${x.goals!=null?x.goals+' / '+x.shots:'—'}</td><td>${x.assists??'—'}</td><td>${x.saves??'—'}</td><td>${x.mmr?Object.entries(x.mmr).map(([k,v])=>`${k} ${v[0]}→${v[1]} <span class="${v[1]<v[0]?'down':'up'}">(${v[1]-v[0]>0?'+':''}${v[1]-v[0]})</span>`).join(' '):'—'}</td></tr>`).join('')}</table></div>
  <h2>Répartition des actions</h2><div class="two"><div class="glass chart"><canvas id="r2"></canvas></div><div class="glass pad"><div class="kv"><span>⚽ Buts</span><span>${fnum(pf.goals_pct,1)} %</span><span>🛡️ Arrêts</span><span>${fnum(pf.saves_pct,1)} %</span><span>🤝 Passes décisives</span><span>${fnum(pf.assists_pct,1)} %</span></div><p class="mut" style="font-size:.8rem;margin-top:.5rem">Part de chaque action dans tes contributions (tracker.gg). ${rlStyle(pf)}</p></div></div>
  <p class="mut" style="font-size:.78rem">Source : captures tracker.gg, mise à jour manuelle. Les valeurs ≈ sont approximatives.</p>${bcHTML()}<div id="rllsec">${rllHTML()}</div>`;
  app.innerHTML=h;bindGarage();bindGoalDel(rlManual);animBars();bcProgressChart();rllBind();rllDeepKick();$$('tr[data-bc]').forEach(r=>r.onclick=()=>go('#/rl/'+r.dataset.bc));
  $$('[data-rg]').forEach(b=>b.onclick=()=>{const p=P.find(x=>x.id==b.dataset.rg);if(addGoal({type:'rl_rank',playlist:p.id,target:rlNext(p),div:1,start:rlVal(p.tier,p.div)}))rlManual()});
  // record 3v3 lu dans les données (rocket_league.json) : la droite suit le record au lieu d'une valeur figée
  const P3=P.find(p=>p.id=='3v3'),rec3=Number.isFinite(+P3?.best_mmr)&&P3?.best_mmr!=null?+P3.best_mmr:null;
  chart($('#r1'),{type:'line',data:{labels:H.map(x=>fshort(x.date)+' · '+(x.note||'').replace('de session','')),datasets:[lineDS('MMR 3v3',H.map(x=>x.mmr),COL.rlA),...(rec3!=null?[lineDS(`Record${P3?.best_season?' '+P3.best_season:''} (${rec3})`,H.map(()=>rec3),COL.rlB,{fill:false,borderDash:[6,4],pointRadius:0})]:[])]},options:{plugins:{title:{display:true,text:'MMR 3v3 (relevés des captures)'}}}});
  chart($('#r2'),{type:'doughnut',data:{labels:['Buts','Arrêts','Passes'],datasets:[{data:[pf.goals_pct,pf.saves_pct,pf.assists_pct],backgroundColor:[COL.rlA,COL.rlB,COL.vi],borderWidth:0}]},options:{plugins:{legend:{position:'bottom'}}}});
}

/* ========== COD : ajout de partie depuis l'app (OCR des 2 captures) ========== */
const CPK='gt-cod-pending',CK=['date','mode','map','result','score_team','score_enemy','ranked','mvp','team_place','score','kills','deaths','assists','kd','impact','objective_time','rank_xp','xp_gained','accuracy_pct','headshot_pct','damage','capture_kills','distance'];
const codPend=()=>{const repo=D.codRepo||[],mn=t=>Math.floor(new Date(t).getTime()/6e4),keys=new Set(repo.map(m=>mn(m.date)));const a=LS.get(CPK,[]).filter(m=>m&&m.date&&!keys.has(mn(m.date))&&!repo.some(r=>r.id==m.id));LS.set(CPK,a);return a};
function codRefresh(){const ok=m=>m.date&&(m.type||m.kills!=null);D.cod=[...(D.codRepo||[]).filter(ok),...codPend().map(m=>({...m,pending:1}))].sort((a,b)=>new Date(a.date)-new Date(b.date))}
const parisISO=s=>{if(!s)return null;if(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s))s+=':00';const d=new Date(s);if(isNaN(d))return null;const o=-d.getTimezoneOffset(),p=n=>String(Math.floor(Math.abs(n))).padStart(2,'0');return s.slice(0,19)+(o>=0?'+':'-')+p(o/60)+':'+p(o%60)};
const codRow=m=>{const row=CK.map(k=>typeof m[k]=='boolean'?+m[k]:m[k]??null);while(row.length&&row.at(-1)==null)row.pop();return row};
const codSyncURLs=()=>codPend().map(m=>{const row=codRow(m);
  const t=new Date(m.date).toLocaleString('fr-FR',{...TZ,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});return [t,ghNew('COD – '+t,{action:'add',c:[row]},'cod-partie')]});
const codSyncURL=()=>codSyncURLs()[0]?.[1]||null;
const COD_FIELDS=[['date','Date et heure','datetime-local'],['mode','Mode','mode'],['map','Carte','map'],['result','Résultat','result'],['score_team','Score équipe','number'],['score_enemy','Score adverse','number'],
 ['ranked','Classée','bool'],['mvp','MVP','bool'],['team_place','Place dans l\'équipe','number'],['score','Score','number'],['kills','Éliminations','number'],['deaths','Morts','number'],['assists','Assistances','number'],
 ['impact','Impact','number'],['objective_time','Temps sur l\'objectif (mm:ss)','text'],['rank_xp','EXP de grade gagnée','number'],['xp_gained','EXP gagnée','number'],['kd','Ratio É/M','number'],
 ['accuracy_pct','Précision (%)','number'],['headshot_pct','Tir à la tête (%)','number'],['damage','Total de dégâts','number'],['capture_kills','Élim. en capture','number'],['distance','Distance parcourue','number']];
const CS={slots:{sb:null,det:null},busy:0};
function codAdd(){CS.slots={sb:null,det:null};CS.busy=0;
  app.innerHTML=`<h2>Ajouter une partie</h2><p class="mut" style="font-size:.88rem">Une partie = <b>2 captures</b> de l'écran de fin de partie. Les valeurs sont lues automatiquement (sur ton appareil, rien n'est envoyé), puis tu vérifies avant d'enregistrer.</p>
  <div class="two" id="slots">${[['sb','1. Tableau des scores','« Détails de la partie » : score, É/M/A, temps, impact + EXP en haut'],['det','2. Détails · Impact','« Détails », onglet Impact : total de dégâts, élim. en capture, distance']].map(([k,t,d])=>`<label class="glass pad slot" data-s="${k}" style="display:block;cursor:pointer;border-style:dashed;text-align:center;min-height:150px">
   <input type="file" accept="image/*" data-in="${k}" style="display:none"><b>${t}</b><br><small class="mut">${d}</small><div class="sv" style="margin-top:.5rem"><span style="font-size:2rem">📷</span><br><small class="mut">Toucher pour choisir</small></div></label>`).join('')}</div>
  <label class="btn ghost full" style="margin-top:.6rem;cursor:pointer">🖼️ Choisir les 2 captures d'un coup<input type="file" accept="image/*" multiple id="both" style="display:none"></label>
  <div id="ocrst" class="mut" style="margin:.6rem 0;font-size:.88rem"></div><div id="codform"></div>`;
  $$('[data-in]').forEach(i=>i.onchange=()=>{if(i.files[0])codTake([...i.files],i.dataset.in);i.value=''});
  $('#both').onchange=e=>{const f=[...e.target.files];if(f.length)codTake(f.slice(0,2),null);e.target.value=''};
  codSlotsDraw();
}
function codSlotsDraw(){for(const k of ['sb','det']){const s=CS.slots[k],el=$(`.slot[data-s="${k}"] .sv`);if(!el)continue;
  el.innerHTML=s?`<img src="${s.url}" alt="" style="width:100%;border-radius:10px;max-height:140px;object-fit:cover"><br><small class="${s.err?'down':'up'}">${s.err?'⚠️ '+esc(s.err):'✅ Lue · '+esc(s.r.header.date?fdate(parisISO(s.r.header.date)):'date ?')}</small>`:`<span style="font-size:2rem">📷</span><br><small class="mut">Toucher pour choisir</small>`;
  $(`.slot[data-s="${k}"]`).style.borderColor=s?(s.err?'var(--bad)':'var(--gr)'):''}}
async function codTake(files,want){CS.busy++;const st=$('#ocrst');
  try{for(const f of files){st.innerHTML=`⏳ Lecture de « ${esc(f.name)} »… (1ʳᵉ fois : chargement du moteur de lecture, quelques secondes)`;
    const r=await COD_OCR.analyse(f,'NVCBlood'),k=r.kind=='scoreboard'?'sb':r.kind=='details'?'det':null,url=URL.createObjectURL(f);
    if(!k){const slot=want||(!CS.slots.sb?'sb':'det');CS.slots[slot]={url,r,err:'Capture non reconnue (ni tableau des scores, ni onglet Impact)'};continue}
    if(want&&want!=k)toast('🔁 Capture placée automatiquement dans « '+(k=='sb'?'1. Tableau des scores':'2. Détails · Impact')+' »');
    CS.slots[k]={url,r,err:r.error||null}}}
  catch(e){toast('⚠️ '+e.message);st.innerHTML=`<span class="down">⚠️ ${esc(e.message)}</span>`}finally{CS.busy--}
  codSlotsDraw();codCheck()}
function codCheck(){const st=$('#ocrst'),{sb,det}=CS.slots;$('#codform').innerHTML='';
  if(!sb||!det||sb.err||det.err){st.innerHTML=!sb&&!det?'':`Il manque ${!sb||sb.err?'la capture 1 (tableau des scores)':'la capture 2 (détails · impact)'}.`;return}
  const a=sb.r.header,b=det.r.header,same=a.date&&b.date?a.date==b.date:(a.score_team==b.score_team&&a.score_enemy==b.score_enemy&&a.result==b.result&&a.mode==b.mode);
  if(!same){st.innerHTML=`<span class="down">⚠️ Les 2 captures ne sont pas de la même partie (${esc(a.date||'?')} · ${a.score_team}:${a.score_enemy} vs ${esc(b.date||'?')} · ${b.score_team}:${b.score_enemy}). Remplace l'une d'elles.</span>`;return}
  const F={...sb.r.fields,...det.r.fields};CS.full=a.date||b.date||'';
  const v={date:(a.date||b.date||'').slice(0,16),mode:a.mode||b.mode,map:a.map||b.map,result:a.result||b.result,score_team:a.score_team??b.score_team,score_enemy:a.score_enemy??b.score_enemy,ranked:(F.rank_xp||0)>0,...F};
  const notes=[...(sb.r.notes||[]),...(det.r.notes||[]),...(!a.date||!b.date?['date lue sur une seule capture : vérifie']:[])];
  st.innerHTML=`✅ Les 2 captures correspondent. Vérifie les valeurs (les champs en orange n'ont pas pu être lus).${notes.length?`<br><small class="mut">${esc(notes.join(' · '))}</small>`:''}`;
  const inp=([k,l,t])=>{const val=v[k],miss=val==null||val==='';const cs=`style="${miss?'border-color:var(--warn)':''}"`;
    if(t=='bool')return `<label style="flex-direction:row;display:flex;align-items:center;gap:.5rem"><input type="checkbox" name="${k}" ${val?'checked':''} style="min-height:auto;width:22px;height:22px"> ${l}</label>`;
    if(t=='result')return `<label>${l}<select name="${k}" ${cs}>${[['win','Victoire'],['loss','Défaite'],['draw','Égalité']].map(([a,b])=>`<option value="${a}"${val==a?' selected':''}>${b}</option>`).join('')}</select></label>`;
    if(t=='mode')return `<label>${l}<input name="${k}" list="codmodes" value="${esc(val??'')}" ${cs}><datalist id="codmodes">${COD_OCR.MODES.map(m=>`<option value="${esc(m)}">`).join('')}</datalist></label>`;
    if(t=='map')return `<label>${l}<input name="${k}" list="codmaps" value="${esc(val??'')}" ${cs}><datalist id="codmaps">${[...new Set([...D.cod.map(x=>x.map).filter(Boolean),...COD_OCR.MAPS])].map(m=>`<option value="${esc(m)}">`).join('')}</datalist></label>`;
    return `<label>${l}<input name="${k}" type="${t=='number'?'text':t}" ${t=='number'?'inputmode="decimal"':''} value="${esc(val??'')}" ${cs}></label>`};
  $('#codform').innerHTML=`<form class="glass form" id="cf" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.6rem">${COD_FIELDS.map(inp).join('')}
   <div style="grid-column:1/-1"><button class="btn full" type="submit">💾 Enregistrer la partie</button></div></form>`;
  $('#cf').onsubmit=e=>{e.preventDefault();codSave(new FormData(e.target),e.target)}}
function codSave(fd,form){const g=k=>{const x=fd.get(k);return x==null?null:String(x).trim()},n=k=>{const x=g(k);if(x==null||x==='')return null;const y=parseFloat(x.replace(',','.'));return isNaN(y)?null:y};
  const gd=g('date'),date=parisISO(CS.full&&CS.full.slice(0,16)==gd?CS.full:gd);if(!date)return toast('⚠️ Date invalide');
  const m={id:'app-'+date.slice(0,16).replace(/[-:T]/g,''),date,source:'app-ocr',type:'MP',ranked:!!form.ranked.checked,mode:g('mode')||null,map:g('map')||null,result:g('result'),
    score_team:n('score_team'),score_enemy:n('score_enemy'),team_place:n('team_place'),team_size:5,score:n('score'),kills:n('kills'),deaths:n('deaths'),assists:n('assists'),kd:n('kd'),impact:n('impact'),
    objective_time:g('objective_time')||null,rank_xp:n('rank_xp'),xp_gained:n('xp_gained'),accuracy_pct:n('accuracy_pct'),headshot_pct:n('headshot_pct'),mvp:!!form.mvp.checked,damage:n('damage'),capture_kills:n('capture_kills'),distance:n('distance')};
  const ot=(m.objective_time||'').match(/^(\d{1,2}):(\d{2})$/);if(m.objective_time&&!ot)return toast('⚠️ Temps sur l\'objectif : format mm:ss');if(ot){m.objective_time=ot[1].padStart(2,'0')+':'+ot[2];m.objective_time_s=+ot[1]*60+ +ot[2]}
  if(m.kills==null||m.deaths==null)return toast('⚠️ Éliminations et morts sont obligatoires');
  if(m.kd==null)m.kd=Math.round(100*(m.deaths?m.kills/m.deaths:m.kills))/100;
  for(const k of ['accuracy_pct','headshot_pct'])if(m[k]!=null&&(m[k]<0||m[k]>100))return toast('⚠️ Pourcentage invalide');
  const mn=t=>Math.floor(new Date(t).getTime()/6e4),dup=D.cod.find(x=>mn(x.date)==mn(date));
  if(dup)return toast('ℹ️ Cette partie est déjà enregistrée ('+fdate(dup.date)+')');
  const a=LS.get(CPK,[]);a.push(gClean(m));if(!LS.set(CPK,a))return toast('⚠️ Impossible d\'enregistrer sur cet appareil (navigation privée ?)');
  codRefresh();computeXP();toast('✅ Partie enregistrée — pense à « Synchroniser »');go('#/cod')}

/* ========== Bilan hebdo + coaching (calculé depuis tes données) ========== */
const wkWin=(a,days=7)=>{const n=Date.now();return a.filter(x=>{const t=new Date(x.date||x.fetched_at).getTime();return t>n-days*864e5&&t<=n})};
const wkPrev=(a,days=7)=>{const n=Date.now();return a.filter(x=>{const t=new Date(x.date||x.fetched_at).getTime();return t>n-2*days*864e5&&t<=n-days*864e5})};
const delta=(a,b,d=1,u='')=>{if(a==null||b==null)return '<span class="mut">—</span>';const x=a-b;return `<span class="${x>0?'up':x<0?'down':''}">${x>0?'▲ +':x<0?'▼ ':''}${fnum(x,d)}${u}</span> <small class="mut">(avant : ${fnum(b,d)}${u})</small>`};
function bilan(){
  setTimeout(bindPlayRows,0);try{LS.set(RSEEN,weekRecap(srcAll(),Date.now()).week.key)}catch(e){}
  const now=new Date(),c1=wkWin(D.cod),c0=wkPrev(D.cod);
  const vAll=(D.vh?.matches||[]).filter(x=>x.mode=='Competitive'),v1=wkWin(vAll),v0=wkPrev(vAll);
  const R=bcReps(),r1=wkWin(R),r0=wkPrev(R),W=D.bc?.weekly||[];
  const rr=a=>a.length?a.reduce((s,x)=>s+(x.rr_change||0),0):null, vw=a=>a.length?100*a.filter(x=>x.result=='win').length/a.length:null;
  const rm=(a,k)=>avg(a.map(x=>({v:x.m?.[k]})),'v'), coach=[];
  // Coaching RL : faiblesses récurrentes des replays
  const wc={};R.forEach(x=>(bcA(x)?.weaknesses||[]).forEach(w=>{(wc[w.label]??={n:0,w}).n++}));const topW=Object.values(wc).sort((a,b)=>b.n-a.n).slice(0,3);
  const few=(g,n,u)=>coach.push([g,`Pas assez de parties (${n}/${MIN_SAMPLE})`,`Seulement ${n} ${u} analysable${n>1?'s':''} : il en faut au moins ${MIN_SAMPLE} pour un conseil fiable.`,'Joue encore quelques parties : le coaching apparaîtra automatiquement.']);
  if(R.length>=MIN_SAMPLE){topW.forEach(({n,w})=>coach.push(['🚗 Rocket League',`${w.label} — vu dans ${n}/${R.length} replays (calculé)`,w.txt,w.drill]));
  if(!topW.length&&W.length&&W.at(-1).focus)coach.push(['🚗 Rocket League',W.at(-1).focus.label,W.at(-1).focus.txt,W.at(-1).focus.drill])}else if(R.length)few('🚗 Rocket League',R.length,'replay');
  // Coaching COD
  if(c1.length||D.cod.length){const a0=c1.length>=MIN_SAMPLE?c1:D.cod.slice(-10),a=a0.length>=MIN_SAMPLE?a0:[];if(!a.length)few('🔫 COD Mobile',a0.length,'partie');const acc=avg(a,'accuracy_pct'),obj=avg(a,'objective_time_s'),maps={};a.forEach(x=>(maps[x.map||'?']??=[]).push(x));
    const MR=codMapRank(D.cod),worst=MR.worst;
    if(acc!=null&&acc<32)coach.push(['🔫 COD Mobile',`Précision ${fnum(acc,1)} % sur ${a.length} partie(s) (calculé)`,'Ta précision est le levier le plus rentable : chaque balle qui touche augmente tes dégâts sans changer ton placement.','Stand de tir, 10 min/jour : 3 min de tracking sur cibles mobiles, 3 min de flicks tête, 4 min de spray transfer. Baisse légèrement la sensibilité si tu dépasses les cibles, augmente-la si tu arrives toujours en retard.']);
    if(obj!=null&&obj<60)coach.push(['🔫 COD Mobile','Temps sur l’objectif faible (modes à objectif, calculé)','En Point stratégique/Domination, l’impact vient de contester au bon moment, pas de camper : arrive 3 s avant la rotation, pose-toi sur un bord de zone avec une ligne de tir.','Entraînement : 5 parties en ne jouant que la rotation — quitte l’objectif perdu à 10 s de la fin, pré-positionne-toi sur le suivant et note tes morts « inutiles ».']);
    if(worst)coach.push(['🔫 COD Mobile',`Carte la plus difficile : ${worst.map} (${worst.n} parties · ${fnum(worst.wr,0)} % vict. · K/D ${fnum(worst.kd,2)}, calculé)`,'Revois tes lignes de tir et tes rotations sur cette carte plutôt que de changer d’arme.','Partie privée sur '+worst.map+' : repère 3 positions de tête (head-glitch), 2 rotations sûres et les timings d’apparition des objectifs, puis 3 parties classées en les appliquant.']);
    if(avg(a,'deaths')>12)coach.push(['🔫 COD Mobile',`Morts élevées : ${fnum(avg(a,'deaths'),1)}/partie (calculé)`,'Tu échanges trop de duels à découvert : joue plus près des couverts et coupe les lignes de tir longues.','Règle d’entraînement sur 5 parties : jamais de sprint en ligne droite dans une zone ouverte ; slide/jump uniquement pour traverser, puis vise en sortant de couvert.'])}
  // Coaching Valorant
  if(vAll.length){const a0=v1.length>=MIN_SAMPLE?v1:vAll.slice(-10),a=a0.length>=MIN_SAMPLE?a0:[],g=a.length?vAgg(a):{};if(!a.length)few('🎯 Valorant',a0.length,'partie classée');
    if(g.hs!=null&&g.hs<25)coach.push(['🎯 Valorant',`Tirs à la tête : ${fnum(g.hs,0)} % (calculé)`,'Viser la tête plutôt que le torse raccourcit le temps pour tuer et gagne les duels à distance égale.','Deathmatch 15 min en Sheriff/Guardian uniquement, en visant la tête et en strafant entre les tirs ; puis 10 min de practice range (bots moyens, strafes). Objectif : +5 points de HS %.']);
    if(g.kd!=null&&g.kd<1)coach.push(['🎯 Valorant',`K/D ${fnum(g.kd,2)} sur les parties récentes (calculé)`,'Tu meurs plus que tu ne tues : travaille les duels pris avec un avantage (angle, utilitaire, info) plutôt que les duels 50/50.','En deathmatch, ne prends que des angles « off-angle » et pré-vise les sorties ; en partie, annonce/attends l’info avant de peek. Note chaque mort : duel sec, trade raté ou mauvais placement.']);
    const fk=a.filter(x=>x.first_kills!=null);if(fk.length&&avg(fk,'first_kills')<1.2)coach.push(['🎯 Valorant','Peu de premières éliminations (calculé)','Les ouvertures créent les rounds en surnombre : travaille un peek propre (jiggle, jump-spot, puis swing large) plutôt qu’un peek lent.','Practice : 10 min de counter-strafe + tir unique sur bots en mouvement, puis 1 deathmatch en ne jouant que les entrées de site.'])}
  const row=(n,a,b,d=1,u='')=>`<tr><td>${n}</td><td>${a==null?'—':fnum(a,d)+u}</td><td>${delta(a,b,d,u)}</td></tr>`;
  const tbl=(t,rows)=>rows.some(r=>r[1]!=null)?`<h2>${t}</h2><div class="glass tbl"><table><tr><th></th><th>7 j</th><th>Écart vs 7 j avant</th></tr>${rows.map(r=>row(...r)).join('')}</table></div>`:`<h2>${t}</h2><div class="glass empty">Pas de partie cette semaine — rien à comparer (reviens après quelques parties).</div>`;
  app.innerHTML=`<h2>📊 Bilan de la semaine</h2><p class="mut" style="font-size:.85rem">Comparaison calculée : 7 derniers jours vs 7 jours précédents, d'après tes parties enregistrées. Semaine en cours depuis le ${fshort(new Date(now-7*864e5))}.</p>
  ${recapCard(true)}
  ${tbl('🔫 COD Mobile',[['Parties',c1.length,c0.length,0],['Victoires %',wr(c1),wr(c0),0,' %'],['K/D',kdOf(c1),kdOf(c0),2],['Élim. moy.',avg(c1,'kills'),avg(c0,'kills')],['Dégâts moy.',avg(c1,'damage'),avg(c0,'damage'),0],['Impact moy.',avg(c1,'impact'),avg(c0,'impact'),0],['Précision %',avg(c1,'accuracy_pct'),avg(c0,'accuracy_pct'),1,' %']])}
  ${tbl('🎯 Valorant (classé)',[['Parties',v1.length,v0.length,0],['Victoires %',vw(v1),vw(v0),0,' %'],['RR gagnés/perdus',rr(v1),rr(v0),0],['K/D',vAgg(v1).kd,vAgg(v0).kd,2],['HS %',vAgg(v1).hs,vAgg(v0).hs,0,' %'],['ADR',vAgg(v1).adr,vAgg(v0).adr,0]])}
  ${tbl('🚗 Rocket League (replays)',[['Replays',r1.length,r0.length,0],['Victoires %',r1.length?100*r1.filter(x=>x.result=='win').length/r1.length:null,r0.length?100*r0.filter(x=>x.result=='win').length/r0.length:null,0,' %'],['Précision tirs %',rm(r1,'shooting_pct'),rm(r0,'shooting_pct'),1,' %'],['Boost moyen',rm(r1,'avg_boost'),rm(r0,'avg_boost'),1],['Temps supersonique %',rm(r1,'pct_supersonic'),rm(r0,'pct_supersonic'),1,' %'],['Derrière la balle %',rm(r1,'pct_behind_ball'),rm(r0,'pct_behind_ball'),1,' %']])}
  ${steamPlaytimeHTML()}
  ${weekHistoryHTML()}
  <h2>🏋️ Coaching (avis, d'après tes faiblesses mesurées)</h2>${coach.length?`<div class="list">${coach.map(([g,t,x,d])=>`<div class="glass pad"><small class="mut">${g}</small><br><b>${esc(t)}</b><p style="margin:.35rem 0">${esc(x)}</p><p class="mut" style="margin:0">🏋️ ${esc(d)}</p></div>`).join('')}</div>`:'<div class="glass empty">Pas assez de données récentes pour un coaching ciblé : enregistre quelques parties COD, replays RL ou parties classées Valorant.</div>'}
  <p class="mut" style="font-size:.78rem">« Calculé » = dérivé de tes chiffres. « Avis » = interprétation et exercices proposés, à adapter à ton ressenti.</p>`;
}
function storageHTML(){return `<h2>💾 Stockage de l'appareil</h2><div class="glass pad" id="stor"><p class="mut" style="margin:0">Mesure en cours…</p></div>
  <p class="mut" style="font-size:.8rem">Capacité du dépôt GitHub : GitHub n'expose pas de quota restant pour un dépôt depuis un site statique — on affiche la taille du dépôt (API publique) sans pouvoir connaître une limite restante. Les données en attente (objectifs, parties/rangs COD non synchronisés) restent sur cet appareil tant qu'elles ne sont pas synchronisées.</p>`}
async function storageFill(){const el=$('#stor');if(!el)return;const fmt=b=>b==null?'—':b<1024?b+' o':b<1048576?fnum(b/1024,1)+' Ko':fnum(b/1048576,2)+' Mo';
  let rows='';try{const ls={};let tot=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),v=localStorage.getItem(k)||'';ls[k]=(ls[k]||0)+v.length*2;tot+=v.length*2}
    rows+=Object.entries(ls).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span>${esc(k)}</span><span>${fmt(v)}</span>`).join('')+`<span><b>Total local (app)</b></span><span><b>${fmt(tot)}</b></span>`}catch(e){rows+='<span>Stockage local</span><span>indisponible</span>'}
  if(navigator.storage&&navigator.storage.estimate){try{const e=await navigator.storage.estimate();rows+=`<span>Utilisé par ce site (navigateur)</span><span>${fmt(e.usage)}</span><span>Quota du navigateur (estimation)</span><span>${fmt(e.quota)}</span><span>Restant (estimation)</span><span>${e.quota!=null?fmt(Math.max(0,e.quota-(e.usage||0))):'—'}</span>`}catch(e){}}
  // Taille du dépôt : l'API GitHub publique est limitée (60 appels/h par adresse IP → erreur 403 dans la console). Plus d'appel automatique :
  // mesure à la demande (bouton), mémorisée 24 h.
  let rs=null;try{rs=JSON.parse(localStorage.getItem('gt-reposz')||'null')}catch(e){}
  const fresh=rs&&rs.size!=null&&Date.now()-rs.at<864e5;
  rows+=`<span>Taille du dépôt GitHub (API publique)</span><span>${fresh?fmt(rs.size*1024):rs&&rs.err?'indisponible (limite GitHub)':'—'} <button class="btn" id="reposz" type="button" style="min-height:44px;padding:0 .8rem;font-size:.85rem">${fresh?'Actualiser':'Mesurer'}</button></span>`;
  el.innerHTML=`<div class="kv">${rows||'<span>Aucune mesure disponible</span><span>—</span>'}</div>`;
  const rb=$('#reposz');if(rb)rb.onclick=async()=>{rb.disabled=true;rb.textContent='Mesure…';let o;
    try{const r=await fetch('https://api.github.com/repos/Blood63/gaming-tracker');o=r.ok?{at:Date.now(),size:(await r.json()).size||0}:{at:Date.now(),err:r.status}}catch(e){o={at:Date.now(),err:1}}
    try{localStorage.setItem('gt-reposz',JSON.stringify(o))}catch(e){}storageFill()}}

/* Temps de jeu Steam depuis history/steam.jsonl (deltas playtime_forever, calculé) */
function bindPlayRows(){setTimeout(()=>$$('tr[data-g]').forEach(r=>r.onclick=()=>go('#/steam/'+r.dataset.g)),0)}
function steamPlaytimeHTML(){
  const H=D.steamH;if(H.length<2)return `<h2>Temps de jeu (relevés Steam)</h2><div class="glass empty">Pas encore assez de relevés Steam pour calculer une évolution (il en faut au moins 2). Les relevés ont lieu mercredi et dimanche à minuit.</div>`;
  const pf=g=>g.playtime_forever!=null?g.playtime_forever:Math.round((g.hours||0)*60),last=H.at(-1),now=Date.now();
  const base7=[...H].reverse().find(x=>new Date(x.fetched_at).getTime()<=now-7*864e5)||null,win=base7||H[0];
  const rows=D.games.map(g=>{const a=(win.games||[]).find(x=>x.appid==g.appid),b=(last.games||[]).find(x=>x.appid==g.appid);if(!a||!b)return null;const d=pf(b)-pf(a);return{name:g.name,appid:g.appid,d,ach:(b.ach_unlocked||0)-(a.ach_unlocked||0)}}).filter(x=>x&&(x.d>0||x.ach>0)).sort((a,b)=>b.d-a.d);
  const tot=rows.reduce((s,x)=>s+x.d,0);
  return `<h2>Temps de jeu ${base7?'cette semaine':'depuis le premier relevé'} (calculé)</h2>
  ${snapBanner('steam',last.fetched_at)}
  ${base7?'':`<p class="pill warn">Historique Steam encore court (premier relevé le ${fdate(H[0].fetched_at)}) : la comparaison « 7 jours » ne sera fiable qu'après le ${fdate(new Date(new Date(H[0].fetched_at).getTime()+7*864e5))}. En attendant, deltas depuis le premier relevé.</p>`}
  ${rows.length?`<div class="stats">${stat('Total joué',fnum(tot/60,1)+' h',`${rows.length} jeu${rows.length>1?'x':''} · du ${fshort(win.fetched_at)} au ${fshort(last.fetched_at)}`)}${stat('Jeu n°1',esc(rows[0].name),fnum(rows[0].d/60,1)+' h')}</div>
  <div class="glass tbl" style="margin-top:.6rem"><table><tr><th>Jeu</th><th>Temps</th><th>Succès</th></tr>${rows.map(x=>`<tr data-g="${x.appid}" style="cursor:pointer"><td><b>${esc(x.name)}</b></td><td>${x.d>=60?fnum(x.d/60,1)+' h':fnum(x.d,0)+' min'}</td><td>${x.ach>0?'+'+x.ach:'—'}</td></tr>`).join('')}</table></div>`:'<div class="glass empty">Aucun temps de jeu supplémentaire entre les relevés.</div>'}`;
}
/* ========== composants ========== */
function gameCard(g,sub){
  const badge=!g.hours&&!g.last?'<span class="badge" style="color:var(--warn)">Jamais lancé</span>':g.ach_total&&g.pct==100?'<span class="badge" style="color:var(--gr)">100 %</span>':'';
  return `<a class="glass game" href="#/steam/${g.appid}"><div class="im"><img loading="lazy" src="${esc(g.img)}" alt="" onerror="this.style.opacity=0">${badge}</div><div class="b"><div class="n">${esc(g.name)}</div>
  <div class="m"><span>${sub||fnum(g.hours,1)+' h'}</span><span>${g.ach_total?`🏆 ${g.ach_unlocked||0}/${g.ach_total}`:''}</span></div>${bar(g.pct)}</div></a>`;
}
// tracker.gg n'est plus interrogé (clé refusée) : on n'affiche jamais d'erreur de clé, seulement l'état des données conservées.
const trnStatus=h=>trnOk(h).length?'Connecté':'Pas de données';
function compCards(){
  const v=D.vOk.at(-1),r=D.rOk.at(-1),ck=kdOf(D.cod);
  const vRank=v&&S(overview(v),'rank')?.metadata?.tierName;
  const rlBest=r&&segs(r).filter(s=>s.type=='playlist').map(s=>num(S(s,'rating')?.value)).filter(x=>x!=null).sort((a,b)=>b-a)[0];
  return `<a class="glass gcard steam-gcard" style="--c:var(--steam)" href="#/steam"><div class="t"><i></i>Steam</div><div class="big">${fnum(D.totalH,0)} h</div><div class="s">${D.games.length} jeux · niv. ${D.steam?.level??'—'}</div></a>
   <a class="glass gcard val-gcard" style="--c:var(--val)" href="#/valorant"><div class="t"><i></i>Valorant</div><div class="big">${D.vh?vIcon(D.vh.mmr.tier_id,26)+' '+esc(vTier(D.vh.mmr.tier)):v?esc(vRank||'—'):'⏳'}</div><div class="s">${D.vh?fnum(D.vh.mmr.rr)+' RR · Blood#7629':v?'Blood#7629':trnStatus(D.val)}</div></a>
   <a class="glass gcard rl-gcard" style="--c:var(--rl)" href="#/rl"><div class="t"><i></i>Rocket League</div><div class="big">${r?fnum(rlBest)+' MMR':D.rlm?esc(D.rlm.playlists.find(p=>p.id=='3v3')?.tier_name||'—'):'⏳'}</div><div class="s">${r?'443Blood · Epic':D.rlm?'3v3 · '+fnum(D.rlm.playlists.find(p=>p.id=='3v3')?.mmr)+' MMR (manuel)':trnStatus(D.rl)}</div></a>
   <a class="glass gcard cod-gcard" style="--c:var(--cod)" href="#/cod"><div class="t"><i></i>COD Mobile</div><div class="big">${D.cod.length?'K/D '+fnum(ck,2):D.cp?'É/M '+fnum(D.cp.multiplayer?.kd,2):'📸'}</div><div class="s">${D.cod.length?D.cod.length+' parties suivies':D.cp?fnum((D.cp.multiplayer?.matches||0)+(D.cp.battle_royale?.matches||0))+' parties en carrière':'Envoie ta 1ʳᵉ capture'}</div></a>`;
}

/* Âge des données par jeu (accueil) */
const agoH=t=>{const m=Math.floor((Date.now()-new Date(t))/6e4);return isNaN(m)?'':m<1?"à l'instant":m<60?`il y a ${m} min`:m<1440?`il y a ${Math.floor(m/60)} h`:`il y a ${Math.floor(m/1440)} j`};
function agesHTML(){
  const stale=t=>(Date.now()-new Date(t))/864e5>=7;
  const item=(n,t,href)=>{if(!t||!agoH(t))return'';const w=stale(t),tag=href?'a':'span',attr=href?` href="${href}"`:'';
    return `<${tag}${attr} class="${w?'stale':''}" title="${esc(fhm(t))}${w?' · peut-être périmé':''}">${n} · ${agoH(t)}</${tag}>`};
  const rankAt=D.rlm?Math.max(0,...(D.rlm.playlists||[]).map(p=>Date.parse(p.rank_at||D.rlm.updated)||0)):0;
  const lastCod=[...(D.codRepo||[]).map(m=>m.date),...((D.codr?.MP||[]).concat(D.codr?.BR||[])).map(x=>x.date)].filter(Boolean).sort((a,b)=>new Date(a)-new Date(b)).at(-1);
  const r=lastReplay();
  const A=[item('Valorant',D.vh?.fetched_at,'#/valorant'),item('Steam',D.steam?.fetched_at,'#/steam'),item('COD',lastCod,'#/cod'),r?item('Replay RL',r.date,'#/rl'):'',rankAt?item('Rangs RL',new Date(rankAt).toISOString(),'#/rl/rang'):''].filter(Boolean);
  return A.length?`<p class="ages mut"><span aria-hidden="true" style="margin-right:.35rem">🕒</span>${A.join(' ')}</p>`:''}
/* ========== pages ========== */
function home(){
  const recent=(D.steam?.recent?.games||[]).map(r=>({g:D.games.find(x=>x.appid==r.appid),r})).filter(x=>x.g);
  const backlog=D.games.filter(g=>!g.hours&&!g.last);
  const near=D.games.filter(g=>g.ach_total&&g.pct>=40&&g.pct<100).sort((a,b)=>b.pct-a.pct).slice(0,3);
  const GS=LS.get(GSK,{})||{},gall=goals().map(x=>({x,...goalProg(x)})),hit=gall.filter(o=>{const s=GS[o.x.id];return s&&s.done&&s.t&&Date.now()-s.t<7*864e5}).slice(0,2),gl=[...hit,...gall.filter(x=>x.p<100&&!hit.includes(x))].slice(0,Math.max(2,hit.length+1));
  setTimeout(bindNews,0);const recNew=recordsHTML(true);
  app.innerHTML=`${newsHTML()}${wrappedBanner()}${levelCard()}
  <h2>Mes jeux</h2><div class="hero">${compCards()}</div>${agesHTML()}
  <div style="margin-top:.8rem">${codBtn('full')}</div>
  <h2>Cette semaine <a class="more" href="#/comparer">Comparer ›</a></h2>${recapCard()}
  ${recNew?`<h2>🏆 Records battus <a class="more" href="#/profil" data-goto="records">Tous ›</a></h2>${recNew}`:''}
  ${recent.length?`<h2>Joué récemment <a class="more" href="#/steam">Tout voir ›</a></h2><div class="grid">${recent.map(({g,r})=>gameCard(g,`${fnum(r.playtime_2weeks/60,1)} h / 2 sem.`)).join('')}</div>`:''}
  <h2>En bref</h2><div class="stats">${stat('Succès',`${D.ach}/${D.achT}`,D.achT?fnum(100*D.ach/D.achT,0)+' % débloqués':'')}${stat('Jeu favori',esc(D.games[0]?.name||'—'),D.games[0]?fnum(D.games[0].hours,1)+' h':'')}${stat('Jamais lancés',backlog.length,`sur ${D.games.length} jeux`)}${stat('Badges',`${badges().filter(b=>b.ok).length}/${badges().length}`,'<a href="#/profil">voir ›</a>')}</div>
  ${near.length?`<h2>Presque complétés</h2><div class="list">${near.map(g=>`<a class="glass row" href="#/steam/${g.appid}"><img src="${esc(g.img)}" alt="" loading="lazy"><span class="n"><b>${esc(g.name)}</b><br><small>${g.ach_unlocked}/${g.ach_total} succès</small>${bar(g.pct)}</span><span class="p">${g.pct} %</span></a>`).join('')}</div>`:''}
  <h2>Objectifs <a class="more" href="#/objectifs">Gérer ›</a></h2>${gl.length?`<div class="list">${gl.map(goalHTML).join('')}</div>`:`<a class="glass tile" style="--c:var(--vi)" href="#/objectifs"><span class="ic">🎯</span><span class="n"><b>Fixe-toi un objectif</b><small class="mut">heures, succès, K/D, niveau…</small></span><span class="chev">›</span></a>`}
  <h2>Activité récente <a class="more" href="#/activite">Tout voir ›</a></h2>${tlHTML(timeline().slice(0,5))}`;
  animBars();animRings();
}
const fmin=d=>d>=60?fnum(d/60,1)+' h':fnum(d,0)+' min';
function steamCard(g,W,M,i){const w=W?.m[g.appid]||0,mo=M?.m[g.appid]||0,never=!g.hours&&!g.last;
  const tape=['tp-a','tp-b','tp-c'][i%3];
  return `<a class="pcard" href="#/steam/${g.appid}" style="--tilt:${i%2?'-3deg':'3deg'}"><span class="tape ${tape}" aria-hidden="true"></span>
   <span class="frame"><img loading="lazy" decoding="async" src="${esc(g.img)}" width="460" height="215" alt="" onerror="this.style.opacity=0"></span>
   <span class="pn">${esc(g.name)}</span>
   <span class="pm">${never?'<span class="tag warn">Jamais lancé</span>':`<span title="Temps joué sur 7 jours (calculé)">7 j : <b>${w>0?'+'+fmin(w):'—'}</b></span><span title="Temps joué sur 30 jours (calculé)">30 j : <b>${mo>0?'+'+fmin(mo):'—'}</b></span>`}${g.ach_total?`<span>🏆 ${g.ach_unlocked||0}/${g.ach_total}${g.pct==100?' · 100 %':''}</span>`:''}</span>
   <span class="pbadge px px-vi">${g.hours?fnum(g.hours,1)+' h':'0 h'}</span></a>`}
function library(){
  const st=JSON.parse(sessionStorage.getItem('lib')||'{}');const q=st.q||'',f=st.f||'all',s=st.s||'hours';
  const genres=[...new Set(D.games.flatMap(g=>g.genres))].sort();
  const W=steamWin(7),M=steamWin(30);
  const FL=[['all','Tous'],['playing','Joués'],['week','Joués cette semaine'],['never','Jamais lancés'],['done','100 % succès'],['dlc','Avec DLC']],SO=[['hours','Temps de jeu'],['week','7 jours'],['month','30 jours'],['last','Dernière session'],['pct','Succès %'],['name','Nom'],['meta','Metacritic']];
  app.innerHTML=`<div class="stats">${stat('Temps total',fnum(D.totalH,1)+' h')}${stat('Jeux',D.games.length,`${D.games.filter(g=>!g.hours&&!g.last).length} jamais lancés`)}${stat('Succès',`${D.ach}/${D.achT}`,D.achT?fnum(100*D.ach/D.achT,1)+' %':'')}${stat('Niveau Steam',D.steam?.level??'—')}</div>
  <h2>Bibliothèque</h2>
  <div class="shopbar"><label class="glass search">🔎<input id="q" type="search" placeholder="Rechercher un jeu…" value="${esc(q)}" autocomplete="off"></label>
   <div class="pxrow" id="fl" role="group" aria-label="Filtre">${FL.map(([k,n])=>`<button type="button" class="px px-bl${k==f?' on':''}" data-f="${k}" aria-pressed="${k==f}">${n}</button>`).join('')}<select id="fg" class="px px-bl pxsel" aria-label="Genre"><option value="">Genre…</option>${genres.map(x=>`<option value="g:${esc(x)}"${f=='g:'+x?' selected':''}>${esc(x)}</option>`).join('')}</select></div>
   <div class="pxrow sort" role="group" aria-label="Tri"><span class="mut">Trier :</span>${SO.map(([k,n])=>`<button type="button" class="px px-gh${k==s?' on':''}" data-s="${k}" aria-pressed="${k==s}">${n}</button>`).join('')}</div></div>
  <p class="pnote">Badge = temps total · 7 j / 30 j = temps joué sur la période (calculé à partir des relevés Steam${W&&!W.full?` ; historique encore court : depuis le ${fdate(W.from)}`:M&&!M.full?` ; « 30 j » depuis le premier relevé du ${fdate(M.from)}`:''}).</p>
  <div id="res" class="pgrid"></div>
  <h2>Complétion des succès</h2><div class="glass chart" style="height:${Math.max(220,D.games.filter(g=>g.ach_total).length*26)}px"><canvas id="c2"></canvas></div>
  <h2>Temps de jeu</h2><div class="glass chart"><canvas id="c1"></canvas></div>${steamPlaytimeHTML()}`;
  bindPlayRows();
  let cf=f,cs=s;
  const draw=()=>{const q=$('#q').value.trim().toLowerCase();sessionStorage.setItem('lib',JSON.stringify({q,f:cf,s:cs}));
    let g=D.games.filter(x=>!q||x.name.toLowerCase().includes(q)),f=cf,s=cs;
    if(f=='playing')g=g.filter(x=>x.hours>0);if(f=='week')g=g.filter(x=>(W?.m[x.appid]||0)>0);if(f=='never')g=g.filter(x=>!x.hours&&!x.last);if(f=='done')g=g.filter(x=>x.ach_total&&x.pct==100);if(f=='dlc')g=g.filter(x=>x.st.dlc_count>0);if(f.startsWith('g:'))g=g.filter(x=>x.genres.includes(f.slice(2)));
    const k={hours:x=>-(x.hours||0),week:x=>-(W?.m[x.appid]||0),month:x=>-(M?.m[x.appid]||0),last:x=>-(x.last||0),pct:x=>-(x.pct??-1),name:x=>x.name.toLowerCase(),meta:x=>-(x.st.metacritic?.score||0)}[s];
    g.sort((a,b)=>{const A=k(a),B=k(b);return A<B?-1:A>B?1:0});
    $('#res').innerHTML=g.length?g.map((x,i)=>steamCard(x,W,M,i)).join(''):'<div class="glass empty" style="grid-column:1/-1">Aucun jeu ne correspond.</div>'};
  const sync=()=>{$$('#fl [data-f]').forEach(b=>{b.classList.toggle('on',b.dataset.f==cf);b.setAttribute('aria-pressed',b.dataset.f==cf)});$('#fg').classList.toggle('on',cf.startsWith('g:'));if(!cf.startsWith('g:'))$('#fg').value='';$$('.sort [data-s]').forEach(b=>{b.classList.toggle('on',b.dataset.s==cs);b.setAttribute('aria-pressed',b.dataset.s==cs)})};
  $$('#fl [data-f]').forEach(b=>b.onclick=()=>{cf=b.dataset.f;sync();draw()});$('#fg').onchange=e=>{cf=e.target.value||'all';sync();draw()};
  $$('.sort [data-s]').forEach(b=>b.onclick=()=>{cs=b.dataset.s;sync();draw()});
  $('#q').oninput=draw;sync();draw();
  const top=D.games.filter(x=>x.hours>0).slice(0,6);
  const H=D.steamH.filter((x,i,a)=>!i||x.fetched_at.slice(0,10)!=a[i-1].fetched_at.slice(0,10));
  if(H.length>1)chart($('#c1'),{type:'line',data:{labels:H.map(x=>fshort(x.fetched_at)),datasets:top.map((t,i)=>lineDS(t.name,H.map(s=>(s.games.find(y=>y.appid==t.appid)||{}).hours??null),PAL[i],{fill:false}))}});
  else chart($('#c1'),{type:'bar',data:{labels:top.map(x=>x.name.length>18?x.name.slice(0,17)+'…':x.name),datasets:[{label:'Heures',data:top.map(x=>x.hours),backgroundColor:top.map((_,i)=>PAL[i]+'aa'),borderRadius:8}]},options:{plugins:{legend:{display:false},title:{display:true,text:'Top jeux (h) — la courbe d\'évolution apparaîtra après le prochain relevé hebdo'}}}});
  const A=D.games.filter(x=>x.ach_total).sort((a,b)=>b.pct-a.pct);
  chart($('#c2'),{type:'bar',data:{labels:A.map(x=>x.name.length>22?x.name.slice(0,21)+'…':x.name),datasets:[{label:'Succès %',data:A.map(x=>x.pct),backgroundColor:A.map(x=>x.pct==100?COL.gr:x.pct>=50?COL.cy:COL.vi),borderRadius:6}]},options:{indexAxis:'y',scales:{x:{min:0,max:100}},plugins:{legend:{display:false}},onClick:(e,el)=>{if(el[0])go('#/steam/'+A[el[0].index].appid)}}});
}
function steamGame(id){
  const g=D.games.find(x=>x.appid==id);
  if(!g){app.innerHTML=`<div class="glass wait"><div class="ico">❓</div><h3>Jeu introuvable</h3><a class="px px-bl" href="#/steam">Retour à la bibliothèque</a></div>`;return}
  const s=g.st,mc=s.metacritic,price=s.price?(s.price.discount?`<s style="color:var(--mut);font-size:.9rem">${esc(s.price.initial)}</s> `:'')+esc(s.price.text):'—';
  const hist=D.steamH.map(x=>({t:x.fetched_at,g:x.games.find(y=>y.appid==id)})).filter(x=>x.g).filter((x,i,a)=>!i||x.t.slice(0,10)!=a[i-1].t.slice(0,10));
  const hasGoal=goals().some(x=>x.appid==id),ge=guideEntry(D.guides,id),gn=s.name||g.name;
  app.innerHTML=`<div class="cover"><img src="${esc(g.img)}" alt=""><div class="ttl"><h3>${esc(gn)}</h3>${(s.genres||[]).map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div></div>
  <div class="stats gdetail">${guideTopHTML(ge,id,gn,g.hours)}
  ${stat('Temps de jeu',fnum(g.hours,1)+' h',g.last?'Dernière session : '+fdate(g.last):'Jamais lancé')}
  ${stat('Succès',g.ach_total?`${g.ach_unlocked||0}/${g.ach_total}`:'—',g.pct!=null?g.pct+' % '+bar(g.pct):'Pas de succès')}
  ${stat('Metacritic',mc?`<span style="color:${mc.score>=75?'var(--gr)':mc.score>=50?'var(--warn)':'var(--bad)'}">${mc.score}</span>`:'—',mc?.url?`<a href="${esc(mc.url)}" target="_blank" rel="noopener">voir la critique ›</a>`:'Pas de note')}
  ${stat('Prix actuel',price,s.price?.discount?`<span class="up">-${s.price.discount} % en promo</span>`:'Boutique Steam FR')}</div>
  ${guideActionsHTML(s.url||`https://store.steampowered.com/app/${id}/`,!!(g.ach_total&&g.pct<100),hasGoal)}
  ${guidePanelHTML(ge,id,gn,g.hours)}
  ${achBlock(id)}
  ${s.short_description?`<h2>Description</h2><div class="glass desc">${esc(s.short_description)}</div>`:''}
  <h2>Infos</h2><div class="glass kv"><span>Développeur</span><span>${esc((s.developers||[]).join(', ')||'—')}</span><span>Éditeur</span><span>${esc((s.publishers||[]).join(', ')||'—')}</span><span>Sortie</span><span>${esc(s.release_date||'—')}</span><span>Catégories</span><span>${(s.categories||[]).map(x=>`<span class="pill">${esc(x)}</span>`).join('')||'—'}</span></div>
  ${(s.screenshots||[]).length?`<h2>Captures</h2><div class="shots">${s.screenshots.map((u,i)=>`<img loading="lazy" src="${esc(u)}" data-full="${esc((s.screenshots_full||[])[i]||u)}" alt="">`).join('')}</div>`:''}
  <h2>Progression</h2>${hist.length>1?`<div class="glass chart"><canvas id="c1"></canvas></div>`:`<div class="glass empty">📈 La courbe de progression apparaîtra après le prochain relevé (mercredi et dimanche à minuit, heure de Paris).</div>`}
  <h2>DLC (${s.dlc_count??0})</h2>${(s.dlc||[]).length?`<div class="list">${s.dlc.map(d=>`<a class="glass row" href="${esc(d.url)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(d.image||g.img)}" alt=""><span class="n">${esc(d.name||'DLC '+d.appid)}${d.release?`<br><small>${esc(d.release)}</small>`:''}</span><span class="p">${d.price?(d.price.discount?`<s>${esc(d.price.initial)}</s>`:'')+esc(d.price.text):'<small class="mut">—</small>'}</span></a>`).join('')}</div>${s.dlc_count>s.dlc.length?`<p class="pill">+${s.dlc_count-s.dlc.length} autres sur la boutique</p>`:''}`:`<div class="glass empty">${s.name?'Aucun DLC pour ce jeu.':'Données boutique indisponibles.'}</div>`}`;
  shotsBind();
  achBind(id);
  bindGuide();
  const b=$('#gA');if(b)b.onclick=()=>{addGoal({type:'game_ach',appid:id,target:100});b.disabled=true;b.textContent='🎯 Objectif en cours'};
  if(hist.length>1)chart($('#c1'),{data:{labels:hist.map(x=>fshort(x.t)),datasets:[{type:'line',...lineDS('Heures',hist.map(x=>x.g.hours),COL.cy)},{type:'line',...lineDS('Succès',hist.map(x=>x.g.ach_unlocked??null),COL.vi,{fill:false,yAxisID:'y2'})}]},options:{scales:{y2:{position:'right',grid:{display:false}}}}});
  animBars();
}
function bindGuide(){
  const p=$('#guide'),b=$('#gGuide');if(!p||!b)return;
  const close=()=>{p.classList.remove('on');p.setAttribute('aria-hidden','true');if('inert' in p)p.inert=true;document.body.classList.remove('guide-open');if(b.isConnected)b.focus()};
  const open=()=>{p.classList.add('on');p.setAttribute('aria-hidden','false');if('inert' in p)p.inert=false;document.body.classList.add('guide-open');const x=$('#guideX');if(x)x.focus()};
  b.onclick=open;p.onclick=e=>{if(e.target===p)close()};
  const x=$('#guideX');if(x)x.onclick=close;
  p.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
    if(e.key!=='Tab')return;
    const f=[...p.querySelectorAll('a[href],button:not([disabled])')];if(!f.length)return;
    const i=f.indexOf(document.activeElement);
    if(e.shiftKey&&i<=0){e.preventDefault();f.at(-1).focus()}
    else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}
  };
  p.setAttribute('aria-hidden','true');if('inert' in p)p.inert=true;
}
/* ---- Succès Steam détaillés ---- */
/* Icônes de succès : le CDN « shared » sert tous les fichiers (l'ancien « cdn.akamai » répond 404 pour les jeux récents). Repli : ancien CDN, puis pastille 🏆. */
const ACH_CDN='https://shared.fastly.steamstatic.com/community_assets/images/apps/',ACH_CDN2='https://cdn.akamai.steamstatic.com/steamcommunity/public/images/apps/';
function achIco(f,ap){return !f?'':/^https?:/.test(f)?f:ACH_CDN+ap+'/'+f}
document.addEventListener('error',e=>{const i=e.target;if(!i||i.tagName!=='IMG'||!i.closest||!i.closest('.ach'))return;
  if(i.dataset.fb){const u=i.dataset.fb;delete i.dataset.fb;i.src=u}else{const ph=document.createElement('span');ph.className='ach-ph';ph.setAttribute('aria-hidden','true');ph.textContent='🏆';i.replaceWith(ph)}},true);
function achRar(p){if(p==null)return null;return p<5?['Très rare','r1']:p<10?['Rare','r2']:p<30?['Peu commun','r3']:['Commun','r4']}
function achState(){return{f:sessionStorage.getItem('achF')||'all',s:sessionStorage.getItem('achS')||'rar'}}
function achRows(id){
  const G=D.sach?.games?.[id];if(!G)return'';const {f,s}=achState();
  let L=G.list.filter(a=>f=='all'||(f=='ok'?a.u:!a.u));
  const cmp={rar:(a,b)=>(a.p??101)-(b.p??101),date:(a,b)=>(b.t||0)-(a.t||0)||(b.p??0)-(a.p??0),nom:(a,b)=>a.n.localeCompare(b.n,'fr')}[s];
  L=L.slice().sort(cmp);
  if(!L.length)return`<div class="glass empty">${f=='ok'?'Aucun succès obtenu pour l’instant.':'Tous les succès sont obtenus 🎉'}</div>`;
  return L.map(a=>{const r=achRar(a.p),hid=a.h&&!a.u,desc=a.d?esc(a.d):'<i>Description masquée par Steam</i>';
    return`<div class="ach${a.u?' ok':''}"><img loading="lazy" decoding="async" width="48" height="48" src="${esc(achIco(a.u?a.i:(a.g||a.i),id))}" ${/^https?:/.test(a.u?a.i:(a.g||a.i))?'':`data-fb="${esc(ACH_CDN2+id+'/'+(a.u?a.i:(a.g||a.i)))}"`} alt=""><div class="at">
    <b>${esc(a.n)}</b>${hid?`<span class="ad hid"><span class="hm">🔒 Succès caché</span> <button class="px px-gh arv" type="button" aria-expanded="false">Révéler</button><span class="rv" hidden>${desc}</span></span>`:`<span class="ad">${desc}</span>`}
    <span class="am">${a.u&&a.t?`<span class="ok">✔ Obtenu le ${fdate(a.t*1000)}</span>`:a.u?'<span class="ok">✔ Obtenu</span>':'<span>À obtenir</span>'}${a.p!=null?`<span>${fnum(a.p,1)} % des joueurs</span>`:''}${r?`<span class="rb ${r[1]}">${r[0]}</span>`:''}</span></div></div>`}).join('');
}
function achBlock(id){
  const G=D.sach?.games?.[id];if(!G||!G.total)return'';const {f,s}=achState(),ok=G.unlocked,t=G.total,pc=Math.round(100*ok/t);
  const seg=(k,l,n)=>`<button class="px px-gh${f==k?' on':''}" data-af="${k}" aria-pressed="${f==k}">${l} <small>${n}</small></button>`;
  const so=(k,l)=>`<button class="px px-gh${s==k?' on':''}" data-as="${k}" aria-pressed="${s==k}">${l}</button>`;
  return`<h2>Succès</h2><div class="glass achp"><div class="ah"><b>${ok} / ${t}</b><span>${pc} % obtenus</span></div><div class="pxbar" role="progressbar" aria-valuemin="0" aria-valuemax="${t}" aria-valuenow="${ok}" aria-label="Succès obtenus"><i style="width:${pc}%"></i></div></div>
  <div class="achtool"><div class="achseg" id="achF">${seg('ok','Obtenus',ok)}${seg('todo','À obtenir',t-ok)}${seg('all','Tous',t)}</div>
  <div class="achseg" id="achS"><span class="mut">Trier :</span>${so('rar','Rareté')}${so('date','Date')}${so('nom','Nom')}</div></div>
  <div class="achl" id="achL">${achRows(id)}</div>${G.list.some(a=>a.ds)?'<p class="mut achsrc">Descriptions des succès cachés : page publique des statistiques Steam.</p>':''}`;
}
function achBind(id){
  const L=$('#achL');if(!L)return;
  const redraw=()=>{const {f,s}=achState();$$('#achF button').forEach(b=>{b.classList.toggle('on',b.dataset.af==f);b.setAttribute('aria-pressed',b.dataset.af==f)});$$('#achS button').forEach(b=>{b.classList.toggle('on',b.dataset.as==s);b.setAttribute('aria-pressed',b.dataset.as==s)});L.innerHTML=achRows(id)};
  $$('#achF button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('achF',b.dataset.af);redraw()});
  $$('#achS button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('achS',b.dataset.as);redraw()});
  L.onclick=e=>{const b=e.target.closest('.arv');if(!b)return;const r=b.parentNode.querySelector('.rv'),o=r.hidden;r.hidden=!o;b.setAttribute('aria-expanded',o);b.textContent=o?'Masquer':'Révéler'};
}
function compet(){
  app.innerHTML=`<h2>Jeux compétitifs</h2><div class="list">
   ${[['valorant','🎯','Valorant',D.vh?'Blood#7629 · HenrikDev':'Blood#7629 · tracker.gg',D.vh||D.vOk.length?'Connecté':trnStatus(D.val),'var(--val)'],['rl','🚗','Rocket League',D.rlm&&!D.rOk.length?'443Blood · Epic · captures tracker.gg':'443Blood · Epic · tracker.gg',D.rOk.length?'Connecté':D.rlm?'Saisie manuelle':trnStatus(D.rl),'var(--rl)'],['cod','🔫','Call of Duty Mobile','Capture d\'écran après chaque partie',D.cod.length?D.cod.length+' parties':'Aucune partie','var(--cod)']]
    .map(([r,i,n,d,s,c])=>`<a class="glass tile" style="--c:${c}" href="#/${r}"><span class="ic">${i}</span><span class="n"><b>${n}</b><small class="mut">${d}</small></span><span class="pill ${/Connecté|parties|manuelle/.test(s)?'ok':'warn'}">${esc(s)}</span><span class="chev">›</span></a>`).join('')}</div>
   <div style="margin-top:1rem">${codBtn('full')}</div><a class="glass tile" style="--c:var(--vi);margin-top:.7rem" href="#/bilan"><span class="ic">📊</span><span class="n"><b>Bilan de la semaine</b><small class="mut">Cette semaine vs la précédente + coaching</small></span><span class="chev">›</span></a>
   <h2>Comment ça marche</h2><div class="glass desc"><b>Valorant</b> : relevé automatique à 18 h et 1 h (heure de Paris) via l'API HenrikDev (non officielle) : rang, RR, parties et détails.<br><br><b>Rocket League</b> : replays ballchasing relevés à 18 h et 1 h (heure de Paris).<br><br><b>COD Mobile</b> : appuie sur « Ajouter une partie », glisse la capture du tableau des scores, valide. Les stats sont lues automatiquement et un commentaire te confirme les valeurs (tu peux les corriger en modifiant la demande).</div>`;
}
const TRN={valorant:{name:'Valorant',color:'#ff4655',id:'Blood#7629',hist:()=>D.val,
  keys:['rank','peakRank','matchesPlayed','matchesWinPct','kDRatio','kDARatio','headshotsPercentage','damagePerRound','scorePerRound','kills','deaths','assists','aces','clutches','firstBloods','timePlayed'],
  chartKeys:['kDRatio','headshotsPercentage','matchesWinPct','damagePerRound'],ghost:['Rang','Rang max','Parties','Victoires %','K/D','HS %','ADR','Score/round']},
 rl:{name:'Rocket League',color:'#3b82f6',id:'443Blood · Epic',hist:()=>D.rl,
  keys:['rating','tier','division','matchesPlayed','winStreak','wins','goals','assists','saves','shots','goalShotRatio','mVPs','score'],
  chartKeys:['wins','goals','saves','mVPs'],ghost:['1v1 MMR','2v2 MMR','3v3 MMR','Victoires','Buts','Arrêts','Tirs','MVP']}};
function tracker(key){
  const c=TRN[key],H=c.hist(),ok=trnOk(H),last=ok.at(-1),lastTry=H.at(-1);
  let h=`<div class="cover glass solid" style="background:radial-gradient(120% 120% at 0 0,${c.color}66,transparent 65%)"><div class="ttl"><h3>${c.name}</h3><span class="pill">${esc(c.id)}</span><span class="pill">tracker.gg</span></div></div>`;
  if(!last){
    app.innerHTML=h+`<div class="glass wait"><div class="ico">🔑</div><h3>En attente de clé Tracker Network</h3><p class="mut">Les stats (rangs, MMR, K/D, % de victoire…) s'afficheront ici automatiquement dès que l'API tracker.gg acceptera la clé. Relevé mercredi et dimanche à minuit (heure de Paris).</p>
    ${lastTry?`<span class="pill warn">Dernier essai ${fdate(lastTry.fetched_at)} : ${esc(lastTry.http?'HTTP '+lastTry.http+(lastTry.http==401?' — clé refusée':''):lastTry.status)}</span>`:''}</div>
    <h2>Aperçu</h2><div class="stats ghost">${c.ghost.map(k=>stat(k,'000')).join('')}</div><div class="glass chart" style="display:flex;align-items:center;justify-content:center;color:var(--mut)">📈 Graphiques de progression</div>${key=='rl'?goalsBlock(['rl_rank']):''}`;if(key=='rl'){bindGoalDel(()=>tracker('rl'));animBars()}return}
  const ov=overview(last),fmt=s=>s?esc(s.displayValue??fnum(s.value,2)):'—';
  const tile=(k,s)=>s?`<div class="glass stat"><div class="k">${esc(s.displayName||k)}</div><div class="v">${s.metadata?.iconUrl?`<span class="tier"><img src="${esc(s.metadata.iconUrl)}" alt="">${esc(s.metadata.tierName||s.displayValue)}</span>`:fmt(s)}</div>${s.percentile!=null?`<div class="d">Top ${fnum(100-s.percentile,1)} %</div>`:''}</div>`:'';
  const ks=Object.keys(ov?.stats||{}),order=[...c.keys.filter(k=>ks.includes(k)),...ks.filter(k=>!c.keys.includes(k))];
  const others=segs(last).filter(s=>s!==ov&&s.stats);
  h+=`<h2>${esc(ov?.metadata?.name||'Vue d\'ensemble')}</h2><div class="stats">${order.map(k=>tile(k,ov.stats[k])).join('')||'<div class="glass empty">Aucune stat.</div>'}</div>
  ${others.length?`<h2>${key=='rl'?'Playlists':'Par mode / saison'}</h2><div class="seg">${others.map((s,i)=>`<button class="${i?'':'on'}" data-i="${i}">${esc(s.metadata?.name||s.attributes?.key||s.type)}</button>`).join('')}</div><div id="segv"></div>`:''}
  <h2>Progression</h2><div class="glass chart"><canvas id="c1"></canvas></div>
  <h2>Historique</h2><div class="glass tbl"><table><tr><th>Date</th>${c.chartKeys.map(k=>`<th>${esc(S(ov,k)?.displayName||k)}</th>`).join('')}</tr>${ok.slice().reverse().map(x=>`<tr><td>${fdate(x.fetched_at)}</td>${c.chartKeys.map(k=>`<td>${fmt(S(overview(x),k))}</td>`).join('')}</tr>`).join('')}</table></div>`;
  if(key=='rl')h+=goalsBlock(['rl_rank']);
  app.innerHTML=h;if(key=='rl'){bindGoalDel(()=>tracker('rl'));animBars()}
  const showSeg=i=>{$('#segv').innerHTML=`<div class="stats">${Object.entries(others[i].stats).map(([k,v])=>tile(k,v)).join('')}</div>`;$$('.seg button').forEach(b=>b.classList.toggle('on',b.dataset.i==i))};
  if(others.length){$$('.seg button').forEach(b=>b.onclick=()=>showSeg(+b.dataset.i));showSeg(0)}
  const ds=key=='rl'?segs(last).filter(s=>s.type=='playlist'&&S(s,'rating')).map((s,i)=>lineDS(s.metadata?.name,ok.map(x=>num(segs(x).find(y=>y.metadata?.name==s.metadata?.name)?.stats?.rating?.value)),PAL[i%8],{fill:false}))
     :c.chartKeys.map((k,i)=>lineDS(S(ov,k)?.displayName||k,ok.map(x=>sv(x,k)),PAL[i],{fill:false}));
  chart($('#c1'),{type:'line',data:{labels:ok.map(x=>fshort(x.fetched_at)),datasets:ds},options:{plugins:{title:{display:key=='rl',text:'MMR par playlist'}}}});
}
const COD_OBJ=new Set(['Point stratégique','Domination','Contrôle','Prise d\'otage']);
const mmss=v=>v==null?'—':`${String(Math.floor(v/60)).padStart(2,'0')}:${String(Math.round(v%60)).padStart(2,'0')}`;
function codAgg(a){const n=k=>a.some(x=>num(x[k])!=null);return{n:a.length,wr:wr(a),kd:kdOf(a),k:avg(a,'kills'),d:avg(a,'deaths'),as:avg(a,'assists'),score:avg(a,'score'),dmg:avg(a,'damage'),imp:avg(a,'impact'),acc:avg(a,'accuracy_pct'),obj:avg(a,'objective_time_s'),cap:avg(a,'capture_kills'),place:avg(a,'placement')}}
/* Ventilation : colonnes communes à tous les modes ; temps sur objectif / élim. en capture uniquement pour les modes à objectif, score seulement par mode (pas comparable entre modes) */
function codBreakHTML(m,key,title,oneMode){const g={};m.forEach(x=>(g[x[key]||'Inconnu']??=[]).push(x));const E=Object.entries(g).sort((a,b)=>b[1].length-a[1].length);if(!E.length)return '';
  const byMode=key=='mode',hasBR=m.some(x=>x.type=='BR'),hasMP=m.some(x=>(x.type||'MP')=='MP'),showObj=hasMP&&(byMode||(oneMode&&COD_OBJ.has(oneMode)));
  const pct=v=>v==null?'—':fnum(v,1)+' %';
  const head=`<tr><th>${byMode?'Mode':'Carte'}</th><th>Parties</th><th>Vict.</th>${hasBR?'<th>Class. moy.</th>':''}${hasMP?'<th>Score moy.</th>':''}<th>K/D</th><th>É/M/A moy.</th><th>Dégâts</th>${hasMP?'<th>Impact</th>':''}<th>Précision</th>${showObj?'<th>Tps objectif</th><th>Élim. capture</th>':''}</tr>`;
  const row=([k,a])=>{const s=codAgg(a),isBR=a.every(x=>x.type=='BR'),objMode=byMode?COD_OBJ.has(k):(oneMode?COD_OBJ.has(oneMode):a.some(x=>COD_OBJ.has(x.mode)));
    return `<tr><td><b>${esc(k)}</b>${isBR?' <span class="pill">BR</span>':''}</td><td>${s.n}</td><td>${fnum(s.wr,0)} %</td>${hasBR?`<td>${isBR?fnum(s.place,1):'<span class="mut" title="Sans objet (multijoueur)">n/a</span>'}</td>`:''}${hasMP?`<td>${isBR?'<span class="mut" title="Score non comparable (BR)">n/a</span>':fnum(s.score,0)}</td>`:''}<td>${fnum(s.kd,2)}</td><td>${fnum(s.k,1)} / ${fnum(s.d,1)} / ${fnum(s.as,1)}</td><td>${fnum(s.dmg,0)}</td>${hasMP?`<td>${isBR?'<span class="mut">n/a</span>':fnum(s.imp,0)}</td>`:''}<td>${pct(s.acc)}</td>${showObj?(objMode&&!isBR?`<td>${mmss(s.obj)}</td><td>${fnum(s.cap,1)}</td>`:'<td class="mut" title="Sans objet pour ce mode">n/a</td><td class="mut">n/a</td>'):''}</tr>`};
  return `<h2>${title}</h2><div class="glass tbl"><table>${head}${E.map(row).join('')}</table></div>`}
function codBestWorst(m){const R=codMapRank(m);
  if(!R.ok)return `<p class="mut" style="font-size:.85rem">🗺️ Meilleure / pire carte : pas assez de parties — il faut au moins ${R.min} parties multijoueur sur 2 cartes ou plus (${R.eligible} carte${R.eligible>1?'s':''} éligible${R.eligible>1?'s':''} sur ${R.maps}).</p>`;
  const card=(s,ic,lab,c)=>`<div class="glass pad" style="border-left:3px solid ${c}"><small class="mut">${ic} ${lab}</small><br><b style="font-size:1.1rem">${esc(s.map)}</b><br><small>${s.n} parties · ${fnum(s.wr,0)} % vict. · K/D ${fnum(s.kd,2)}</small></div>`;
  return `<div class="two" style="margin-top:.6rem">${card(R.best,'🏆','Meilleure carte','var(--gr)')}${card(R.worst,'⚠️','Carte la plus difficile','var(--bad)')}</div><p class="mut" style="font-size:.78rem">Classement calculé (taux de victoire + K/D, multijoueur uniquement, cartes avec au moins ${R.min} parties).</p>`}
/* ========== COD : carte de joueur (snapshot profil, saisie app + synchro) ========== */
function codCardHTML(){const c=D.codCard;const pend=LS.get('gt-cod-card',null);
  const v=pend||c;if(!v)return `<h2>Carte de joueur</h2><div class="glass empty">Aucun snapshot de profil. <a href="#/cod/profil">Ajouter ma carte de joueur ›</a></div>`;
  const rk=['MP','BR'].map(m=>{const r=D.ranks[m]?.at(-1);return r?`${m=='MP'?'MJ':'BR'} : ${esc(r.label)}`:null}).filter(Boolean).join(' · ');
  return `<h2>Carte de joueur ${pend?'<span class="pill warn">📲 modifiée sur cet appareil</span>':''}</h2><div class="glass pad cod-card">
   <div class="cod-id"><img src="assets/cod-hero-mobile.webp" alt=""><div><b style="font-size:1.25rem">${esc(v.player||'NVCBlood')}</b><br><small class="mut">${v.clan?'Clan '+esc(v.clan)+' · ':''}Niveau ${fnum(v.level)}${v.ranked_season?' · Classé '+esc(v.ranked_season):''}</small></div>
   <div class="cod-likes">❤️<b>${fnum(v.likes)}</b><small>J'aime</small></div></div>
   ${v.legendary_count?`<p style="margin:.5rem 0 0">🏆 <b>${fnum(v.legendary_count.MP)}× Légendaire</b> en multijoueur · <b>${fnum(v.legendary_count.BR)}×</b> en Battle Royale <small class="mut">(fois atteint, +1 automatique à chaque nouveau passage)</small></p>`:''}
   ${rk?`<p style="margin:.5rem 0 0">🎖️ Rangs actuels (saisis le ${fdate(D.ranks.MP?.at(-1)?.date||D.ranks.BR?.at(-1)?.date)}) : <b>${rk}</b></p>`:''}
   ${v.season_snapshot?`<details style="margin-top:.5rem"><summary>Détails de saison (lecture approximative)</summary><p class="mut" style="font-size:.85rem">${esc(v.season_snapshot.label||'')} : ${(v.season_snapshot.badges||[]).map(b=>esc(b.label)+' : '+esc(b.value)).join(' · ')}${v.season_snapshot.best_player_rate_pct!=null?` · Taux meilleur joueur ${fnum(v.season_snapshot.best_player_rate_pct,2)} % (valeur ${fnum(v.season_snapshot.best_player_value)})`:''}</p></details>`:''}
   <p class="mut" style="font-size:.78rem;margin:.5rem 0 0">Snapshot du ${fdate(v.date)} · ${esc(v.source||'')}. L'identifiant de compte n'est jamais stocké ni affiché.</p>
   ${pend?syncAll():''}
   <a class="btn ghost full" style="margin-top:.5rem" href="#/cod/profil">✏️ Mettre à jour ma carte</a></div>`}
function codCardForm(){const c=LS.get('gt-cod-card',null)||D.codCard||{};
  app.innerHTML=`<h2>Ma carte de joueur</h2><p class="mut" style="font-size:.88rem">Mise à jour manuelle (niveau, clan, J'aime vus sur ton profil en jeu). Enregistrée sur cet appareil, puis synchronisable vers GitHub. Ne saisis jamais ton identifiant de compte.</p>
  <form class="glass form" id="cpf" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:.6rem">
   <label>Niveau<input name="level" type="text" inputmode="numeric" required value="${c.level??''}"></label>
   <label>Clan<input name="clan" type="text" value="${esc(c.clan||'')}" placeholder="ex. Nova_Core_EsPort"></label>
   <label>J'aime<input name="likes" type="text" inputmode="numeric" value="${c.likes??''}"></label>
   <label>Saison classée<input name="season" type="text" value="${esc(c.ranked_season||'')}" placeholder="ex. S3"></label>
   <label>Fois Légendaire — Multijoueur<input name="legMP" type="text" inputmode="numeric" value="${c.legendary_count?.MP??''}"></label>
   <label>Fois Légendaire — Battle Royale<input name="legBR" type="text" inputmode="numeric" value="${c.legendary_count?.BR??''}"></label>
   <label>Date du snapshot<input name="date" type="date" required value="${(c.date||new Date().toISOString().slice(0,10)).slice(0,10)}"></label>
   <div style="grid-column:1/-1"><button class="btn full" type="submit">💾 Enregistrer</button></div></form>`;
  $('#cpf').onsubmit=e=>{e.preventDefault();const f=e.target,level=parseInt(f.level.value,10),likes=f.likes.value.trim()?parseInt(f.likes.value.replace(/\D/g,''),10):null;
   if(!(level>0))return toast('⚠️ Niveau invalide');
   if(!LS.set('gt-cod-card',{player:'NVCBlood',legendary_count:{MP:parseInt(f.legMP.value,10)||0,BR:parseInt(f.legBR.value,10)||0},level,clan:f.clan.value.trim(),likes,ranked_season:f.season.value.trim()||null,date:f.date.value,source:'saisie dans l\'app',season_snapshot:D.codCard?.season_snapshot||null}))return toast('⚠️ Enregistrement local impossible');
   toast('✅ Carte mise à jour — pense à Synchroniser');go('#/cod')}}
/* ========== page COD ========== */
function codFBind(){const a=$('#fmode'),b=$('#fmap'),r=$('#freset');if(a)a.onchange=()=>{sessionStorage.setItem('codMode',a.value);sessionStorage.removeItem('codMap');cod()};if(b)b.onchange=()=>{sessionStorage.setItem('codMap',b.value);cod()};if(r)r.onclick=()=>{sessionStorage.removeItem('codMode');sessionStorage.removeItem('codMap');cod()}}
function cod(){
  let m=D.cod;
  let h=`<div class="cod-hero glass"><picture><source media="(max-width:700px)" srcset="assets/cod-hero-mobile.webp"><img src="assets/cod-hero.webp" width="1600" height="633" decoding="async" alt="Opérateur COD Mobile de NVCBlood et son chien, hangar U.A.C" fetchpriority="high"></picture><div class="cod-hero-ov"><h3>Call of Duty Mobile</h3><span class="pill">NVCBlood${D.codCard?.clan?' · '+esc(D.codCard.clan):''}</span>${D.codCard?`<span class="pill">Niveau ${fnum(D.codCard.level)}</span>`:''}</div></div>${codCardHTML()}${codBtn('full')}${codSyncBox()}`;
  h+=ranksHTML()+goalsBlock(['cod_rank'],'Objectifs de rang')+career();
  const tf=sessionStorage.getItem('codType')||'all',all=m;
  h+=`<h2>Parties enregistrées</h2><div class="seg" id="tseg">${[['all','Tout'],['MP','Multijoueur'],['BR','Battle Royale']].map(([k,n])=>`<button class="${k==tf?'on':''}" data-t="${k}">${n} (${k=='all'?all.length:all.filter(x=>(x.type||'MP')==k).length})</button>`).join('')}</div>`;
  if(tf!='all')m=all.filter(x=>(x.type||'MP')==tf);
  const fm=sessionStorage.getItem('codMode')||'',fp=sessionStorage.getItem('codMap')||'',ML=[...new Set(m.map(x=>x.mode).filter(Boolean))].sort(),PL=[...new Set(m.filter(x=>!fm||x.mode==fm).map(x=>x.map).filter(Boolean))].sort();
  const fmOk=ML.includes(fm)?fm:'',fpOk=PL.includes(fp)?fp:'';
  h+=`<div class="tool" style="margin:.5rem 0;gap:.5rem;display:flex;flex-wrap:wrap"><label class="mut" style="font-size:.8rem;display:grid;gap:.2rem;flex:1 1 150px">Mode<select id="fmode" class="sel"><option value="">Tous les modes</option>${ML.map(x=>`<option${x==fmOk?' selected':''}>${esc(x)}</option>`).join('')}</select></label><label class="mut" style="font-size:.8rem;display:grid;gap:.2rem;flex:1 1 150px">Carte<select id="fmap" class="sel"><option value="">Toutes les cartes</option>${PL.map(x=>`<option${x==fpOk?' selected':''}>${esc(x)}</option>`).join('')}</select></label>${fmOk||fpOk?'<button class="btn ghost sm" id="freset" style="align-self:end">✕ Filtres</button>':''}</div>`;
  if(fmOk)m=m.filter(x=>x.mode==fmOk);if(fpOk)m=m.filter(x=>x.map==fpOk);
  if(!m.length){app.innerHTML=h+`<div class="glass wait"><div class="ico">📸</div><h3>Aucune partie pour l'instant</h3><p class="mut">Après chaque partie, envoie la capture du tableau des scores : les stats sont lues automatiquement et apparaissent ici (K/D, tendances, taux de victoire, moyennes par mode, comparaison hebdo).</p></div>
   <h2>Aperçu</h2><div class="stats ghost">${['Parties','K/D','Victoires %','Élim. moy.'].map(k=>stat(k,'000')).join('')}</div>`;careerCharts();codBind();codSyncBind();codFBind();bindGoalDel(cod);animBars();return}
  const lab=m.map(x=>fshort(x.date)),kd=m.map(x=>num(x.kd)??(num(x.kills)!=null&&num(x.deaths)!=null?(x.deaths?x.kills/x.deaths:x.kills):null)),roll=m.map((_,i)=>kdOf(m.slice(Math.max(0,i-9),i+1)));
  const now=Date.now(),DAY=864e5,w1=m.filter(x=>now-new Date(x.date)<7*DAY),w0=m.filter(x=>{const t=now-new Date(x.date);return t>=7*DAY&&t<14*DAY});
  const modes={};m.forEach(x=>(modes[x.mode||'Inconnu']??=[]).push(x));
  const row=(n,fn,d)=>{const a=fn(w1),b=fn(w0),dl=a!=null&&b!=null?a-b:null;return `<tr><td>${n}</td><td>${fnum(a,d)}</td><td>${fnum(b,d)}</td><td class="${dl>0?'up':dl<0?'down':''}">${dl==null?'—':(dl>0?'▲ +':dl<0?'▼ ':'')+fnum(dl,d)}</td></tr>`};
  const isBR=tf=='BR';
  h+=`<div class="stats">${stat('Parties',m.length,fmOk||fpOk?[fmOk,fpOk].filter(Boolean).join(' · '):'')}${m.some(x=>x.placement!=null)?stat('Classement moy. (BR)',fnum(avg(m,'placement'),1),'Top 1 : '+m.filter(x=>x.placement==1).length):''}${m.some(x=>x.damage!=null)?stat('Dégâts moy.',fnum(avg(m,'damage'),0)):''}${stat('K/D global',fnum(kdOf(m),2),'10 dern. : '+fnum(roll.at(-1),2))}${stat('Victoires',fnum(wr(m),0)+' %')}${stat('Élim. moy.',fnum(avg(m,'kills'),1),'Morts moy. '+fnum(avg(m,'deaths'),1))}${stat('Précision moy.',avg(m,'accuracy_pct')!=null?fnum(avg(m,'accuracy_pct'),1)+' %':'—')}${stat('Impact moy.',fnum(avg(m,'impact'),0))}${fmOk&&COD_OBJ.has(fmOk)?stat('Tps objectif moy.',mmss(avg(m,'objective_time_s')),'Élim. capture moy. '+fnum(avg(m,'capture_kills'),1)):''}${stat('Dégâts / manche',fnum(avg(m,'avg_damage_per_round'),0),'moyenne')}${stat('Premières élim.',fnum(sum(m,'first_kills')),'total')}</div>
  <a class="glass tile" style="--c:var(--cod);margin-top:.7rem" href="#/cod/modes"><span class="ic">📊</span><span class="n"><b>Stats par mode</b><small class="mut">MJ par mode et carte · BR par format et carte</small></span><span class="chev">›</span></a>
  <p class="mut" style="font-size:.8rem">Touche une partie de l'historique pour voir le détail (duels, médailles…).</p>
  <div class="glass chart"><canvas id="c1"></canvas></div><div class="two"><div class="glass chart"><canvas id="c2"></canvas></div><div class="glass chart"><canvas id="c4"></canvas></div></div><div class="glass chart"><canvas id="c3"></canvas></div>
  <h2>7 derniers jours vs 7 précédents</h2><div class="glass tbl"><table><tr><th></th><th>7 j</th><th>Avant</th><th>Écart</th></tr>${row('Parties',a=>a.length,0)+row('K/D',kdOf,2)+row('Élim. moy.',a=>avg(a,'kills'),1)+row('Morts moy.',a=>avg(a,'deaths'),1)+row('Score moy.',a=>avg(a,'score'),0)+row('Victoires %',wr,0)}</table></div>
  ${fmOk?'':codBreakHTML(m,'mode','Par mode')}${fpOk?'':codBreakHTML(m,'map','Par carte',fmOk)}${fpOk||tf=='BR'?'':codBestWorst(m)}
  <h2>Historique</h2><div class="glass tbl"><table><tr><th>Date</th><th>Type</th><th>Mode</th><th>Carte</th><th>Rés.</th><th>K</th><th>D</th><th>A</th><th>K/D</th><th></th></tr>${m.slice().reverse().map(x=>`<tr data-m="${m.indexOf(x)}" style="cursor:pointer"><td>${fdate(x.date)}</td><td>${x.type=='BR'?'BR':'MJ'}</td><td>${esc(x.mode||'—')}${x.placement!=null?' · #'+x.placement:''}</td><td>${esc(x.map||'—')}</td><td>${x.type=='BR'?(x.placement!=null?(x.placement==1?'🏆':'')+'#'+x.placement:'—'):{win:'✅',loss:'❌',draw:'➖'}[x.result]||'—'}</td><td>${x.kills??'—'}</td><td>${x.deaths??'—'}</td><td>${x.assists??'—'}</td><td>${fnum(num(x.kd),2)}</td><td>${x.screenshot?`<button class="btn ghost sm" data-s="${esc(x.screenshot)}">🖼️</button>`:''}${x.issue?` <a href="https://github.com/Blood63/gaming-tracker/issues/${x.issue}" target="_blank" rel="noopener">#${x.issue}</a>`:''}</td></tr>`).join('')}</table></div>`;
  app.innerHTML=h;careerCharts();codBind();codSyncBind();codFBind();bindGoalDel(cod);animBars();$$('[data-s]').forEach(b=>b.onclick=e=>{e.stopPropagation();lb(b.dataset.s)});$$('tr[data-m]').forEach(r=>r.onclick=e=>{if(!e.target.closest('a'))go('#/cod/'+encodeURIComponent(codKey(m[+r.dataset.m])))});
  chart($('#c1'),{type:'line',data:{labels:lab,datasets:[lineDS('K/D par partie',kd,COL.or,{fill:false,showLine:false,pointRadius:5}),lineDS('Moyenne glissante (10)',roll,COL.cy)]},options:{plugins:{title:{display:true,text:'K/D'}}}});
  chart($('#c2'),{type:'line',data:{labels:lab,datasets:[lineDS('Éliminations',m.map(x=>num(x.kills)),COL.gr,{fill:false}),lineDS('Morts',m.map(x=>num(x.deaths)),COL.bad,{fill:false})]},options:{scales:{y:{beginAtZero:true}},plugins:{title:{display:true,text:'Éliminations / morts'}}}});
  chart($('#c4'),{type:'line',data:{labels:lab,datasets:[lineDS('Score',m.map(x=>num(x.score)),COL.vi)]},options:{plugins:{legend:{display:false},title:{display:true,text:'Score par partie'}}}});
  chart($('#c3'),{type:'line',data:{labels:lab,datasets:[lineDS('Cumulé %',m.map((_,i)=>wr(m.slice(0,i+1))),COL.pk),lineDS('10 dernières %',m.map((_,i)=>wr(m.slice(Math.max(0,i-9),i+1))),COL.cy,{fill:false})]},options:{scales:{y:{min:0,max:100}},plugins:{title:{display:true,text:'Taux de victoire'}}}});
}
const eur=v=>v==null?'—':Number(v).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const SICON={cpu:'🧠',mb:'🧩',ram:'💾',ssd:'💽',gpu:'🎴',cooler:'❄️',psu:'🔌',case:'🗄️',wifi:'📶',build:'🔧',kb:'⌨️',mouse:'🖱️',pad:'🎮',padpack:'🎒',phone:'📱'};
const scCol=v=>v>=9?'var(--gr)':v>=7?'var(--cy)':v>=5?'var(--warn)':'var(--bad)';
function setupPage(){ setTimeout(()=>{$$('[data-exp]').forEach(el=>{const b=el.querySelector('.exph');if(b)b.onclick=()=>{const p=el.querySelector('.expb');const open=p.style.display!='none';p.style.display=open?'none':'';b.textContent=open?'Détails ›':'Masquer ‹'}})},0);
  const S=D.setup;if(!S){app.innerHTML='<div class="glass wait"><div class="ico">🖥️</div><h3>Setup indisponible</h3></div>';return}
  const cats=S.categories.filter(c=>S.items.some(i=>i.cat==c.id)),tot=S.items.reduce((a,i)=>a+(i.price||0),0),unk=S.items.filter(i=>i.price==null).length;
  const g=S.groups?.pc,ct=c=>S.items.filter(i=>i.cat==c).reduce((a,i)=>a+(i.price||0),0);
  const link=i=>i.url||'https://www.idealo.fr/prechcat.html?q='+encodeURIComponent(i.name);
  const card=i=>`<div class="glass row" data-exp="1" style="align-items:flex-start"><span class="ic" style="font-size:1.6rem;width:44px;text-align:center;flex:none">${SICON[i.id]||S.categories.find(c=>c.id==i.cat)?.icon||'📦'}</span><span class="n"><b>${esc(i.name)}</b>${i.to_confirm?' <span class="pill warn">à confirmer</span>':''}${i.spec?`<br><small>${esc(i.spec)}</small>`:''}${i.notes?`<br><small class="mut">${esc(i.notes)}</small>`:''}${i.date?`<br><small class="mut">Acheté le ${fdate(i.date)}</small>`:''}${i.value_score!=null||i.quality_score!=null?`<br><span style="display:inline-flex;gap:.35rem;flex-wrap:wrap;margin-top:.2rem">${i.quality_score!=null?`<span class="pill" style="color:${scCol(i.quality_score)};border-color:${scCol(i.quality_score)}66">⭐ Qualité ${i.quality_score}/10</span>`:''}${i.value_score!=null?`<span class="pill" style="color:${scCol(i.value_score)};border-color:${scCol(i.value_score)}66">💶 Qualité-prix ${i.value_score}/10</span>`:''}</span>`:''}<span class="expb" style="display:none">${i.quality_note?`<small class="mut" style="display:block;line-height:1.3"><b>Qualité :</b> ${esc(i.quality_note)}</small>`:''}${i.value_note?`<small class="mut" style="display:block;line-height:1.3"><b>Prix :</b> ${esc(i.value_note)}</small>`:''}${i.tip?`<small style="display:block;line-height:1.3;margin-top:.25rem;color:var(--cy)">💡 ${esc(i.tip)}</small>`:''}</span>${i.quality_note||i.value_note||i.tip?'<button type="button" class="exph btn ghost sm" style="margin-top:.3rem">Détails ›</button>':''}<br><a href="${esc(link(i))}" target="_blank" rel="noopener" style="font-size:.82rem">${i.url?'Voir le produit ›':'Comparer les prix ›'}</a></span><span class="p">${i.price!=null?eur(i.price):'<small class="mut">prix ?</small>'}</span></div>`;
  const qq=S.items.filter(i=>i.quality_score!=null&&i.price),qs=qq.length?qq.reduce((a,i)=>a+i.quality_score*i.price,0)/qq.reduce((a,i)=>a+i.price,0):null,sc=S.items.filter(i=>i.value_score!=null&&i.price),vs=sc.length?sc.reduce((a,i)=>a+i.value_score*i.price,0)/sc.reduce((a,i)=>a+i.price,0):null,best=sc.slice().sort((a,b)=>b.value_score-a.value_score)[0],worst=sc.slice().sort((a,b)=>a.value_score-b.value_score)[0];
  app.innerHTML=`<div class="cover glass solid" style="background:radial-gradient(120% 120% at 0 0,rgba(34,211,238,.35),transparent 60%),radial-gradient(100% 100% at 100% 0,rgba(168,85,247,.35),transparent 60%)"><div class="ttl"><h3>Mon setup</h3><span class="pill">${S.items.length} éléments</span><span class="pill">MAJ ${fdate(S.updated)}</span></div></div>
  <div class="stats">${stat('Valeur totale',eur(tot),unk?`${unk} prix inconnu${unk>1?'s':''}`:'')}${qs!=null?stat('Qualité globale',`<span style="color:${scCol(qs)}">${fnum(qs,1)}/10</span>`,'moyenne pondérée par le prix (avis)'):''}${vs!=null?stat('Qualité-prix global',`<span style="color:${scCol(vs)}">${fnum(vs,1)}/10</span>`,'moyenne pondérée par le prix (avis)'):''}${cats.slice(0,2).map(c=>stat(c.icon+' '+c.name,eur(ct(c.id)),S.items.filter(i=>i.cat==c.id).length+' éléments')).join('')}</div>
  <div class="tool" style="margin-top:.8rem"><a class="btn" href="${SETUP_ISSUE}" target="_blank" rel="noopener">➕ Ajouter / modifier</a><a class="btn ghost" href="#/setup/conseils">💡 Conseils d'upgrade</a><a class="btn ghost" href="#/setup/reglages">⚙️ Réglages conseillés</a></div>
  ${best?`<div class="glass pad" style="margin-top:.7rem"><b>💎 Meilleure affaire :</b> ${esc(best.name)} (${best.value_score}/10)<br><b>🤔 Moins rentable :</b> ${esc(worst.name)} (${worst.value_score}/10)<br><small class="mut">Notes « qualité » (tests et avis d'utilisateurs) et « qualité-prix » = avis basés sur les prix du marché français constatés le ${fdate(S.value_date)} (estimations, susceptibles d'évoluer).</small></div>`:''}
  <div class="glass chart" style="height:250px"><canvas id="s1"></canvas></div>
  ${cats.map(c=>`<h2>${c.icon} ${esc(c.name)} <span class="more" style="color:var(--gr)">${eur(ct(c.id))}</span></h2>
   ${c.id=='pc'&&g?`<div class="glass kv" style="margin-bottom:.5rem"><span>Monté par</span><span>${esc(g.assembled_by)}</span><span>Acheté le</span><span>${fdate(g.purchase_date)}</span><span>Total facture</span><span>${eur(g.invoice_total)}</span><span>Garantie</span><span>${esc(g.warranty)} · jusqu'au ${fdate(g.warranty_until)} <small class="up">(${Math.max(0,Math.ceil((new Date(g.warranty_until)-Date.now())/864e5/30.4))} mois restants)</small></span></div>`:''}
   <div class="list">${S.items.filter(i=>i.cat==c.id).map(card).join('')}</div>`).join('')}
  <p class="mut" style="font-size:.8rem;margin-top:1rem">Pour modifier : « Ajouter / modifier » ouvre un formulaire (action, catégorie, nom, prix, date…). L'app se met à jour quelques minutes après. Dépôt public : aucune info personnelle (pas de n° de facture ni d'adresse).</p>`;
  const pc=S.items.filter(i=>i.cat=='pc'&&i.price);
  chart($('#s1'),{type:'doughnut',data:{labels:pc.map(i=>i.name.replace(/^(AMD|Gigabyte GeForce|Gigabyte|Corsair|Kingston|Xigmatek|SilverStone|ASUS) /,'')),datasets:[{data:pc.map(i=>i.price),backgroundColor:[...PAL,'#94a3b8','#f472b6'],borderColor:'#0a0920',borderWidth:3}]},options:{cutout:'60%',plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:11}}},title:{display:true,text:'Répartition du prix du PC'},tooltip:{callbacks:{label:c=>` ${eur(c.raw)} (${fnum(100*c.raw/pc.reduce((a,i)=>a+i.price,0),0)} %)`}}}}});
}
function reglages(){
  const R=D.setup?.settings;if(!R){app.innerHTML='<div class="glass empty">Aucun réglage.</div>';return}
  const sel=sessionStorage.getItem('rg')||'global';
  app.innerHTML=`<h2>Réglages conseillés <span class="pill" style="margin-left:.3rem">${fdate(D.setup.settings_date)}</span></h2>
  <p class="mut" style="margin:.2rem 0 .6rem">Adaptés à ta config : Ryzen 5 5600 · RTX 5070 12 Go · écran 1080p 300 Hz · Xiaomi 14T.</p>
  <div class="seg" id="rseg"><button data-g="global">🛠️ Général</button>${R.games.map((g,i)=>`<button data-g="${i}">${g.icon} ${esc(g.name)}</button>`).join('')}</div><div id="rv"></div>
  <p class="mut" style="font-size:.8rem;margin-top:1rem">Les FPS indiqués sont des estimations (ils varient selon la carte, la scène et les mises à jour). Le Ryzen 5 5600 est le facteur limitant dans les jeux compétitifs à très haut FPS.</p>`;
  const draw=k=>{sessionStorage.setItem('rg',k);$$('#rseg button').forEach(b=>b.classList.toggle('on',b.dataset.g==k));
    if(k=='global'){$('#rv').innerHTML=`<div class="list">${R.global.map(([t,x])=>`<div class="glass pad"><b>${esc(t)}</b><div class="desc" style="padding:.3rem 0 0">${esc(x)}</div></div>`).join('')}</div>`;return}
    const g=R.games[+k];if(!g)return draw('global');
    $('#rv').innerHTML=`<div class="stats" style="grid-template-columns:repeat(2,1fr)">${stat('Objectif',esc(g.goal))}${stat('FPS attendus',`<span style="font-size:1rem">${esc(g.fps)}</span>`)}</div>
    <div class="glass tbl" style="margin-top:.7rem"><table>${g.items.map(([a,b])=>`<tr><td style="white-space:normal;color:var(--mut);width:40%">${esc(a)}</td><td style="white-space:normal"><b>${esc(b)}</b></td></tr>`).join('')}</table></div>`};
  $$('#rseg button').forEach(b=>b.onclick=()=>draw(b.dataset.g));draw(sel);
}
function advice(){
  const S=D.setup,A=(S?.advice||[]).slice().sort((a,b)=>a.prio-b.prio);
  app.innerHTML=`<h2>Conseils d'upgrade <span class="pill" style="margin-left:.3rem">${fdate(S?.advice_date)}</span></h2>
  <div class="list">${A.map(a=>`<div class="glass pad" style="border-left:3px solid ${a.prio<=2?'var(--gr)':a.prio<=4?'var(--cy)':'var(--vi)'}"><div style="display:flex;justify-content:space-between;gap:.6rem;align-items:start"><b style="font-size:1.05rem">${a.prio}. ${esc(a.title)}</b></div>
   <div style="margin:.35rem 0">${(a.tags||[]).map(t=>`<span class="pill">${esc(t)}</span>`).join('')}<span class="pill ${a.cost.startsWith('0')?'ok':'warn'}">💶 ${esc(a.cost)}</span></div>
   <div class="desc" style="padding:0">${esc(a.text)}</div>${(a.links||[]).map(l=>`<a href="${esc(l.u)}" target="_blank" rel="noopener" style="display:inline-block;margin-top:.5rem;font-size:.88rem">${esc(l.t)} ›</a>`).join(' · ')}</div>`).join('')}</div>
  <p class="mut" style="font-size:.8rem;margin-top:1rem">Les coûts sont des estimations (prix constatés en France mi-octobre 2026, susceptibles de varier). Classés par priorité / rapport gain-prix.</p>
  <a class="btn ghost full" href="#/setup" style="margin-top:.6rem">‹ Retour au setup</a>`;
}
function codModes(){
  const m=D.cod,mp=m.filter(x=>(x.type||'MP')=='MP'),br=m.filter(x=>x.type=='BR');
  const grp=(a,f)=>{const g={};a.forEach(x=>(g[f(x)||'Inconnu']??=[]).push(x));return Object.entries(g).sort((a,b)=>b[1].length-a[1].length)};
  const TT={squad:'Escouade',duo:'Duo',solo:'Solo'};
  const mpG=grp(mp,x=>x.mode),brMap=grp(br,x=>x.map),brT=grp(br,x=>TT[x.team_type]||x.team_type);
  const mpRow=([k,a])=>`<tr><td><b>${esc(k)}</b></td><td>${a.length}</td><td>${fnum(kdOf(a),2)}</td><td>${fnum(avg(a,'kills'),1)}</td><td>${fnum(avg(a,'deaths'),1)}</td><td>${fnum(avg(a,'score'),0)}</td><td>${fnum(avg(a,'impact'),0)}</td><td>${avg(a,'accuracy_pct')!=null?fnum(avg(a,'accuracy_pct'),1)+' %':'—'}</td><td>${fnum(wr(a),0)} %</td><td>${a.filter(x=>x.mvp).length}</td></tr>`;
  const brRow=([k,a])=>`<tr><td><b>${esc(k)}</b></td><td>${a.length}</td><td>${fnum(avg(a,'placement'),1)}</td><td>${a.filter(x=>x.placement!=null&&x.placement<=5).length}</td><td>${a.filter(x=>x.placement==1).length}</td><td>${fnum(avg(a,'kills'),1)}</td><td>${fnum(avg(a,'damage'),0)}</td><td>${avg(a,'accuracy_pct')!=null?fnum(avg(a,'accuracy_pct'),1)+' %':'—'}</td><td>${a.filter(x=>x.mvp).length}</td></tr>`;
  const brHead='<tr><th></th><th>Parties</th><th>Class. moy.</th><th>Top 5</th><th>Top 1</th><th>Élim. moy.</th><th>Dégâts moy.</th><th>Précision</th><th>MVP</th></tr>';
  app.innerHTML=`<h2>Multijoueur — par mode (${mp.length})</h2>${mp.length?`<div class="glass chart"><canvas id="m1"></canvas></div>${codBreakHTML(mp,'mode','Détail par mode').replace('<h2>Détail par mode</h2>','<div style="margin-top:.7rem"></div>')}${codBreakHTML(mp,'map','Multijoueur — par carte')}${codBestWorst(mp)}`:'<div class="glass empty">Aucune partie multijoueur.</div>'}
  <h2>Battle Royale — par format (${br.length})</h2>${br.length?`<div class="two"><div class="glass chart"><canvas id="b1"></canvas></div><div class="glass chart"><canvas id="b2"></canvas></div></div><div class="glass tbl" style="margin-top:.7rem"><table>${brHead.replace('<th></th>','<th>Format</th>')}${brT.map(brRow).join('')}</table></div>
  <h2>Battle Royale — par carte</h2><div class="glass tbl"><table>${brHead.replace('<th></th>','<th>Carte</th>')}${brMap.map(brRow).join('')}</table></div>`:'<div class="glass empty">Aucune partie Battle Royale.</div>'}
  <p class="mut" style="font-size:.8rem">Victoire BR = 1ʳᵉ place. Toutes les moyennes sont calculées à partir des parties enregistrées.</p>`;
  if(mp.length)chart($('#m1'),{type:'bar',data:{labels:mpG.map(g=>g[0]),datasets:[{label:'K/D',data:mpG.map(g=>kdOf(g[1])),backgroundColor:COL.cy+'bb',borderRadius:8},{label:'Élim. moy.',data:mpG.map(g=>avg(g[1],'kills')),backgroundColor:COL.vi+'bb',borderRadius:8,yAxisID:'y2'}]},options:{scales:{y:{beginAtZero:true,title:{display:true,text:'K/D'}},y2:{position:'right',beginAtZero:true,grid:{display:false}}},plugins:{title:{display:true,text:'K/D et éliminations par mode'}}}});
  if(br.length){const s=br.slice().sort((a,b)=>new Date(a.date)-new Date(b.date));
    chart($('#b1'),{type:'line',data:{labels:s.map(x=>fshort(x.date)),datasets:[lineDS('Classement',s.map(x=>x.placement),COL.gr,{fill:false}),lineDS('Éliminations',s.map(x=>x.kills),COL.pk,{fill:false,yAxisID:'y2'})]},options:{scales:{y:{reverse:true,min:1,title:{display:true,text:'Classement #'}},y2:{position:'right',beginAtZero:true,grid:{display:false},title:{display:true,text:'Élim.'}}},plugins:{title:{display:true,text:'Classement BR (haut = mieux) et éliminations'}}}});
    chart($('#b2'),{type:'bar',data:{labels:s.map(x=>fshort(x.date)),datasets:[{label:'Dégâts',data:s.map(x=>x.damage),backgroundColor:COL.or+'bb',borderRadius:8}]},options:{scales:{y:{beginAtZero:true}},plugins:{legend:{display:false},title:{display:true,text:'Dégâts infligés BR'}}}});}
}
function codMatch(key){
  // ancien lien par position (#/cod/3) : redirigé vers la clé stable de la partie
  if(/^\d{1,4}$/.test(key)){const o=D.cod[+key],k=o&&codKey(o);if(k){location.replace('#/cod/'+encodeURIComponent(k));return}}
  const x=D.cod[codFind(D.cod,key)];if(!x){app.innerHTML=`<div class="glass wait"><div class="ico">❓</div><h3>Partie introuvable</h3><a class="btn" href="#/cod">Retour</a></div>`;return}
  const R={win:['Victoire','var(--gr)'],loss:['Défaite','var(--bad)'],draw:['Égalité','var(--warn)']}[x.result]||['—','var(--mut)'];
  const d=new Date(x.date).toLocaleString('fr-FR',{...TZ,dateStyle:'full',timeStyle:'short'});
  app.innerHTML=`<div class="cover glass solid" style="background:radial-gradient(120% 120% at 0 0,${R[1]}55,transparent 65%)"><div class="ttl"><h3 style="color:${R[1]}">${R[0]}${x.score_team!=null?` ${x.score_team}:${x.score_enemy}`:''}</h3><span class="pill">${x.type=='BR'?'Battle Royale':'Multijoueur'}</span><span class="pill">${esc(x.mode||'Mode ?')}</span><span class="pill">${esc(x.map||'Carte ?')}</span>${x.mvp?'<span class="pill ok">MVP</span>':''}</div></div>
  <p class="mut" style="margin:.2rem 0 .8rem">${esc(d)}</p>
  <div class="stats">${stat('É / M / A',`${x.kills??'—'} / ${x.deaths??'—'} / ${x.assists??'—'}`,'K/D '+fnum(num(x.kd),2))}${x.type=='BR'?'':stat('Score',fnum(x.score),x.team_place?`${x.team_place}ᵉ / ${x.team_size||'?'} de l'équipe`:'')}${x.impact!=null?stat('Impact',fnum(x.impact),x.mvp?'🏆 MVP':''):''}${x.type!='BR'&&x.objective_time?stat('Temps sur objectif',esc(x.objective_time)):''}${x.type!='BR'&&x.damage!=null?stat('Dégâts',fnum(x.damage)):''}${x.capture_kills!=null?stat('Élim. en capture',fnum(x.capture_kills)):''}${x.distance!=null?stat('Distance',fnum(x.distance)):''}${x.pending?stat('Statut','📲','pas encore synchronisée'):''}${stat('Précision',x.accuracy_pct!=null?fnum(x.accuracy_pct,1)+' %':'—',x.headshot_pct!=null?'Tête : '+fnum(x.headshot_pct,1)+' %':'')}
  ${x.type=='BR'||x.placement!=null?stat('Classement',x.placement!=null?'#'+x.placement+(x.total_teams?'<small class="mut">/'+x.total_teams+'</small>':''):'—',x.survival_time?'Survie : '+esc(x.survival_time):'')+stat('Dégâts',fnum(x.damage))+(x.revives!=null?stat('Réanimations',fnum(x.revives)):'')+(x.distance!=null?stat('Distance',fnum(x.distance)+' m'):'')+(x.talent!=null?stat('Talents utilisés',fnum(x.talent)):''):''}${x.avg_damage_per_round!=null?stat('Dégâts / manche',fnum(x.avg_damage_per_round)):''}${x.first_kills!=null?stat('Premières élim.',fnum(x.first_kills)):''}${x.lone_wolf_wins!=null?stat('Loup solitaire',fnum(x.lone_wolf_wins),'victoires'):''}${stat('EXP gagnée',fnum(x.xp_gained),x.rank_xp!=null?'EXP de grade : '+fnum(x.rank_xp):'')}</div>
  ${(x.duels||[]).length?`<h2>Duels</h2><div class="list">${x.duels.map((o,i)=>{const t=o.kills+o.deaths,p=t?100*o.kills/t:50;return `<div class="glass goal"><div class="h"><b>vs Adversaire ${esc(o.n||i+1)}</b><span class="${o.kills>o.deaths?'up':o.kills<o.deaths?'down':'mut'}">${o.kills} – ${o.deaths}</span></div><div class="bar ${o.kills>=o.deaths?'gr':''}"><i data-w="${t?p:0}"></i></div></div>`}).join('')}</div><p class="mut" style="font-size:.78rem">Mes éliminations – ses éliminations sur moi.</p>`:''}
  ${(x.medals||[]).length?`<h2>Médailles</h2><div class="badges">${x.medals.map(o=>`<div class="glass bdg"><div class="e">🏅</div><b>${esc(o.name)}</b>${o.count!=null?`<small class="mut">× ${o.count}</small>`:''}</div>`).join('')}</div>`:''}
  ${(x.screenshots||(x.screenshot?[x.screenshot]:[])).length?`<h2>Captures</h2><div class="shots">${(x.screenshots||[x.screenshot]).map(u=>`<img loading="lazy" src="${esc(u)}" data-full="${esc(u)}" alt="">`).join('')}</div>`:''}
  ${x.ocr_notes?.length?`<p class="pill warn">${esc(x.ocr_notes.join(' · '))}</p>`:''}`;
  shotsBind();animBars();
}
function codBind(){rankChart();codRankBind();$$('#tseg button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('codType',b.dataset.t);const y=scrollY;render();scrollTo(0,y)})}
/* ========== COD : rangs saisis dans l'app (local puis synchro GitHub) ========== */
const CRK='gt-cod-ranks';
const codRankPend=()=>{const key=r=>Math.floor(new Date(r.date).getTime()/6e4)+'|'+(r.tier||'')+'|'+(r.sub||'')+'|'+(r.points??'');
  const out={MP:[],BR:[]};for(const m of['MP','BR']){const have=new Set((D.ranksRepo[m]||[]).map(key));out[m]=LS.get(CRK,[]).filter(r=>r&&r.mode==m&&r.date&&!have.has(key(r)))}
  const keep=Object.values(out).flat();LS.set(CRK,keep.map(r=>({...r})));return out};
function codRankNorm(r){if(!r||!r.tier)return r;const nd=COD_LADDER.find(x=>x[0]==r.tier)?.[2]>0;const sub=nd?r.sub:null;return{...r,sub,value:codStepVal(r.tier,sub)||r.value,label:r.tier+(sub?' '+sub:'')}}
function codRankRefresh(){const p=codRankPend();for(const m of['MP','BR'])D.ranks[m]=[...(D.ranksRepo[m]||[]),...p[m].map(r=>({...r,pending:1}))].sort((a,b)=>new Date(a.date)-new Date(b.date))}
const codRankURLs=()=>{const p=codRankPend();return[...p.MP.map(r=>['MP',r]),...p.BR.map(r=>['BR',r])].map(([m,r])=>{
  const t=new Date(r.date).toLocaleString('fr-FR',{...TZ,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  return [m,r,ghNew(`COD – rang ${m} ${r.tier}${r.sub?' '+r.sub:''} (${t})`,codRankData(m,r),'cod-rank')]})};
const codRankData=(m,r)=>({action:'rank',mode:m,tier:r.tier,sub:r.sub||null,points:r.points??null,season:r.season||null,date:r.date});
function codRankForm(){
  const now=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16);
  app.innerHTML=`<h2>Changement de rang COD</h2><p class="mut" style="font-size:.88rem">Enregistré tout de suite sur cet appareil, puis synchronisé vers GitHub (comme les parties et les objectifs). Échelle : Novice → Vétéran → Élite → Pro (divisions I à V), puis Maître, Grand Maître et Légendaire aux points.</p>
  <form class="glass form" id="crf" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:.6rem">
   <label>Mode<select name="mode"><option value="MP">Multijoueur</option><option value="BR">Battle Royale</option></select></label>
   <label>Rang<select name="tier">${RTIERS.map(t=>`<option>${t}</option>`).join('')}</select></label>
   <label id="subw">Division<select name="sub">${COD_SUB.map(x=>`<option>${x}</option>`).join('')}</select></label>
   <label>Points de rang (optionnel)<input name="points" type="text" inputmode="numeric" placeholder="ex. 4250"></label>
   <label>Date et heure<input name="date" type="datetime-local" value="${now}" required></label>
   <label>Saison (optionnel)<input name="season" type="text" placeholder="ex. Saison 9 2026"></label>
   <div style="grid-column:1/-1"><div id="crprev" class="mut" style="font-size:.85rem;margin-bottom:.5rem"></div><button class="btn full" type="submit">💾 Enregistrer le rang</button></div></form>
  <p class="mut" style="font-size:.8rem">Seuils (points) : ${COD_LADDER.map(([n,p])=>`${n} dès ${fnum(p)}`).join(' · ')}.</p>`;
  const upd=()=>{const t=$('#crf').tier.value,need=COD_LADDER.find(x=>x[0]==t)[2]>0;$('#subw').style.display=need?'':'none';
    const pts=$('#crf').points.value;$('#crprev').textContent='Aperçu : '+t+(need?' '+$('#crf').sub.value:'')+(pts?' · '+pts+' pts':'')};
  $('#crf').onchange=upd;upd();
  $('#crf').onsubmit=e=>{e.preventDefault();const f=e.target,date=parisISO(f.date.value);if(!date)return toast('⚠️ Date invalide');
    const tier=f.tier.value,sub=COD_LADDER.find(x=>x[0]==tier)[2]>0?f.sub.value:null,pts=f.points.value.trim()?parseInt(f.points.value.replace(/\D/g,''),10):null;
    const r={mode:f.mode.value,tier,sub,points:Number.isFinite(pts)?pts:null,season:f.season.value.trim()||null,date,value:codStepVal(tier,sub),label:tier+(sub?' '+sub:'')};
    const a=LS.get(CRK,[]);a.push(r);if(!LS.set(CRK,a))return toast('⚠️ Enregistrement local impossible (navigation privée ?)');
    codRankRefresh();toast('✅ Rang enregistré — pense à « Synchroniser »');go('#/cod')}}
function ranksHTML(){
  const card=(k,n)=>{const a=D.ranks[k],c=a.at(-1),pv=a.at(-2),best=a.reduce((b,x)=>!b||x.value>b.value?x:b,null);
    return `<div class="glass stat"><div class="k">${n}</div>${c?`<div class="v">${RICON[RTIERS.indexOf(c.tier)]||'🎖️'} ${esc(c.label)}</div><div class="d">${c.points!=null?fnum(c.points)+' pts · ':''}${fdate(c.date)}${pv?` · <span class="${c.value>pv.value?'up':c.value<pv.value?'down':''}">${c.value>pv.value?'▲':c.value<pv.value?'▼':'='} depuis ${esc(pv.label)}</span>`:''}</div>${best&&best!==c?`<div class="d">Meilleur suivi : ${esc(best.label)}</div>`:''}`:`<div class="v mut" style="font-size:1rem">Aucun rang enregistré</div>`}</div>`};
  const any=D.ranks.MP.length||D.ranks.BR.length;
  return `<h2>Rang classé</h2><div class="stats" style="grid-template-columns:repeat(2,1fr)">${card('MP','Multijoueur')}${card('BR','Battle Royale')}</div>
  <div class="tool" style="margin-top:.6rem"><a class="btn full" href="#/cod/rang">🎖️ Enregistrer un changement de rang</a></div>${codRankSyncBox()}
  ${['MP','BR'].map(k=>{const c=D.ranks[k].at(-1);if(!c)return '';const pts=codPtsOf(c.tier,c.sub,c.points),pct=Math.min(100,100*pts/8001);return `<div class="glass pad" style="margin-top:.5rem"><small class="mut">${k=='MP'?'Multijoueur':'Battle Royale'} · vers Légendaire (8 001 pts)</small>${bar(pct)}<small class="mut">${fnum(pts)} pts (calculé depuis le rang${c.points==null?' — seuil du palier':''}) · reste ${fnum(Math.max(0,8001-pts))} pts</small></div>`}).join('')}
  ${any?`<div class="glass chart"><canvas id="crk"></canvas></div><div class="glass tbl" style="margin-top:.7rem"><table><tr><th>Date</th><th>Mode</th><th>Rang</th><th>Points</th><th>Saison</th></tr>${[...D.ranks.MP.map(x=>({...x,m:'MJ'})),...D.ranks.BR.map(x=>({...x,m:'BR'}))].sort((a,b)=>a.date<b.date?1:-1).map(x=>`<tr><td>${fdate(x.date)}</td><td>${x.m}</td><td>${RICON[RTIERS.indexOf(x.tier)]||''} ${esc(x.label)}</td><td>${fnum(x.points)}${x.pending?' <span class="pill warn">📲</span>':''}</td><td>${esc(x.season||'—')}</td></tr>`).join('')}</table></div>`:''}`;
}
function rankChart(){
  if(!$('#crk'))return;const TS=[...(D.ranks.MP||[]),...(D.ranks.BR||[])].map(x=>new Date(x.date).getTime()).filter(Boolean);const lo=TS.length?Math.min(...TS):0,hi=TS.length?Math.max(...TS):1,pad=Math.max(3*864e5,(hi-lo)*.2);const lbl=v=>{const t=Math.floor((v-1)/5),sub=(v-1)%5;return RTIERS[t]?(t==7?RTIERS[t]:RTIERS[t]+' '+['I','II','III','IV','V'][sub]):''};
  chart($('#crk'),{type:'line',data:{datasets:[['MP','Multijoueur',COL.cy],['BR','Battle Royale',COL.gr]].filter(([k])=>D.ranks[k].length).map(([k,n,c])=>lineDS(n,D.ranks[k].map(x=>({x:new Date(x.date).getTime(),y:codPtsOf(x.tier,x.sub,x.points),l:x.label})),c,{fill:false,stepped:true,pointRadius:5}))},
   options:{parsing:true,scales:{x:{type:'linear',min:lo-pad,max:hi+pad,ticks:{callback:v=>fshort(v),maxTicksLimit:5}},y:{min:0,suggestedMax:8001,ticks:{callback:v=>{const st=[...COD_STEPS].reverse().find(x=>x.pts<=v);return st?st.tier+(st.sub?' '+st.sub:''):v},maxTicksLimit:9}}},plugins:{title:{display:true,text:'Évolution du rang (points)'},tooltip:{callbacks:{title:i=>fdate(i[0].raw.x),label:i=>` ${i.dataset.label} : ${i.raw.l} · ${fnum(i.raw.y)} pts`}}}}});
}
function career(){
  const c=D.cp;if(!c)return '';const mp=c.multiplayer||{},br=c.battle_royale||{},r=c.recap_2025||{},prev=D.codP.at(-2);
  const dl=(a,b,d=0)=>prev&&a!=null&&b!=null&&a!=b?` <span class="${a>b?'up':'down'}">${a>b?'+':''}${fnum(a-b,d)}</span>`:'';
  const P=prev||{};const pm=P.multiplayer||{},pb=P.battle_royale||{};
  const since=c.account?.registered?Math.floor((Date.now()-new Date(c.account.registered))/864e5/365.25):null;
  return `<h2>Carrière <span class="pill" style="margin-left:.3rem">relevé du ${fdate(c.date)}</span></h2>
  <div class="seg" id="cseg"><button class="on" data-c="mp">Multijoueur</button><button data-c="br">Battle Royale</button><button data-c="r25">Rétro 2025</button></div>
  <div id="c-mp" class="cpan"><div class="stats">${stat('Parties',fnum(mp.matches)+dl(mp.matches,pm.matches))}${stat('Éliminations',fnum(mp.kills)+dl(mp.kills,pm.kills))}${stat('É/M',fnum(mp.kd,2)+dl(mp.kd,pm.kd,2))}${stat('Précision moy.',fnum(mp.accuracy_pct,2)+' %')}
   ${stat('Meilleur joueur',fnum(mp.mvp),mp.matches?fnum(100*mp.mvp/mp.matches,1)+' % des parties (calculé)':'')}${stat('Top 3',fnum(mp.top3),mp.matches?fnum(100*mp.top3/mp.matches,1)+' % des parties (calculé)':'')}${stat('Élim. / partie',fnum(mp.kills/mp.matches,1),'calculé')}${stat('Morts (calculé)',mp.kd?'≈ '+fnum(mp.kills/mp.kd):'—','éliminations ÷ É/M')}</div></div>
  <div id="c-br" class="cpan" style="display:none"><div class="stats">${stat('Parties',fnum(br.matches)+dl(br.matches,pb.matches))}${stat('Victoires',fnum(br.wins)+dl(br.wins,pb.wins),br.matches?fnum(100*br.wins/br.matches,1)+' % (calculé)':'')}${stat('Éliminations',fnum(br.kills)+dl(br.kills,pb.kills),br.matches?fnum(br.kills/br.matches,2)+' / partie (calculé)':'')}${stat('Dégâts moyens',fnum(br.avg_damage,1))}
   ${stat('Meilleur joueur',fnum(br.mvp),br.matches?fnum(100*br.mvp/br.matches,1)+' % des parties (calculé)':'')}${stat('Précision moy.',fnum(br.accuracy_pct,2)+' %')}</div><div class="glass chart" style="height:220px"><canvas id="cbr"></canvas></div></div>
  <div id="c-r25" class="cpan" style="display:none"><div class="glass kv"><span>Arme favorite</span><span><b>${esc(r.top_weapon||'—')}</b><br><small>${fnum(r.top_weapon_kills)} éliminations · ${fnum(r.top_weapon_shots)} balles tirées</small></span>
   <span>Carte préférée</span><span>${esc(r.favorite_map||'—')}${r.favorite_map_value!=null?` <small>(${fnum(r.favorite_map_value)})</small>`:''}</span><span>Mode préféré</span><span>${esc(r.favorite_mode||'—')}</span>
   <span>Temps en ligne</span><span><b>${fnum(r.online_hours_2025)} h</b> en 2025</span><span>Éliminations 2025</span><span>${fnum(r.kills_2025)}</span><span>Meilleur joueur 2025</span><span>${fnum(r.mvp_2025)} fois</span>
   <span>Meilleur grade</span><span><b style="color:var(--warn)">${esc(r.best_rank_ever||'—')}</b></span><span>Inscription</span><span>${fdate(c.account?.registered)}${since!=null?` <small>(${since} ans)</small>`:''}</span></div></div>
  ${D.codP.length>1?`<div class="glass chart" style="height:220px"><canvas id="chist"></canvas></div>`:''}
  <div class="shots" style="margin-top:.7rem">${(c.screenshots||[]).map(u=>`<img loading="lazy" src="${esc(u)}" data-full="${esc(u)}" alt="Capture profil">`).join('')}</div>
  <p class="mut" style="font-size:.78rem">Source : captures du profil en jeu. Les valeurs « calculé » sont dérivées des chiffres affichés.</p>`;
}
function careerCharts(){
  if(!D.cp)return;
  $$('#cseg button').forEach(b=>b.onclick=()=>{$$('#cseg button').forEach(x=>x.classList.toggle('on',x===b));$$('.cpan').forEach(p=>p.style.display=p.id=='c-'+b.dataset.c?'':'none');});
  shotsBind();
  const br=D.cp.battle_royale||{};
  if(br.matches)chart($('#cbr'),{type:'doughnut',data:{labels:['Victoires','Autres parties'],datasets:[{data:[br.wins,br.matches-br.wins],backgroundColor:[COL.gr,'rgba(160,150,255,.18)'],borderColor:'#0a0920',borderWidth:3}]},options:{cutout:'68%',plugins:{title:{display:true,text:'Battle Royale : taux de victoire (calculé)'}}}});
  if(D.codP.length>1)chart($('#chist'),{type:'line',data:{labels:D.codP.map(x=>fshort(x.date)),datasets:[lineDS('É/M multijoueur',D.codP.map(x=>num(x.multiplayer?.kd)),COL.cy,{fill:false}),lineDS('Victoires BR',D.codP.map(x=>num(x.battle_royale?.wins)),COL.gr,{fill:false,yAxisID:'y2'})]},options:{scales:{y2:{position:'right',grid:{display:false}}}}});
}
function profil(){
  setTimeout(()=>{storageFill();bindSyncSettings();bindNotif();const eb=$('#expb');if(eb)eb.onclick=doExport;{const g=sessionStorage.getItem('gt-goto');if(g&&/^[a-z]+$/.test(g)){sessionStorage.removeItem('gt-goto');$('#'+g)?.scrollIntoView({block:'start'})}}},0);
  const x=D.xp,T=tastes(),B=badges(),top=T.genres.slice(0,8),tot=top.reduce((a,g)=>a+g[1],0)||1;
  const fav=Object.entries(T.styles).sort((a,b)=>b[1]-a[1])[0];
  app.innerHTML=`${levelCard(false)}
  <div class="tiers">${TIERS.map(t=>`<div class="${t===x.tier?'cur':x.L>=t.l?'done':''}"><span>${t.e}</span>${t.n}<br><small>niv. ${t.l}</small></div>`).join('')}</div>
  <h2>D'où vient ton XP</h2><div class="glass xp">${x.src.map(s=>`<span>${s[0]}<br><small>${esc(s[1])}</small></span><b>${fnum(s[2])}</b>`).join('')}<span><b style="color:var(--txt);text-align:left">Total</b></span><b>${fnum(x.xp)} XP</b></div>
  <h2>Tes styles de jeu</h2>${fav&&fav[1]>0?`<p class="mut" style="margin:.2rem 0 .6rem">Style dominant : <b style="color:var(--cy)">${esc(fav[0])}</b> · genre n°1 : <b style="color:var(--vi)">${esc(top[0]?.[0]||'—')}</b> (${fnum(100*(top[0]?.[1]||0)/tot,0)} % du temps)</p>`:''}
  <div class="two"><div class="glass chart sq"><canvas id="c1"></canvas></div><div class="glass chart sq"><canvas id="c2"></canvas></div></div>
  <p class="mut" style="font-size:.8rem">Pondéré par le temps de jeu, d'après les genres de la boutique Steam.${T.notes.length?' '+esc(T.notes.join(' · '))+'.':''}</p>
  <h2>Badges (${B.filter(b=>b.ok).length}/${B.length})</h2><div class="badges">${B.map(b=>`<div class="glass bdg ${b.ok?'':'lock'}"><div class="e">${b.e}</div><b>${esc(b.n)}</b><small class="mut">${esc(b.d)}</small>${b.ok?'<small class="up">Débloqué ✓</small>':bar(b.p)}</div>`).join('')}</div>
  <h2 id="records">🏆 Records & séries</h2>${recordsHTML(false)}
  ${notifHTML()}
  ${syncSettingsHTML()}
  ${exportHTML()}
  ${storageHTML()}
  <h2>Plus</h2><div class="list"><a class="glass tile" style="--c:var(--pk)" href="#/wrapped"><span class="ic">✨</span><span class="n"><b>Bilan 2026</b><small class="mut">L’année en un coup d’œil</small></span><span class="chev">›</span></a><a class="glass tile" style="--c:var(--vi)" href="#/bilan"><span class="ic">📊</span><span class="n"><b>Bilan de la semaine</b><small class="mut">Comparaisons et coaching</small></span><span class="chev">›</span></a><a class="glass tile" style="--c:var(--cy)" href="#/comparer"><span class="ic">⚖️</span><span class="n"><b>Comparer deux périodes</b><small class="mut">Deux semaines ou deux mois, côte à côte</small></span><span class="chev">›</span></a><a class="glass tile" style="--c:var(--cy)" href="#/activite"><span class="ic">🕒</span><span class="n"><b>Activité</b><small class="mut">Chronologie de tes sessions et progrès</small></span><span class="chev">›</span></a>
  <a class="glass tile" style="--c:var(--vi)" href="#/objectifs"><span class="ic">🎯</span><span class="n"><b>Objectifs</b><small class="mut">${goals().length} en cours</small></span><span class="chev">›</span></a>
  <a class="glass tile" style="--c:var(--gr)" href="https://github.com/Blood63/gaming-tracker" target="_blank" rel="noopener"><span class="ic">⚙️</span><span class="n"><b>Données & automatisation</b><small class="mut">Dépôt GitHub · relevés automatiques</small></span><span class="chev">›</span></a></div>`;
  chart($('#c1'),{type:'doughnut',data:{labels:top.map(g=>g[0]),datasets:[{data:top.map(g=>+g[1].toFixed(1)),backgroundColor:PAL,borderColor:'#0a0920',borderWidth:3,hoverOffset:8}]},options:{cutout:'62%',plugins:{title:{display:true,text:'Genres (heures)'},tooltip:{callbacks:{label:c=>` ${c.label} : ${fnum(c.raw,1)} h (${fnum(100*c.raw/tot,0)} %)`}}}}});
  const sv2=STYLES.map(s=>T.styles[s]),mx=Math.max(1,...sv2);
  chart($('#c2'),{type:'radar',data:{labels:STYLES,datasets:[{label:'Affinité',data:sv2.map(v=>Math.round(100*v/mx)),borderColor:COL.cy,backgroundColor:COL.vi+'40',pointBackgroundColor:COL.gr,borderWidth:2}]},options:{scales:{r:{min:0,max:100,ticks:{display:false},grid:{color:'rgba(160,150,255,.15)'},angleLines:{color:'rgba(160,150,255,.15)'},pointLabels:{color:'#cfcaf5',font:{size:11}}}},plugins:{legend:{display:false},title:{display:true,text:'Profil de joueur'}}}});
  animBars();animRings();
}
function goalHTML(o){const p=Math.min(100,o.p),dec=o.dec||(o.u=='h'?1:0),done=o.done??p>=100,gs=o.x&&(LS.get(GSK,{})||{})[o.x.id],fresh=done&&gs&&gs.t&&Date.now()-gs.t<7*864e5,mv=!done&&gs&&Math.abs(gs.d||0)>=.5?gs.d:0;
  const dl0=o.dl??(o.x?.deadline?Math.ceil((new Date(o.x.deadline+'T23:59')-Date.now())/864e5):null);o.dl=dl0;const dl=o.dl!=null&&!(done&&o.dl<0)?`<span class="pill ${o.dl<0&&!done?'warn':''}" style="margin-left:.3rem">${o.dl<0?'Échéance dépassée':o.dl==0?'Aujourd\'hui':'J−'+o.dl}</span>`:'';
  return `<div class="glass goal${done?' reached':''}${fresh?' fresh':''}"><div class="h"><b>${o.icon||''} ${esc(o.label)}</b>${dl}${o.x?.pending?`<span class="pill warn" style="margin-left:.3rem">${o.x.pending==2?'📲 pas encore synchronisé':'🗑️ suppression à synchroniser'}</span>`:''}${o.x?`<button class="x" data-del="${o.x.id}" aria-label="Supprimer">✕</button>`:''}</div>${o.wait?`<div class="mut" style="font-size:.85rem">⏳ ${esc(o.wait)}</div>${bar(0)}`:`<div class="mut" style="font-size:.85rem">${o.u=='RR'||o.type=='rank'?'':fnum(o.cur,dec)+(o.u?' '+o.u:'')+' / '+fnum(o.t,dec)+(o.u?' '+o.u:'')+' · '}${done?'<span class="up">Atteint 🎉</span>'+(fresh?' <span class="pill ok">Nouveau</span>':''):fnum(p,0)+' %'+(mv?` <span class="${mv>0?'up':'down'}" title="depuis le relevé précédent">${mv>0?'▲':'▼'} ${fnumS(mv,0)} pts</span>`:'')}</div>${bar(p,done?'gr':'')}${o.info?`<div class="mut" style="font-size:.8rem;margin-top:.3rem;line-height:1.35">${o.info}</div>`:''}`}</div>`}
const goalsFor=types=>goals().filter(x=>types.includes(x.type)).map(x=>({x,...goalProg(x)}));
const goalsBlock=(types,title='Objectifs de rang')=>{const G=goalsFor(types);return `<h2>${title}</h2>${G.length?`<div class="list">${G.map(goalHTML).join('')}</div>`:''}${syncBox()}<a class="btn ghost full" href="#/objectifs" style="margin-top:.5rem">🎯 ${G.length?'Gérer mes objectifs':'Fixer un objectif de rang'}</a>`};
const bindGoalDel=re=>{bindSync();$$('[data-del]').forEach(b=>b.onclick=()=>{if(confirm('Supprimer cet objectif ? (sur tous tes appareils)')){delGoal(+b.dataset.del);re()}})};
function objectifs(){
  const G=goals().map(x=>({x,...goalProg(x)}));
  const opts=D.games.map(g=>`<option value="${g.appid}">${esc(g.name)}</option>`).join('');
  app.innerHTML=`${syncBox()}<h2>Mes objectifs</h2>${G.length?`<div class="list">${G.map(goalHTML).join('')}</div>`:'<div class="glass empty">🎯 Aucun objectif pour l\'instant. Ajoute-en un ci-dessous !</div>'}
  <h2>Nouvel objectif</h2><form class="glass form" id="gf">
   <label>Type<select id="gt"><option value="game_hours">Heures sur un jeu</option><option value="game_ach">% de succès sur un jeu</option><option value="total_hours">Heures de jeu au total</option><option value="achievements">Nombre de succès Steam</option><option value="level">Niveau de joueur</option><option value="cod_kd">K/D COD Mobile (10 dernières)</option><option value="cod_matches">Parties COD Mobile</option><option value="val_rank">Rang Valorant</option><option value="rl_rank">Rang Rocket League</option><option value="cod_rank">Rang COD Mobile</option></select></label>
   <label id="gl">Jeu<select id="gg">${opts}</select></label>
   <label id="gpl" style="display:none">Playlist<select id="gpls">${Object.entries(RL_PL).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
   <label id="gcm" style="display:none">Mode<select id="gcms"><option value="MP">Multijoueur</option><option value="BR">Battle Royale</option></select></label>
   <label id="grk" style="display:none">Rang visé<select id="grks"></select></label>
   <label id="gdv" style="display:none">Division<select id="gdvs"><option value="">—</option>${['I','II','III','IV'].map((d,i)=>`<option value="${i+1}">Div. ${d}</option>`).join('')}</select></label>
   <label id="gvl">Cible<input id="gv" type="number" inputmode="decimal" step="any" min="0"></label>
   <label>Échéance (optionnel)<input id="gdl" type="date"></label>
   <button class="btn" type="submit">Ajouter l'objectif</button></form>
  <p class="mut" style="font-size:.8rem">Un objectif ajouté est enregistré tout de suite sur cet appareil. « Synchroniser » l'envoie dans ton dépôt GitHub (goals.json) pour l'avoir sur tous tes appareils. La progression se met à jour avec chaque relevé.</p>`;
  const sugg={game_hours:g=>Math.ceil(((D.games.find(x=>x.appid==g)?.hours)||0)/10)*10+10,game_ach:()=>100,total_hours:()=>Math.ceil(D.totalH/50)*50+50,achievements:()=>Math.ceil(D.ach/50)*50+50,level:()=>D.xp.L+2,cod_kd:()=>1.5,cod_matches:()=>Math.ceil(D.cod.length/10)*10+10};
  const isR=t=>t.endsWith('_rank'),sh=(id,v)=>$(id).style.display=v?'':'none';
  const rankOpts=t=>{if(t=='val_rank'){const c=D.vh?.mmr?.tier_id||3;return VAL_T.map(x=>`<option value="${x.id}"${x.id==Math.min(27,c+1)?' selected':''}>${esc(vTier(x.n))}</option>`).join('')}
    if(t=='rl_rank'){const pl=D.rlm?.playlists?.find(p=>p.id==$('#gpls').value),nx=pl?rlNext(pl):9;return RL_T.map((n,i)=>`<option value="${i}"${i==nx?' selected':''}>${n}</option>`).join('')}
    const c=codNormStep((D.ranks[$('#gcms').value]||[]).at(-1)?.value||1);let o='';for(let v=1;v<=23;v++)o+=`<option value="${v}"${v==Math.min(23,c+1)?' selected':''}>${codLbl(v)}</option>`;return o};
  const upd=()=>{const t=$('#gt').value;sh('#gl',t.startsWith('game'));sh('#gvl',!isR(t));sh('#grk',isR(t));sh('#gpl',t=='rl_rank');sh('#gdv',t=='rl_rank');sh('#gcm',t=='cod_rank');
    $('#gv').required=!isR(t);if(isR(t))$('#grks').innerHTML=rankOpts(t);else $('#gv').value=sugg[t](+$('#gg').value)};
  $('#gt').onchange=upd;$('#gg').onchange=upd;$('#gcms').onchange=upd;$('#gpls').onchange=upd;upd();
  $('#gf').onsubmit=e=>{e.preventDefault();const t=$('#gt').value,dl=$('#gdl').value||undefined;
    if(isR(t)){const v=+$('#grks').value,o={type:t,target:v,deadline:dl};
      if(t=='val_rank'&&D.vh)o.start=(D.vh.mmr.tier_id-3)*100+(D.vh.mmr.rr||0);
      if(t=='rl_rank'){o.playlist=$('#gpls').value;o.div=+$('#gdvs').value||undefined;const pl=D.rlm?.playlists?.find(p=>p.id==o.playlist);if(pl)o.start=rlVal(pl.tier,pl.div)}
      if(t=='cod_rank'){o.mode=$('#gcms').value;const c=(D.ranks[o.mode]||[]).at(-1);if(c)o.start=c.value}
      addGoal(o);return objectifs()}
    const v=parseFloat($('#gv').value);if(!(v>0))return toast('Entre une cible valide');addGoal({type:t,target:v,deadline:dl,...(t.startsWith('game')?{appid:+$('#gg').value}:{})});objectifs()};
  bindGoalDel(objectifs);
  animBars();
}
function activite(){
  const ev=timeline();
  app.innerHTML=`<h2>Activité <a class="more" href="#/wrapped">Bilan 2026 ›</a></h2><p class="mut" style="font-size:.85rem">Chronologie inter-jeux (calculée depuis tes données : parties, replays, rangs, objectifs, temps de jeu Steam).</p><div class="seg" id="aseg">${[['all','Tout'],['steam','🕹️ Steam'],['valorant','🎯 Valorant'],['rl','🚗 Rocket League'],['cod','🔫 COD'],['objectifs','🎯 Objectifs']].map(([k,n])=>`<button data-f="${k}" class="${k=='all'?'on':''}">${n} (${k=='all'?ev.length:ev.filter(e=>e.link.startsWith('#/'+k)).length})</button>`).join('')}</div><div id="tlv"></div>`;
  // regroupé par jour, 40 évènements à la fois (« Afficher plus »)
  const PAGE=40,day=t=>new Date(t).toLocaleDateString('fr-FR',{...TZ,weekday:'long',day:'numeric',month:'long',year:'numeric'}),hm=t=>new Date(t).toLocaleTimeString('fr-FR',{...TZ,hour:'2-digit',minute:'2-digit'});
  let cur='all',shown=PAGE;
  const draw=(f,more)=>{if(!more){cur=f;shown=PAGE}const L=f=='all'?ev:ev.filter(e=>e.link.startsWith('#/'+f)),V=L.slice(0,shown);
    if(!L.length){$('#tlv').innerHTML=tlHTML([]);}
    else{let h='',d0=null;groupActivity(V).forEach(g=>{const t=g.type=='session'?g.t:g.e.t,d=day(t);if(d!=d0){h+=`<h3 class="tlday">${esc(d)}</h3>`;d0=d}h+=g.type=='session'?sessionHTML(g,x=>hm(x)+' · '+ago(x)):g.e.game&&g.e.res?matchRow(g.e,hm(g.e.t)+' · '+ago(g.e.t)):plainRow(g.e,hm(g.e.t)+' · '+ago(g.e.t))});
      if(L.length>shown)h+=`<button type="button" class="btn ghost full" id="tlmore">Afficher plus (${L.length-shown} restant${L.length-shown>1?'s':''})</button>`;$('#tlv').innerHTML=h;
      const mb=$('#tlmore');if(mb)mb.onclick=()=>{shown+=PAGE;const y=scrollY;draw(cur,true);scrollTo(0,y)}}
    $$('#aseg button').forEach(b=>{b.classList.toggle('on',b.dataset.f==cur);b.setAttribute('aria-pressed',b.dataset.f==cur)})};
  $$('#aseg button').forEach(b=>b.onclick=()=>draw(b.dataset.f));draw('all');
}

/* ========== t94 : bilan hebdo (accueil + historique), comparaison de périodes, records, objectifs atteints, nouveautés/notifications, export ========== */
const srcAll=()=>({vh:D.vh,cod:D.cod,rl:bcReps(),steamH:D.steamH});
const fnumS=(v,d)=>(v>0?'+':v<0?'−':'')+fnum(Math.abs(v),d);
const prange=P=>P.kind=='M'?new Date(P.from+12*36e5).toLocaleDateString('fr-FR',{...TZ,month:'long',year:'numeric'}):`${fshort(P.from)} → ${fshort(P.to-1)}`;
const pname=P=>P.kind=='M'?prange(P).replace(/^./,c=>c.toUpperCase()):'Semaine du '+prange(P);
const RSEEN='gt-recap-seen';
/* ligne ▲/▼ du bilan */
const recapLine=r=>{const v=r.a==null?'—':fnum(r.a,r.dec)+r.u,dd=r.d==null?'<span class="mut">nouveau</span>':`<span class="${r.dir>0?'up':r.dir<0?'down':'mut'}">${r.dir>0?'▲':r.dir<0?'▼':'='} ${fnumS(r.d,r.dec)}${r.u}</span>`;return `<li><span class="rk">${esc(r.l)}</span><b>${v}</b>${dd}</li>`};
function recapPick(rows,n=6){const s=r=>(r.kind=='vol'?0:2)+(r.d==null?0:1)+(r.k=='rr'||r.k=='kd'?1:0);const by={};rows.forEach(r=>(by[r.g]??=[]).push(r));
  const out=[];Object.values(by).forEach(a=>out.push(...a.sort((x,y)=>s(y)-s(x)).slice(0,2)));return out.slice(0,n)}
function recapCard(onBilan){const W=weekRecap(srcAll(),Date.now()),seen=LS.get(RSEEN,'')==W.week.key,up=W.rows.filter(r=>r.dir>0&&r.kind!='vol').length,dn=W.rows.filter(r=>r.dir<0&&r.kind!='vol').length;
  const P=recapPick(W.rows),G=[...new Set(P.map(r=>r.g))];
  return `<a class="glass recap" href="${onBilan?`#/comparer/${W.week.key}/${W.prev.key}`:'#/bilan'}" id="recap" style="--c:var(--vi)"><div class="rh"><span class="ic">📊</span><span class="n"><b>${onBilan?'Semaine terminée (lundi → dimanche)':'Bilan de la semaine'}</b><small class="mut">${esc(prange(W.week))}${W.played?` · ${up} en progrès · ${dn} en baisse`:''}</small></span>${seen||onBilan?'':'<span class="pill ok new">Nouveau</span>'}<span class="chev">›</span></div>
  ${W.played?G.map(g=>`<div class="rg"><small>${esc(P.find(r=>r.g==g).gl)}</small><ul>${P.filter(r=>r.g==g).map(recapLine).join('')}</ul></div>`).join(''):'<p class="mut" style="margin:.4rem 0 0;font-size:.85rem">Aucune partie la semaine dernière : rien à comparer. Le prochain bilan arrive lundi.</p>'}</a>`}
function weekHistoryHTML(){const S=srcAll(),now=Date.now(),first=Math.min(...[...(S.vh?.matches||[]),...S.cod,...S.rl].map(tOf).filter(x=>x!=null)),L=periodList('S',isFinite(first)?first:now,now,13).slice(1);
  if(!L.length)return '';
  const rows=L.map((P,i)=>{const A=periodStats(S,P.from,P.to),B=L[i+1]?periodStats(S,L[i+1].from,L[i+1].to):null,C=compareStats(A,B).filter(r=>r.a!=null&&r.kind!='vol'),n=A.val.n+A.cod.n+A.rl.n;
    const chip=(g,lab,k,dec,u)=>{const r=C.find(x=>x.g==g&&x.k==k);return r?`<span class="pill">${lab} ${fnum(r.a,dec)}${u}${r.dir?` <i class="${r.dir>0?'up':'down'}">${r.dir>0?'▲':'▼'}</i>`:''}</span>`:''};
    return `<a class="glass wk" href="#/comparer/${P.key}/${L[i+1]?.key||''}"><div class="h"><b>${esc(pname(P))}</b><small class="mut">${n} partie${n>1?'s':''}${A.steam.min?` · ${fnum(A.steam.min/60,1)} h Steam`:''}</small></div>
    <div>${chip('val','🎯 RR','rr',0,'')}${chip('val','🎯 K/D','kd',2,'')}${chip('cod','🔫 K/D','kd',2,'')}${chip('rl','🚗','wr',0,' % vict.')}${n||A.steam.min?'':'<span class="mut" style="font-size:.8rem">Semaine sans partie</span>'}</div></a>`}).join('');
  return `<h2>📅 Semaines passées <a class="more" href="#/comparer">Comparer ›</a></h2><p class="mut" style="font-size:.8rem">Semaines du lundi au dimanche (heure de Paris), comparées à la précédente. Touche une semaine pour le détail.</p><div class="list">${rows}</div>`}
/* Comparaison de deux périodes : #/comparer[/A/B] */
function cmpKindSeg(kind){return `<div class="seg" id="ckind">${[['S','Semaines'],['M','Mois'],['D','Sessions']].map(([k,n])=>`<button type="button" data-k="${k}" class="${k==kind?'on':''}" aria-pressed="${k==kind}">${n}</button>`).join('')}</div>`}
function bindCmpKind(kind){$$('#ckind button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('cmpK',b.dataset.k);if(b.dataset.k!=kind){history.replaceState(null,'','#/comparer');rerender()}})}
function comparer(ka,kb){let kind=(ka||'')[0]=='M'?'M':(ka||'')[0]=='S'?'S':(ka||'')[0]=='D'?'D':sessionStorage.getItem('cmpK')||'S';
  if(kind=='D'){comparerDays(ka,kb);return}
  const S=srcAll(),now=Date.now(),first=Math.min(...[...(S.vh?.matches||[]),...S.cod,...S.rl,...(S.steamH||[])].map(tOf).filter(x=>x!=null));
  const L=periodList(kind,isFinite(first)?first:now,now,kind=='M'?24:52);
  let A=periodFromKey(ka),B=periodFromKey(kb);if(!A||A.kind!=kind||!L.some(p=>p.key==A.key))A=L[1]||L[0];if(!B||B.kind!=kind||!L.some(p=>p.key==B.key))B=L[L.indexOf(L.find(p=>p.key==A?.key))+1]||L.at(-1);
  const gf=sessionStorage.getItem('cmpG')||'all';
  if(!A){app.innerHTML='<div class="glass empty">Pas encore assez de données pour comparer.</div>';return}
  const sa=periodStats(S,A.from,A.to),sb=periodStats(S,B.from,B.to),R=compareStats(sa,sb,gf=='all'?null:[gf]);
  const opt=sel=>L.map(p=>`<option value="${p.key}"${p.key==sel.key?' selected':''}>${esc(pname(p))}${p.to>now?' (en cours)':''}</option>`).join('');
  const groups=[...new Set(R.map(r=>r.g))];
  app.innerHTML=`<h2>⚖️ Comparer deux périodes</h2><p class="mut" style="font-size:.85rem">Calculé depuis tes parties, replays et relevés Steam (heure de Paris).</p>
  ${cmpKindSeg(kind)}
  <div class="glass pad cmpsel"><label><small class="mut">Période A</small><select id="ca">${opt(A)}</select></label><button type="button" class="btn ghost sm" id="cswap" aria-label="Inverser A et B">⇄</button><label><small class="mut">Période B</small><select id="cb">${opt(B)}</select></label></div>
  <div class="seg" id="cgame">${[['all','Tous'],['val','🎯 Valorant'],['cod','🔫 COD'],['rl','🚗 RL'],['steam','🕹️ Steam']].map(([k,n])=>`<button data-g="${k}" class="${k==gf?'on':''}" aria-pressed="${k==gf}">${n}</button>`).join('')}</div>
  ${R.length?groups.map(g=>`<h2>${esc(R.find(r=>r.g==g).gl)}</h2><div class="glass tbl cmp"><table><tr><th></th><th>A</th><th>B</th><th>Écart</th></tr>${R.filter(r=>r.g==g).map(r=>`<tr><td>${esc(r.l)}</td><td><b>${r.a==null?'—':fnum(r.a,r.dec)+r.u}</b></td><td>${r.b==null?'—':fnum(r.b,r.dec)+r.u}</td><td>${r.d==null?'<span class="mut">—</span>':`<span class="${r.kind=='vol'?'':r.dir>0?'up':r.dir<0?'down':''}">${r.dir>0?'▲':r.dir<0?'▼':'='} ${fnumS(r.d,r.dec)}${r.u}</span>`}</td></tr>`).join('')}</table></div>`).join(''):'<div class="glass empty">Aucune partie sur ces deux périodes pour ce jeu.</div>'}
  <p class="mut" style="font-size:.78rem">A = ${esc(pname(A))} · B = ${esc(pname(B))}. ▲ = A meilleur que B. Valorant : parties classées uniquement ; Steam : écart des relevés (le premier relevé date du ${fshort(S.steamH?.[0]?.fetched_at)}).</p>`;
  const nav=(a,b)=>{history.replaceState(null,'',`#/comparer/${a}/${b}`);rerender()};
  $('#ca').onchange=()=>nav($('#ca').value,$('#cb').value);$('#cb').onchange=()=>nav($('#ca').value,$('#cb').value);$('#cswap').onclick=()=>nav($('#cb').value,$('#ca').value);
  bindCmpKind(kind);
  $$('#cgame button').forEach(b=>b.onclick=()=>{sessionStorage.setItem('cmpG',b.dataset.g);rerender()});
}
function comparerDays(ka,kb){const src=wrapInput(),days=activeDays(src).slice(0,90);
  const seg=cmpKindSeg('D');
  if(days.length<1){app.innerHTML=`<h2>⚖️ Comparer deux sessions</h2><p class="mut" style="font-size:.85rem">Une session, ici, est une journée (heure de Paris) avec au moins une partie suivie.</p>${seg}<div class="glass empty">Pas encore de journée avec une partie suivie.</div>`;bindCmpKind('D');return}
  const A=days.find(d=>d.key==ka)||days[0],B=days.find(d=>d.key==kb&&d.key!=A.key)||days.find(d=>d.key!=A.key)||A;
  const sa=sessionStats(src,A.key),sb=sessionStats(src,B.key),rows=sessionCompare(sa,sb);
  const opt=sel=>days.map(d=>`<option value="${d.key}"${d.key==sel.key?' selected':''}>${esc(dayFr(d.key.slice(1)))} · ${d.n} partie${d.n>1?'s':''}</option>`).join('');
  const groups=[...new Set(rows.map(r=>r.g))];
  const pct=rows.filter(r=>String(r.u).trim()=='%'&&r.a!=null&&r.b!=null),sums=rows.filter(r=>r.kind=='sum'&&r.a!=null&&r.b!=null);
  app.innerHTML=`<h2>⚖️ Comparer deux sessions</h2><p class="mut" style="font-size:.85rem">Une session est une journée de jeu (heure de Paris). A et B se comparent à partir des parties enregistrées ce jour-là. Les pourcentages et les totaux ne sont pas mélangés sur le même graphique.</p>
  ${seg}
  <div class="glass pad cmpsel"><label><small class="mut">Journée A</small><select id="ca">${opt(A)}</select></label><button type="button" class="btn ghost sm" id="cswap" aria-label="Inverser A et B">⇄</button><label><small class="mut">Journée B</small><select id="cb">${opt(B)}</select></label></div>
  ${rows.length?groups.map(g=>`<h2>${esc(rows.find(r=>r.g==g).gl)}</h2><div class="glass tbl cmp"><table><tr><th></th><th>A</th><th>B</th><th>Écart</th></tr>${rows.filter(r=>r.g==g).map(r=>`<tr><td>${esc(r.l)}</td><td><b>${r.a==null?'—':fnum(r.a,r.dec)+esc(r.u)}</b></td><td>${r.b==null?'—':fnum(r.b,r.dec)+esc(r.u)}</td><td>${r.d==null?'<span class="mut">—</span>':`<span class="${r.kind=='vol'?'':r.dir>0?'up':r.dir<0?'down':''}">${r.dir>0?'▲':r.dir<0?'▼':'='} ${fnumS(r.d,r.dec)}${esc(r.u.trim()=='%'?' pt':r.u)}</span>`}</td></tr>`).join('')}</table></div>`).join(''):'<div class="glass empty">Aucune statistique comparable sur ces deux journées.</div>'}
  ${pct.length?`<h2>Pourcentages</h2><div class="glass chart"><canvas id="cc1"></canvas></div>`:''}
  ${sums.length?`<h2>Totaux du jour</h2><div class="glass chart"><canvas id="cc2"></canvas></div>`:''}
  <p class="mut" style="font-size:.78rem">A = ${esc(dayFr(A.key.slice(1)))} · B = ${esc(dayFr(B.key.slice(1)))}. Valorant : parties classées uniquement. ▲ = A au-dessus de B.</p>`;
  const nav=(a,b)=>{if(a==b){const o=days.find(d=>d.key!=a);if(o)b=o.key}history.replaceState(null,'',`#/comparer/${a}/${b}`);rerender()};
  $('#ca').onchange=()=>nav($('#ca').value,$('#cb').value);$('#cb').onchange=()=>nav($('#ca').value,$('#cb').value);$('#cswap').onclick=()=>nav($('#cb').value,$('#ca').value);
  bindCmpKind('D');
  const bars=(id,list,title)=>{const el=$('#'+id);if(!el||!list.length)return;chart(el,{type:'bar',data:{labels:list.map(r=>r.l),datasets:[{label:'A',data:list.map(r=>r.a),backgroundColor:COL.cy+'cc',borderRadius:6},{label:'B',data:list.map(r=>r.b),backgroundColor:COL.vi+'cc',borderRadius:6}]},options:{plugins:{title:{display:true,text:title}}}})};
  bars('cc1',pct,'Victoires et pourcentages');bars('cc2',sums,'Buts, arrêts, tirs, éliminations')}
/* Records & séries */
const REK='gt-records',GSK='gt-goal-state2',SNK='gt-snap',NTK='gt-notif';
const GICO={valorant:'🎯',cod:'🔫',rl:'🚗'};
function recordsHTML(compact){const R=records(srcAll()),b=(LS.get(REK,null)||{}).b||{},L=compact?R.filter(r=>b[r.id]):R;if(!L.length)return compact?'':'<div class="glass empty">Pas encore de record : joue quelques parties.</div>';
  return `<div class="recs">${L.map(r=>`<${r.link?`a href="${r.link}"`:'div'} class="glass rec${b[r.id]?' new':''}"><div class="k">${GICO[r.g]||''} ${esc(r.l)}</div><div class="v">${fnum(r.v,r.dec)}${r.u}</div><div class="d mut">${esc(r.sub||'')}${r.sub&&r.at?' · ':''}${r.at?fshort(r.at):''}${r.cur!=null&&r.cur>0?` · en cours : ${r.cur}`:''}</div>${b[r.id]?'<span class="pill ok">🏆 Nouveau record</span>':''}</${r.link?'a':'div'}>`).join('')}</div>`}
/* état comparé à la dernière visite → nouveautés (toast + carte d'accueil + notification si activée) */
let NEWS=[];
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-goto]');if(a)sessionStorage.setItem('gt-goto',a.dataset.goto)});
const snapNow=()=>({vt:D.vh?.mmr?.tier_id??null,vn:D.vh?.mmr?.tier||null,rlN:D.bc?bcReps().length:null,rlLast:lastReplay()?.date||null,bv:BV});
const lastReplay=()=>{const R=(D.bc?.replays||[]).filter(r=>r.date&&!r.bots);return R.length?R.reduce((a,b)=>Date.parse(b.date)>Date.parse(a.date)?b:a):null};
function checkNews(){try{const now=Date.now(),ev=snapEvents(LS.get(SNK,null),snapNow());LS.set(SNK,snapNow());
  const ru=recordsUpdate(LS.get(REK,null),records(srcAll()),now);LS.set(REK,ru.st);ru.beaten.forEach(r=>ev.push({k:'rec',title:`🏆 Nouveau record : ${r.l}`,body:`${GICO[r.g]||''} ${fnum(r.v,r.dec)}${r.u}`,link:'#/profil'}));
  const gu=goalsUpdate(LS.get(GSK,null),goals().filter(x=>!x.pending).map(x=>({id:x.id,...goalProg(x)})).map(g=>({...g,p:Math.max(0,Math.min(100,g.p||0)),done:g.done??g.p>=100})),now);LS.set(GSK,gu.st);
  gu.reached.forEach(g=>ev.push({k:'goal',title:'🎉 Objectif atteint',body:g.label,link:'#/objectifs'}));celebrate(gu.reached);
  if(ev.length){NEWS=[...ev,...NEWS].slice(0,8);toast(ev.length==1?ev[0].title:`${ev.length} nouveautés depuis ta dernière visite`);notify(ev)}}catch(e){console.error(e)}}
/* t95 : petite fête quand un objectif est atteint — une seule fois par objectif (gt-celebrated), en surcouche fixe (aucun décalage), couleurs du thème */
const CBK='gt-celebrated';
function celebrate(list){const seen=new Set(LS.get(CBK,[])||[]),nw=(list||[]).filter(g=>g&&g.id!=null&&!seen.has(g.id));if(!nw.length)return;
  nw.forEach(g=>seen.add(g.id));LS.set(CBK,[...seen].slice(-200));
  const rm=matchMedia('(prefers-reduced-motion: reduce)').matches,o=document.createElement('div');o.className='celeb'+(rm?' still':'');o.setAttribute('role','status');o.setAttribute('aria-live','polite');
  o.innerHTML=`<div class="cb glass solid"><span class="ci">🎉</span><b>Objectif atteint !</b><small>${esc(nw[0].label||'')}${nw.length>1?` (+${nw.length-1})`:''}</small></div>`+(rm?'':Array.from({length:28},(_,i)=>`<i style="--x:${(Math.random()*2-1).toFixed(2)};--d:${(Math.random()*.4).toFixed(2)}s;--r:${Math.round(Math.random()*720)}deg;--c:var(${['--vi','--cy','--pc'][i%3]})"></i>`).join(''));
  document.body.appendChild(o);o.onclick=()=>o.remove();setTimeout(()=>o.remove(),rm?3500:3200)}
const notifOn=()=>LS.get(NTK,false)===true&&'Notification' in window&&Notification.permission=='granted';
async function notify(ev){if(!notifOn())return;for(const e of ev.slice(0,4)){const o={body:e.body,icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:'gt-'+e.k+'-'+(e.title.length),data:{link:e.link}};
  try{const r=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();if(r&&r.showNotification){await r.showNotification(e.title,o);continue}}catch(x){}
  try{const n=new Notification(e.title,o);n.onclick=()=>{window.focus();go(e.link);n.close()}}catch(x){}}}
function newsHTML(){if(!NEWS.length)return '';return `<div class="glass news" id="news"><div class="h"><b>✨ Nouveautés depuis ta dernière visite</b><button class="x" id="newsx" aria-label="Masquer">✕</button></div>${NEWS.map(e=>`<a href="${e.link}">${esc(e.title)}<small class="mut"> · ${esc(e.body)}</small></a>`).join('')}</div>`}
const bindNews=()=>{const x=$('#newsx');if(x)x.onclick=()=>{NEWS=[];$('#news')?.remove()}};
/* retour sur l'appli (onglet/app de nouveau visible) : si les robots ont publié de nouvelles données, on les recharge sans recharger la page */
let reloading=false;
document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!='visible'||!ready||reloading)return;reloading=true;try{const v0=BV;await stamp();if(BV&&v0&&BV!=v0){
  for(const k of Object.keys(RAW))delete RAW[k];FULL.clear();FAILED.clear();await load();checkNews();if(!$('form'))rerender()}}catch(e){console.error(e)}finally{reloading=false}});
function notifHTML(){const sup='Notification' in window,perm=sup?Notification.permission:'unsupported',on=LS.get(NTK,false)===true&&perm=='granted',ios=/iPhone|iPad/.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  return `<h2 id="notifs">🔔 Notifications</h2><div class="glass pad"><label class="tgl"><input type="checkbox" id="ntf"${on?' checked':''}${sup?'':' disabled'}><span class="sw" aria-hidden="true"></span><span><b>Me prévenir des nouveautés</b><br><small class="mut">Changement de rang Valorant, nouveaux replays RL analysés, objectif atteint, record battu.</small></span></label>
  <p class="mut" id="ntfst" style="font-size:.8rem;margin:.6rem 0 0">${!sup?(ios&&!standalone?'📱 Sur iPhone, ajoute d’abord l’appli à l’écran d’accueil (Partager › Sur l’écran d’accueil), puis ouvre-la depuis l’icône pour activer les notifications.':'Ce navigateur ne gère pas les notifications. Les nouveautés s’affichent quand même dans l’appli.'):perm=='denied'?'🚫 Notifications bloquées pour ce site : autorise-les dans les réglages du navigateur, puis réessaie.':on?'✅ Activées sur cet appareil.':'Désactivées.'}</p>
  <p class="mut" style="font-size:.78rem;margin:.4rem 0 0">ℹ️ Le site est hébergé sans serveur (GitHub Pages) : la vérification se fait quand tu ouvres l’appli ou que tu y reviens. Pas d’alerte quand l’appli est complètement fermée. Les nouveautés s’affichent aussi en haut de l’accueil.</p>
  ${on?'<button type="button" class="btn ghost sm" id="ntft" style="margin-top:.6rem">Envoyer une notification de test</button>':''}</div>`}
function bindNotif(){const c=$('#ntf');if(!c)return;c.onchange=async()=>{if(c.checked){let p=Notification.permission;if(p=='default'){try{p=await Notification.requestPermission()}catch(e){}}LS.set(NTK,p=='granted');if(p!='granted')toast('Notifications non autorisées')}else LS.set(NTK,false);rerender()};
  const t=$('#ntft');if(t)t.onclick=()=>notify([{k:'test',title:'🔔 GameTrack',body:'Les notifications fonctionnent sur cet appareil.',link:'#/profil'}])}
/* Export de toutes les données en un fichier JSON */
function exportHTML(){return `<h2>📦 Exporter mes données</h2><div class="glass pad"><p class="mut" style="margin:0 0 .6rem;font-size:.85rem">Télécharge toutes tes données (Steam, Valorant, Rocket League, COD, objectifs, setup) et ce qui attend d’être synchronisé sur cet appareil, en un seul fichier JSON. Ta clé GitHub n’y figure jamais.</p><button type="button" class="btn full" id="expb">⬇️ Télécharger l’export (.json)</button><p class="mut" id="expst" style="font-size:.8rem;margin:.5rem 0 0"></p></div>`}
async function doExport(){const b=$('#expb'),st=$('#expst');if(!b||b.disabled)return;b.disabled=true;st.textContent='Préparation…';
  // fichiers d'origine (ballchasing_latest.json complet, conseils compris) ; format « tableau » décodé : export lisible, comme avant
  try{const files={},miss=[],L=Object.entries(SRC).filter(([k])=>k!='bca').map(([k,v])=>k=='bc'?['ballchasing_latest.json']:v);
    await Promise.all(L.map(async([f,isJl])=>{const t=await get(f,false);if(t==null){miss.push(f);return}try{files[f]=isJl?jlParse(t):untabFile(JSON.parse(t))}catch(e){files[f]=t}}));
    const dev={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k||k==TOKK||/token|tok/i.test(k))continue;try{dev[k]=JSON.parse(localStorage.getItem(k))}catch(e){dev[k]=localStorage.getItem(k)}}
    const out={format:'gaming-tracker-export',version:1,exported_at:new Date().toISOString(),data_version:BV,fichiers:files,manquants:miss,appareil:dev},
      blob=new Blob([JSON.stringify(out,null,1)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a'),[y,m,d]=parisYMD(Date.now());
    a.href=u;a.download=`gaming-tracker-export-${y}-${pad2(m)}-${pad2(d)}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
    st.textContent=`✅ ${Object.keys(files).length} fichiers exportés (${fnum(blob.size/1024,0)} Ko)${miss.length?` · indisponibles hors ligne : ${miss.join(', ')}`:''}.`}
  catch(e){console.error(e);st.textContent='⚠️ Export impossible : '+e.message}finally{b.disabled=false}}
/* RL : date du dernier replay reçu */
function rlLastHTML(){if(!D.bc)return '';const r=lastReplay(),t=r&&Date.parse(r.date),old=t&&Date.now()-t>7*864e5;
  return `<div class="glass rllast${old?' old':''}"><span class="ic">🎬</span><span class="n"><b>Dernier replay reçu</b><small>${r?`${esc(new Date(t).toLocaleDateString('fr-FR',{...TZ,weekday:'short',day:'numeric',month:'short'}))} à ${esc(new Date(t).toLocaleTimeString('fr-FR',{...TZ,hour:'2-digit',minute:'2-digit'}))} (${agoH(t)})`:'aucun pour l’instant'} · vérifié ${agoH(D.bc.fetched_at)||'—'}</small>${old?'<small class="warn">Plus de 7 jours : si tu as joué depuis, vérifie que l’envoi automatique tourne sur le PC.</small>':''}</span></div>`}

/* bilan 2026 */
const WRAP_Y=2026;
function wrapInput(){return{vh:D.vh?{matches:D.vh.matches||[],mmr_history:D.vh.mmr_history||[]}:null,cod:D.cod||[],codRanks:D.ranks||{MP:[],BR:[]},
  rl:(D.bc&&D.bc.replays)||[],rlRanks:(D.rlm&&D.rlm.rank_log)||[],rlPlaylists:(D.rlm&&D.rlm.playlists)||[],
  steamH:(D.steamH||[]).map(s=>({fetched_at:s.fetched_at,level:s.level,games:(s.games||[]).map(g=>({appid:g.appid,name:g.name,playtime_forever:g.playtime_forever,hours:g.hours,ach_unlocked:g.ach_unlocked}))})),
  ach:D.sach&&D.sach.games?{games:D.sach.games}:null}}
function dayFr(day){if(!day)return '—';const[y,m,d]=String(day).split('-').map(Number);if(!y||!m||!d)return String(day);
  return new Date(Date.UTC(y,m-1,d,12)).toLocaleDateString('fr-FR',{...TZ,day:'numeric',month:'short',year:'numeric'})}
function wrappedBanner(){return `<a class="glass wrap-ban" href="#/wrapped"><span class="ic" aria-hidden="true">✨</span><span class="n"><b>Bilan 2026</b><small>Ton année de jeu, calculée à partir des parties enregistrées.</small></span><span class="chev" aria-hidden="true">›</span></a>`}
function safeRef(id){return typeof id=='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id)?id:''}
function evoTable(title,evo,specs,unitNote){if(!evo||!evo.ok)return `<h2>${title}</h2><div class="glass empty">Pas assez de parties pour comparer le début et la fin de la période suivie${evo&&evo.min?` (il en faut au moins ${evo.min})`:''}.</div>`;
  const rows=specs.map(([k,l,d,u,pct])=>{const a=evo.early[k],b=evo.late[k],diff=a!=null&&b!=null?b-a:null,cls=diff==null?'':diff>0?'up':diff<0?'down':'';
    return `<tr><td>${esc(l)}</td><td>${a==null?'—':fnum(a,d)+u}</td><td><b>${b==null?'—':fnum(b,d)+u}</b></td><td>${diff==null?'<span class="mut">—</span>':`<span class="${cls}">${fnumS(diff,d)}${pct?' pt':u}</span>`}</td></tr>`}).join('');
  return `<h2>${title}</h2><p class="mut" style="font-size:.8rem">${evo.k} premières parties suivies (${esc(dayFr(valDay(evo.from)))}) et ${evo.k} dernières (${esc(dayFr(valDay(evo.to)))}). ${unitNote||''}</p><div class="glass tbl"><table><tr><th></th><th>Début</th><th>Fin</th><th>Écart</th></tr>${rows}</table></div>`}
function heatHTML(w){const DOW=[['L','lundi'],['M','mardi'],['M','mercredi'],['J','jeudi'],['V','vendredi'],['S','samedi'],['D','dimanche']];
  let html='';for(let m=1;m<=12;m++){const cells=w.heat.cells.filter(c=>+c.d.slice(5,7)==m);if(!cells.length)continue;const pad=cells[0].dow;
    html+=`<div class="glass heat-m"><b>${esc(w.months[m-1].label)}</b><div class="heat-dow">${DOW.map(([a,l])=>`<span title="${l}">${a}</span>`).join('')}</div><div class="heat-g">${'<i></i>'.repeat(pad)}${cells.map(c=>{const p=w.heat.max?c.n/w.heat.max:0;
      const lab=`${dayFr(c.d)} : ${c.n?c.n+' partie'+(c.n>1?'s':''):'aucune partie'}`;
      return `<button type="button" data-d="${c.d}" data-n="${c.n}" data-v="${c.val}" data-r="${c.rl}" data-c="${c.cod}" class="${c.n?'on':''}" style="--p:${p.toFixed(3)}" aria-label="${esc(lab)}"></button>`}).join('')}</div></div>`}
  return `<div class="heats" id="heats">${html}</div><p class="heat-read" id="heatread">Touche un jour pour le détail.</p>`}
function gameEmpty(title,c,txt){return `<article class="glass wrap-game" style="--c:${c}"><h3>${title}</h3><p class="mut" style="margin:0">${txt}</p></article>`}
function bestLine(label,b,href){if(!b)return '';const ref=safeRef(b.id);const inner=`<b>${esc(label)}</b> ${fnum(b.v,Number.isInteger(b.v)?0:1)}${b.map?' · '+esc(b.map):''}${b.agent?' · '+esc(b.agent):''}${b.date?' · '+esc(fdate(b.date)):''}`;
  return ref&&href?`<a class="pill" href="${href+ref}">${inner}</a>`:`<span class="pill">${inner}</span>`}
function wrapped(){
  const w=wrap2026(wrapInput(),WRAP_Y),open=Date.now()<w.to,h=w.overview.hours;
  const cov=(lab,x,unit)=>!x||!x.n?`<span class="pill">${lab} · rien de suivi</span>`:`<span class="pill">${lab} · ${fnum(x.n)} ${unit}${x.from?` · ${esc(dayFr(x.from))} → ${esc(dayFr(x.to))}`:''}</span>`;
  const shares=w.overview.byGame.filter(g=>g.n>0);const maxN=Math.max(1,...shares.map(g=>g.n));
  const shareHTML=shares.length?`<div class="wrap-shares">${shares.map(g=>{const meta={val:['Valorant','var(--val)'],rl:['Rocket League','var(--rl)'],cod:['COD Mobile','var(--cod)']}[g.id];
    return `<div class="sh"><span>${meta[0]}</span><span class="bar"><i data-w="${100*g.n/maxN}" style="background:${meta[1]}"></i></span><b>${fnum(g.n)} · ${fnum(g.share,0)} %</b></div>`}).join('')}</div>`:'<div class="glass empty">Aucune partie suivie en 2026.</div>';
  const hoursBits=[];if(h.val!=null)hoursBits.push(`Valorant ${fnum(h.val,1)} h sur ${fnum(h.valN)} parties datées${h.valMiss?` (${fnum(h.valMiss)} sans durée)`:''}`);
  if(h.rl!=null)hoursBits.push(`Rocket League ${fnum(h.rl,1)} h`);if(h.steam!=null)hoursBits.push(`Steam ${fnum(h.steam,1)} h entre les relevés${w.steam.from?` (${esc(dayFr(w.steam.from))} → ${esc(dayFr(w.steam.to))})`:''}`);
  const valCard=w.val.n?`<article class="glass wrap-game" style="--c:var(--val)"><h3>Valorant</h3><div class="stats">${stat('Parties',fnum(w.val.n),fnum(w.val.comp)+' classées')}${stat('Victoires',w.val.wr!=null?fnum(w.val.wr,0)+' %':'—','classé')}${stat('K/D',fnum(w.val.kd,2),w.val.kda!=null?'KDA '+fnum(w.val.kda,2):'')}${stat('Tirs à la tête',w.val.hs!=null?fnum(w.val.hs,1)+' %':'—')}${stat('ACS',fnum(w.val.acs,0))}${w.val.streak.best?stat('Série',fnum(w.val.streak.best),'victoires classées'):''}</div>
    ${w.val.agent?`<p class="mut">Agent phare : <b style="color:var(--txt)">${esc(w.val.agent.agent)}</b> · ${fnum(w.val.agent.n)} parties classées · ${w.val.agent.wr!=null?fnum(w.val.agent.wr,0)+' % · ':''}K/D ${fnum(w.val.agent.kd,2)}</p>`:''}
    ${w.val.rank.start!=null||w.val.rank.end!=null?`<p>Rang suivi : ${w.val.rank.startName?vTier(w.val.rank.startName):'—'}${w.val.rank.delta!=null?` <span class="${w.val.rank.delta>0?'up':w.val.rank.delta<0?'down':''}">${fnumS(w.val.rank.delta,0)} palier${Math.abs(w.val.rank.delta)>1?'s':''}</span> → `:''} ${w.val.rank.endName?vTier(w.val.rank.endName):''}${w.val.rank.elo?` · pic d’elo ${fnum(w.val.rank.elo.v)}${w.val.rank.elo.tier?' ('+vTier(w.val.rank.elo.tier)+')':''}`:''}</p>`:'<p class="mut">Pas d’historique de rang sur la période suivie.</p>'}
    <p class="wrap-best">${bestLine('Record d’éliminations',w.val.best.kills,'#/valorant/')}${bestLine('Meilleur ACS',w.val.best.acs,'#/valorant/')}${bestLine('Meilleur % tête',w.val.best.hs,'#/valorant/')}</p></article>`:gameEmpty('Valorant','var(--val)','Aucune partie Valorant suivie en 2026.');
  const rlCard=w.rl.n?`<article class="glass wrap-game" style="--c:var(--rl)"><h3>Rocket League</h3><div class="stats">${stat('Replays',fnum(w.rl.n),w.rl.wr!=null?fnum(w.rl.wr,0)+' % de victoires':'')}${stat('Buts',fnum(w.rl.goalsT,0),w.rl.goals!=null?fnum(w.rl.goals,2)+' / replay':'')}${stat('Passes',fnum(w.rl.assistsT,0))}${stat('Arrêts',fnum(w.rl.savesT,0))}${stat('Tirs',fnum(w.rl.shotsT,0),w.rl.shotPct!=null?fnum(w.rl.shotPct,0)+' % de buts':'')}${stat('Démolitions',fnum(w.rl.demosT,0))}${stat('MVP',fnum(w.rl.mvp,0))}${w.rl.streak.best?stat('Série',fnum(w.rl.streak.best),'victoires'):''}</div>
    ${w.rl.ranks.length?`<p>${w.rl.ranks.map(r=>{const lab=RL_PL[r.id]||r.id;const one=!r.first||!r.last||(r.first.tier==r.last.tier&&r.first.div==r.last.div&&r.first.mmr==r.last.mmr);
      const bit=pt=>pt&&pt.tier!=null&&pt.tier>=0&&pt.tier<RL_T.length?esc(rlLbl(pt.tier,pt.div))+(pt.mmr!=null?' · '+fnum(pt.mmr)+' MMR':''):'—';
      return `<span class="pill">${esc(lab)} · ${one?bit(r.last||r.first):bit(r.first)+' → '+bit(r.last)}</span>`}).join(' ')}</p>`:'<p class="mut">Pas de relevé de rang daté en 2026.</p>'}
    <p class="wrap-best">${bestLine('Plus de buts',w.rl.best.goals,'#/rl/')}${bestLine('Plus d’arrêts',w.rl.best.saves,'#/rl/')}${bestLine('Plus de démolitions',w.rl.best.demos,'#/rl/')}</p></article>`:gameEmpty('Rocket League','var(--rl)','Aucun replay suivi en 2026.');
  const codCard=w.cod.n?`<article class="glass wrap-game" style="--c:var(--cod)"><h3>COD Mobile</h3><p class="mut">Échantillon saisi à la main : ${fnum(w.cod.n)} partie${w.cod.n>1?'s':''}. Ce n’est pas toute la carrière.</p><div class="stats">${stat('Parties',fnum(w.cod.n))}${stat('Victoires',w.cod.wr!=null?fnum(w.cod.wr,0)+' %':'—')}${stat('K/D',fnum(w.cod.kd,2))}${stat('Éliminations',fnum(w.cod.kills,0))}${stat('MVP',fnum(w.cod.mvp,0))}</div>
    ${w.cod.modes.length?`<div class="glass tbl"><table><tr><th>Mode</th><th>Parties</th><th>Victoires</th><th>K/D</th></tr>${w.cod.modes.map(m=>`<tr><td>${esc(m.mode)}</td><td>${fnum(m.n)}</td><td>${m.wr!=null?fnum(m.wr,0)+' %':'—'}</td><td>${fnum(m.kd,2)}</td></tr>`).join('')}</table></div>`:''}
    ${w.cod.ranks.MP?`<p class="pill">Multijoueur · ${esc(w.cod.ranks.MP.first.label||w.cod.ranks.MP.first.tier||'—')}${w.cod.ranks.MP.last&&w.cod.ranks.MP.last.label!=w.cod.ranks.MP.first.label?' → '+esc(w.cod.ranks.MP.last.label||w.cod.ranks.MP.last.tier):''}</p>`:''}
    <p class="wrap-best">${bestLine('Plus d’éliminations',w.cod.best.kills,'#/cod/')}</p></article>`:gameEmpty('COD Mobile','var(--cod)','Aucune partie COD saisie en 2026.');
  const steamCard=w.steam.snaps?`<article class="glass wrap-game" style="--c:var(--steam)"><h3>Steam</h3><div class="stats">${stat('Heures mesurées',w.steam.hours!=null?fnum(w.steam.hours,1)+' h':'—',w.steam.single?'un seul relevé : pas d’écart':w.steam.from?esc(dayFr(w.steam.from))+' → '+esc(dayFr(w.steam.to)):'')}${stat('Succès',fnum(w.steam.achN,0),w.steam.achSrc=='dates'?'datés en 2026':w.steam.achSrc=='releves'?'écart entre les relevés':'')}${w.steam.level0!=null||w.steam.level1!=null?stat('Niveau',w.steam.level0!=null&&w.steam.level1!=null&&w.steam.level0!=w.steam.level1?fnum(w.steam.level0)+' → '+fnum(w.steam.level1):fnum(w.steam.level1??w.steam.level0)) :''}</div>
    ${w.steam.play.length?`<div class="glass tbl"><table><tr><th>Jeu</th><th>Heures</th><th>Succès</th></tr>${w.steam.play.slice(0,8).map(g=>`<tr><td>${esc(g.title||'Jeu')}</td><td>${g.hours?fnum(g.hours,1)+' h':'—'}</td><td>${g.ach?('+'+fnum(g.ach,0)):'—'}</td></tr>`).join('')}</table></div><p class="mut" style="font-size:.78rem">Heures = écart de temps de jeu entre le premier et le dernier relevé de chaque jeu en 2026. Le stock déjà présent au premier relevé n’est pas compté comme du temps de 2026.</p>`:'<p class="mut">Aucun écart de temps de jeu entre les relevés.</p>'}
    ${w.steam.achSrc=='dates'&&w.steam.achGames.length?`<p>${w.steam.achGames.slice(0,6).map(g=>`<span class="pill">${esc(g.title)} · ${fnum(g.n)} succès</span>`).join(' ')}</p>`:''}</article>`:gameEmpty('Steam','var(--steam)','Pas encore de relevé Steam en 2026.');
  const valList=D.vh?valRanked(D.vh.matches).filter(m=>inWin(Date.parse(m.date),yearWindow(WRAP_Y))):[];
  const rlList=byT((D.bc&&D.bc.replays)||[]).filter(r=>r&&!r.bots&&inWin(Date.parse(r.date),yearWindow(WRAP_Y)));
  app.innerHTML=`<section class="wrap-hero glass"><p class="wrap-kicker">Bilan annuel</p><p class="wrap-year">2026</p><p class="wrap-lead">${open?'L’année n’est pas terminée. Ce bilan ne compte que les parties déjà enregistrées.':'Récapitulatif des parties enregistrées en 2026.'} ${w.coverage.partial?'La période suivie ne va pas du 1<sup>er</sup> janvier au 31 décembre.':''}</p><div class="wrap-cov">${cov('Valorant',w.coverage.val,'parties')}${cov('Rocket League',w.coverage.rl,'replays')}${cov('COD Mobile',w.coverage.cod,'parties')}${w.coverage.steam.snaps?`<span class="pill">Steam · ${fnum(w.coverage.steam.snaps)} relevés${w.coverage.steam.from?' · '+esc(dayFr(w.coverage.steam.from))+' → '+esc(dayFr(w.coverage.steam.to)):''}</span>`:'<span class="pill">Steam · aucun relevé</span>'}</div></section>
  <h2>Vue d’ensemble</h2><div class="stats">${stat('Parties',fnum(w.overview.matches),'Valorant, Rocket League et COD')}${stat('Heures suivies',h.total!=null?fnum(h.total,1)+' h':'—','durées enregistrées seulement')}${stat('Sessions',fnum(w.overview.sessions),'suites de parties à moins de 3 h')}${stat('Jours actifs',fnum(w.overview.days))}</div>
  <div class="stats">${stat('Plus longue série',w.overview.streak.best?fnum(w.overview.streak.best)+' j':'—',w.overview.streak.best?esc(dayFr(w.overview.streak.from))+' → '+esc(dayFr(w.overview.streak.to)):'')}${stat('Mois le plus actif',w.overview.busiest?esc(w.overview.busiest.label):'—',w.overview.busiest?fnum(w.overview.busiest.n)+' parties':'')}${stat('Jour favori',w.overview.favDow?esc(w.overview.favDow.label):'—',w.overview.favDow?fnum(w.overview.favDow.n)+' / '+fnum(w.overview.favDow.total):'au moins 8 parties')}${stat('Heure favorite',w.overview.favHour!=null?String(w.overview.favHour.hour).padStart(2,'0')+' h':'—',w.overview.favHour?fnum(w.overview.favHour.n)+' parties':'au moins 8 parties')}</div>
  <p class="mut" style="font-size:.8rem">${esc(hoursBits.join(' · ')||'Aucune durée enregistrée.')} La durée des parties COD n’est pas enregistrée, elle n’entre donc pas dans le total.</p>
  <h2>Répartition des parties</h2>${shareHTML}
  <h2>Calendrier</h2><p class="mut" style="font-size:.8rem">Chaque case est un jour. Plus elle est claire, plus tu as joué (parties Valorant, replays Rocket League, parties COD).</p>${w.overview.matches?heatHTML(w):'<div class="glass empty">Le calendrier se remplira avec les premières parties de 2026.</div>'}
  <h2>Rythme de l’année</h2>${w.overview.matches?`<div class="glass chart"><canvas id="wmo"></canvas></div>`:'<div class="glass empty">Pas de partie à répartir par mois.</div>'}
  ${w.weeks.length>1?`<div class="glass chart"><canvas id="wwk"></canvas></div>`:''}
  <h2>Temps forts</h2><div class="wrap-games">${valCard}${rlCard}${codCard}${steamCard}</div>
  <h2>Évolution 2026</h2>
  ${evoTable('Valorant classé',w.val.evo,[['wr','Victoires',0,' %',1],['kd','K/D',2,'',0],['kda','KDA',2,'',0],['hs','Tirs à la tête',1,' %',1],['acs','ACS',0,'',0],['adr','ADR',0,'',0]],'Moyennes des parties de chaque fenêtre, pas un total.')}
  ${evoTable('Rocket League',w.rl.evo,[['wr','Victoires',0,' %',1],['goals','Buts / replay',2,'',0],['saves','Arrêts / replay',2,'',0],['shots','Tirs / replay',2,'',0],['demos','Démolitions / replay',2,'',0]],'')}
  ${evoTable('COD Mobile',w.cod.evo,[['wr','Victoires',0,' %',1],['kd','K/D',2,'',0],['kills','Éliminations / partie',1,'',0]],'')}
  ${valList.length>=2?`<h2>Courbe Valorant</h2><p class="mut" style="font-size:.8rem">Parties classées de 2026. Moyenne glissante de 10 parties.</p><div class="seg" id="seg-wval">${[['wr','Victoires'],['kda','KDA'],['hs','Tirs à la tête'],['acs','ACS']].map(([k,l],i)=>`<button type="button" data-k="${k}" class="${i?'':'on'}" aria-pressed="${i?'false':'true'}">${l}</button>`).join('')}</div><div class="glass chart"><canvas id="wval"></canvas></div>`:''}
  ${rlList.length>=2?`<h2>Courbe Rocket League</h2><p class="mut" style="font-size:.8rem">Replays de 2026. Moyenne glissante de 10 replays.</p><div class="seg" id="seg-wrl">${[['goals','Buts'],['saves','Arrêts'],['shots','Tirs'],['demos','Démolitions'],['wr','Victoires']].map(([k,l],i)=>`<button type="button" data-k="${k}" class="${i?'':'on'}" aria-pressed="${i?'false':'true'}">${l}</button>`).join('')}</div><div class="glass chart"><canvas id="wrl"></canvas></div>`:''}
  <h2>Profil et badges</h2><div class="glass wrap-style"><p class="wrap-kicker">Style de l’année</p><b>${esc(w.style.title)}</b><p>${esc(w.style.text)}</p></div>
  <div class="badges">${w.badges.map(b=>`<div class="glass bdg ${b.ok?'':'lock'}"><div class="e">${b.e}</div><b>${esc(b.n)}</b><small class="mut">${esc(b.d)}</small>${b.ok?'<small class="up">Débloqué</small>':bar(b.p)}</div>`).join('')}</div>
  <p class="mut" style="font-size:.78rem">${fnum(w.badges.filter(b=>b.ok).length)} badge${w.badges.filter(b=>b.ok).length>1?'s':''} débloqué${w.badges.filter(b=>b.ok).length>1?'s':''} sur ${fnum(w.badges.length)}, à partir des chiffres de 2026. Aucun pseudo d’un autre joueur n’est affiché.</p>
  <a class="btn" id="wcmp" href="#/comparer">Comparer deux sessions</a>`;
  animBars();
  const hr=$('#heatread');if(hr){$$('#heats button').forEach(b=>b.onclick=()=>{$$('#heats button').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');
    const n=+b.dataset.n;hr.textContent=n?`${dayFr(b.dataset.d)} · ${n} partie${n>1?'s':''} · Valorant ${b.dataset.v}, Rocket League ${b.dataset.r}, COD ${b.dataset.c}`:`${dayFr(b.dataset.d)} · aucune partie suivie`})}
  const cmp=$('#wcmp');if(cmp)cmp.addEventListener('click',()=>sessionStorage.setItem('cmpK','D'));
  if(w.overview.matches){const short=['jan','fév','mar','avr','mai','jun','jul','aoû','sep','oct','nov','déc'];
    chart($('#wmo'),{type:'bar',data:{labels:short,datasets:[{label:'Valorant',data:w.months.map(m=>m.val),backgroundColor:'#ff4655cc',borderRadius:4},{label:'Rocket League',data:w.months.map(m=>m.rl),backgroundColor:'#3b82f6cc',borderRadius:4},{label:'COD Mobile',data:w.months.map(m=>m.cod),backgroundColor:'#f59e0bcc',borderRadius:4}].filter(d=>d.data.some(v=>v>0))},options:{scales:{x:{stacked:true,ticks:{maxTicksLimit:12,maxRotation:0,font:{size:10}}},y:{stacked:true,beginAtZero:true}},plugins:{title:{display:true,text:'Parties suivies par mois'}}}})}
  if(w.weeks.length>1)chart($('#wwk'),{type:'line',data:{labels:w.weeks.map(x=>fshort(x.from)),datasets:[lineDS('Parties',w.weeks.map(x=>x.n),COL.cy)]},options:{plugins:{legend:{display:false},title:{display:true,text:'Parties par semaine'}}}});
  const specsV={wr:{l:'Victoires (100 = victoire)',fn:winMatch},kda:{l:'KDA',fn:kdaMatch},hs:{l:'Tirs à la tête %',fn:hsMatch},acs:{l:'ACS',fn:acsMatch}};
  const specsR={goals:{l:'Buts',fn:r=>num(r.goals)},saves:{l:'Arrêts',fn:r=>num(r.saves)},shots:{l:'Tirs',fn:r=>num(r.shots)},demos:{l:'Démolitions',fn:r=>num(r.m&&r.m.demos)},wr:{l:'Victoires (100 = victoire)',fn:winMatch}};
  const bindT=(id,list,specs)=>{const el=$('#'+id);if(!el)return;const draw=k=>{if(!specs[k])k=Object.keys(specs)[0];$$('#seg-'+id+' button').forEach(b=>{const on=b.dataset.k==k;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});if(window.Chart)Chart.getChart(el)?.destroy();
    const ser=trendOf(list,specs[k].fn,10);chart(el,{type:'line',data:{labels:ser.map(p=>fshort(p.date)),datasets:[lineDS(specs[k].l,ser.map(p=>p.v),COL.vi,{fill:false,showLine:false,pointRadius:2}),lineDS('Moyenne glissante (10)',ser.map(p=>p.roll),COL.cy)]},options:{plugins:{title:{display:true,text:specs[k].l}}}})};
    $$('#seg-'+id+' button').forEach(b=>b.onclick=()=>draw(b.dataset.k));draw(Object.keys(specs)[0])};
  bindT('wval',valList,specsV);bindT('wrl',rlList,specsR);
}
/* fin bilan 2026 */

/* ========== routeur ========== */
const TITLES={bilan:'Bilan hebdo','':'GameTrack',setup:'Mon setup',steam:'Bibliothèque',compet:'Compétitif',valorant:'Valorant',rl:'Rocket League',cod:'COD Mobile',profil:'Profil',objectifs:'Objectifs',activite:'Activité',comparer:'Comparer',wrapped:'Bilan 2026'};
let lbBack=null;
function lb(u){const b=$('#lb');lbBack=document.activeElement;$('#lb img').src=u;b.style.display='flex';b.focus({preventScroll:true})}
/* Captures cliquables (jeu Steam, partie COD, carte COD) : agrandissement au toucher, à la souris ET au clavier (Entrée / Espace). */
function shotsBind(){$$('.shots img').forEach(i=>{if(!i.alt)i.alt='Capture';i.tabIndex=0;i.setAttribute('role','button');i.setAttribute('aria-label','Agrandir la capture');i.onclick=()=>lb(i.dataset.full);i.onkeydown=e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();lb(i.dataset.full)}}})}
function lbClose(){const b=$('#lb');if(b.style.display!='flex')return;b.style.display='none';const f=lbBack;lbBack=null;if(f&&f.isConnected&&f.focus)f.focus({preventScroll:true})}
document.addEventListener('keydown',e=>{if($('#lb').style.display!='flex')return;if(e.key=='Escape'){e.preventDefault();lbClose()}else if(e.key=='Tab'){e.preventDefault();$('#lb').focus()}}); // le focus reste dans la capture agrandie
function go(h){location.hash=h}
let navCount=0;
function goBack(){if(navCount>0){navCount-=2;history.back()}else location.hash='#/'}
function render(){
  syncShown=false;
  charts.forEach(c=>{try{c.destroy()}catch(e){}});charts=[];if(chartIO)chartIO.disconnect();
  const p=location.hash.replace(/^#\/?/,'').split('/').filter(Boolean),r=p[0]||'';
  const top=['','steam','compet','setup','objectifs','profil'].includes(r)&&!p[1];
  document.body.classList.toggle('sub',!top);document.body.classList.toggle('cod-amb',r=='cod');setTheme(r=='rl'?'rl':r=='cod'?'cod':r=='valorant'?valAgent():'');document.body.dataset.skin=r=='steam'?'px':'';
  $$('#tabs a').forEach(a=>a.classList.toggle('on',a.dataset.r==r||(a.dataset.r=='compet'&&['valorant','rl','cod'].includes(r))||(a.dataset.r=='profil'&&r=='activite')||(a.dataset.r==''&&r=='wrapped')));
  $('#ttl').textContent=r=='setup'&&p[1]?(p[1]=='reglages'?'Réglages':'Conseils'):r=='valorant'&&p[1]?'Partie Valorant':r=='rl'&&p[1]=='rang'?'Mes rangs RL':r=='rl'&&p[1]?'Analyse du replay':r=='cod'&&p[1]=='modes'?'Stats par mode':r=='cod'&&p[1]=='ajouter'?'Ajouter une partie':r=='cod'&&p[1]=='rang'?'Changement de rang':r=='cod'&&p[1]=='profil'?'Carte de joueur':r=='cod'&&p[1]?'Partie COD':r=='steam'&&p[1]?(D.games.find(g=>g.appid==p[1])?.name||'Jeu'):(TITLES[r]??'GameTrack');
  const need=[...(NEED[r]||[]),...(r=='rl'&&p[1]&&p[1]!='rang'?['bca']:[])].filter(k=>!FULL.has(k)&&!FAILED.has(k));
  if(need.length){const h0=location.hash;app.innerHTML='<div class="glass wait"><div class="ico">⚡</div>Chargement…</div>';fetchKeys(need).then(()=>{need.forEach(k=>{if(!FULL.has(k))FAILED.add(k)});build();if(location.hash==h0)render()});return}
  try{({bilan, '':home,steam:()=>p[1]?steamGame(+p[1]):library(),compet,valorant:()=>D.vh?(p[1]?valMatch(p[1]):valPage()):tracker('valorant'),rl:()=>p[1]=='rang'&&D.rlm?rlRankForm():p[1]&&D.bc?rlReplay(p[1]):D.rlm&&!D.rOk.length?rlManual():tracker('rl'),setup:()=>p[1]=='conseils'?advice():p[1]=='reglages'?reglages():setupPage(),cod:()=>p[1]=='profil'?codCardForm():p[1]=='rang'?codRankForm():p[1]=='ajouter'?codAdd():p[1]=='modes'?codModes():p[1]!=null?codMatch(decodeURIComponent(p[1])):cod(),profil,objectifs,activite,comparer:()=>comparer(p[1],p[2]),wrapped}[r]||home)()}
  catch(e){console.error(e);app.innerHTML=`<div class="glass wait"><div class="ico">⚠️</div><h3>Erreur d'affichage</h3><p class="mut">${esc(e.message)}</p><a class="btn" href="#/">Accueil</a></div>`}
  window.scrollTo({top:0});
  // après un changement de page, le focus ne reste pas sur un élément disparu : il revient sur le titre (lecteurs d'écran, clavier)
  const ae=document.activeElement;if(rendered&&(!ae||ae===document.body||!ae.isConnected)){const t=$('#ttl');t.tabIndex=-1;t.focus({preventScroll:true})}
  rendered=true;
}
let rendered=false;
let ready=false; // pas de rendu avant la fin du chargement des données (sinon erreur si on change de page pendant le chargement)
function route(){
  navCount++;if(!ready)return;
  if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){try{const t=document.startViewTransition(render);[t.ready,t.finished,t.updateCallbackDone].forEach(x=>x&&x.catch(()=>{}))}catch(e){render()}}
  else{app.classList.remove('view');void app.offsetWidth;app.classList.add('view');render()}
}
window.addEventListener('hashchange',route);
// préchargement à l'intention (doigt posé / survol d'un lien) : les données détaillées de la page visée arrivent plus tôt
document.addEventListener('pointerdown',e=>{if(ready&&e.target.closest&&e.target.closest('[data-bc]')&&!FULL.has('bca'))fetchKeys(['bca']);const a=e.target.closest&&e.target.closest('a[href^="#/"]');if(!a||!ready)return;const r=a.getAttribute('href').slice(2).split('/')[0];const n=(NEED[r]||[]).filter(k=>!FULL.has(k)&&!FAILED.has(k));if(n.length)fetchKeys(n)},{passive:true});
app.innerHTML='<div class="glass wait"><div class="ico">⚡</div>Chargement…</div>';
load().then(()=>{ready=true;checkNews();render();pendingCheck()}).catch(e=>{console.error(e);app.innerHTML=`<div class="glass wait"><div class="ico">⚠️</div><h3>Impossible de charger les données</h3><p class="mut">${esc(e.message)}</p><button type="button" class="btn" onclick="location.reload()">🔄 Réessayer</button></div>`});
/* Changements « en attente » au démarrage alors qu'un jeton est enregistré : le site publié peut avoir quelques minutes de retard
   sur le dépôt (déploiement GitHub Pages). On relit directement les 5 fichiers concernés via l'API pour ne pas afficher
   à tort « N changements seulement sur cet appareil » juste après une synchro réussie. Aucun envoi, lecture seule. */
async function pendingCheck(){const t=ghTok();if(!t||!navigator.onLine||syncRun||!pendingItems().length)return;
  try{if(await syncPull(t)){build();if(!document.activeElement?.closest?.('form'))rerender()}}catch(e){}}
/* Hors ligne / retour du réseau : message clair, et les fichiers qui n'avaient pas pu être chargés sont redemandés. */
addEventListener('offline',()=>toast('📴 Hors ligne : affichage des dernières données enregistrées'));
addEventListener('online',()=>{if(!ready)return;const had=FAILED.size;FAILED.clear();toast('📶 De nouveau en ligne');
  const r=location.hash.replace(/^#\/?/,'').split('/')[0];if(had&&(NEED[r]||[]).some(k=>!FULL.has(k))&&!document.activeElement?.closest?.('form'))render();pendingCheck()});
/* Accessibilité (appliquée après chaque rendu) : tableaux défilants atteignables au clavier, en-têtes de colonne vides nommés,
   niveaux de titres continus pour les lecteurs d'écran (sans changer l'apparence). */
const ROWLINK='tr[data-v],tr[data-bc],tr[data-g],tr[data-m]';
document.addEventListener('keydown',e=>{if((e.key=='Enter'||e.key==' ')&&e.target.matches&&e.target.matches(ROWLINK)){e.preventDefault();e.target.click()}});
function a11yFix(){
  const used=new Set([...app.querySelectorAll('[role=region][aria-label]')].map(e=>e.getAttribute('aria-label')));
  for(const t of app.querySelectorAll('.tbl:not([tabindex]),.tiers:not([tabindex])')){t.tabIndex=0;t.setAttribute('role','region');const h=t.previousElementSibling;
    let l=h&&/^H[2-4]$/.test(h.tagName)?h.textContent.trim():t.classList.contains('tiers')?'Paliers de niveau':'Tableau';const l0=l;for(let i=2;used.has(l);i++)l=l0+' ('+i+')';used.add(l);t.setAttribute('aria-label',l)}
  for(const th of app.querySelectorAll('th:empty'))th.innerHTML='<span class="sr">Élément</span>';
  // lignes cliquables (partie, replay, jeu) : atteignables au clavier, Entrée / Espace ouvrent (voir écouteur keydown plus bas)
  for(const tr of app.querySelectorAll(ROWLINK+':not([tabindex])')){tr.tabIndex=0;tr.classList.add('rowlink');tr.setAttribute('aria-label','Ouvrir le détail : '+tr.textContent.replace(/\s+/g,' ').trim().slice(0,90))}
  let prev=1;for(const h of app.querySelectorAll('h2,h3,h4,h5,h6')){if(h.closest('[hidden]'))continue;let l=+(h.getAttribute('aria-level')||h.tagName[1]);if(l>prev+1){l=prev+1;h.setAttribute('role','heading');h.setAttribute('aria-level',l)}prev=l}}
let a11yQ=0;new MutationObserver(()=>{if(!a11yQ)a11yQ=requestAnimationFrame(()=>{a11yQ=0;a11yFix()})}).observe(app,{childList:true,subtree:true});
