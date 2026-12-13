import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {replay,label} from './history.mjs';
import {cli,path,read,sandbox} from './pack.mjs';
import {checkSubject} from './check.mjs';

const reference={
  pier:  [true, true, true, 'Harbor A7',true],
  buoy:  [true, true, true, 'Harbor/A7',false],
  ferry: [false,true, true, 'Harbor A7',true],
  shoal: [false,true, false,'Harbor  A7',false],
  cove:  [false,false,false,'Harbor A7',true],
  inlet: [false,false,false,'Harbor/A7',false]
};

const h=replay();
for(const [id,expected] of Object.entries(reference)) {
  test('release '+id,()=>{
    const r=h.results.find(x=>x.id===id);
    assert.deepEqual([r.ancestor,r.stableMatch,r.verbatimMatch,r.result,r.passes],expected);
    assert.equal(label(r.data),r.result);
  });
}
test('each simulated release has a distinct tip',()=>{
  assert.equal(new Set(h.results.map(r=>r.tip)).size,6);
});
test('invalid separator fails before rendering',()=>{
  assert.throws(()=>label('{"separator":42}'));
});
const image=path('proof/shipping.v5');
const bundle=path('proof/receipts/shoal.json');
test('a genuinely verified receipt can answer the wrong question',async()=>{
  await sandbox(async home=>{
    const file=path('proof/receipts/ferry.json');
    const valid=JSON.parse(cli(home,'receipt','verify',file,'--pack',image));
    assert.equal(valid.ok,true);
    const hits=read(path('proof/search.json'));
    checkSubject(read(file),hits.ferry);
    assert.throws(()=>checkSubject(read(file),hits.shoal),assert.AssertionError);
    assert.throws(()=>checkSubject(read(file),{...hits.ferry,objectId:hits.shoal.objectId}),assert.AssertionError);
  });
});
test('changing one byte of the image invalidates the original receipt',async()=>{
  await sandbox(async home=>{
    const copy=readFileSync(image);
    copy[Math.floor(copy.length/2)]^=1;
    const wrong=join(home,'changed.v5');
    writeFileSync(wrong,copy);
    assert.throws(()=>cli(home,'receipt','verify',bundle,'--pack',wrong),/verify failed/);
  });
});
