import { COUNT, LANES, SLOT_TIMES, exampleBoard, plan, validBoard } from './planner.js';
const $ = id => document.getElementById(id);
const storageKey = 'bench-relay.board.v1';
function loadBoard() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (validBoard(data)) return data;
  } catch { /* The board can run without browser storage. */ }
  return exampleBoard();
}
let board = loadBoard(), editing;
function el(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, cls, handler, label) {
  const b = el('button', text, cls); b.type = 'button'; b.onclick = handler;
  if (label) b.setAttribute('aria-label', label);
  return b;
}
function persist(message) {
  try { localStorage.setItem(storageKey, JSON.stringify(board)); $('store-state').textContent = 'Saved on this device'; }
  catch { $('store-state').textContent = 'Session only · storage unavailable'; }
  render(); $('status').textContent = message;
}
function windowText(row) { return SLOT_TIMES[row.start] + '–' + SLOT_TIMES[row.end]; }
function render() {
  const result = plan(board);
  $('scheduled').textContent = result.assignments.length + ' / ' + board.tickets.length;
  $('waiting').textContent = String(result.waiting.length);
  $('wait').textContent = (result.assignments.length ? Math.round(result.waitMinutes / result.assignments.length) : 0) + ' min';
  const timeline = $('schedule');
  const heading = el('div', '', 'time-row');
  heading.append(el('span','Bench'), ...SLOT_TIMES.slice(0,COUNT).map(t=>el('span',t)));
  timeline.replaceChildren(heading);
  for (const bench of board.benches) {
    const row = el('div','','bench-row'); row.append(el('span',bench.label,'row-name'));
    for (let time=0; time<COUNT; time++) {
      const job = result.assignments.find(x=>x.bench.id===bench.id && x.time===time);
      const available = bench.active && time>=bench.start && time<bench.end;
      const cell = el('div','', 'slot ' + (job ? job.ticket.skill : available ? 'empty' : 'off'));
      if (job) cell.append(el('strong',job.ticket.label),el('small',LANES[job.ticket.skill]));
      else cell.textContent = available ? 'Open' : 'Off';
      cell.setAttribute('aria-label', [bench.label,SLOT_TIMES[time],cell.textContent].join(', '));
      row.append(cell);
    }
    timeline.append(row);
  }
  const waiting = $('waitlist'); waiting.replaceChildren();
  if (!result.waiting.length) waiting.append(el('p',board.tickets.length ? 'Every visitor has a diagnostic slot.' : 'No visitors checked in.','empty-text'));
  for (const {ticket,reason} of result.waiting) {
    const row = el('div','','waiting-row'); row.append(el('strong',ticket.label+' · '),el('span',reason));
    waiting.append(row);
  }
  const benches = $('benches'); benches.replaceChildren();
  if (!board.benches.length) benches.append(el('p','Add a volunteer bench to open the shift.','empty-text'));
  for (const bench of board.benches) {
    const item=el('div','','bench'), top=el('div','','bench-title');
    const toggle=button(bench.active?'On shift':'Away','toggle',()=>{
      bench.active=!bench.active; persist(bench.label+(bench.active?' is on shift.':' is away.')+' Schedule updated.');
    },'Toggle '+bench.label+' shift status');
    toggle.setAttribute('aria-pressed',String(bench.active));
    top.append(button(bench.label,'bench-label',()=>openEditor('bench',bench),'Edit '+bench.label+' bench'),toggle);
    item.append(top,el('div',bench.skills.map(s=>LANES[s]).join(' + ')+' · '+windowText(bench),'bench-detail'));benches.append(item);
  }
  const tickets=$('tickets'); tickets.replaceChildren();
  if (!board.tickets.length) {
    const row=el('tr'), cell=el('td','Add a ticket to schedule your first visitor.'); cell.colSpan=5;row.append(cell);tickets.append(row);
  }
  for (const ticket of board.tickets) {
    const row=el('tr'), label=el('th',ticket.label), skill=el('td'), act=el('td');
    label.scope='row'; skill.append(el('span',LANES[ticket.skill],'tag '+ticket.skill));
    const job=result.assignments.find(x=>x.ticket.id===ticket.id);
    const assigned=job ? SLOT_TIMES[job.time]+' · '+job.bench.label : 'Waitlist';
    act.append(button('Edit','edit-link',()=>openEditor('ticket',ticket),'Edit '+ticket.label));
    row.append(label,skill,el('td',windowText(ticket)),el('td',assigned),act);tickets.append(row);
  }
}
function select(name, choices, current) {
  const input=el('select'); input.id=name; input.name=name;
  for (const [value,title] of choices) input.add(new Option(title,String(value),false,String(value)===String(current)));
  return input;
}
function field(label, input) {
  const wrapper=el('div'), title=el('label',label);title.htmlFor=input.id;wrapper.append(title,input);return wrapper;
}
function openEditor(kind,existing) {
  const target=kind==='ticket' ? board.tickets : board.benches;
  if (!existing && target.length >= (kind==='ticket'?80:20)) { alert('Maximum reached for one session.');return; }
  editing={kind,existing};
  const ticket=kind==='ticket', data=existing||{label:'',skill:'mechanical',skills:['mechanical'],start:0,end:COUNT};
  $('edit-title').textContent=(existing?'Edit ':'Add ')+(ticket?'visitor ticket':'volunteer bench');
  $('remove').hidden=!existing; $('form-error').textContent='';
  const name=el('input');name.id='item-label'; name.value=data.label;name.required=true;name.maxLength=64;name.autocomplete='off';
  const fields=$('fields');fields.replaceChildren(field(ticket?'Repair item':'Volunteer or bench name',name));
  if (ticket) fields.append(field('Skill needed',select('skill',Object.entries(LANES),data.skill)));
  else {
    const group=el('fieldset');group.append(el('legend','Skills available'));
    for (const [id,title] of Object.entries(LANES)) {
      const check=el('input');check.type='checkbox'; check.name='skills';check.value=id;check.checked=data.skills.includes(id);
      const label=el('label');label.append(check,document.createTextNode(title));group.append(label);
    }
    fields.append(group);
  }
  const row=el('div','','form-row'), times=SLOT_TIMES.map((t,i)=>[i,t]);
  row.append(field(ticket?'Arrives':'Shift starts',select('start',times.slice(0,-1),data.start)),
    field(ticket?'Must leave by':'Shift ends',select('end',times.slice(1),data.end)));
  fields.append(row);$('editor').showModal();name.focus();
}
$('edit-form').onsubmit=e=>{
  e.preventDefault();
  const {kind,existing}=editing;
  const start=Number($('start').value),end=Number($('end').value),label=$('item-label').value.trim();
  if (!label || start>=end) { $('form-error').textContent='Enter a name and an end time after the start.';return; }
  const id=existing?.id || crypto.randomUUID();
  const data={id,label,start,end};
  if (kind==='ticket') data.skill=$('skill').value;
  else {
    data.skills=[...document.querySelectorAll('input[name=skills]:checked')].map(x=>x.value);
    if (!data.skills.length) { $('form-error').textContent='Choose at least one skill.';return; }
    data.active=existing?.active??true;
  }
  if (existing) Object.assign(existing,data);
  else (kind==='ticket'?board.tickets:board.benches).push(data);
  $('editor').close();persist(label+' saved. Schedule updated.');
};
$('remove').onclick=()=>{
  const {kind,existing}=editing;
  if (!existing||!confirm('Remove '+existing.label+' from this shift?')) return;
  const key=kind==='ticket'?'tickets':'benches';board[key]=board[key].filter(x=>x.id!==existing.id);
  $('editor').close();persist(existing.label+' removed. Schedule updated.');
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$('editor').close());
$('add-bench').onclick=()=>openEditor('bench');
$('add-ticket').onclick=()=>openEditor('ticket');
$('print').onclick=()=>window.print();
$('reset').onclick=()=>{if(confirm('Replace this board with the example shift?')){board=exampleBoard();persist('Example shift restored.');}};
window.addEventListener('storage',e=>{if(e.key===storageKey && !$('editor').open){board=loadBoard();render();}});
persist('Shift ready.');
