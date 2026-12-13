import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

// All fixtures are invented. No log from the checkout or the host is read.
export const stories = {
  pier: ['Direct release', 'The target is the release tip. The new separator is a single space.'],
  buoy: ['Reverted after merge', 'The release includes the target and a later revert. The slash is back.'],
  ferry: ['Backport onto a divergent branch', 'A cherry-pick has a different parent. The original commit is absent but the behavior survives.'],
  shoal: ['Whitespace collision', 'A second space changes the label. Stable patch IDs ignore whitespace even in string data.'],
  cove: ['Equivalent rewrite', 'A JSON Unicode escape produces the same space. Neither patch identity nor ancestry detects the equivalent behavior.'],
  inlet: ['Unchanged release', 'The target only exists on another branch. A separate release note left the slash intact.']
};
export const query = 'whitespace collision';
export const cases = Object.keys(stories);

export function label(json) {
  const {separator} = JSON.parse(json);
  assert.equal(typeof separator, 'string');
  return ['Harbor', 'A7'].join(separator);
}

export function replay() {
  const cwd = mkdtempSync(join(tmpdir(), 'what-shipped-git-'));
  const env = {PATH:process.env.PATH, HOME:cwd, LC_ALL:'C', GIT_CONFIG_NOSYSTEM:'1',
    GIT_CONFIG_GLOBAL:join(cwd,'absent'), GIT_ATTR_NOSYSTEM:'1',
    GIT_AUTHOR_NAME:'Quay Demo', GIT_AUTHOR_EMAIL:'demo@example.invalid',
    GIT_COMMITTER_NAME:'Quay Demo', GIT_COMMITTER_EMAIL:'demo@example.invalid',
    GIT_AUTHOR_DATE:'2026-01-01T12:00:00Z', GIT_COMMITTER_DATE:'2026-01-01T12:00:00Z'};
  const git = (args, input, allowed=[0]) => {
    const r = spawnSync('git', args, {cwd, env, input, encoding:'utf8', timeout:8000});
    if (!allowed.includes(r.status)) throw Error(args[0]+' failed: '+(r.error || r.stderr));
    return allowed.length === 1 ? r.stdout : r.status;
  };
  const write = (name, text) => writeFileSync(join(cwd, name), text+'\n');
  const head = () => git(['rev-parse','HEAD']).trim();
  function commit(subject) {
    git(['add','.']);
    git(['commit','-qm',subject]);
    return head();
  }
  const file = 'label.json';
  const change = (v, subject) => { write(file, v); return commit(subject); };
  const checkout = ref => git(['checkout','--detach','-q',ref]);
  const patch = (sha, flag) => git(['patch-id',flag],git(['show','--format=','--no-color',sha])).split(' ')[0];
  try {
    git(['init','-q','--template=','--object-format=sha1','-b','main']);
    const base = change('{"separator":"/"}','Initial delimiter');
    const target = change('{"separator":" "}','Use one space');
    const refs = {pier:target};
    git(['revert','--no-edit',target]);
    refs.buoy = head();
    checkout(base);
    write('notes.txt','Harbor timetable');
    refs.inlet = commit('Record new timetable');
    git(['cherry-pick',target]);
    refs.ferry = head();
    checkout(base);
    refs.shoal = change('{"separator":"  "}','Use two spaces');
    checkout(base);
    refs.cove = change('{"separator":"\\u0020"}','Spell out the separator code point');
    const stable = patch(target,'--stable');
    const exact = patch(target,'--verbatim');
    const results = cases.map(id => {
      const tip=refs[id];
      const text=git(['show',tip+':'+file]);
      const ancestor=git(['merge-base','--is-ancestor',target,tip],undefined,[0,1])===0;
      const patches=git(['rev-list',base+'..'+tip]).trim().split('\n');
      const matches = mode => patches.map(c => patch(c,mode));
      const result=label(text);
      return {id,tip,ancestor,stableMatch:matches('--stable').includes(stable),
        verbatimMatch:matches('--verbatim').includes(exact),data:text.trim(),result,
        passes:result==='Harbor A7'};
    });
    return {base,target,stable,verbatim:exact,results};
  } finally {rmSync(cwd,{recursive:true,force:true});}
}

export function pages(h) {
  const docs = new Map();
  for (const r of h.results) {
    const [title,why]=stories[r.id];
    const verdict=r.passes ? 'PASS' : 'FAIL';
    const yn=b=>b?'yes':'no';
    docs.set(r.id+'.md',[
      r.id.toUpperCase()+' | '+title+' | '+verdict,
      why,
      'Expected Harbor A7 with one space. Got '+JSON.stringify(r.result)+' ('+r.result.length+' characters).',
      'Target ancestor '+yn(r.ancestor)+'. Matching stable patch '+yn(r.stableMatch)+'. Matching verbatim patch '+yn(r.verbatimMatch)+'.',
      'Release '+r.tip+' contains '+r.data+'.',
      'Use the value at the release tip for this test. Scope is the Harbor fixture only.'
    ].join('\n')+'\n');
  }
  docs.set('method.md',[
    'Decision procedure for a release note',
    'Pin the reviewed commit and the release tip. Ask git merge-base --is-ancestor about reachability. Check git patch-id --stable for related changes and --verbatim to retain spaces. Look for later edits. Read the released artifact and execute a narrowly scoped expectation.',
    'The fixture expects Harbor A7. Check exactly one ASCII space. A Knolo receipt binds a search to an image. Rebuild the six histories to check the claims.',
    'Reviewed commit '+h.target+'.'
  ].join('\n')+'\n');
  return docs;
}
