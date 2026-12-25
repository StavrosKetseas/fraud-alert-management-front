// Local-only fixtures for the Angular client. Restart to reset the examples.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const statuses = ["OPEN","INVESTIGATING","RESOLVED","FALSE_POSITIVE"];
const fixtures = [
  ['CRITICAL', 0, 96, 1420, 'GR', 'DE', 'INVESTIGATE', 'New device and unusual amount'],
  ['HIGH', 1, 78, 590, 'IT', 'BE', 'MONITOR', 'New destination'],
  ['MEDIUM', 0, 54, 180, 'GR', 'GB', 'MONITOR', 'First international transfer'],
  ['LOW', 2, 17, 26, 'DE', 'DE', 'ALLOW', 'Known device'],
  ['MEDIUM', 3, 46, 74, 'IT', 'IT', 'ALLOW', 'Confirmed by customer'],
];

function seed() {
  return fixtures.map(([severity, state, riskScore, amount, country, destinationCountry, action, reasoning], i) => {
    const createdAt = new Date(Date.now() - i * 3600000).toISOString();
    const id = i % 3 + 1;
    return {
      alertId: 'DEMO-' + (i + 1), status: statuses[state], severity, riskScore, createdAt, updatedAt: createdAt,
      customer: { customerId: 'C' + id, name: 'Example Customer ' + id, country, deviceTrustScore: 90 - i * 10 },
      transaction: { transactionId: 'T' + (i + 1), amount, currency: 'EUR', destinationCountry, timestamp: createdAt },
      riskFactors: [reasoning], decision: { action, reasoning }, notes: [],
    };
  });
}

function statistics(rows) {
  function count(key) {
    const result = {};
    for (const row of rows) result[row[key]] = (result[row[key]] ?? 0) + 1;
    return result;
  }
  return {
    total: rows.length, byStatus: count('status'), bySeverity: count('severity'),
    averageRiskScore: rows.length ? rows.reduce((sum, r) => sum + r.riskScore, 0) / rows.length : 0,
    topRiskFactors: rows.map(r => ({ factor: r.riskFactors[0], count: 1 })),
  };
}

function matches(row, query) {
  const values = { status: row.status, severity: row.severity, assignedTo: row.assignedTo,
    customerId: row.customer.customerId };
  const day = row.createdAt.slice(0, 10);
  return Object.entries(values).every(([k, v]) => !query.get(k) || query.get(k) === v)
    && (!query.get('startDate') || day >= query.get('startDate').slice(0, 10))
    && (!query.get('endDate') || day <= query.get('endDate').slice(0, 10));
}

export function demoServer() {
  const alerts = seed();
  return createServer(async (req, res) => {
    const { pathname: path, searchParams: query } = new URL(req.url, 'http://localhost');
    const reply = (code, value) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    const { origin } = req.headers;
    if (origin && !['http://localhost:4200', 'http://127.0.0.1:4200'].includes(origin)) {
      return reply(403, { error: 'Use localhost:4200 for the demo' });
    }
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return reply(204);
    const rows = alerts.filter(row => matches(row, query));
    const limit = Math.max(1, Number(query.get('limit')) || 20);
    const page = Math.max(1, Number(query.get('page')) || 1);
    const item = path.match(/^\/v1\/alerts\/([^/]+)(\/notes)?$/);
    const row = alerts.find(a => a.alertId === item?.[1]);

    if (req.method === 'GET') {
      if (path === '/v1/alerts/stats') return reply(200, statistics(rows));
      if (path === '/v1/alerts') return reply(200, {
        alerts: rows.slice((page - 1) * limit, page * limit), page, limit,
        total: rows.length, totalPages: Math.ceil(rows.length / limit),
      });
      if (path === '/v1/alerts/export') {
        if (query.get('format') === 'json') return reply(200, rows);
        res.writeHead(200, { 'Content-Type': 'text/csv' });
        return res.end(['alertId,severity,status,riskScore', ...rows.map(r =>
          [r.alertId, r.severity, r.status, r.riskScore].join(','))].join('\n'));
      }
      const history = path.match(/^\/v1\/customers\/([^/]+)\/alerts$/);
      if (history) {
        const previous = rows.filter(r => r.customer.customerId === history[1]);
        return reply(200, { customerId: history[1], customerName: previous[0]?.customer.name,
          alerts: previous.slice(0, limit), totalAlerts: previous.length });
      }
      if (row) return reply(200, item[2] ? { notes: row.notes } : row);
    }

    if (!row && path !== '/v1/alerts/bulk') return reply(404, { error: 'Unknown demo record' });
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384) return reply(413, { error: 'Input too large' });
      }
      const data = JSON.parse(body);
      if (req.method === 'POST' && item?.[2] && data.note?.trim()) {
        row.notes.push(data.note.trim());
        return reply(204);
      }
      if (req.method === 'PATCH' && !item?.[2] && statuses.includes(data.status)) {
        const selected = row ? [row] : data.alertIds.map(id => alerts.find(r => r.alertId === id));
        if (selected.some(r => !r)) return reply(404, { error: 'Unknown alert' });
        if (data.notes != null && typeof data.notes !== 'string') return reply(400, { error: 'Invalid notes' });
        for (const alert of selected) {
          alert.status = data.status;
          if (typeof data.assignedTo === 'string') alert.assignedTo = data.assignedTo;
          if (data.notes?.trim()) alert.notes.push(data.notes.trim());
          alert.updatedAt = new Date().toISOString();
        }
        return row ? reply(200, row) : reply(204);
      }
    } catch {
      return reply(400, { error: 'Invalid demo input' });
    }
    return reply(400, { error: 'Unsupported demo operation' });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  demoServer().listen(8080, '127.0.0.1', () => console.log('Demo API: http://localhost:8080/v1/alerts'));
}
