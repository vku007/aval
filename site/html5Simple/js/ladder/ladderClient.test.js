const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

function loadClient() {
  const context = {
    console,
    URLSearchParams,
    APIError: class APIError extends Error {
      constructor(message, statusCode, data = null) {
        super(message);
        this.name = 'APIError';
        this.statusCode = statusCode;
        this.data = data;
      }
    },
    gameAPI: {
      token: 'token-1',
      baseUrl: 'http://127.0.0.1:3000/apiv2/external'
    },
    fetchCalls: []
  };
  context.fetch = async (url, options) => {
    context.fetchCalls.push({ url, options });
    return context.fetchImpl(url, options);
  };
  const source = readFileSync(path.join(__dirname, 'ladderClient.js'), 'utf8');
  runInNewContext(source, context, { filename: 'ladderClient.js' });
  return context;
}

function jsonResponse(status, body, etag) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        const key = String(name).toLowerCase();
        if (key === 'content-type') return 'application/json';
        if (key === 'etag') return etag || null;
        return null;
      }
    },
    json: async () => body
  };
}

test('ladder client keeps the campaign auth header and the board id in the query', async () => {
  const context = loadClient();
  context.fetchImpl = async () => jsonResponse(200, { serverNow: 1 }, '"user-etag"');
  const summary = await context.ladderClient.summary();
  assert.equal(summary.etag, '"user-etag"');
  assert.equal(context.fetchCalls[0].url, 'http://127.0.0.1:3000/apiv2/external/ladders/summary');
  assert.equal(context.fetchCalls[0].options.headers.Authorization, 'Bearer token-1');
  assert.equal(context.fetchCalls[0].options.headers['If-Match'], undefined);

  await context.ladderClient.chapter('chapter i');
  assert.equal(
    context.fetchCalls[1].url,
    'http://127.0.0.1:3000/apiv2/external/ladders/chapters/chapter%20i'
  );

  await context.ladderClient.board('score/global', 'week');
  const board = context.fetchCalls[2];
  assert.equal(
    board.url,
    'http://127.0.0.1:3000/apiv2/external/ladders/boards?id=score%2Fglobal&period=week'
  );
  assert.equal(board.url.includes('/ladders/boards/score'), false);

  await context.ladderClient.records('chapter-i', 'season');
  assert.equal(
    context.fetchCalls[3].url,
    'http://127.0.0.1:3000/apiv2/external/ladders/records/chapter-i?period=season'
  );

  await context.ladderClient.history();
  assert.equal(context.fetchCalls[4].url, 'http://127.0.0.1:3000/apiv2/external/ladders/history');

  await context.ladderClient.inventory();
  assert.equal(context.fetchCalls[5].url, 'http://127.0.0.1:3000/apiv2/external/inventory');

  await context.ladderClient.melt({ medalId: 'medal-1' }, '"user-etag"');
  const melt = context.fetchCalls[6];
  assert.equal(melt.url, 'http://127.0.0.1:3000/apiv2/external/inventory/melt');
  assert.equal(melt.options.method, 'POST');
  assert.equal(melt.options.headers['If-Match'], '"user-etag"');
  assert.equal(melt.options.headers.Authorization, 'Bearer token-1');
  assert.deepEqual(JSON.parse(melt.options.body), { medalId: 'medal-1' });

  context.fetchImpl = async () => jsonResponse(200, { serverNow: 1 }, null);
  const withoutEtag = await context.ladderClient.summary();
  assert.equal(withoutEtag.body.serverNow, 1);
  assert.equal(withoutEtag.etag, null);

  context.fetchImpl = async () => jsonResponse(200, { gold: 0 }, null);
  await assert.rejects(
    () => context.ladderClient.inventory(),
    (error) => error.message === 'Could not read the ladder' && error.statusCode === 0
  );

  context.fetchImpl = async () => jsonResponse(400, { detail: 'Unknown medal stack' }, '"user-etag"');
  await assert.rejects(
    () => context.ladderClient.melt({ stack: 'ladder:score', count: 1 }, '"user-etag"'),
    (error) => error.statusCode === 400 && error.data.detail === 'Unknown medal stack'
  );
});
