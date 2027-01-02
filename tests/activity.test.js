// Regroupement de l'activité récente en sessions : node --test tests/
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','core.js'),'utf8'),ctx,{filename:'core.js'});
const run=c=>vm.runInContext(c,ctx);

test('groupActivity : sessions par jeu, jour et écart < 90 min ; sans heure, jeu + jour',()=>{
  const t=s=>Date.parse(s);
  const m=(iso,game,res,timed=true)=>({t:t(iso),game,gameLabel:game,res,timed});
  const ev=[
    m('2026-12-30T20:25:35Z','rl','win'),
    m('2026-12-30T20:17:05Z','rl','loss'),
    m('2026-12-30T20:08:44Z','rl','loss'),
    m('2026-12-30T18:59:50Z','valorant','loss'),
    m('2026-12-30T15:24:29Z','rl','win'),
    m('2026-12-29T21:00:00Z','rl','win')
  ];
  const g=run(`groupActivity(${JSON.stringify(ev)})`);
  assert.equal(g.length,4);
  assert.equal(g[0].type,'session');assert.equal(g[0].items.length,3);assert.equal(g[0].w,1);assert.equal(g[0].l,2);
  assert.equal(g[1].type,'one');assert.equal(g[1].e.game,'valorant');
  assert.equal(g[2].type,'one');assert.equal(g[3].type,'one');
  const far=[m('2026-12-30T20:00:00Z','rl','win'),m('2026-12-30T18:00:00Z','rl','loss')];
  assert.equal(run(`groupActivity(${JSON.stringify(far)})`).length,2,'écart de 2 h : deux sessions');
  const day=[m('2026-12-30T20:00:00Z','cod','win',false),m('2026-12-30T08:00:00Z','cod','loss',false)];
  const gd=run(`groupActivity(${JSON.stringify(day)})`);
  assert.equal(gd.length,1);assert.equal(gd[0].items.length,2);assert.equal(gd[0].w,1);assert.equal(gd[0].l,1);
  assert.equal(run("matchLetter('win')"),'V');assert.equal(run("matchLetter('loss')"),'D');assert.equal(run("matchLetter('draw')"),'N');
  assert.equal(run('groupActivity([])').length,0);
});
