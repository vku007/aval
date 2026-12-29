const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function load() {
    const context = { console, Date };
    const source = readFileSync(path.join(__dirname, 'buildInfo.js'), 'utf8');
    runInNewContext(source, context, { filename: 'buildInfo.js' });
    return context;
}

test('html5BuildLine joins version and a local deploy stamp', () => {
    const ctx = load();
    const line = ctx.html5BuildLine({
        version: 'a9c39a7+',
        deployedAt: '2026-12-26T19:00:26.000Z'
    });
    assert.match(line, /^a9c39a7\+  ·  2026-12-26 \d{2}:\d{2}$/);
});

test('html5BuildLine falls back to local when the stamp is missing', () => {
    const ctx = load();
    assert.equal(ctx.html5BuildLine(null), 'local');
    assert.equal(ctx.html5BuildLine({ version: 'abc' }), 'abc');
    assert.equal(ctx.html5BuildDate('not-a-date'), '');
});
