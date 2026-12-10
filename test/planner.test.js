import test from 'node:test';
import assert from 'node:assert/strict';
import {exampleBoard, plan, validBoard} from '../src/planner.js';

test('demo keeps the late textile visit on the waitlist until Nia extends her shift',()=>{
  const b=exampleBoard();const r=plan(b);
  assert.equal(r.assignments.length,8);assert.equal(r.waiting[0].ticket.id,'denim');
  assert.match(r.waiting[0].reason,/overlaps/);
  b.benches.find(x=>x.id==='nia').end=4;
  assert.equal(plan(b).assignments.length,9);
  b.benches.find(x=>x.id==='ada').active=false;
  assert.ok(plan(b).waiting.some(x=>x.ticket.id==='lamp'&&/active bench/.test(x.reason)));
});
test('flexible visitor moves so that the single-slot visitor can attend',()=>{
  const b=exampleBoard();b.benches=b.benches.slice(0,1);
  b.tickets=[{id:'a',label:'Flexible',skill:'electrical',start:0,end:2},{id:'b',label:'One slot',skill:'electrical',start:0,end:1}];
  const r=plan(b);assert.deepEqual(r.assignments.map(x=>x.ticket.id),['b','a']);assert.equal(r.waitMinutes,20);
});
test('empty and invalid boards are handled',()=>{
  assert.deepEqual(plan({version:1,tickets:[],benches:[]}).assignments,[]);
  const b=exampleBoard();b.tickets[0].start=b.tickets[0].end;assert.equal(validBoard(b),false);
  assert.throws(()=>plan(b));
});
test('maximum throughput and minimum total wait match exhaustive enumeration',()=>{
  let seed=127;
  const rnd=n=>(seed=(seed*16807)%2147483647)%n;
  for(let round=0;round<80;round++){
    const skill=['electrical','mechanical'];const b={version:1,benches:[],tickets:[]};
    for(let i=0;i<2;i++) b.benches.push({id:'b'+i,label:'Bench '+i,start:0,end:1+rnd(3),skills:rnd(2)?skill:[skill[rnd(2)]],active:true});
    for(let i=0;i<4;i++){const start=rnd(3);b.tickets.push({id:'t'+i,label:'Visit '+i,skill:skill[rnd(2)],start,end:start+1+rnd(3-start)});}
    let best=[0,0];
    function explore(i,used,n,w){
      if(i===b.tickets.length){if(n>best[0]||n===best[0]&&w<best[1])best=[n,w];return;}
      explore(i+1,used,n,w);
      const t=b.tickets[i];
      for(const v of b.benches) for(let s=Math.max(v.start,t.start);s<Math.min(v.end,t.end);s++){
        const key=v.id+'-'+s;if(used.has(key)||!v.skills.includes(t.skill))continue;
        used.add(key);explore(i+1,used,n+1,w+(s-t.start)*20);used.delete(key);
      }
    }
    explore(0,new Set(),0,0);const r=plan(b);
    assert.deepEqual([r.assignments.length,r.waitMinutes],best);
  }
});
