// Synthèse et séries hebdomadaires du bilan : node --test tests/
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8'),ctx,{filename:'core.js'});
const run=c=>vm.runInContext(c,ctx);
const T=s=>Date.parse(s);

test('weekSummary : phrase courte, neutre, sans jeu inventé',()=>{
  assert.equal(run('weekSummary([],false)'),'');
  assert.equal(run(`weekSummary([{g:'val',dir:1,kind:'rate',a:50},{g:'val',dir:1,kind:'sum',a:10},{g:'rl',dir:-1,kind:'rate',a:40},{g:'rl',dir:-1,kind:'rate',a:1}],true)`),'Bonne semaine sur Valorant, Rocket League en baisse.');
  assert.equal(run(`weekSummary([{g:'val',dir:1,a:1},{g:'cod',dir:1,a:1}],true)`),'Bonne semaine sur Valorant et COD Mobile.');
  assert.equal(run(`weekSummary([{g:'rl',dir:-1,a:1}],true)`),'Semaine en retrait sur Rocket League.');
  assert.equal(run(`weekSummary([{g:'val',dir:0,a:1},{g:'val',dir:1,a:1},{g:'val',dir:-1,a:1}],true)`),'Semaine stable sur Valorant.');
  assert.equal(run(`weekSummary([{g:'steam',dir:1,kind:'vol',a:2}],true)`),'Semaine jouée, sans écart assez net pour comparer.');
  assert.equal(run(`weekSummary([{g:'val',dir:1,a:1},{g:'rl',dir:0,a:1}],true)`),'Bonne semaine sur Valorant, Rocket League stable.');
});

test('weekSeries : 6 semaines terminées, trous laissés vides, dernier point = bilan',()=>{
  const src=`({vh:{mmr_history:[
      {date:'2026-11-18T20:00:00Z',change:5,elo:600,tier:'Silver 1'},
      {date:'2026-12-02T20:00:00Z',change:-8,elo:592,tier:'Silver 1'},
      {date:'2026-12-16T20:00:00Z',change:12,elo:604,tier:'Silver 1'},
      {date:'2026-12-23T20:00:00Z',change:20,elo:624,tier:'Silver 1'}
    ],matches:[
      {date:'2026-11-18T20:00:00Z',mode:'Competitive',result:'win',kills:10,deaths:10},
      {date:'2026-12-16T20:00:00Z',mode:'Competitive',result:'loss',kills:8,deaths:12},
      {date:'2026-12-23T20:00:00Z',mode:'Competitive',result:'win',kills:18,deaths:9}
    ]},cod:[],rl:[
      {date:'2026-12-09T19:00:00Z',result:'win',goals:2,saves:1},
      {date:'2026-12-23T19:00:00Z',result:'loss',goals:1,saves:0}
    ],steamH:[]})`;
  const now=T('2027-01-02T12:00:00Z');
  const rr=run(`weekSeries(${src},${now},'val','rr',6)`);
  assert.equal(rr.length,6);
  assert.equal(rr[0].key,'S2026-11-16');
  assert.equal(rr.at(-1).key,'S2026-12-21');
  assert.equal(rr.find(p=>p.key=='S2026-11-23').v,null,'semaine sans relevé : pas de RR inventé');
  assert.equal(rr.find(p=>p.key=='S2026-12-21').v,20);
  assert.equal(run(`sparkReady(${JSON.stringify(rr)})`),true);
  const wr=run(`weekSeries(${src},${now},'val','wr',6)`);
  assert.equal(wr.find(p=>p.key=='S2026-12-07').v,null);
  const short=run(`weekSeries({vh:null,cod:[],rl:[],steamH:[]},${now},'val','kd',6)`);
  assert.ok(short.every(p=>p.v==null));
  assert.equal(run(`sparkReady(${JSON.stringify(short)})`),false);
  const two=[{v:1},{v:null},{v:2}];
  assert.equal(run(`sparkReady(${JSON.stringify(two)})`),false,'deux points ne suffisent pas');
  const W=run(`weekRecap(${src},${now})`);
  const row=W.rows.find(r=>r.g=='val'&&r.k=='rr');
  assert.equal(row.a,rr.at(-1).v);
  const steam=run(`weekSeries({vh:null,cod:[],rl:[],steamH:[{fetched_at:'2026-12-14T12:00:00Z',games:[{appid:1,playtime_forever:60}]},{fetched_at:'2026-12-21T12:00:00Z',games:[{appid:1,playtime_forever:180}]},{fetched_at:'2026-12-28T12:00:00Z',games:[{appid:1,playtime_forever:240}]}]},${now},'steam','min',6)`);
  assert.equal(steam.at(-1).v,2,'minutes converties en heures, comme le bilan');
});
