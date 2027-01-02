// Tests unitaires (node, sans navigateur) des fonctions pures de core.js : node --test tests/
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8'),ctx,{filename:'core.js'});
const run=c=>vm.runInContext(c,ctx);
const setD=o=>{run('for(const k of Object.keys(D))delete D[k]');Object.assign(run('D'),o)};
const near=(a,b,e=1e-6)=>(typeof e=='string'&&(e=1e-6),0)||assert.ok(Math.abs(a-b)<e,`${a} ≉ ${b}`);

test('codStepVal : paliers I–V puis rangs sans division',()=>{
  assert.equal(run("codStepVal('Novice','I')"),1);
  assert.equal(run("codStepVal('Novice','V')"),5);
  assert.equal(run("codStepVal('Vétéran','I')"),6);
  assert.equal(run("codStepVal('Pro','V')"),20);
  assert.equal(run("codStepVal('Maître',null)"),21);
  assert.equal(run("codStepVal('Légendaire')"),23);
  assert.equal(run("codStepVal('Maître','II')"),null,'Maître n\'a pas de division');
  assert.equal(run("codStepVal('Inconnu','I')"),null);
});
test('kdOf : ignore les parties incomplètes, pas de division par zéro',()=>{
  assert.equal(run('kdOf([])'),null);
  near(run('kdOf([{kills:10,deaths:5},{kills:5,deaths:5}])'),1.5);
  near(run('kdOf([{kills:7,deaths:0}])'),7);
  near(run("kdOf([{kills:4,deaths:2},{kills:'x',deaths:1},{kills:3}])"),2);
});
test('wr : victoires, BR gagnée à la 1re place, parties sans résultat ignorées',()=>{
  assert.equal(run('wr([])'),null);
  near(run("wr([{result:'win'},{result:'loss'},{result:'win'},{}])"),100*2/3);
  near(run("wr([{type:'BR',placement:1},{type:'BR',placement:4}])"),50);
  near(run("wr([{result:'draw'},{result:'win'}])"),50);
});
test('vAgg : K/D, HS %, ADR, ACS, premières éliminations',()=>{
  const g=run(`vAgg([{result:'win',kills:20,deaths:10,assists:5,head:10,body:30,leg:10,rounds:20,dmg:3000,score:4000,first_kills:3},
                    {result:'loss',kills:10,deaths:10,assists:5,head:5,body:15,leg:5,rounds:20,dmg:2000,score:3000}])`);
  assert.equal(g.n,2);assert.equal(g.w,1);near(g.wr,50);near(g.kd,1.5);near(g.kda,2);
  near(g.hs,100*15/75);near(g.adr,125);near(g.acs,175);assert.equal(g.fk,3);assert.equal(g.fkn,1);
  const e=run('vAgg([])');assert.equal(e.n,0);assert.equal(e.kd,null);assert.equal(e.hs,null);assert.equal(e.wr,null);
});
test('goalProg : heures, succès, K/D COD, niveau, rang COD',()=>{
  setD({games:[{appid:1,name:'Jeu A',hours:30,pct:50}],totalH:120,ach:40,cod:[{kills:10,deaths:5},{kills:10,deaths:5}],xp:{L:10},ranks:{MP:[{value:6,label:'Vétéran I'}],BR:[]}});
  let p=run("goalProg({type:'game_hours',appid:1,target:60})");assert.equal(p.cur,30);near(p.p,50);assert.match(p.label,/Jeu A/);
  p=run("goalProg({type:'game_ach',appid:1,target:100})");near(p.p,50);
  p=run("goalProg({type:'total_hours',target:100})");near(p.p,120);
  p=run("goalProg({type:'achievements',target:80})");near(p.p,50);
  p=run("goalProg({type:'cod_kd',target:1})");near(p.cur,2);near(p.p,200);
  p=run("goalProg({type:'level',target:20})");near(p.p,50);
  p=run("goalProg({type:'cod_rank',mode:'MP',target:11,start:6})");assert.equal(p.done,false);near(p.p,0);
  run("D.ranks.MP.push({value:11,label:'Élite I'})");p=run("goalProg({type:'cod_rank',mode:'MP',target:11,start:6})");assert.equal(p.done,true);near(p.p,100);
  // rang actuel sous le départ de la jauge : jamais de nombre négatif, on compte les paliers avant le départ
  run("D.ranks.MP.length=0;D.ranks.MP.push({value:21,label:'Maître'})");p=run("goalProg({type:'cod_rank',mode:'MP',target:36})");
  assert.equal(p.cur,0);assert.equal(p.done,false);near(p.p,0);assert.match(p.info,/encore 1 palier avant le départ/);
  run("D.ranks.MP.length=0;D.ranks.MP.push({value:20,label:'Pro V'})");p=run("goalProg({type:'cod_rank',mode:'MP',target:36})");assert.match(p.info,/encore 2 paliers avant le départ/);assert.ok(p.cur>=0);
  p=run("goalProg({type:'inconnu',target:1})");assert.equal(p.p,0);
});
test('Valorant : estimation en victoires nettes (jamais « ≈ 2400 parties » quand le solde moyen est quasi nul)',()=>{
  const mh=[...Array(31)].map(()=>({change:18})).concat([...Array(30)].map(()=>({change:-19}))),ms=[...Array(112)].map((_,i)=>({mode:'Competitive',result:i<58?'win':'loss',id:String(i)}));
  setD({games:[],vh:{mmr:{tier_id:9,rr:55,tier:'Silver 1'},mmr_history:mh,matches:ms}});
  const p=run("goalProg({type:'val_rank',target:12})");
  assert.match(p.info,/il faut ≈ \d+ victoires? de plus que de défaites/);assert.doesNotMatch(p.info,/≈ \d{4,} parties/);assert.match(p.info,/gain net n'est que de \+/);assert.match(p.info,/\(estimation\)/);
  assert.equal(p.rank,true);assert.match(p.hint,/^≈ \d+ victoires? nettes? pour /);assert.doesNotMatch(p.hint,/RR restants|gain moyen|estimation/);
  assert.match(p.ranks,/Argent 1 · 55 RR → Or 1/);
  // bon rythme : le nombre de parties reste affiché
  setD({games:[],vh:{mmr:{tier_id:9,rr:55,tier:'Silver 1'},mmr_history:[{change:25},{change:25},{change:-15}],matches:[...Array(10)].map((_,i)=>({mode:'Competitive',result:i<7?'win':'loss',id:String(i)}))}});
  const q=run("goalProg({type:'val_rank',target:12})");
  assert.match(q.info,/≈ \d+ parties/);assert.equal(q.pace,'pos');assert.match(q.hint,/victoires? nettes?/);
});
test('objectifs de rang : phrase courte, rangs, rythme négatif ; succès Steam inchangés',()=>{
  const mh=[...Array(8)].map(()=>({change:19})).concat([...Array(10)].map(()=>({change:-20}))),ms=[...Array(20)].map((_,i)=>({mode:'Competitive',result:i<8?'win':'loss',id:String(i)}));
  setD({games:[{appid:1,name:"Assassin's Creed Shadows",hours:70,pct:72}],vh:{mmr:{tier_id:11,rr:31,tier:'Silver 3'},mmr_history:mh,matches:ms},
    rlm:{playlists:[{id:'3v3',tier:10,div:2,tier_name:'Platine II',mmr:721,best_mmr:721}]},
    ranks:{MP:[{value:20,label:'Pro V'}],BR:[]}});
  const v=run("goalProg({type:'val_rank',target:13})");
  assert.equal(v.pace,'neg');assert.match(v.hint,/^≈ \d+ victoires nettes pour Or 2$/);assert.equal(v.ranks,'Argent 3 · 31 RR → Or 2');
  assert.match(v.info,/RR restants/);assert.match(v.info,/gain moyen \+19 RR/);assert.match(v.info,/perte moy\. −20 RR/);assert.match(v.info,/solde de RR est négatif/);
  const r=run("goalProg({type:'rl_rank',playlist:'3v3',target:12,div:1})");
  assert.equal(r.rank,true);assert.match(r.hint,/^Encore \d+ divisions? pour Diamant I$/);assert.match(r.ranks,/Platine II div\. II → Diamant I/);
  assert.match(r.info,/721 MMR/);assert.doesNotMatch(r.hint,/MMR|tracker/);
  const c=run("goalProg({type:'cod_rank',mode:'MP',target:23})");
  assert.equal(c.rank,true);assert.match(c.hint,/palier/);assert.match(c.ranks,/Pro V → /);assert.match(c.info,/encore \d+ palier/);
  const s=run("goalProg({type:'game_ach',appid:1,target:100})");
  assert.equal(s.rank,undefined);assert.equal(s.hint,undefined);assert.match(s.label,/100 % des succès/);near(s.p,72);
});
test('steamWin : écart de temps de jeu sur la fenêtre, base la plus récente avant la fenêtre',()=>{
  const d=n=>new Date(Date.now()-n*864e5).toISOString();
  setD({steamH:[{fetched_at:d(40),games:[{appid:1,playtime_forever:100}]},{fetched_at:d(10),games:[{appid:1,playtime_forever:200},{appid:2,playtime_forever:5}]},{fetched_at:d(0),games:[{appid:1,playtime_forever:260},{appid:2,playtime_forever:65}]}]});
  let w=run('steamWin(7)');assert.equal(w.full,true);assert.equal(w.m[1],60);assert.equal(w.m[2],60);
  w=run('steamWin(30)');assert.equal(w.m[1],160);assert.equal(w.m[2],undefined,'jeu absent de la base : pas d\'écart inventé');
  w=run('steamWin(90)');assert.equal(w.full,false);assert.equal(w.m[1],160);
  setD({steamH:[{fetched_at:d(0),games:[]}]});assert.equal(run('steamWin(7)'),null);
});

test('codKey / codFind : clé stable (id, sinon minute UTC), ancienne clé toujours valable',()=>{
  run(`var L=[{id:'a1',date:'2026-10-19T13:11:29+02:00'},{id:null,date:'2026-10-15T15:00:47Z'}]`);
  const k='t'+Math.floor(Date.parse('2026-10-15T15:00:47Z')/6e4);
  assert.equal(run('codKey(L[0])'),'a1');
  assert.equal(run('codKey(L[1])'),k);
  assert.equal(run('codFind(L,"a1")'),0);
  assert.equal(run(`codFind(L,"${k}")`),1);
  assert.equal(run('codFind(L,"zzz")'),-1);
  assert.equal(run('codKey({})'),null);
  // partie synchronisée ensuite (id donné par le robot) : l'ancienne clé minute la retrouve encore
  assert.equal(run(`codFind([{id:'app-202610151500',date:'2026-10-15T15:00:10Z'}],"${k}")`),0);
});
test('rlStyle : texte offensif / défensif / équilibré calculé',()=>{
  assert.match(run('rlStyle({goals_pct:54.8,saves_pct:23.1,assists_pct:22.1})'),/offensif/);
  assert.match(run('rlStyle({goals_pct:20,saves_pct:45})'),/défensif/);
  assert.match(run('rlStyle({goals_pct:33,saves_pct:30})'),/équilibré/);
  assert.equal(run('rlStyle({})'),'');
  assert.equal(run('MIN_SAMPLE'),5);
});
test('codMapRank : minimum de parties, pas de « pire carte » à 100 %',()=>{
  const M=(map,result,k,d)=>({type:'MP',map,result,kills:k,deaths:d});
  // cas réel du bug : cartes à 1 partie, toutes gagnées -> rien
  let r=run(`codMapRank(${JSON.stringify([M('Express','win',7,1),M('Nuketown','win',20,3),M('Stand de tir','win',16,5),M('Stand de tir','win',44,4)])})`);
  assert.equal(r.ok,false);assert.equal(r.worst,null);assert.equal(r.eligible,0);
  // 2 cartes avec 3 parties : la pire = moins de victoires
  const L=[M('A','win',10,5),M('A','win',8,4),M('A','loss',6,6),M('B','loss',3,9),M('B','loss',4,8),M('B','win',7,7),M('C','loss',0,9)];
  r=run(`codMapRank(${JSON.stringify(L)})`);
  assert.equal(r.ok,true);assert.equal(r.best.map,'A');assert.equal(r.worst.map,'B');assert.equal(r.eligible,2);assert.equal(r.maps,3);
  assert.ok(Math.abs(r.worst.wr-100/3)<1e-9);assert.equal(r.worst.n,3);
  // égalité parfaite -> pas de pire carte inventée
  r=run(`codMapRank(${JSON.stringify([M('A','win',5,5),M('A','win',5,5),M('A','win',5,5),M('B','win',5,5),M('B','win',5,5),M('B','win',5,5)])})`);
  assert.equal(r.ok,false);
  // BR ignoré
  r=run(`codMapRank(${JSON.stringify([{type:'BR',map:'Isolated',placement:1},{type:'BR',map:'Isolated',placement:1},{type:'BR',map:'Isolated',placement:1}])})`);assert.equal(r.maps,0);
});

/* ===== t94 ===== */
const deq=(a,b,m)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b,m);
const T=s=>Date.parse(s);
test('weekStart / monthStart : lundi et 1er du mois à minuit heure de Paris, changement d’heure compris',()=>{
  assert.equal(new Date(run(`weekStart(${T('2026-10-27T17:00:00Z')})`)).toISOString(),'2026-10-25T23:00:00.000Z'); // lun. 26 oct. 00:00 (UTC+1)
  assert.equal(new Date(run(`weekStart(${T('2026-10-25T21:30:00Z')})`)).toISOString(),'2026-10-18T22:00:00.000Z'); // dim. 25 23:30 Paris → lun. 19 (UTC+2)
  assert.equal(new Date(run(`weekStart(${T('2026-10-25T23:30:00Z')})`)).toISOString(),'2026-10-25T23:00:00.000Z'); // lun. 26 00:30 Paris
  assert.equal(new Date(run(`monthStart(${T('2026-11-01T10:00:00Z')})`)).toISOString(),'2026-10-31T23:00:00.000Z');
  const p=run(`periodOf('S',${T('2026-10-21T12:00:00Z')})`);assert.equal(p.key,'S2026-10-19');assert.equal(p.to-p.from,7*864e5+36e5,'semaine du passage à l’heure d’hiver = 169 h');
  assert.equal(run(`periodFromKey('M2026-10').key`),'M2026-10');assert.equal(run(`periodFromKey('S2026-10-19').from`),p.from);assert.equal(run(`periodFromKey('x')`),null);
});
test('periodList : de la période en cours jusqu’à la première donnée, la plus récente d’abord',()=>{
  const L=run(`periodList('S',${T('2026-10-07T10:00:00Z')},${T('2026-10-27T10:00:00Z')})`);
  deq(L.map(p=>p.key),['S2026-10-26','S2026-10-19','S2026-10-12','S2026-10-05']);
  deq(run(`periodList('M',NaN,1)`),[]);
});
const SRC=`({vh:{mmr_history:[{date:'2026-10-13T20:00:00Z',change:20,elo:620,tier:'Silver 1'},{date:'2026-10-20T20:00:00Z',change:-10,elo:610,tier:'Silver 1'},{date:'2026-10-21T20:00:00Z',change:30,elo:640,tier:'Silver 1'}],
  matches:[{date:'2026-10-20T20:00:00Z',mode:'Competitive',result:'loss',kills:10,deaths:15},{date:'2026-10-21T20:00:00Z',mode:'Competitive',result:'win',kills:20,deaths:10},{date:'2026-10-21T21:00:00Z',mode:'Deathmatch',kills:40,deaths:20},{date:'2026-10-13T20:00:00Z',mode:'Competitive',result:'win',kills:12,deaths:12}]},
  cod:[{date:'2026-10-20T12:00:00+02:00',kills:20,deaths:10,result:'win',damage:2000},{date:'2026-10-14T12:00:00+02:00',kills:10,deaths:10,result:'loss',damage:1000}],
  rl:[{date:'2026-10-20T19:00:00Z',result:'win',goals:2,saves:1,id:'a'},{date:'2026-10-20T19:10:00Z',result:'win',goals:3,saves:0,id:'b'},{date:'2026-10-20T19:20:00Z',result:'loss',goals:0,saves:2,id:'c'}],
  steamH:[{fetched_at:'2026-10-11T22:00:00Z',games:[{appid:1,playtime_forever:100}]},{fetched_at:'2026-10-18T21:00:00Z',games:[{appid:1,playtime_forever:160}]},{fetched_at:'2026-10-25T21:00:00Z',games:[{appid:1,playtime_forever:400}]}]})`;
test('periodStats : chaque jeu sur la période (classé seulement pour Valorant)',()=>{
  const P=run(`periodOf('S',${T('2026-10-21T12:00:00Z')})`);const s=run(`periodStats(${SRC},${P.from},${P.to})`);
  assert.equal(s.val.n,2);near(s.val.wr,50);near(s.val.kd,30/25);assert.equal(s.val.rr,20);assert.equal(s.val.elo,640);
  assert.equal(s.cod.n,1);near(s.cod.kd,2);assert.equal(s.rl.n,3);near(s.rl.wr,200/3);near(s.rl.goals,5/3);
  assert.equal(s.steam.min,240,'400 − 160 min (relevé ≤ début → dernier relevé avant la fin)');
  const e=run(`periodStats({vh:null,cod:[],rl:[],steamH:[]},0,1)`);assert.equal(e.val.n,0);assert.equal(e.val.wr,null);assert.equal(e.steam.min,null);
});
test('compareStats / weekRecap : écarts et sens (▲ mieux)',()=>{
  const R=run(`weekRecap(${SRC},${T('2026-10-27T10:00:00Z')})`);assert.equal(R.week.key,'S2026-10-19');assert.equal(R.prev.key,'S2026-10-12');assert.ok(R.played);
  const g=(x,k)=>R.rows.find(r=>r.g==x&&r.k==k);
  assert.equal(g('val','rr').d,0);assert.equal(g('val','rr').dir,0);
  near(g('cod','kd').d,1);assert.equal(g('cod','kd').dir,1);near(g('steam','min').a,4);near(g('steam','min').b,1);
  assert.equal(run(`compareStats(null,null)`).length,0);
});
test('records : pics, séries de victoires, maximum par partie ; Deathmatch exclu',()=>{
  const R=run(`records(${SRC})`),g=id=>R.find(r=>r.id==id);
  assert.equal(g('val_elo').v,640);assert.equal(g('val_kills').v,20,'le Deathmatch (40) ne compte pas');assert.equal(g('val_streak').v,1);
  assert.equal(g('cod_kills').v,20);near(g('cod_kd').v,2);assert.equal(g('rl_streak').v,2);assert.equal(g('rl_streak').cur,0);assert.equal(g('rl_goals').v,3);assert.equal(g('rl_goals').link,'#/rl/b');
  deq(run(`streaks([{date:'1',result:'win'},{date:'2',result:'win'},{date:'3'},{date:'4',result:'win'}],x=>x.result=='win',x=>!!x.result)`),{best:3,bestAt:'4',cur:3},'parties sans résultat ignorées');
  assert.equal(run(`records({})`).length,0);
});
test('recordsUpdate : 1re visite = point de départ, puis record battu signalé 7 jours',()=>{
  const a=run(`recordsUpdate(null,[{id:'x',v:5}],1000)`);assert.equal(a.beaten.length,0);assert.equal(a.st.v.x,5);
  ctx.ST=a.st;const b=run(`recordsUpdate(ST,[{id:'x',v:7},{id:'y',v:2}],2000)`);deq(b.beaten.map(r=>r.id),['x'],'un nouveau type de record n’est pas « battu »');assert.equal(b.st.b.x,2000);
  ctx.ST=b.st;const c=run(`recordsUpdate(ST,[{id:'x',v:6}],2000+8*864e5)`);assert.equal(c.beaten.length,0);assert.equal(c.st.v.x,7,'on garde le meilleur');assert.equal(c.st.b.x,undefined,'badge expiré');
});
test('goalsUpdate : objectif atteint une seule fois, progression gardée entre deux relevés',()=>{
  const a=run(`goalsUpdate(null,[{id:1,p:90,done:false}],1)`);assert.equal(a.reached.length,0);
  ctx.GS=a.st;const b=run(`goalsUpdate(GS,[{id:1,p:100,done:true},{id:2,p:100,done:true}],2)`);deq(b.reached.map(g=>g.id),[1],'un objectif ajouté déjà atteint ne déclenche pas d’alerte');assert.equal(b.recent.length,1);
  ctx.GS=b.st;const c=run(`goalsUpdate(GS,[{id:1,p:100,done:true}],3)`);assert.equal(c.reached.length,0,'pas de 2e alerte');assert.equal(c.st[1].t,2);
  ctx.GS=run(`goalsUpdate(null,[{id:3,p:10}],1)`).st;ctx.GS=run(`goalsUpdate(GS,[{id:3,p:30}],2)`).st;assert.equal(ctx.GS[3].d,20);ctx.GS=run(`goalsUpdate(GS,[{id:3,p:30}],3)`).st;assert.equal(ctx.GS[3].d,20,'écart conservé tant que rien ne bouge');
});
test('snapEvents : rang Valorant et nouveaux replays RL',()=>{
  const e=run(`snapEvents({vt:9,vn:'Silver 1',rlN:5},{vt:10,vn:'Silver 2',rlN:7})`);assert.equal(e.length,2);assert.match(e[0].title,/promotion/);assert.equal(e[0].body,'Argent 1 → Argent 2');assert.match(e[1].title,/2 nouveaux replays/);
  assert.equal(run(`snapEvents(null,{vt:1})`).length,0);assert.equal(run(`snapEvents({vt:9,rlN:3},{vt:9,rlN:3})`).length,0);
  assert.match(run(`snapEvents({vt:10,vn:'Silver 2'},{vt:9,vn:'Silver 1'})`)[0].title,/rétrogradation/);
});

test('t95 : objectifs de rang par divisions, départ = division 1 de la catégorie en dessous',()=>{
  assert.equal(run("rankStart('val_rank',12)"),9,'Or 1 → Argent 1');assert.equal(run("rankStart('val_rank',10)"),6,'Argent 2 → Bronze 1');
  assert.equal(run("rankStart('val_rank',4)"),3,'Fer : plancher');assert.equal(run("rankStart('val_rank',27)"),24,'Radiant → Immortel 1');
  const V=(id,rr,tg)=>{setD({games:[],vh:{mmr:{tier_id:id,rr,tier:'x'},mmr_history:[],matches:[]}});return run(`goalProg({type:'val_rank',target:${tg},start:999})`).p};
  near(V(9,0,12),0);near(V(10,0,12),100/3);near(V(11,0,12),200/3);near(V(12,0,12),100);near(V(9,84,12),28);
  near(V(10,0,13),25,'Argent 1→Or 2 : Argent 2 = 1/4');near(V(12,0,13),75,'Or 1 sur la route d\u2019Or 2 = 3/4');near(V(15,0,12),100);
  assert.equal(run("rankStart('rl_rank',9)"),24,'Platine I → Or I div I');assert.equal(run("rankStart('rl_rank',7)"),12,'Or II → Argent I');assert.equal(run("rankStart('rl_rank',21)"),72,'SSL → GC I');
  const R=(t,d,tg)=>{setD({games:[],rlm:{playlists:[{id:'3v3',tier:t,div:d,tier_name:'x'}]}});return run(`goalProg({type:'rl_rank',playlist:'3v3',target:${tg},div:1,start:0})`).p};
  near(R(6,1,9),0);near(R(7,1,9),100/3);near(R(9,1,9),100);near(R(4,3,7),100*6/16);
  assert.equal(run("rankStart('cod_rank',36)"),22);assert.equal(run("rankStart('cod_rank',11)"),6);assert.equal(run("rankStart('cod_rank',3)"),1);
});

/* ---- RL : analyse locale (rl_local) ---- */
const J=x=>JSON.parse(JSON.stringify(x));
const idxPath=path.join(__dirname,'..','rl_local','index.json');
const rl=(o)=>({id:'X'+Math.random(),date:'2026-10-10T10:00:00Z',s:{play_s:300,double_commits:3,touches:20,touch_def_pct:40},...o});
test('rllClean : filtre les bots, dates avant le 1er octobre 2026, replays exclus, trie par date',()=>{
  setD({});run('var A=[{id:"a",date:"2026-10-05T10:00:00Z",s:{}},{id:"b",date:"2026-04-02T10:00:00Z",s:{}},{id:"c",date:"2026-10-03T10:00:00Z",s:{},bots:true},{id:"d",date:"2026-10-02T10:00:00Z",s:{},bc:"EXC"},{id:"e",date:"2026-10-01T00:00:00Z",s:{}},{id:"f",date:"2026-10-06T10:00:00Z"}]');
  assert.deepEqual(J(run('rllClean(A,"2026-10-01",["EXC"]).map(r=>r.id)')),['e','a']);
  assert.deepEqual(J(run('rllClean(null)')),[]);
});
test('rllHeat / rllHeatZones : somme des grilles, moitiés et tiers',()=>{
  const cells=new Array(320).fill(0);for(let x=0;x<16;x++){cells[0*16+x]=10;cells[19*16+x]=10;cells[10*16+x]=20}   // 160 s ligne 0, 160 ligne 19, 320 ligne 10
  const z=run(`rllHeatZones(rllHeat([{d_heat:${JSON.stringify(cells)}},{d_heat:${JSON.stringify(cells)}},{d_heat:[1,2]}]))`);
  near(z.def,25,1e-9);near(z.off,25+0,1e-9);near(z.neu,50,1e-9);near(z.defH,25,1e-9);near(z.offH,75,1e-9);
  assert.equal(run('rllHeat([{d_heat:[1]}]).n'),0,'grille de mauvaise taille ignorée');
  assert.equal(run('rllHeatZones(rllHeat([]))'),null);
});
test('rllKick : taux, 1er contact, réaction, par apparition',()=>{
  const k=run(`rllKick([{d_kick:[["centre","prend","moi","gagne",0.3,true],["centre","suit","adverse","perdu",0.5,false],["decale","prend","equipe","but_pour",0.4,true],["decale","suit","adverse","but_contre",null,false],["diagonale","prend","aucun","inconnu",null,false],["diagonale","prend","moi","neutre",0.2,true]]}])`);
  assert.equal(k.n,6);assert.equal(k.fav,2);assert.equal(k.def,2);assert.equal(k.neu,1);assert.equal(k.unk,1);
  near(k.rate,100*2/5);near(k.teamFirst,50);near(k.meFirst,100*2/6);near(k.reactAvg,(0.3+0.5+0.4+0.2)/4);
  assert.equal(k.bySpawn.centre.n,2);assert.equal(k.bySpawn.centre.rate,50);assert.equal(k.byRole.suit.n,2);assert.equal(k.goalFor,1);assert.equal(k.goalAgainst,1);
  assert.equal(run('rllKick([]).rate'),null);assert.equal(run('rllKickSeries([{d_kick:[["centre","prend","moi","gagne",0.3,1]]}])[0]'),null,'moins de 2 coups d’envoi : pas de point');
});
test('rllShots / rllGoals',()=>{
  const s=run(`rllShots([{d_shots:[[0,4000,2000,1,0,"but"],[100,3000,1000,1,1,"arret"],[0,2000,0,0,0,"hors"],[0,5000,1500,1,0,"cadre"]]}])`);
  assert.equal(s.n,4);assert.equal(s.goals,1);assert.equal(s.onTarget,3);assert.equal(s.saved,1);assert.equal(s.off,1);assert.equal(s.air,1);near(s.onPct,75);near(s.goalPct,25);near(s.avgSpeed,1500,1e-9);assert.equal(s.maxSpeed,2000);
  const g=run(`rllGoals([{d_goals:[[1,"moi","aerien",2000,1,10],[1,"equipier","au_sol",1000,0,20],[0,"adverse","pres_du_but",1500,0,30],[0,"adverse","aerien",2500,1,40]]}])`);
  assert.equal(g.me.n,1);assert.equal(g.team.n,2);assert.equal(g.opp.n,2);assert.equal(g.opp.air,1);near(g.opp.speed,2000);assert.equal(g.me.types.aerien,1);
});
test('rllPeriods : moyenne pondérée par la durée, tranches rares ignorées',()=>{
  const mk=(sup,sec)=>({d_periods:[{n:1,sec,sup,speed:1500,boost:50,def:50,behind:70,ball_opp:50,gf:1,ga:0,shots:2,saves:1,touches:5,pickups:10},{n:2,sec:60,sup:10,speed:1400,boost:40,def:50,behind:70,ball_opp:50,gf:0,ga:1,shots:0,saves:0,touches:3,pickups:8}]});
  const p=run(`rllPeriods([${JSON.stringify(mk(20,60))},${JSON.stringify(mk(10,30))}],2)`);
  assert.equal(p.length,2);near(p[0].sup,(20*60+10*30)/90);assert.equal(p[0].cnt,2);near(p[0].gf,1);near(p[1].ga,1);
  assert.equal(run(`rllPeriods([${JSON.stringify(mk(20,60))}],2)`).length,0,'moins de 2 replays : aucune tranche');
});
test('rllAfter : avant/après un but encaissé, but suivant',()=>{
  const g=(f,nf,bs,as)=>({for:f,next_for:nf,before:{sec:30,speed:bs,boost:50,sup:10,behind:70,def:50,touches_min:4},after:{sec:30,speed:as,boost:40,sup:10,behind:60,def:50,touches_min:4}});
  const r=run(`rllAfter([{d_after_goal:[${JSON.stringify(g(0,1,1600,1400))},${JSON.stringify(g(0,0,1600,1400))},${JSON.stringify(g(0,null,1600,1400))},${JSON.stringify(g(1,1,1500,1500))}]}])`);
  assert.equal(r.conceded.n,3);assert.deepEqual(J(r.conceded.next),{me:1,opp:1,none:1});near(r.conceded.before.speed,1600);near(r.conceded.after.speed,1400);assert.equal(r.scored.n,1);
  assert.equal(run('rllAfter([]).conceded.before.speed'),null);
});
test('rllCoach : repères, priorités, points forts, aucune donnée = aucun conseil',()=>{
  const bad=rl({s:{play_s:300,double_commits:10,touches:30,touch_def_pct:70},d_kick:[["centre","prend","adverse","perdu",0.6,0],["centre","prend","adverse","perdu",0.6,0],["decale","prend","adverse","perdu",0.5,0],["decale","suit","moi","gagne",0.5,0]],d_shots:[[0,0,1000,0,0,"hors"],[0,0,1000,0,0,"hors"],[0,0,1000,1,0,"arret"]]});
  setD({});run('var B='+JSON.stringify(bad));
  const c=run('rllCoach([B])');const ks=c.weak.map(w=>w.k);
  assert.ok(ks.includes('kick_win')&&ks.includes('kick_react'),'coups d’envoi');assert.equal(c.weak.length,3,'3 conseils max');
  for(const w of c.weak){assert.ok(w.txt&&w.drill&&w.label);assert.ok(w.gap>0)}
  assert.ok(c.weak[0].gap>=c.weak[1].gap&&c.weak[1].gap>=c.weak[2].gap,'trié par priorité');
  const empty=run('rllCoach([])');assert.deepEqual(J(empty.weak),[]);assert.deepEqual(J(empty.strong),[]);
  const good=rl({s:{play_s:300,double_commits:1,touches:30,touch_def_pct:30},d_kick:[["centre","prend","moi","gagne",0.25,1],["centre","prend","moi","gagne",0.25,1],["decale","prend","equipe","gagne",0.25,1]],d_shots:[[0,0,2500,1,0,"but"],[0,0,2500,1,0,"but"],[0,0,2500,1,0,"arret"]]});
  run('var G='+JSON.stringify(good));const cg=run('rllCoach([G])');assert.equal(cg.weak.length,0);assert.ok(cg.strong.length>0);
});
test('rllCoach : détecte le ralentissement après un but encaissé et la baisse de rythme en fin de match',()=>{
  const ag={for:0,next_for:0,before:{sec:30,speed:1700,boost:50,sup:20,behind:80,def:50,touches_min:4},after:{sec:30,speed:1400,boost:30,sup:5,behind:60,def:50,touches_min:4}};
  const per=[{n:1,sec:60,sup:25},{n:2,sec:60,sup:20},{n:3,sec:60,sup:10}];
  const reps=[1,2,3].map(()=>({id:'r'+Math.random(),date:'2026-10-10T10:00:00Z',s:{play_s:180},d_after_goal:[ag],d_periods:per}));
  setD({});run('var R3='+JSON.stringify(reps));
  const ks=run('rllCoach(R3).weak.map(w=>w.k)');assert.ok(ks.includes('tilt_speed'),ks.join());assert.ok(ks.includes('tilt_pos'));assert.ok(ks.includes('fade'));
});
test('rllRoll : moyenne glissante tolérante aux trous',()=>{
  assert.deepEqual(J(run('rllRoll([2,4,null,6],2)')),[2,3,4,6]);
});
test('index réel rl_local : cohérence des agrégats avec les compteurs de chaque replay',{skip:!fs.existsSync(idxPath)},()=>{
  // Les parties contre des bots (drapeau `bots`, ex. entraînement) restent dans l'index mais sont écartées des stats par rllClean :
  // les compteurs de référence se calculent donc sur les replays « réels » uniquement.
  // Depuis l'analyseur 0.2.0 l'index ne porte plus les blocs d_* : on les rattache depuis deep.json (rebâti à partir des fiches), comme l'appli
  const deep=JSON.parse(fs.readFileSync(path.join(__dirname,'..','rl_local','deep.json'),'utf8')).deep;
  const all=JSON.parse(fs.readFileSync(idxPath,'utf8')).replays.map(r=>Object.assign({},r,deep[r.id]||{}));ctx.IDX=all;const idx=all.filter(r=>!r.bots);
  assert.ok(idx.length>0);
  const a=run('rllClean(IDX,"2026-10-01")');assert.equal(a.length,idx.length,'rien d’exclu à tort (seuls les replays contre des bots sont écartés)');
  assert.ok(!a.some(r=>r.bots),'aucun replay contre des bots dans les stats');
  const sh=run('rllShots(rllClean(IDX,"2026-10-01"))'),shots=idx.reduce((t,r)=>t+r.s.shots,0),goals=idx.reduce((t,r)=>t+r.s.goals,0),sg=idx.reduce((t,r)=>t+r.s.shots_goal,0);
  assert.equal(sh.n,shots,'tirs détaillés = compteur');assert.equal(sh.goals,sg,'tirs marqués détaillés = compteur');
  // Chaque replay a soit tous ses buts détaillés (d_goals = score des deux équipes), soit un drapeau explicite `goals_unseen`
  // (l'enregistrement a commencé après des buts : leur détail n'existe pas dans le fichier, ex. 61AC3C41…). Plus aucune tolérance silencieuse.
  for(const r of idx){const tot=r.team_goals+r.opp_goals,seen=(r.d_goals||[]).length,u=r.goals_unseen||0;
    assert.equal(seen+u,tot,'buts détaillés + non vus = score : '+r.id);}
  const partial=idx.filter(r=>r.goals_unseen>0);
  assert.ok(partial.length<=Math.max(1,Math.ceil(idx.length*0.02)),'trop de replays partiels : '+partial.map(r=>r.id).join(','));
  const miss=idx.filter(r=>r.s.goals>0&&(r.d_goals||[]).length==0&&!(r.goals_unseen>0));assert.equal(miss.length,0,'but compté sans détail ni drapeau : '+miss.map(r=>r.id).join(','));
  const g=run('rllGoals(rllClean(IDX,"2026-10-01"))');assert.equal(g.me.n,goals-idx.filter(r=>r.goals_unseen>0).reduce((t,r)=>t+r.s.goals,0),'buts détaillés = compteur (replays partiels exclus)');
  const z=run('rllHeatZones(rllHeat(rllClean(IDX,"2026-10-01")))');near(z.def+z.neu+z.off,100,1e-6);near(z.defH+z.offH,100,1e-6);
  const k=run('rllKick(rllClean(IDX,"2026-10-01"))');assert.equal(k.n,idx.reduce((t,r)=>t+r.s.kickoffs,0),'coups d’envoi détaillés = compteur');
  for(const r of all)assert.ok(!JSON.stringify(r).includes('"name"'),'aucun nom dans l’index');
});

/* ---- RL : index léger + détails différés (rl_local/summary.json, deep.json) ---- */
test('rllDeepOf (appli) = deep.json (tools/split_rl_index.py) pour chaque fiche disponible ; plus aucun bloc d_* dans l’index',()=>{
  if(!fs.existsSync(idxPath))return;
  const raw=JSON.parse(fs.readFileSync(idxPath,'utf8')).replays||[];let n=0;
  assert.ok(!raw.some(e=>Object.keys(e).some(k=>k.startsWith('d_'))),'index sans blocs d_*');
  const deep=JSON.parse(fs.readFileSync(path.join(__dirname,'..','rl_local','deep.json'),'utf8')).deep;
  const idx=raw.map(e=>Object.assign({id:e.id},deep[e.id]||{}));
  for(const e of idx){const f=path.join(__dirname,'..','rl_local',e.id+'.json');if(!fs.existsSync(f))continue;
    ctx.__d=JSON.parse(fs.readFileSync(f,'utf8')).d;const m=J(run('rllDeepOf(__d)'));
    for(const k of Object.keys(m)){if(e[k]===undefined)continue;assert.deepEqual(m[k],J(e[k]),`${e.id} ${k}`)}n++}  // J des deux côtés : -0.0 (analyseur) et 0 ont la même valeur
  assert.ok(n>=1||!idx.length,'au moins un fichier détaillé comparé');
});
test('summary.json / deep.json : aucun bloc d_* dans le léger, détails indexés par id',()=>{
  const lp=path.join(__dirname,'..','rl_local','summary.json'),dp=path.join(__dirname,'..','rl_local','deep.json');if(!fs.existsSync(lp)||!fs.existsSync(dp))return;
  ctx.__l=JSON.parse(fs.readFileSync(lp,'utf8'));const L=JSON.parse(run('JSON.stringify(untabFile(__l))')).replays,D=JSON.parse(fs.readFileSync(dp,'utf8')).deep;
  assert.ok(Array.isArray(L)&&L.length>0&&D&&typeof D=='object');
  for(const r of L)assert.ok(!Object.keys(r).some(k=>k.startsWith('d_')),'bloc d_ dans le léger : '+r.id);
  for(const [id,d] of Object.entries(D))assert.ok(Object.keys(d).every(k=>k.startsWith('d_')),'clé inattendue dans deep : '+id);
});

/* ---- t128 : format « tableau » (summary.json, ballchasing_app.json) ---- */
test('untab : décodage identique à l’original (ordre des clés, null, clés absentes, objets imbriqués)',()=>{
  ctx.__e={"$tab":{"sh":[["a","b","s"],["b","a"],["a"],[]],"r":[0,1,2,3,0],"c":{"a":[1,0,-0,5],"b":[null,2,"x"],"s":{"$tab":{"sh":[["x","y"],["y"]],"r":[0,1],"c":{"x":[1.5],"y":[[1,2],null]}}}}}};
  assert.equal(run('JSON.stringify(untab(__e))'),JSON.stringify([{a:1,b:null,s:{x:1.5,y:[1,2]}},{b:2,a:0},{a:0},{},{a:5,b:"x",s:{y:null}}]));
  assert.equal(run('JSON.stringify(untab([1,2]))'),'[1,2]');assert.equal(run('untab(null)'),null);
  assert.equal(run('JSON.stringify(untabFile({v:1,replays:{"$tab":{"sh":[["id"]],"r":[0],"c":{"id":["A"]}}}}))'),'{"v":1,"replays":[{"id":"A"}]}');
  assert.equal(run('JSON.stringify(untabFile({v:1,x:[1]}))'),'{"v":1,"x":[1]}','fichier ordinaire rendu tel quel');
});
test('summary.json / ballchasing_app.json réels : décodés = index léger / ballchasing_latest.json sans conseils, à l’identique',()=>{
  const R=f=>path.join(__dirname,'..',f);
  if(fs.existsSync(R('rl_local/summary.json'))&&fs.existsSync(R('rl_local/index.json'))){
    ctx.__s=JSON.parse(fs.readFileSync(R('rl_local/summary.json'),'utf8'));const dec=JSON.parse(run('JSON.stringify(untabFile(__s))'));
    const idx=JSON.parse(fs.readFileSync(R('rl_local/index.json'),'utf8')).replays.filter(r=>r&&r.id).map(r=>Object.fromEntries(Object.entries(r).filter(([k])=>!k.startsWith('d_'))));
    assert.equal(JSON.stringify(dec.replays),JSON.stringify(idx));}
  if(fs.existsSync(R('ballchasing_app.json'))){
    ctx.__b=JSON.parse(fs.readFileSync(R('ballchasing_app.json'),'utf8'));const dec=JSON.parse(run('JSON.stringify(untabFile(__b))'));
    const src=JSON.parse(fs.readFileSync(R('ballchasing_latest.json'),'utf8')),an=JSON.parse(fs.readFileSync(R('ballchasing_analysis.json'),'utf8')).a;
    for(const r of src.replays){if('analysis' in r){assert.deepEqual(an[r.id],r.analysis);delete r.analysis}}
    assert.equal(JSON.stringify(dec),JSON.stringify(src));}
});

/* ---- t127 : vie privée du tableau des scores Valorant ---- */
test('valPName : seul ton pseudo est affiché, les autres deviennent « Allié n » / « Adversaire n » (même si une ancienne donnée contient un pseudo)',()=>{
  assert.equal(run('valPName({me:true,name:"Blood",tag:"7629"},true,0)'),'Blood');
  assert.equal(run('valPName({me:true},true,0)'),'Toi');
  const a=run('valPName({me:false,name:"Pseudo<script>",tag:"EUW"},true,2)'),o=run('valPName({me:false},false,3)');
  assert.ok(a.includes('Allié 2')&&!a.includes('Pseudo')&&!a.includes('EUW'),a);
  assert.ok(o.includes('Adversaire 3'),o);
  assert.equal(run('valPName({me:true,name:"<b>x"},true,0)'),'&lt;b&gt;x','pseudo échappé');
});

/* ---- t141 : onglet Valorant, « Ce que j'ai amélioré la semaine dernière » et « Ce que je dois faire pour m'améliorer » ---- */
// fabrique une partie classée ; date = jour à 20 h (heure de Paris en hiver = 19 h UTC)
const vm1=(day,o={})=>({id:'m'+day+(o.i||''),date:day+'T19:00:00Z',mode:'Competitive',map:'Bind',agent:'Sage',team:'Red',result:'win',kills:20,deaths:10,assists:5,head:20,body:70,leg:10,dmg:3000,dmg_recv:2500,score:4600,rounds:20,first_kills:2,rr_change:20,...o});
const NOW="Date.parse('2026-11-28T09:00:00Z')"; // samedi 28 nov. : semaine dernière = 16–22 nov., semaine d'avant = 9–15 nov.
test('valDay / valMonday : semaines du lundi au dimanche en heure de Paris (minuit local, changement d’heure)',()=>{
  assert.equal(run("valDay('2026-11-22T22:59:00Z')"),'2026-11-22'); // dimanche 23 h 59 Paris
  assert.equal(run("valDay('2026-11-22T23:00:00Z')"),'2026-11-23'); // lundi 0 h Paris
  assert.equal(run("valDay('2026-07-05T22:30:00Z')"),'2026-07-06'); // été (UTC+2)
  assert.equal(run("valMonday('2026-11-28')"),'2026-11-23');
  assert.equal(run("valMonday('2026-11-23')"),'2026-11-23');
  assert.equal(run("valMonday('2026-11-22')"),'2026-11-16');
  assert.equal(run("valMonday('2027-01-03')"),'2026-12-28'); // à cheval sur l'année
  assert.equal(run("valDay(null)"),null);assert.equal(run("valDay('pas une date')"),null);
});
test('valWeekly : semaine dernière vs semaine d’avant vs moyenne, seuls les écarts nets comptent',()=>{
  ctx.M=[vm1('2026-11-10',{i:1,head:10,body:80,dmg:2400,score:3800,result:'loss',rr_change:-20}),vm1('2026-11-11',{i:2,head:10,body:80,dmg:2400,score:3800}),vm1('2026-11-12',{i:3,head:10,body:80,dmg:2400,score:3800,result:'loss',rr_change:-20}),
    vm1('2026-11-17',{i:4}),vm1('2026-11-18',{i:5}),vm1('2026-11-22',{i:6}),
    vm1('2026-11-24',{i:7}),{...vm1('2026-11-19',{i:8}),mode:'Swiftplay'}];
  const w=run(`valWeekly(M,[],${NOW})`);
  assert.equal(w.from,'2026-11-16');assert.equal(w.to,'2026-11-22');assert.equal(w.pfrom,'2026-11-09');
  assert.equal(w.n,3,'non classé exclu, semaine en cours exclue');assert.equal(w.np,3);assert.equal(w.cur.n,1);
  const r=k=>w.rows.find(x=>x.k==k);
  near(r('hs').v,20);near(r('hs').p,10);assert.equal(r('hs').vp,'up');
  assert.equal(r('kd').vp,'flat','K/D identique : pas de flèche');
  near(r('wr').v,100);assert.equal(r('wr').vp,'up');
  assert.ok(w.better.some(x=>x.k=='hs'));assert.equal(w.worse.length,0);
  assert.equal(w.agents[0].name,'Sage');assert.equal(w.agents[0].ok,true);
  assert.equal(w.rank,null,'pas d’historique MMR : pas de rang inventé');
});
test('valWeekly : « plus bas = mieux » pour la place dans l’équipe, et baisse détectée',()=>{
  const sb=(me,o)=>[{me:true,team:'Red',score:me},...[500,400,300,200].map(s=>({me:false,team:'Red',score:s})),...o];
  ctx.M=[1,2,3].map(i=>vm1('2026-11-1'+i,{i,score:4600,scoreboard:sb(600,[])})).concat([1,2,3].map(i=>vm1('2026-11-'+(16+i),{i:10+i,score:3000,head:5,body:85,scoreboard:sb(100,[])})));
  const w=run(`valWeekly(M,[],${NOW})`),pos=w.rows.find(r=>r.k=='pos');
  near(pos.v,5);near(pos.p,1);assert.equal(pos.vp,'down','5e de l’équipe au lieu de 1er = baisse');
  assert.ok(w.worse.some(x=>x.k=='hs'));assert.ok(w.worse.some(x=>x.k=='acs'));
});
test('valWeekly : aucune partie la semaine dernière, une seule partie, champs manquants',()=>{
  ctx.M=[vm1('2026-11-10',{i:1}),vm1('2026-11-11',{i:2}),vm1('2026-11-12',{i:3})];
  let w=run(`valWeekly(M,[],${NOW})`);assert.equal(w.n,0);assert.equal(w.ok,false);assert.equal(w.better.length,0);
  ctx.M=[vm1('2026-11-18')];w=run(`valWeekly(M,[],${NOW})`);assert.equal(w.n,1);assert.equal(w.ok,false);assert.ok(w.rows.every(r=>r.vp==null&&r.vb==null),'1 partie : aucune comparaison');
  ctx.M=[{date:'2026-11-17T19:00:00Z',mode:'Competitive'},{date:'2026-11-18T19:00:00Z',mode:'Competitive',kills:3},{date:'2026-11-19T19:00:00Z',mode:'Competitive',result:'win'},null,{mode:'Competitive'}];
  w=run(`valWeekly(M,undefined,${NOW})`);assert.equal(w.n,3);assert.equal(w.rows.find(r=>r.k=='hs'),undefined,'HS absent : ligne absente, pas de 0 inventé');
  assert.equal(run(`valWeekly(undefined,null,${NOW})`).n,0);
});
test('valWeekly : progression du rang depuis l’historique MMR (fin de semaine − début)',()=>{
  ctx.M=[vm1('2026-11-17',{i:1}),vm1('2026-11-18',{i:2}),vm1('2026-11-19',{i:3})];
  ctx.H=[{date:'2026-11-08T19:00:00Z',tier:'Silver 1',rr:50,elo:650},{date:'2026-11-15T19:00:00Z',tier:'Silver 2',rr:0,elo:700},{date:'2026-11-21T19:00:00Z',tier:'Silver 2',rr:60,elo:760},{date:'2026-11-25T19:00:00Z',tier:'Silver 3',rr:5,elo:805}];
  const w=run(`valWeekly(M,H,${NOW})`);assert.equal(w.rank.net,60);assert.equal(w.rank.prevNet,50);assert.equal(w.rank.end.tier,'Silver 2');
});
test('valTeamPos / valStats : place au score dans l’équipe, écart de dégâts, premières élim. par manche',()=>{
  const sb=[{me:true,team:'Red',score:300},{me:false,team:'Red',score:500},{me:false,team:'Red',score:100},{me:false,team:'Blue',score:900}];
  assert.equal(run(`valTeamPos(${JSON.stringify({scoreboard:sb})})`),2);
  assert.equal(run('valTeamPos({})'),null);assert.equal(run('valTeamPos({scoreboard:[{me:true,team:"Red",score:1}]})'),null);
  const s=run(`valStats([${JSON.stringify(vm1('2026-11-17'))}])`);near(s.dd,25);near(s.fkr,10);near(s.fkm,2);assert.equal(s.rr,20);
  const e=run('valStats([])');assert.equal(e.n,0);assert.equal(e.dd,null);assert.equal(e.fkr,null);assert.equal(e.pos,null);
});
test('valTips : trop peu de parties → aucun conseil inventé',()=>{
  ctx.M=[vm1('2026-11-17',{i:1}),vm1('2026-11-18',{i:2})];
  const t=run('valTips(M,{goalTier:12})');assert.equal(t.few,true);assert.equal(t.tips.length,0);assert.equal(t.n,2);
  assert.equal(run('valTips([],{}).few'),true);assert.equal(run('valTips(undefined).few'),true);
});
test('valTips : conseils priorisés avec stat, repère sourcé et objectif ; repère « Or » issu des tableaux des scores',()=>{
  const gold=[...Array(4)].map((_,i)=>({me:false,team:'Blue',tier:'Gold '+(1+i%3),k:20,d:15,a:4,score:5000,hs:30,bs:60,ls:10,dmg:3400}));
  const mk=(i,o)=>vm1('2026-11-'+String(1+i).padStart(2,'0'),{i,head:10,body:85,leg:5,kills:12,deaths:16,dmg:2600,dmg_recv:3000,score:3800,first_kills:1,result:i%2?'win':'loss',
    scoreboard:[{me:true,team:'Red',score:3800,k:12,d:16,hs:10,bs:85,ls:5,dmg:2600,tier:'Silver 3',agent:'Sage'},...gold],...o});
  ctx.M=[...Array(12)].map((_,i)=>mk(i));
  const t=run('valTips(M,{goalTier:13})');
  assert.equal(t.few,false);assert.equal(t.refN,48);assert.ok(t.tips.length>=3&&t.tips.length<=6);
  const hs=t.tips.find(x=>x.k=='hs');assert.ok(hs,'HS trop bas vs joueurs Or');near(hs.stat,10);near(hs.ref,30);assert.match(hs.refLab,/Or croisés dans tes parties/);
  assert.equal(t.tips[0].k,'hs','le plus gros écart en premier');
  for(let i=1;i<t.tips.length;i++)assert.ok(t.tips[i-1].gap>=t.tips[i].gap);
  assert.ok(!(t.tips.some(x=>x.k=='adr')&&t.tips.some(x=>x.k=='acs')),'ADR et ACS pas en double');
  const fk=t.tips.find(x=>x.k=='fkr');assert.ok(fk);assert.match(fk.txt,/Sentinelle/,'Sage : conseil d’ouverture adapté au rôle');
  assert.ok(t.tips.every(x=>x.title&&x.txt&&x.drill&&x.target!=null&&x.stat!=null));
  assert.equal(JSON.stringify(t).includes('name'),false,'aucun pseudo dans les conseils');
});
test('valTips : sans assez de joueurs du rang visé, pas de repère inventé',()=>{
  ctx.M=[...Array(6)].map((_,i)=>vm1('2026-11-0'+(1+i),{i,head:5,body:90}));
  const t=run('valTips(M,{goalTier:13})');assert.equal(t.refN,0);assert.equal(t.tips.find(x=>x.k=='hs'),undefined);
  assert.equal(run('valTips(M,{goalTier:999}).goal'),null);
});
test('valTips : carte faible et série de défaites détectées sur assez de parties',()=>{
  const maps=['Bind','Haven','Lotus','Ascent'];
  ctx.M=[...Array(40)].map((_,i)=>{const mp=maps[i%4],d='2026-10-'+String(1+Math.floor(i/2)).padStart(2,'0');
    return{...vm1(d,{i,map:mp,result:mp=='Bind'?'loss':(i%3?'win':'loss')}),date:d+(i%2?'T20:00:00Z':'T19:00:00Z')}});
  const t=run('valTips(M,{goalTier:13,n:40})'),mp=t.tips.find(x=>x.k=='map');
  assert.ok(mp,'Bind perdue à chaque fois');assert.match(mp.title,/Bind/);assert.equal(mp.stat,0);assert.equal(mp.target,50);assert.equal(mp.ru,' %');
});
test('valTilt : victoires juste après 2 défaites d’affilée le même jour',()=>{
  ctx.M=[vm1('2026-11-10',{i:1,result:'loss'}),{...vm1('2026-11-10',{i:2,result:'loss'}),date:'2026-11-10T20:00:00Z'},{...vm1('2026-11-10',{i:3,result:'loss'}),date:'2026-11-10T21:00:00Z'},
    vm1('2026-11-11',{i:4,result:'win'})];
  const t=run('valTilt(M)');assert.equal(t.n,1);assert.equal(t.wr,0);near(t.all,25);
});
test('top 15 n°6 : palier Valorant échappé, couleur de style filtrée',()=>{
  assert.equal(run("vTier('Gold 2')"),run("VFR.Gold")+' 2');
  assert.ok(!run("vTier('<img src=x onerror=alert(1)>')").includes('<'));
  assert.equal(run("vTier(null)"),'—');
  assert.equal(run("safeCol('#22d3ee')"),'#22d3ee');
  assert.equal(run("safeCol('rgba(1,2,3,.5)')"),'rgba(1,2,3,.5)');
  assert.equal(run("safeCol('red')"),'red');
  assert.equal(run("safeCol('red;background:url(x)')"),'');
  assert.equal(run("safeCol('\"><script>')"),'');
  assert.equal(run("safeCol({})"),'');
});

/* ---- créneaux de relevé et retard (check-up du 7 déc. 2026) ---- */
const P=(y,m,d,h,mi=0)=>run(`parisAt(${y},${m},${d},${h},${mi})`);
test('snapSlotStart : fenêtres Valorant sans trou ni chevauchement',()=>{
  const s=t=>run(`snapSlotStart('valorant',${t})`);
  assert.equal(s(P(2026,12,7,12,59)),P(2026,12,6,21));
  assert.equal(s(P(2026,12,7,13)),P(2026,12,7,13));
  assert.equal(s(P(2026,12,7,20,59)),P(2026,12,7,13));
  assert.equal(s(P(2026,12,7,21)),P(2026,12,7,21));
  assert.equal(s(P(2026,12,8,0,30)),P(2026,12,7,21));
});
test('snapSlotStart : Steam mardi/samedi 20:30, et changement d\'heure',()=>{
  const s=t=>run(`snapSlotStart('steam',${t})`);
  assert.equal(s(P(2026,12,2,16,47)),P(2026,12,1,20,30));
  assert.equal(s(P(2026,12,5,20,29)),P(2026,12,1,20,30));
  assert.equal(s(P(2026,12,5,20,30)),P(2026,12,5,20,30));
  assert.equal(s(P(2026,12,7,11)),P(2026,12,5,20,30));
  assert.equal(run(`snapSlotStart('valorant',${P(2026,10,26,12)})`),P(2026,10,25,21));   // 25 oct. 2026 : fin de l'heure d'été
});
test('snapOverdue : ok, en attente, en retard, créneau précédent perdu',()=>{
  const o=(k,f,n)=>run(`snapOverdue('${k}',${f},${n})`);
  assert.equal(o('valorant',P(2026,12,6,21,43),P(2026,12,7,0,19)),null);          // relevé de la fenêtre en cours
  assert.equal(o('valorant',P(2026,12,6,21,43),P(2026,12,7,13,30)),null);         // nouvelle fenêtre ouverte depuis 30 min : on attend
  const late=o('valorant',P(2026,12,6,21,43),P(2026,12,7,21,30));                 // fenêtre 13:00 jamais relevée
  assert.equal(late.slot,P(2026,12,7,13));
  const lost=o('valorant',P(2026,12,5,22),P(2026,12,7,14));                       // le créneau du 6/12 21:00 est perdu
  assert.equal(lost.slot,P(2026,12,6,21));
  assert.equal(o('valorant',null,Date.now()),null);
  assert.equal(o('steam',P(2026,12,2,16,47),P(2026,12,6,0)),null);                // Steam : relevé de la fenêtre mardi→samedi
  assert.equal(o('steam',P(2026,12,2,16,47),P(2026,12,6,10)),null);                // grace 24 h pas encore écoulée
  assert.equal(o('steam',P(2026,12,2,16,47),P(2026,12,7,10)).slot,P(2026,12,5,20,30));
  assert.equal(o('steam',P(2026,12,2,16,47),P(2026,12,5,23)),null);               // sat. 20:30 + 24 h de grâce non écoulées
});

const SHADOWS={hltb:{id:145003,name:"Assassin's Creed Shadows",url:'https://howlongtobeat.com/game/145003',main_s:131411,main_n:207,extra_s:233828,extra_n:581,complete_s:360958,complete_n:344},
  pcgw:{title:"Assassin's Creed Shadows",url:'https://www.pcgamingwiki.com/wiki/Assassin%27s_Creed_Shadows',tips:[{text:'Le HDR est disponible.',source:'PCGamingWiki',url:'https://www.pcgamingwiki.com/wiki/Assassin%27s_Creed_Shadows'}]},
  guides:[{id:'1',title:'Parcours 100 %',url:'https://steamcommunity.com/sharedfiles/filedetails/?id=1'}]};
test('guide : durées HLTB, comparaison au temps joué, repli sans donnée',()=>{
  run('var G='+JSON.stringify(SHADOWS));
  near(run("guideHour(G,'main')"),131411/3600);
  near(run("guideHour(G,'complete')"),360958/3600);
  assert.equal(run("guideHour(G,'nope')"),null);
  assert.equal(run("guideHour({hltb:{main_s:0,main_n:10}},'main')"),null);
  assert.equal(run("guideHour({hltb:{main_s:3600,main_n:0}},'main')"),null);
  assert.equal(run("guideHour(null,'main')"),null);
  assert.equal(run('guideHourText(null)'),'—');
  assert.equal(run('guideHourText(0.01)'),'moins de 0,1 h');
  assert.equal(run('guideHourText(36.503)'),'36,5 h');
  assert.equal(run('guideCue(0,36)'),null);
  assert.equal(run('guideCue(10,null)'),null);
  const cue=run('guideCue(18,36)');assert.equal(cue.text,'50 % de la moyenne');near(cue.pct,50);
  assert.equal(run('guideCue(40,36)').text,'Moyenne atteinte');
  const top=run("guideTopHTML(G,3159330,\"Assassin's Creed Shadows\",112.8)");
  assert.match(top,/Quêtes principales/);assert.match(top,/36,5 h/);assert.match(top,/100 %/);assert.match(top,/100,3 h/);
  assert.match(top,/Moyenne atteinte/);assert.match(top,/data-w="100"/);assert.match(top,/HowLongToBeat/);
  assert.match(top,/howlongtobeat.com\/game\/145003/);
  const empty=run('guideTopHTML(null,431960,"Wallpaper Engine",0.1)');
  assert.match(empty,/Quêtes principales/);assert.match(empty,/>—</);assert.doesNotMatch(empty,/\d,\d h/);
  assert.match(empty,/howlongtobeat\.com\/\?q=Wallpaper%20Engine/);
  const emptyPanel=run('guidePanelHTML(null,431960,"Wallpaper Engine",0.1)');
  assert.match(emptyPanel,/steamcommunity.com\/app\/431960\/guides\/\?l=french/);
  assert.match(emptyPanel,/pcgamingwiki.com\/w\/index.php\?search=Wallpaper%20Engine/);
});
test('guide : panneau, bouton, repli, aucun pseudo et aucun succès modifié',()=>{
  run('var G='+JSON.stringify(SHADOWS));
  const p=run("guidePanelHTML(G,3159330,\"Assassin's Creed Shadows\",112.8)");
  assert.match(p,/role="dialog"/);assert.match(p,/id="guide"/);assert.match(p,/Histoire principale/);assert.match(p,/Histoire \+ extras/);
  assert.match(p,/64,9 h|65,0 h/);assert.match(p,/Le HDR est disponible\./);assert.match(p,/Parcours 100 %/);
  assert.match(p,/peut contenir des spoilers/);assert.match(p,/Guides Steam/);assert.match(p,/PCGamingWiki/);
  assert.match(p,/Ton temps de jeu : <b>112,8 h<\/b>/);assert.match(p,/207 relevés/);assert.match(p,/id="guideX"/);
  assert.doesNotMatch(p,/JoueurExemple|workshopItemAuthor/);
  assert.doesNotMatch(p,/class="ach/);
  const miss=run('guidePanelHTML(null,1,"Jeu sans fiche",0)');
  assert.match(miss,/Pas de durée HowLongToBeat/);assert.match(miss,/Aucun réglage vérifié/);assert.match(miss,/Aucun guide Steam/);
  assert.match(miss,/>—</);assert.doesNotMatch(miss,/\d,\d h/);
  assert.match(miss,/pcgamingwiki.com\/w\/index.php\?search=Jeu%20sans%20fiche/);
  const bt=run("guideActionsHTML('https://store.steampowered.com/app/1/',true,true)");
  assert.match(bt,/id="gGuide"/);assert.match(bt,/📖 Guide/);assert.match(bt,/Page Steam/);
  assert.match(bt,/id="gA" disabled>🎯 Objectif en cours/);
  assert.match(bt,/steam-actions three/);
  const no=run("guideActionsHTML('https://store.steampowered.com/app/1/',false,false)");
  assert.doesNotMatch(no,/id="gA"/);assert.match(no,/id="gGuide"/);
});
