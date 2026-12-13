import assert from 'node:assert/strict';
import {join} from 'node:path';
import {sandbox,makePack,search,cli,read,path} from './pack.mjs';
import {cases} from './history.mjs';
import {checkSubject} from './check.mjs';

const id=process.argv[2] || 'shoal';
if (!cases.includes(id)) throw Error('Choose one of '+cases.join(', '));
await sandbox(async home=>{
  const p=await makePack(home);
  assert.deepEqual(read(path('proof/pin.json')),p.pin);
  const {hits}=await search(home,p);
  const file=path('proof/receipts/'+id+'.json');
  const proof=read(file);
  const pack=join(home,'export/files.v5');
  checkSubject(proof,hits[id]);
  const verify=JSON.parse(cli(home,'receipt','verify',file,'--pack',pack));
  assert.equal(verify.ok,true);
  const cite=JSON.parse(cli(home,'receipt','cite',file,'--pack',pack));
  assert.deepEqual(cite,read(path('proof/cite/'+id+'.json')));
  console.log(p.docs.get(id+'.md').trimEnd());
  console.log('\nSaved receipt', verify.receiptId);
  console.log('Replayed query', hits[id].query);
  console.log('Bundle', cite.bundleSha256);
});
