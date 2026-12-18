// Bilan 2026, sessions et courbes : fonctions pures de core.js (node --test).
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8'),ctx,{filename:'core.js'});
const run=c=>vm.runInContext(c,ctx);
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<(typeof e=='number'?e:1e-6),`${a} ≉ ${b}`);
const deq=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b);
const POISON=['Jean Dupont','dupont@example.com','Lyon','76561198000000000','UID-998877','OtherPlayer','OtherTag','NVC-SECRET'];
function strings(o,acc=[]){if(o==null||typeof o=='number'||typeof o=='boolean')return acc;
  if(typeof o=='string'){acc.push(o);return acc}
  if(Array.isArray(o)){o.forEach(x=>strings(x,acc));return acc}
  if(typeof o=='object'){for(const k of Object.keys(o)){acc.push(k);strings(o[k],acc)}return acc}
  return acc}
function noPoison(o){const s=strings(o).join('\n');for(const p of POISON)assert.equal(s.includes(p),false,p);
  for(const k of strings(o).filter((_,i,a)=>true)){}
  const ban=['email','uid','steamid','steamid64','city','ville','location','player','pseudo','username','name','tag'];
  const walk=x=>{if(!x||typeof x!='object')return;for(const k of Object.keys(x)){assert.equal(ban.includes(k.toLowerCase()),false,k);walk(x[k])}};walk(o)}
function noNaN(o){const walk=x=>{if(typeof x=='number')assert.ok(isFinite(x),String(x));else if(x&&typeof x=='object')Object.values(x).forEach(walk)};walk(o)}
const V=m=>({mode:'Competitive',result:'win',kills:10,deaths:10,assists:2,head:4,body:10,leg:2,rounds:20,score:4000,agent:'Sage',map:'Ascent',length_s:2400,...m});

test('limites de l’année, fuseau de Paris',()=>{
  const early=run(`wrap2026({valMatches:[${JSON.stringify(V({date:'2025-12-31T23:30:00Z',kills:3,deaths:1}))}]},2026)`);
  assert.equal(early.val.n,1);assert.equal(early.coverage.from,'2026-01-01');
  const late=run(`wrap2026({valMatches:[${JSON.stringify(V({date:'2026-12-31T23:30:00Z'}))}]},2026)`);
  assert.equal(late.val.n,0);assert.equal(late.overview.matches,0);
  const edge=run(`wrap2026({valMatches:[${JSON.stringify(V({date:'2026-01-01T00:00:00+01:00'}))}]},2026)`);
  assert.equal(edge.val.n,1);
  const span=run(`wrap2026({valMatches:[${JSON.stringify(V({date:'2026-01-01T12:00:00Z'}))},${JSON.stringify(V({date:'2026-12-31T12:00:00Z'}))}]},2026)`);
  assert.equal(span.coverage.partial,false);
  const mid=run(`wrap2026({valMatches:[${JSON.stringify(V({date:'2026-03-05T18:00:00Z'}))}]},2026)`);
  assert.equal(mid.coverage.partial,true);assert.equal(mid.coverage.val.from,'2026-03-05');
});

test('année vide : pas de NaN, pas de division par zéro, aucun badge débloqué',()=>{
  const e=run('wrap2026({},2026)');
  noNaN(e);
  assert.equal(e.overview.matches,0);assert.equal(e.overview.sessions,0);assert.equal(e.overview.days,0);
  assert.equal(e.overview.hours.total,null);assert.equal(e.overview.busiest,null);
  assert.equal(e.overview.favHour,null);assert.equal(e.overview.favDow,null);
  assert.equal(e.val.wr,null);assert.equal(e.val.kd,null);assert.equal(e.val.hs,null);assert.equal(e.rl.wr,null);assert.equal(e.cod.kd,null);
  assert.equal(e.val.evo.ok,false);assert.equal(e.rl.evo.ok,false);assert.equal(e.cod.evo.ok,false);
  assert.equal(e.style.id,'attente');
  assert.ok(e.badges.every(b=>!b.ok));
  assert.equal(e.heat.cells.length,365);assert.equal(e.months.length,12);
  assert.equal(run('wrap2026({},2024)').heat.cells.length,366);
});

test('agrégats, série, mois, heure, sessions et évolution',()=>{
  const matches=[];
  for(let i=0;i<12;i++)matches.push(V({date:`2026-06-${String(i+1).padStart(2,'0')}T20:30:00Z`,result:i<9?'win':'loss',kills:i==0?30:8,deaths:i==0?5:10,agent:i<8?'Sage':'Iso',tier_id:i<6?9:12,tier_after:i<6?'Silver 1':'Gold 1'}));
  // 3 sessions le 1er juin : 10:00, 13:00 (exactement 3 h, même session), 16:00:00.001 (nouvelle)
  const rl=[
    {date:'2026-06-01T10:00:00.000Z',result:'win',goals:2,saves:1,shots:4,assists:1,mvp:true,duration:300,playlist:'3v3',m:{demos:1}},
    {date:'2026-06-01T13:00:00.000Z',result:'win',goals:1,saves:0,shots:2,duration:300,m:{demos:0}},
    {date:'2026-06-01T16:00:00.001Z',result:'loss',goals:0,saves:3,shots:1,duration:300,m:{demos:2},bots:false},
    {date:'2026-06-02T10:00:00Z',result:'win',goals:4,saves:0,shots:5,duration:300,m:{demos:0}},
    {date:'2026-05-01T10:00:00Z',result:'win',goals:9,saves:0,shots:0,bots:true,m:{demos:99}}
  ];
  for(let i=0;i<8;i++)rl.push({date:`2026-07-${String(i+1).padStart(2,'0')}T18:00:00Z`,result:i%2?'win':'loss',goals:1,saves:1,shots:2,duration:300,m:{demos:1}});
  const src={valMatches:matches,valHistory:[{date:'2026-06-01T20:00:00Z',elo:700,tier:'Silver 1'},{date:'2026-06-12T20:00:00Z',elo:940,tier:'Gold 1'}],
    rl,cod:[{date:'2026-08-02T21:00:00Z',type:'MP',mode:'Point stratégique',result:'win',kills:12,deaths:6},{date:'2026-08-03T21:00:00Z',type:'MP',mode:'Point stratégique',result:'loss',kills:4,deaths:8}],
    account:{name:'Jean Dupont',tag:'OtherTag',email:'dupont@example.com',city:'Lyon'},
    uid:'UID-998877'};
  rl[0].name='OtherPlayer vs Someone';
  matches[0].scoreboard=[{me:false,name:'OtherPlayer',tag:'OtherTag'}];
  const w=run(`wrap2026(${JSON.stringify(src)},2026)`);
  noNaN(w);noPoison(w);
  assert.equal(w.val.n,12);assert.equal(w.val.comp,12);assert.equal(w.rl.n,12,'les replays contre des bots sont exclus');
  assert.equal(w.cod.n,2);assert.equal(w.overview.matches,26);
  assert.equal(w.val.streak.best,9);
  assert.equal(w.overview.busiest.label,'juin');assert.equal(w.overview.busiest.n,16);
  assert.equal(w.overview.favHour.hour,22,'20:30 UTC en juin = 22 h à Paris');
  assert.equal(w.val.agent.agent,'Sage');assert.equal(w.val.agent.n,8);
  assert.equal(w.val.rank.start,9);assert.equal(w.val.rank.end,12);assert.equal(w.val.rank.delta,3);assert.equal(w.val.rank.elo.v,940);
  assert.equal(w.val.evo.ok,true);assert.equal(w.val.evo.k,5);assert.equal(w.val.evo.early.n,5);assert.equal(w.val.evo.late.n,5);
  assert.equal(w.rl.evo.ok,true);assert.equal(w.rl.goalsT,2+1+0+4+8);
  assert.equal(w.rl.best.goals.v,4);assert.equal(w.rl.best.demos.v,2);
  assert.equal(w.val.best.kills.v,30);
  near(w.overview.hours.val,12*2400/3600);near(w.overview.hours.rl,12*300/3600);
  assert.equal(w.overview.streak.best>=2,true);
  assert.equal(run(`sessionCount(${JSON.stringify(rl.filter(r=>!r.bots&&String(r.date).startsWith('2026-06-01')))})`),2);
  const b=w.badges.find(x=>x.id=='ascension');assert.equal(b.ok,true);
  assert.equal(w.badges.find(x=>x.id=='trois').ok,true);
  assert.equal(w.cod.modes[0].mode,'Point stratégique');assert.equal(w.cod.modes[0].n,2);
});

test('Steam : écart entre relevés, pas le temps cumulé, succès datés',()=>{
  const src={steamH:[
    {fetched_at:'2026-10-13T21:15:00Z',level:6,steamID:'76561198000000000',games:[{appid:1,name:'Hades',playtime_forever:100,ach_unlocked:2}]},
    {fetched_at:'2026-11-01T03:00:00Z',level:6,games:[{appid:1,name:'Hades',playtime_forever:160,ach_unlocked:2},{appid:2,name:'NVC-SECRET',playtime_forever:500,ach_unlocked:1}]},
    {fetched_at:'2026-12-16T09:00:00Z',level:7,games:[{appid:1,name:'Hades',playtime_forever:220,ach_unlocked:4},{appid:2,name:'NVC-SECRET',playtime_forever:530,ach_unlocked:1}]}
  ],ach:{player:'Jean Dupont',games:{'1':{name:'Hades',list:[{t:Math.floor(Date.parse('2026-05-02T00:00:00Z')/1000),u:1},{t:Math.floor(Date.parse('2025-05-02T00:00:00Z')/1000),u:1},{t:Math.floor(Date.parse('2026-06-02T00:00:00Z')/1000),u:0}]}}}};
  // le second jeu s'appelle volontairement comme un poison pour vérifier qu'on NE recopie PAS un nom hors du titre de jeu…
  // Ici le titre EST la donnée Steam : on le renomme dans l'assertion en contrôlant seulement les champs parasites.
  src.steamH[1].games[1].name='Celeste';src.steamH[2].games[1].name='Celeste';
  const w=run(`wrap2026(${JSON.stringify(src)},2026)`);
  noNaN(w);noPoison(w);
  near(w.steam.play.find(g=>g.title=='Hades').hours,120/60);
  near(w.steam.play.find(g=>g.title=='Celeste').hours,30/60,'le stock déjà présent au premier relevé du jeu ne compte pas');
  assert.equal(w.steam.level0,6);assert.equal(w.steam.level1,7);
  assert.equal(w.steam.achN,1);assert.equal(w.steam.achSrc,'dates');
  assert.equal(w.steam.achGames[0].title,'Hades');
  const one=run(`wrap2026({steamH:[{fetched_at:'2026-10-13T21:15:00Z',level:6,games:[{appid:1,name:'Hades',playtime_forever:9999}]}]},2026)`);
  assert.equal(one.steam.single,true);assert.equal(one.steam.hours,0);assert.equal(one.overview.hours.steam,0);
});

test('K/D sans mort, HS sans tir, ACS sans manche',()=>{
  assert.equal(run('hsMatch({head:0,body:0,leg:0})'),null);
  assert.equal(run('acsMatch({score:100,rounds:0})'),null);
  assert.equal(run('acsMatch({score:100})'),null);
  near(run('kdaMatch({kills:4,deaths:0,assists:2})'),6);
  const w=run(`wrap2026({valMatches:[${JSON.stringify(V({date:'2026-04-01T15:00:00Z',deaths:0,kills:4,head:0,body:0,leg:0,rounds:0,score:10}))}]},2026)`);
  noNaN(w);assert.equal(w.val.hs,null);assert.equal(w.val.kd,null);assert.equal(w.val.best.acs,null);
});

test('courbe glissante et trous',()=>{
  const s=run(`trendOf([{date:'2026-01-01',v:1},{date:'2026-01-02'},{date:'2026-01-03',v:3}],x=>x.v,2)`);
  assert.equal(s.length,3);assert.equal(s[0].roll,1);assert.equal(s[1].roll,1);assert.equal(s[2].roll,3);assert.equal(s[1].v,null);
  deq(run('trendOf([],x=>x.v,10)'),[]);
  const wr=run(`trendOf([{date:'2026-01-01',result:'win'},{date:'2026-01-02',result:'loss'},{date:'2026-01-03'}],winMatch,2)`);
  assert.equal(wr[0].v,100);assert.equal(wr[1].v,0);assert.equal(wr[2].v,null);near(wr[1].roll,50);
});

test('comparaison de deux sessions, journées vides et jours actifs',()=>{
  const src={valMatches:[V({date:'2026-10-20T20:00:00Z',result:'win',kills:20,deaths:10}),V({date:'2026-10-21T21:00:00Z',result:'loss',kills:5,deaths:15,mode:'Deathmatch'})],
    rl:[{date:'2026-10-20T19:00:00Z',result:'win',goals:3,saves:1,shots:4,m:{demos:2}},{date:'2026-10-21T19:00:00Z',result:'loss',goals:0,saves:2,shots:1,m:{demos:0}}],
    cod:[]};
  const days=run(`activeDays(${JSON.stringify(src)},2026)`);
  deq(days.map(d=>d.key),['D2026-10-21','D2026-10-20']);
  assert.equal(days[0].val,1);assert.equal(days[1].rl,1);
  const A=run(`sessionStats(${JSON.stringify(src)},'D2026-10-20')`),B=run(`sessionStats(${JSON.stringify(src)},'D2026-10-21')`);
  assert.equal(A.val.n,1);assert.equal(B.val.n,0,'le combat à mort n’entre pas dans les stats classées');
  assert.equal(A.rl.goals,3);assert.equal(B.rl.saves,2);
  const rows=run(`sessionCompare(${JSON.stringify(A)},${JSON.stringify(B)})`);
  noNaN(rows);
  const kd=rows.find(r=>r.g=='val'&&r.k=='kd');assert.equal(kd.b,null);assert.equal(kd.d,null);
  const g=rows.find(r=>r.g=='rl'&&r.k=='goals');assert.equal(g.a,3);assert.equal(g.b,0);assert.equal(g.dir,1);
  assert.equal(run('sessionStats({}, "D2026-01-01")').n,0);
  assert.equal(run('sessionCompare(null,null)').length,0);
  assert.equal(run(`periodFromKey('D2026-10')`),null);
  assert.equal(run(`periodFromKey('D2026-10-19').kind`),'D');
  assert.equal(run(`periodFromKey('S2026-10-19').kind`),'S');
  deq(run('activeDays({},2026)'),[]);
});

test('vie privée du code du bilan',()=>{
  const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
  const a=app.indexOf('/* bilan 2026 */'),b=app.indexOf('/* fin bilan 2026 */');
  assert.ok(a>0&&b>a,'balises du bilan présentes dans app.js');
  const chunk=app.slice(a,b);
  for(const s of ['steamID','steamid64','.account','.tag','scoreboard','email','uid','Jean ','Dupont','Lyon','Blood#'])assert.equal(chunk.includes(s),false,s);
});
