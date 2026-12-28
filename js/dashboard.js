// Dashboard. Asset, backup, alert and restore figures come from your records;
// data centres, storage volumes and history charts are illustrative sample values.
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  e.append(...kids.flat());
  return e;
}

// Rough continent outlines on a 360 x 160 grid, drawn as dots.
const LAND = ['12,22 55,10 110,14 122,30 100,52 92,66 80,62 62,50 30,35', '98,78 118,72 145,88 130,112 112,148 104,120', '170,22 215,12 225,35 196,48 172,50', '168,58 205,54 232,76 212,100 200,125 188,100 163,75', '220,14 300,8 345,22 320,45 300,75 280,62 262,85 250,62 222,55', '298,108 328,100 340,128 305,130'];
const SITES = [['North America East', 100, 42, 'ok'], ['North America West', 55, 40, 'ok'], ['South America', 122, 100, 'warn'], ['Europe', 188, 34, 'ok'], ['Africa', 195, 108, 'down'], ['Asia', 265, 52, 'ok'], ['Australia', 318, 116, 'ok']];

function worldMap() {
  const land = LAND.map((points) => svg('polygon', { points, fill: 'url(#dots)' }));
  const marks = SITES.map(([name, x, y, state]) => svg('circle', { cx: x, cy: y, r: 4, class: 'site ' + state },
    svg('title', {}, `${name}: ${{ ok: 'connected', warn: 'warning', down: 'disconnected' }[state]}`)));
  return svg('svg', { viewBox: '0 0 360 160', role: 'img', 'aria-label': 'Sample data centre map' },
    svg('defs', {}, svg('pattern', { id: 'dots', width: 4, height: 4, patternUnits: 'userSpaceOnUse' }, svg('circle', { cx: 2, cy: 2, r: 1.2, fill: '#5f93d6' }))), land, marks);
}

// Line chart; clicking a legend item shows or hides that line.
function chart(series, label) {
  const max = Math.max(...series.flatMap((s) => s[2]));
  const lines = series.map(([, color, values]) => svg('polyline', { fill: 'none', stroke: color, 'stroke-width': 2.5, 'vector-effect': 'non-scaling-stroke',
    points: values.map((v, i) => `${i * 300 / (values.length - 1)},${95 - v / max * 90}`).join(' ') }));
  const areas = lines.map((line, i) => svg('polygon', { points: `0,100 ${line.getAttribute('points')} 300,100`, fill: series[i][1], opacity: 0.14 }));
  const days = series[0][2].length;
  const hover = series[0][2].map((_, d) => svg('rect', { x: (d - 0.5) * 300 / (days - 1), y: 0, width: 300 / (days - 1), height: 100, class: 'hover' },
    svg('title', {}, `Day ${d + 1}\n` + series.map(([name, , v]) => `${name}: ${Math.round(v[d])}`).join('\n'))));
  const legend = series.map(([name, color], i) => {
    const b = el('button', { type: 'button', className: 'legend', ariaPressed: 'true' }, name);
    b.style.setProperty('--c', color);
    b.addEventListener('click', () => {
      const show = b.ariaPressed === 'false';
      b.ariaPressed = String(show);
      lines[i].style.display = areas[i].style.display = show ? '' : 'none';
    });
    return b;
  });
  return el('div', {}, svg('svg', { viewBox: '0 0 300 100', preserveAspectRatio: 'none', class: 'chart', role: 'img', 'aria-label': label },
    [5, 50, 95].map((y) => svg('line', { x1: 0, x2: 300, y1: y, y2: y, class: 'grid' })), areas, lines, hover), el('div', { className: 'legends' }, legend));
}

function ring(className, style, ...kids) {
  const e = el('div', { className }, ...kids);
  Object.entries(style).forEach(([k, v]) => e.style.setProperty(k, v));
  return e;
}

function dashboard() {
  const { parts, score } = metrics();
  const items = attention();
  const types = ['Server', 'Database', 'Device', 'Cloud account'];
  const colors = ['#5aa2ff', '#00f5c4', '#b18cff', '#ffc857'];
  const counts = types.map((t) => data.assets.filter((a) => a[1] === t).length);
  let sum = 0;
  const stops = counts.map((n, i) => {
    const from = sum;
    sum += n / (data.assets.length || 1) * 100;
    return `${colors[i]} ${from}% ${sum}%`;
  }).join(',');
  const scale = tenant ? 0.6 : 1;
  const panel = (title, className, ...kids) => el('section', { className }, el('h2', { textContent: title }), ...kids);
  const stat = (number, text, link) => el('a', { href: '#' + link, className: 'stat' }, el('strong', { textContent: number }), el('span', { textContent: text }));
  const openAlerts = data.security.filter((r) => r[2] === 'Open').length;
  const restored = percent(data.recovery, (r) => r[3] === 'Completed');
  const down = SITES.filter((s) => s[3] === 'down').length;

  const failed = data.backups.filter((r) => r[3] === 'Failed');
  const retry = action(`Retry failed backups (${failed.length})`, () => {
    failed.forEach((r) => { r[3] = 'Success'; });
    commit(`Simulated retry of ${failed.length} failed backup(s) succeeded.`);
  });
  retry.disabled = !failed.length;
  const quick = [['Add asset', 'assets'], ['Request restore', 'recovery'], ['Report incident', 'incidents'], ['View monthly report', 'reports']]
    .map(([text, link]) => el('a', { className: 'quick', href: '#' + link, textContent: text }));
  const log = data.log || [];

  return [el('div', { className: 'actionbar' },
    el('span', { className: 'health ' + (items.length ? 'warn' : ''), textContent: items.length ? 'Action needed' : 'All systems healthy' }), ...quick, retry),
  el('div', { className: 'board' },
    el('section', { className: 'score wide' }, ring('ring', { '--score': score }, el('b', { textContent: score + '%' })),
      el('div', {}, el('h2', { textContent: 'Data protection score' }), el('p', { textContent: items.length ? `${items.length} items need attention.` : 'Everything looks healthy.' })),
      el('div', { className: 'parts' }, parts.map(([name, value, link]) =>
        el('a', { href: '#' + link }, el('span', { textContent: `${name}: ${value}%` }), el('progress', { max: 100, value }))))),
    panel('Protected objects', 'third',
      ring('donut', { background: `radial-gradient(var(--panel, #fff) 58%, transparent 59%), conic-gradient(${stops || '#36598a 0 100%'})` },
        el('strong', { textContent: data.assets.filter((a) => a[2] === 'Yes').length }), el('span', { textContent: `of ${data.assets.length} assets` })),
      el('ul', { className: 'keys' }, types.map((t, i) => { const li = el('li', { textContent: `${t}: ${counts[i]}` }); li.style.setProperty('--c', colors[i]); return li; }))),
    panel('Data centers (sample)', 'two',
      el('p', { textContent: `${SITES.length - down} connected · ${down} disconnected` }), worldMap()),
    ...[['Cloud', 20, 4.9], ['SaaS', 33, 1.3], ['Data center', 35, 5.2]].map(([name, objects, tb]) =>
      panel(`${name} (sample)`, 'third env ' + name.toLowerCase().replace(' ', '-'), el('p', {}, el('strong', { textContent: Math.round(objects * scale) + 'K' }), ' objects'), el('p', {}, el('strong', { textContent: (tb * scale).toFixed(1) + ' TB' }), ' protected'))),
    panel('Backup tasks, last 7 days (sample)', 'two', chart([
      ['Completed', '#00f5c4', [320, 480, 450, 620, 900, 640, 410]],
      ['In progress', '#5aa2ff', [500, 1100, 1300, 1200, 950, 700, 380]],
      ['Failed', '#ff7a85', [40, 30, 60, 35, 45, 30, 40]]], 'Sample backup task history')),
    panel('Threat analytics', 'third', stat(openAlerts, 'open security alerts', 'security'),
      stat(data.risks.filter((r) => r[2] !== 'Closed').length, 'open risks', 'risks'),
      stat(data.incidents.filter((r) => r[2] !== 'Resolved').length, 'active incidents', 'incidents')),
    panel('Sensitive data hits (sample)', 'half', chart([['Unique hits', '#62e3ff', [30, 62, 70, 66, 82, 120, 168].map((v) => v * scale)]], 'Sample sensitive data trend')),
    panel('Recovery readiness', 'half', stat(restored + '%', 'restore requests completed', 'recovery'), el('progress', { max: 100, value: restored }),
      stat(parts[1][1] + '%', 'backups succeeding', 'backups'), el('progress', { max: 100, value: parts[1][1] })),
    panel('Needs attention', 'half', items.length ? el('ul', { className: 'attention' }, items.map(([link, text]) => el('li', {}, el('a', { href: '#' + link }, el('span', { className: 'tag ' + link, textContent: PAGES[link].split(' ')[0] }), text))))
      : el('p', { textContent: 'Nothing needs attention right now.' })),
    panel('Recent activity', 'half', log.length ? el('ul', { className: 'timeline' }, log.map(([time, text]) => el('li', {}, el('small', { textContent: time }), el('div', { textContent: text }))))
      : el('p', { textContent: 'Your changes will appear here.' })))];
}
