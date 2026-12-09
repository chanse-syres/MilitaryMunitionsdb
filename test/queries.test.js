const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../app');
const { pool } = require('../database/db-connector');

test('filters and writes keep client data in bound parameters', async t => {
    const calls = [];
    t.mock.method(pool, 'execute', (sql, values, done) => {
        calls.push({ sql, values });
        done(null, []);
    });
    t.mock.method(pool, 'query', (sql, done) => done(null, []));
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    const url = 'http://127.0.0.1:' + server.address().port;
    const post = (path, data) => fetch(url + path, {
        method: 'POST', redirect: 'manual',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
    });
    for (const location of ['Portland', "O'Brien"]) {
        assert.equal((await fetch(url + '/Bases?' + new URLSearchParams({ location }))).status, 200);
        assert.deepEqual(calls.at(-1), { sql: 'SELECT * FROM Bases WHERE location LIKE ?', values: [location + '%'] });
    }
    assert.equal((await fetch(url + '/Bases?location=Portland&branch-filter=2')).status, 200);
    assert.deepEqual(calls.at(-1).values, [2]);
    assert.equal((await fetch(url + '/Munitions?type-filter=Sample')).status, 200);
    assert.deepEqual(calls.at(-1), { sql: 'SELECT * FROM Munitions WHERE type = ?', values: ['Sample'] });
    assert.equal((await post('/add-base-form', {'input-name': "O'Brien", 'input-location': 'Portland', 'input-branchId': ''})).status, 302);
    assert.deepEqual(calls.at(-1).values, ["O'Brien", 'Portland', null]);
    assert.equal((await post('/add-personnel-form', {'input-name': "O'Brien", 'input-rank': 'Demo', 'input-role': 'Test', 'input-baseId': '2'})).status, 302);
    assert.deepEqual(calls.at(-1).values, ["O'Brien", 'Demo', 'Test', 2]);
    const before = calls.length;
    assert.equal((await fetch(url + '/Bases?branch-filter=2x')).status, 400);
    assert.equal((await post('/add-base-form', {'input-name': ['a', 'b']})).status, 400);
    assert.equal((await post('/add-branch-form', {'input-new-branch': { name: 'nested' }})).status, 400);
    assert.equal(calls.length, before);
});
