import {execFileSync} from 'node:child_process';
import {readFileSync, realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {label} from './history.mjs';
import {json, path, read} from './pack.mjs';

const goal = 'Harbor A7';

export function exercises(history, search) {
  return history.results.map(({id, tip, ancestor, stableMatch, verbatimMatch, data}) => ({
    id, tip, receiptId: search[id].receiptId, expectedLabel: goal,
    ancestor, stableMatch, verbatimMatch, labelJSON: data
  }));
}

// Count an answer only when its decision, release and query all agree.
export function score(tasks, answers) {
  if (!Array.isArray(answers)) throw Error('Expected a JSON array of decisions');
  const byId = new Map();
  for (const a of answers) {
    if (!a || Object.keys(a).length !== 4 ||
        typeof a.shipped !== 'boolean' ||
        ![a.id, a.tip, a.receiptId].every(x => typeof x === 'string' && x.length)) {
      throw Error('Use exactly id, tip, receiptId (strings) and shipped (boolean)');
    }
    if (!tasks.some(t => t.id === a.id)) throw Error('Unknown case id');
    if (byId.has(a.id)) throw Error('Duplicate decision for '+a.id);
    byId.set(a.id, a);
  }
  const misses = [];
  for (const task of tasks) {
    const {id, tip, receiptId, expectedLabel, labelJSON} = task;
    const a = byId.get(id);
    if (!a) {
      misses.push({id, reasons:['missing']});
      continue;
    }
    const reasons = [];
    if (a.tip !== tip) reasons.push('wrong-tip');
    if (a.receiptId !== receiptId) reasons.push('wrong-receipt');
    const actual = label(labelJSON);
    if (a.shipped !== (actual === expectedLabel)) {
      reasons.push(a.shipped ? 'false-positive' : 'false-negative');
    }
    if (reasons.length) misses.push({id, reasons, actual, length:actual.length});
  }
  return {correct:tasks.length-misses.length, total:tasks.length, misses};
}

export function compare(tasks) {
  const methods = ['ancestor','stableMatch','verbatimMatch','render'];
  return Object.fromEntries(methods.map(method => {
    const answers = tasks.map(t => ({
      id:t.id, tip:t.tip, receiptId:t.receiptId,
      shipped:method === 'render' ? label(t.labelJSON) === t.expectedLabel : t[method]
    }));
    return [method, score(tasks, answers)];
  }));
}

function main(args) {
  const mode = args[0] ?? '--compare';
  if (args.length > 1 || !['--cases','--stdin','--compare'].includes(mode)) {
    throw Error('Usage: node tools/score.mjs [--cases | --stdin | --compare]');
  }
  const answers = mode === '--stdin' ? JSON.parse(readFileSync(0, 'utf8')) : undefined;
  // A separate process keeps check.mjs progress lines out of the JSON stream.
  // It rebuilds Git history, verifies the image and replays the six MCP queries.
  execFileSync(process.execPath, [path('tools/check.mjs')], {stdio:['ignore','ignore','inherit']});
  const tasks = exercises(read(path('proof/history.json')), read(path('proof/search.json')));
  const pin = read(path('proof/pin.json'));
  if (mode === '--cases') return {pin, cases:tasks};
  if (mode === '--compare') return {pin, methods:compare(tasks)};
  const report = score(tasks, answers);
  if (report.misses.length) process.exitCode = 2;
  return {pin, ...report};
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.stdout.write(json(main(process.argv.slice(2))));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
