import {mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {sandbox,makePack,search,cli,path,json,sha} from './pack.mjs';
import {cases} from './history.mjs';

const dest=path(process.argv[2]==='--snapshot'?'proof':'rebuilt');
await sandbox(async home=>{
  const p=await makePack(home);
  const {config,hits}=await search(home,p);
  const files=new Map([
    ['history.json',json(p.history)], ['pin.json',json(p.pin)],
    ['shipping.v5',p.image], ['policy.json',p.policy], ['search.json',json(hits)]
  ]);
  for (const [name,md] of p.docs) files.set('cases/'+name,md);
  const pack=join(home,'export/files.v5');
  for(const id of cases) {
    const file=join(home,id+'.json');
    cli(home,'receipt','export',hits[id].receiptId,'--config',config,'--redact','--out',file);
    const verify=cli(home,'receipt','verify',file,'--pack',pack);
    const cite=cli(home,'receipt','cite',file,'--pack',pack);
    assert.equal(JSON.parse(verify).ok,true);
    assert.equal(JSON.parse(cite).bundleSha256,'sha256-'+sha(readFileSync(file)));
    files.set('receipts/'+id+'.json',readFileSync(file));
    files.set('verify/'+id+'.json',verify);
    files.set('cite/'+id+'.json',cite);
  }
  mkdirSync(dest,{recursive:process.argv[2]!=='--snapshot'});
  for (const dir of ['cases','receipts','verify','cite']) mkdirSync(join(dest,dir),{recursive:true});
  for(const [file,bytes] of files)writeFileSync(join(dest,file),bytes);
  console.log(json(p.pin).trim());
  console.log('Six redacted receipt bundles verified and cited.');
});
