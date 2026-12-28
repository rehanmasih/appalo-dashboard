// DOM helper: build elements without innerHTML, so user input is never run as HTML.
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat());
  return e;
}

const LEVELS = ['Low', 'Medium', 'High', 'Critical'];
// Each field: [label, options]. No options means a text input. The last field is the editable status.
const MODULES = {
  assets: { title: 'Asset management', add: 'Add asset', fields: [['Name'], ['Type', ['Server', 'Database', 'Device', 'Cloud account']], ['Protected', ['No', 'Yes']]] },
  backups: { title: 'Backup management', add: 'Add schedule', fields: [['Asset'], ['Frequency', ['Daily', 'Weekly', 'Monthly']], ['Time'], ['Status', ['Scheduled', 'Success', 'Failed', 'Paused']]] },
  recovery: { title: 'Recovery center', add: 'Request restore', fields: [['File or database'], ['Type', ['File', 'Database']], ['Restore point (date)'], ['Status', ['Requested', 'Restoring', 'Completed']]] },
  security: { title: 'Security monitoring', add: 'Log alert', fields: [['Activity'], ['Severity', LEVELS], ['Status', ['Open', 'Reviewed', 'Closed']]] },
  compliance: { title: 'Compliance center', add: 'Add document', fields: [['Document'], ['Framework', ['GDPR', 'Security']], ['Status', ['Pending', 'Done']]] },
  risks: { title: 'Risk assessment', add: 'Add risk', fields: [['Risk'], ['Severity', LEVELS], ['Status', ['Open', 'Mitigating', 'Closed']]] },
  incidents: { title: 'Incident management', add: 'Report incident', fields: [['Incident'], ['Severity', LEVELS], ['Status', ['Open', 'Investigating', 'Recovering', 'Resolved']]] },
  connections: { title: 'Integrations', add: 'Add integration', fields: [['Service'], ['Kind', ['Cloud', 'Productivity', 'Database', 'Backup']], ['Status', ['Disconnected', 'Connected']]] }
};
const PAGES = { dashboard: 'Business dashboard', ...Object.fromEntries(Object.entries(MODULES).map(([k, m]) => [k, m.title])), reports: 'Monthly report' };

// 24x24 line icons for the menu.
const ICONS = { dashboard: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', assets: 'M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01',
  backups: 'M12 16V4M7 9l5-5 5 5M4 20h16', recovery: 'M4 12a8 8 0 1 0 3-6M4 3v5h5', security: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  compliance: 'M6 3h9l4 4v14H6zM9 14l2 2 4-4', risks: 'M12 4l9 16H3zM12 10v4M12 17h.01', incidents: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16h.01',
  connections: 'M9 7V3M15 7V3M6 7h12v4a6 6 0 0 1-12 0zM12 17v4', reports: 'M5 20V10M12 20V4M19 20v-7' };
const icon = (key) => svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, svg('path', { d: ICONS[key] }));

const $ = (s) => document.querySelector(s);
let tenant = 0;
let data = Store.load(tenant);
let query = '';
let pageNo = 1;
const PAGE_SIZE = 5;
let editing = null; // row currently loaded into the form

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
const toast = (text) => { $('#toast').textContent = text; };
const commit = (message) => { editing = null;
  const time = new Date().toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
  data.log = [[time, `${PAGES[location.hash.slice(1)] || PAGES.dashboard}: ${message}`], ...(data.log || [])].slice(0, 6); Store.save(tenant, data); render(); toast(message); };
const percent = (rows, test) => rows.length ? Math.round(rows.filter(test).length / rows.length * 100) : 0;

function metrics() {
  const parts = [
    ['Assets protected', percent(data.assets, (r) => r[2] === 'Yes'), 'assets'],
    ['Backups succeeding', percent(data.backups.filter((r) => ['Success', 'Failed'].includes(r[3])), (r) => r[3] === 'Success'), 'backups'],
    ['Compliance complete', percent(data.compliance, (r) => r[2] === 'Done'), 'compliance']
  ];
  return { parts, score: Math.round(parts.reduce((sum, p) => sum + p[1], 0) / parts.length) };
}

const attention = () => [
  ...data.backups.filter((r) => r[3] === 'Failed').map((r) => ['backups', `Backup failed: ${r[0]}`]),
  ...data.assets.filter((r) => r[2] === 'No').map((r) => ['assets', `Not protected: ${r[0]}`]),
  ...data.security.filter((r) => r[2] === 'Open').map((r) => ['security', `${r[1]} alert: ${r[0]}`]),
  ...data.risks.filter((r) => r[2] !== 'Closed').map((r) => ['risks', `${r[1]} risk: ${r[0]}`]),
  ...data.incidents.filter((r) => r[2] !== 'Resolved').map((r) => ['incidents', `Active incident: ${r[0]}`])
];

function action(text, run) {
  const b = el('button', { className: 'ghost', textContent: text });
  b.addEventListener('click', run);
  return b;
}

function modulePage(key) {
  const { fields, add } = MODULES[key];
  const rows = data[key];
  const last = fields.length - 1;

  const inputs = fields.map(([label, options]) => key === 'backups' && label === 'Asset'
    ? el('select', { required: true }, data.assets.map((a) => el('option', { textContent: a[0] })))
    : options
    ? el('select', {}, options.map((o) => el('option', { textContent: o })))
    : el('input', { required: true, maxLength: 80, type: label === 'Time' ? 'time' : label.includes('date') ? 'date' : 'text' }));
  const form = el('form', {}, fields.map(([label], i) => el('label', {}, label, inputs[i])), el('button', { textContent: editing ? 'Save changes' : add }));
  if (editing) {
    inputs.forEach((input, i) => {
      if (input.tagName === 'SELECT' && ![...input.options].some((o) => o.value === editing[i])) input.append(el('option', { textContent: editing[i] }));
      input.value = editing[i];
    });
    const cancel = el('button', { type: 'button', className: 'ghost', textContent: 'Cancel' });
    cancel.addEventListener('click', () => { editing = null; render(); });
    form.append(cancel);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const values = inputs.map((i) => i.value.trim());
    if (values.some((v) => !v)) return toast('Fill in every field.');
    if (key === 'assets') {
      if (rows.some((r) => r !== editing && r[0].toLowerCase() === values[0].toLowerCase())) return toast('An asset with this name already exists.');
      // Keep backup schedules linked to a renamed asset.
      if (editing) data.backups.forEach((b) => { if (b[0] === editing[0]) b[0] = values[0]; });
    }
    if (key === 'recovery' && values[2] > today()) return toast('Restore point cannot be in the future.');
    if (editing) editing.splice(0, values.length, ...values); else rows.unshift(values);
    if (!editing) { pageNo = 1; query = ''; } // show the new record
    commit('Saved.');
  });

  const body = el('tbody');
  const pager = el('div', { className: 'pager' });
  const draw = () => {
    const found = rows.filter((r) => r.join(' ').toLowerCase().includes(query.toLowerCase()));
    const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
    pageNo = Math.min(Math.max(pageNo, 1), pages);
    const start = (pageNo - 1) * PAGE_SIZE;
    pager.hidden = pages === 1;
    const go = (n) => { pageNo = n; draw(); };
    const step = (text, target, disabled) => Object.assign(action(text, () => go(target)), { disabled });
    // Show first, last and the pages next to the current one.
    const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - pageNo) <= 1);
    pager.replaceChildren(
      el('span', { className: 'info', textContent: found.length ? `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, found.length)} of ${found.length}` : 'Showing 0 of 0' }),
      step('Previous', pageNo - 1, pageNo === 1),
      ...numbers.flatMap((n, i) => {
        const b = action(String(n), () => go(n));
        if (n === pageNo) b.ariaCurrent = 'page';
        return i && n - numbers[i - 1] > 1 ? [el('span', { textContent: '…' }), b] : [b];
      }),
      step('Next', pageNo + 1, pageNo === pages));
    body.replaceChildren(...found.slice(start, start + PAGE_SIZE).map((row) => {
      const status = el('select', { ariaLabel: `${fields[last][0]} of ${row[0]}` }, fields[last][1].map((o) => el('option', { textContent: o })));
      status.value = row[last];
      status.className = 'badge ' + row[last];
      status.addEventListener('change', () => { row[last] = status.value; commit('Updated.'); });
      const remove = el('button', { className: 'ghost', textContent: 'Delete' });
      remove.addEventListener('click', () => {
        if (remove.textContent === 'Delete') { remove.textContent = 'Confirm delete'; return; }
        rows.splice(rows.indexOf(row), 1);
        if (key === 'assets') data.backups = data.backups.filter((b) => b[0] !== row[0]);
        commit(key === 'assets' ? 'Deleted, along with its backup schedules.' : 'Deleted.');
      });
      const actions = [action('Edit', () => { editing = row; render(); })];
      if (key === 'backups' && row[3] !== 'Paused') actions.push(action('Run now', () => { row[3] = 'Success'; commit(`Simulated backup of ${row[0]} succeeded.`); }));
      if (key === 'recovery' && row[3] !== 'Completed') actions.push(action(row[3] === 'Requested' ? 'Start restore' : 'Finish restore', () => {
        row[3] = row[3] === 'Requested' ? 'Restoring' : 'Completed';
        commit(`Simulated restore: ${row[3].toLowerCase()}.`);
      }));
      const cellFor = (i, ...content) => { const td = el('td', {}, ...content); td.dataset.label = fields[i]?.[0] ?? 'Actions'; return td; };
      return el('tr', {}, row.slice(0, last).map((v, i) => cellFor(i, v)), cellFor(last, status), Object.assign(cellFor(fields.length, actions, remove), { className: 'actions' }));
    }));
    if (!found.length) body.append(el('tr', {}, el('td', { colSpan: fields.length + 1, textContent: 'No records found.' })));
  };
  draw();
  const search = el('input', { type: 'search', placeholder: 'Search', ariaLabel: 'Search records', value: query });
  search.addEventListener('input', () => { query = search.value; pageNo = 1; draw(); });

  return [
    el('section', {}, form),
    el('section', {}, search, el('div', { className: 'scroll' },
      el('table', {}, el('thead', {}, el('tr', {}, [...fields.map((f) => f[0]), 'Actions'].map((h) => el('th', { textContent: h })))), body)), pager)
  ];
}

function reports() {
  const { parts, score } = metrics();
  const lines = [
    ['Protection score', score + '%'],
    ...parts.map((p) => [p[0], p[1] + '%']),
    ['Failed backups', data.backups.filter((r) => r[3] === 'Failed').length],
    ['Open security alerts', data.security.filter((r) => r[2] === 'Open').length],
    ['Open risks', data.risks.filter((r) => r[2] !== 'Closed').length],
    ['Active incidents', data.incidents.filter((r) => r[2] !== 'Resolved').length]
  ];
  const month = new Date().toLocaleDateString('en', { month: 'long', year: 'numeric' });
  const csv = el('button', { textContent: 'Download CSV' });
  csv.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([['Measure,Value', ...lines.map((l) => l.join(','))].join('\n')], { type: 'text/csv' }));
    el('a', { href: url, download: 'appalo-report.csv' }).click();
    URL.revokeObjectURL(url);
  });
  const print = el('button', { className: 'ghost', textContent: 'Print or save as PDF' });
  print.addEventListener('click', () => window.print());
  return [el('section', {}, el('h2', { textContent: `${TENANTS[tenant]}, ${month}` }),
    el('p', { textContent: 'Security and backup summary based on current records.' }),
    el('table', {}, el('tbody', {}, lines.map(([k, v]) => el('tr', {}, el('th', { textContent: k }), el('td', { textContent: v }))))),
    el('p', {}, csv, ' ', print)),
    ...[['Backup status', data.backups], ['Security alerts', data.security]].map(([title, rows]) => el('section', {}, el('h2', { textContent: title }),
      rows.length ? el('ul', {}, rows.map((r) => el('li', { textContent: r.join(', ') }))) : el('p', { textContent: 'No records.' })))];
}

function render() {
  const hash = location.hash.slice(1);
  const page = Object.hasOwn(PAGES, hash) ? hash : 'dashboard';
  $('#title').textContent = PAGES[page];
  $('#nav').replaceChildren(...Object.entries(PAGES).map(([key, title]) =>
    el('a', { href: '#' + key, ariaCurrent: key === page ? 'page' : 'false' }, icon(key), title)));
  $('#view').replaceChildren(...(page === 'dashboard' ? dashboard() : page === 'reports' ? reports() : modulePage(page)));
  toast('');
}

// Colour theme, remembered in this browser.
const setTheme = (name) => { document.documentElement.dataset.theme = name; $('#theme').value = name; };
let savedTheme = 'ocean';
try { savedTheme = localStorage.getItem('appalo-theme') || savedTheme; } catch {}
setTheme(savedTheme);
$('#theme').addEventListener('change', (e) => {
  setTheme(e.target.value);
  try { localStorage.setItem('appalo-theme', e.target.value); } catch {}
});

$('#tenant').append(...TENANTS.map((name, i) => el('option', { value: i, textContent: name })));
$('#tenant').addEventListener('change', (e) => { tenant = Number(e.target.value); pageNo = 1; query = ''; editing = null; data = Store.load(tenant); render(); });
$('#reset').addEventListener('click', () => { Store.clear(tenant); query = ''; editing = null; data = Store.load(tenant); render(); toast('Demo data restored.'); });
$('#menu').addEventListener('click', () => { $('#menu').ariaExpanded = String(document.body.classList.toggle('menu-open')); });
window.addEventListener('hashchange', () => { document.body.classList.remove('menu-open'); $('#menu').ariaExpanded = 'false'; pageNo = 1; query = ''; editing = null; render(); });
render();
