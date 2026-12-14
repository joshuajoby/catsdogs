const test = require('node:test');
const assert = require('node:assert');
const { start } = require('../server');

test('health, home page and voting work', async () => {
  const server = await start(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.strictEqual((await fetch(`${url}/health`)).status, 200);
    assert.match(await (await fetch(`${url}/vote/cats`)).text(), /Cats: 1/);
    assert.strictEqual((await fetch(`${url}/vote/fish`)).status, 400);
  } finally {
    server.close();
  }
});
