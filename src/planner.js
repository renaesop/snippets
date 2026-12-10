export const SLOT_MINUTES = 20;
export const SLOT_TIMES = ['10:00', '10:20', '10:40', '11:00', '11:20', '11:40', '12:00'];
export const LANES = {electrical: 'Electrical', mechanical: 'Mechanical', textile: 'Textile'};
export const COUNT = SLOT_TIMES.length - 1;

export function validBoard(board) {
  if (!board || board.version !== 1 || !Array.isArray(board.tickets) || !Array.isArray(board.benches)) return false;
  const unique = rows => rows.every((r, i) => r && typeof r.id === 'string' && r.id && rows.findIndex(q => q?.id === r.id) === i);
  const label = r => typeof r.label === 'string' && r.label.trim().length > 0 && r.label.length <= 64;
  const window = r => Number.isInteger(r.start) && Number.isInteger(r.end) && 0 <= r.start && r.start < r.end && r.end <= COUNT;
  return board.benches.length <= 20 && board.tickets.length <= 80 &&
    unique(board.benches) && unique(board.tickets) &&
    board.benches.every(b => label(b) && window(b) && typeof b.active === 'boolean' && Array.isArray(b.skills) && b.skills.length > 0 && b.skills.every(s => Object.hasOwn(LANES, s))) &&
    board.tickets.every(t => label(t) && window(t) && Object.hasOwn(LANES, t.skill));
}

function sampleTicket(id, label, skill, start, end) {
  return {id, label, skill, start, end};
}

export function exampleBoard() {
  return {version: 1, benches: [
    {id:'ada', label:'Ada', skills:['electrical','mechanical'], start:0, end:4, active:true},
    {id:'kai', label:'Kai', skills:['mechanical'], start:1, end:5, active:true},
    {id:'nia', label:'Nia', skills:['textile'], start:0, end:3, active:true}
  ], tickets: [
    sampleTicket('lamp','Desk lamp','electrical',0,1),
    sampleTicket('radio','Pocket radio','electrical',0,3),
    sampleTicket('zip','Raincoat zipper','textile',0,2),
    sampleTicket('bike','Bicycle bell','mechanical',0,3),
    sampleTicket('toy','Wind-up toy','mechanical',1,4),
    sampleTicket('tote','Canvas tote','textile',1,3),
    sampleTicket('fan','Table fan','electrical',2,4),
    sampleTicket('clock','Alarm clock','mechanical',2,5),
    sampleTicket('denim','Denim cuff','textile',3,6)
  ]};
}

// Each unit of flow represents one 20-minute diagnosis. Reverse edges let a
// later request move an earlier one to a different qualified bench.
export function plan(board) {
  if (!validBoard(board)) throw new Error('Invalid shift board');
  const slots = board.benches.filter(b => b.active).flatMap(bench =>
    Array.from({length: bench.end - bench.start}, (_, offset) => ({bench, time: bench.start + offset})));
  slots.sort((a, b) => a.time - b.time || a.bench.id.localeCompare(b.bench.id));
  const source = 0, slotBase = 1 + board.tickets.length, sink = slotBase + slots.length;
  const graph = Array.from({length: sink + 1}, () => []);
  function edge(from, to, cost) {
    const direct = {to, reverse: graph[to].length, capacity: 1, cost};
    graph[to].push({to: from, reverse: graph[from].length, capacity: 0, cost: -cost});
    graph[from].push(direct);
    return direct;
  }
  const choices = board.tickets.map((ticket, i) => {
    edge(source, i + 1, 0);
    return slots.flatMap((slot, j) => {
      if (!slot.bench.skills.includes(ticket.skill) || slot.time < ticket.start || slot.time >= ticket.end) return [];
      return [{slot, edge: edge(i + 1, slotBase + j, slot.time - ticket.start)}];
    });
  });
  slots.forEach((_, j) => edge(slotBase + j, sink, 0));
  while (true) {
    const distance = Array(graph.length).fill(Infinity);
    const previous = Array(graph.length).fill(null);
    distance[source] = 0;
    const queue = [source], inQueue = new Set(queue);
    for (let head = 0; head < queue.length; head++) {
      const from = queue[head]; inQueue.delete(from);
      graph[from].forEach((arc, index) => {
        const next = distance[from] + arc.cost;
        if (!arc.capacity || next >= distance[arc.to]) return;
        distance[arc.to] = next; previous[arc.to] = [from, index];
        if (!inQueue.has(arc.to)) { queue.push(arc.to); inQueue.add(arc.to); }
      });
    }
    if (!previous[sink]) break;
    for (let v = sink; v !== source;) {
      const [u, i] = previous[v], arc = graph[u][i];
      arc.capacity = 0; graph[v][arc.reverse].capacity = 1; v = u;
    }
  }
  const assignments = [], waiting = [];
  board.tickets.forEach((ticket, i) => {
    const selected = choices[i].find(c => c.edge.capacity === 0);
    if (selected) {
      const {bench, time} = selected.slot;
      assignments.push({ticket, bench, time, wait: (time - ticket.start) * SLOT_MINUTES});
    } else {
      const skilled = board.benches.some(b => b.active && b.skills.includes(ticket.skill));
      const reason = !skilled ? 'No active bench with this skill' :
        !choices[i].length ? 'No qualified shift overlaps this visit' : 'All matching slots are allocated';
      waiting.push({ticket, reason});
    }
  });
  assignments.sort((a,b) => a.time - b.time || a.bench.id.localeCompare(b.bench.id));
  return {assignments, waiting, capacity: slots.length, waitMinutes: assignments.reduce((n,a) => n+a.wait, 0)};
}
