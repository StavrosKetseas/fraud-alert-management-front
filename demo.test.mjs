import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { demoServer } from './demo.mjs';

test('local dashboard and alert review round trip', async t => {
  const app = demoServer();
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => app.close());
  const base = 'http://127.0.0.1:' + app.address().port + '/v1';
  async function send(path, method = 'GET', body, expected = 200) {
    const response = await fetch(base + path, { method, body: JSON.stringify(body) });
    assert.equal(response.status, expected, method + ' ' + path);
    if (expected !== 204) return response.json();
  }
  assert.equal((await send('/alerts/stats')).total, 5);
  const page = await send('/alerts?status=OPEN&limit=1');
  assert.equal(page.total, 2);
  assert.equal(page.alerts.length, 1);
  const { alertId, customer } = page.alerts[0];
  const detail = '/alerts/' + alertId;
  assert.equal((await send('/customers/' + customer.customerId + '/alerts')).totalAlerts, 2);
  await send(detail + '/notes', 'POST', { note: 'Example only' }, 204);
  assert.deepEqual((await send(detail + '/notes')).notes, ['Example only']);
  await send(detail, 'PATCH', { status: 'INVESTIGATING', assignedTo: 'Demo' });
  assert.equal((await send('/alerts/stats')).byStatus.OPEN, 1);
  assert.equal((await send('/alerts?assignedTo=Demo')).total, 1);
  await send('/alerts/bulk', 'PATCH', { status: 'RESOLVED', alertIds: [alertId, 'absent'] }, 404);
  assert.equal((await send(detail)).status, 'INVESTIGATING');
  await send('/alerts/bulk', 'PATCH', { status: 'RESOLVED', alertIds: [alertId] }, 204);
  assert.equal((await send(detail)).status, 'RESOLVED');
  const csv = await fetch(base + '/alerts/export?format=csv');
  assert.match(await csv.text(), /DEMO-1,CRITICAL/);
  await send('/alerts/missing', 'GET', undefined, 404);
});
