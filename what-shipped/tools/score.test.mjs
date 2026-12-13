import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {path, read} from './pack.mjs';
import {compare, exercises, score} from './score.mjs';

const tasks = exercises(read(path('proof/history.json')), read(path('proof/search.json')));
const answers = () => tasks.map(({id, tip, receiptId}) => ({
  id, tip, receiptId, shipped:['pier','ferry','cove'].includes(id)
}));
const run = (args, input) => spawnSync(process.execPath, [path('tools/score.mjs'), ...args],
  {cwd:tmpdir(), encoding:'utf8', input, timeout:90000});

test('the six tasks contain evidence and omit the verdict', () => {
  assert.equal(tasks.length, 6);
  for (const t of tasks) {
    assert.equal('result' in t || 'passes' in t, false);
    assert.equal(typeof t.labelJSON, 'string');
    assert.equal(t.expectedLabel, 'Harbor A7');
  }
});

test('naive policies fail for different reasons', () => {
  const results = compare(tasks);
  const misses = method => results[method].misses.map(m => m.id);
  assert.deepEqual(misses('ancestor'), ['buoy','ferry','cove']);
  assert.deepEqual(misses('stableMatch'), ['buoy','shoal','cove']);
  assert.deepEqual(misses('verbatimMatch'), ['buoy','cove']);
  assert.deepEqual(misses('render'), []);
  assert.deepEqual(results.stableMatch.misses[1],
    {id:'shoal', reasons:['false-positive'], actual:'Harbor  A7', length:10});
  assert.deepEqual(results.verbatimMatch.misses[1].reasons, ['false-negative']);
});

test('independent verdicts may arrive in any order', () => {
  assert.deepEqual(score(tasks, answers().reverse()), {correct:6, total:6, misses:[]});
});

test('a correct verdict with a real receipt for another case loses credit', () => {
  const rows = answers();
  rows[0].receiptId = rows[2].receiptId; // both labels pass
  assert.equal(score(tasks, rows).correct, 5);
  assert.deepEqual(score(tasks, rows).misses[0].reasons, ['wrong-receipt']);
});

test('count a release once and retain all reasons', () => {
  const rows = answers();
  Object.assign(rows[1], {tip:rows[0].tip, receiptId:rows[0].receiptId, shipped:true});
  rows.pop();
  const {correct, misses} = score(tasks, rows);
  assert.equal(correct, 4);
  assert.deepEqual(misses[0].reasons, ['wrong-tip','wrong-receipt','false-positive']);
  assert.deepEqual(misses[1], {id:'inlet', reasons:['missing']});
});

test('refuse ambiguous, malformed and out-of-set responses', () => {
  const [one] = answers();
  for (const value of [null, {}, [null], [one,one], [{...one, extra:0}], [{...one, id:'elsewhere'}],
    [{...one, shipped:'false'}], [{...one, tip:''}], [{...one, receiptId:null}]]) {
    assert.throws(() => score(tasks, value));
  }
});

test('CLI rejects a mistyped mode or invalid JSON without printing a score', () => {
  for (const r of [run(['--stdi']), run(['--stdin'], '{')]) {
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
  }
});

test('CLI binds the grade to the pin after a full offline replay', () => {
  const rows = answers();
  rows[3].shipped = true;
  const r = run(['--stdin'], JSON.stringify(rows));
  assert.equal(r.status, 2, r.stderr);
  const report = JSON.parse(r.stdout);
  assert.deepEqual(report.pin, read(path('proof/pin.json')));
  assert.equal(report.correct, 5);
  assert.equal(report.misses[0].id, 'shoal');
});
