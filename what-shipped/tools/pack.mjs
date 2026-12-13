import {buildBox,exportBox} from '@knolo/box';
import {createHash} from 'node:crypto';
import {spawnSync, spawn} from 'node:child_process';
import {mkdirSync, mkdtempSync, realpathSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {replay,pages,query,cases} from './history.mjs';

export const path = file => fileURLToPath(new URL('../'+file,import.meta.url));
export const json = data => JSON.stringify(data,null,2)+'\n';
export const sha = data => createHash('sha256').update(data).digest('hex');
export const read = file => JSON.parse(readFileSync(file,'utf8'));

export async function sandbox(task) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(),'what-shipped-')));
  try {return await task(dir);}
  finally {rmSync(dir,{recursive:true,force:true});}
}

export async function makePack(home) {
  const history=replay(), docs=pages(history);
  const source=join(home,'cases'), output=join(home,'box'), out=join(home,'export');
  mkdirSync(source);
  for (const [name,text] of docs) writeFileSync(join(source,name),text);
  const scopes={files:{roots:[source]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}};
  const config={grokHome:home,agents:['release-reviewer'],output,scopes};
  await buildBox(config);
  const report=await exportBox({config,out,license:'Apache-2.0',scopes:['files']});
  assert.ok(report.ok,JSON.stringify(report.findings));
  assert.deepEqual(report.overrides,[]);
  assert.deepEqual(report.images.map(x=>x.scope),['files']);
  const {sha256,stateRoot,chunks}=report.images[0];
  const image=readFileSync(join(out,'files.v5'));
  assert.equal(sha(image),sha256);
  assert.equal(chunks,docs.size);
  const policy=readFileSync(join(output,'policy.json'));
  return {history,docs,image,policy,pin:{sha256,stateRoot,chunks}};
}

const env = home => ({PATH:process.env.PATH,HOME:home,LC_ALL:'C',NO_COLOR:'1'});
const bin = (pkg,name) => path('node_modules/@knolo/'+pkg+'/bin/'+name+'.mjs');
export function cli(home,...args){
  const r=spawnSync(process.execPath,[bin('cli','knolo'),...args],
      {cwd:home,env:env(home),encoding:'utf8',timeout:20000});
  if (r.status!==0) throw Error(args[1]+' failed: '+(r.error||r.stderr||r.stdout));
  return r.stdout;
}

// Use the packaged server over stdio. Each call awaits its own JSON-RPC id.
export async function search(home,pack) {
  const {sha256,stateRoot}=pack.pin;
  const config=join(home,'config.json'),auditDir=join(home,'audit');
  const agentId='release-reviewer', imageId='shipping';
  mkdirSync(auditDir);
  writeFileSync(config,json({agentId,auditDir,mounts:[{id:imageId,agents:[agentId],
    principal:'box:reader',path:join(home,'export/files.v5'),
    policyPath:join(home,'box/policy.json'),sha256,stateRoot}]}));
  const p=spawn(process.execPath,[bin('mcp','knolo-mcp'),'--config',config],
    {cwd:home,env:env(home),stdio:['pipe','pipe','inherit']});
  const exited=once(p,'exit');
  const timer=setTimeout(()=>p.kill(),18000);
  const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]();
  let seq=0;
  const send=msg=>p.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n');
  const call=async(method,params)=>{
    const id=++seq;
    send({id,method,params});
    for(;;){
      const next=await lines.next();
      if(next.done)throw Error('MCP closed before '+method);
      const answer=JSON.parse(next.value);
      if(answer.id!==id)continue;
      if(answer.error || answer.result?.isError)throw Error(JSON.stringify(answer));
      return answer.result;
    }
  };
  const tool=async(name,args)=>{
    const r=await call('tools/call',{name,arguments:args});
    return r.structuredContent ?? JSON.parse(r.content[0].text);
  };
  try{
    await call('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'what-shipped',version:'1.0.0'}});
    send({method:'notifications/initialized',params:{}});
    const ask = query => tool('knolo_search',{imageIds:[imageId],query,limit:8});
    const {results}=await tool('knolo_verify',{imageId});
    assert.equal(results.length,1);
    assert.equal(results[0].valid,true);
    assert.equal(results[0].byteSha256,sha256);
    assert.equal(results[0].stateRoot,stateRoot);
    const hits={};
    for (const id of cases) {
      const phrase=id==='shoal'?query:id;
      const result=await ask(phrase);
      assert.equal(result.hits.length,1,phrase);
      const [hit]=result.hits;
      assert.equal(hit.match,'all');
      assert.equal(hit.stateRoot,stateRoot);
      const {objectId,receiptId}=hit;
      const record=await tool('knolo_get',{imageId,objectId,stateRoot});
      assert.ok(record.content.endsWith(pack.docs.get(id+'.md').trimEnd()));
      hits[id]={query:phrase,objectId,receiptId};
    }
    assert.equal((await ask('saffron')).hits.length,0);
    return {config,hits};
  } finally {
    p.stdin.end();
    await exited;
    clearTimeout(timer);
  }
}
