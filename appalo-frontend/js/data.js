// Sample data. Replace Store with API calls when a backend exists.
const TENANTS = ['Northwind Traders', 'Greenfield Clinic'];

function seed(t) {
  const d = {
    assets: [['Web server', 'Server', 'Yes'], ['Customer database', 'Database', 'Yes'], ['Finance laptop', 'Device', 'No'], ['AWS production', 'Cloud account', 'Yes']],
    backups: [['Customer database', 'Daily', '02:00', 'Success'], ['Web server', 'Weekly', '03:00', 'Failed'], ['AWS production', 'Daily', '01:00', 'Success']],
    recovery: [['invoices.xlsx', 'File', '2026-12-20', 'Completed']],
    security: [['Failed logins from a new country', 'High', 'Open'], ['Large download after hours', 'Medium', 'Open']],
    compliance: [['Privacy policy', 'GDPR', 'Done'], ['Record of processing activities', 'GDPR', 'Pending'], ['Data breach procedure', 'GDPR', 'Done'], ['Access control policy', 'Security', 'Pending']],
    risks: [['No backup for finance laptop', 'High', 'Open'], ['Old server patch level', 'Medium', 'Mitigating']],
    incidents: [['Accidental file deletion', 'Low', 'Resolved'], ['Phishing on staff mailbox', 'High', 'Investigating']],
    connections: [['Amazon Web Services', 'Cloud', 'Connected'], ['Microsoft 365', 'Productivity', 'Disconnected'], ['Google Workspace', 'Productivity', 'Disconnected'], ['PostgreSQL / MySQL', 'Database', 'Connected'], ['Existing backup provider', 'Backup', 'Disconnected']]
  };
  if (t === 1) { d.assets.push(['Patient records', 'Database', 'No']); d.security.pop(); }
  return d;
}

const Store = {
  load(t) {
    try { const s = JSON.parse(localStorage.getItem('appalo-' + t)); if (s) return s; } catch {}
    return seed(t);
  },
  save(t, d) { try { localStorage.setItem('appalo-' + t, JSON.stringify(d)); } catch {} },
  clear(t) { try { localStorage.removeItem('appalo-' + t); } catch {} }
};
