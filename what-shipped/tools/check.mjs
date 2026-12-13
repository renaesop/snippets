import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {sandbox,makePack,search,cli,read,path,sha} from './pack.mjs';
import {cases} from './history.mjs';

export function checkSubject(bundle,expected) {
  assert.equal(bundle.redacted?.caller,true);
  assert.equal('caller' in bundle.receipt,false);
  assert.equal(bundle.receipt.query,expected.query);
  assert.equal(bundle.receipt.match,'all');
  assert.equal(bundle.receipt.hitCount,1);
  assert.deepEqual(bundle.receipt.returned.map(x=>x.objectId),[expected.objectId]);
}

export async function verify(dir) {
  await sandbox(async home=>{
    const p=await makePack(home);
    const image=join(dir,'shipping.v5');
    assert.deepEqual(read(join(dir,'history.json')),p.history);
    assert.deepEqual(read(join(dir,'pin.json')),p.pin);
    assert.equal(sha(readFileSync(image)),p.pin.sha256);
    assert.deepEqual(readFileSync(join(dir,'policy.json')),p.policy);
    for(const [file,text] of p.docs) assert.equal(readFileSync(join(dir,'cases',file),'utf8'),text);
    const {hits}=await search(home,p);
    const saved=read(join(dir,'search.json'));
    for(const id of cases) {
      const file=join(dir,'receipts',id+'.json');
      const bundle=read(file);
      checkSubject(bundle,hits[id]);
      assert.deepEqual(saved[id],{...hits[id],receiptId:bundle.receipt.receiptId});
      const verify=JSON.parse(cli(home,'receipt','verify',file,'--pack',image));
      const cite=JSON.parse(cli(home,'receipt','cite',file,'--pack',image));
      assert.equal(verify.ok,true);
      assert.equal(verify.decision,'allow');
      assert.equal(verify.stateRoot,p.pin.stateRoot);
      assert.equal(cite.bundleSha256,'sha256-'+sha(readFileSync(file)));
      assert.deepEqual(verify,read(join(dir,'verify',id+'.json')));
      assert.deepEqual(cite,read(join(dir,'cite',id+'.json')));
      console.log(id,'verified',verify.receiptId);
    }
    console.log('Confirmed the six Git outcomes, byte-identical V5 rebuild, MCP retrieval and six portable citations.');
  });
}
if(process.argv[1]===path('tools/check.mjs'))await verify(path(process.argv[2]==='--rebuilt'?'rebuilt':'proof'));
