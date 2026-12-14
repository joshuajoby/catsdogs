const express = require('express');
const client = require('prom-client');

const app = express();
const VERSION = process.env.APP_VERSION || 'v1';
const TITLE = process.env.APP_TITLE || 'Cats vs Dogs';
const votes = { cats: 0, dogs: 0 };
let collection = null;

client.collectDefaultMetrics();
const requests = new client.Counter({ name: 'http_requests_total', help: 'Total HTTP requests' });

app.use((req, res, next) => {
  if (req.path !== '/metrics' && req.path !== '/health') requests.inc();
  next();
});

async function getVotes() {
  if (!collection) return votes;
  const result = { cats: 0, dogs: 0 };
  for (const doc of await collection.find().toArray()) result[doc._id] = doc.count;
  return result;
}

app.get('/', async (req, res) => {
  const v = await getVotes();
  res.send(`<h1>${TITLE}</h1><p>Vote for your favourite pet</p>
<p><a href="/vote/cats">Vote Cats</a> | <a href="/vote/dogs">Vote Dogs</a></p>
<h2>Cats: ${v.cats} &nbsp; Dogs: ${v.dogs}</h2>
<p>Version: ${VERSION} | Pod: ${require('os').hostname()}</p>`);
});

app.get('/vote/:pet', async (req, res) => {
  const pet = req.params.pet;
  if (pet !== 'cats' && pet !== 'dogs') return res.status(400).send('Unknown option');
  if (collection) await collection.updateOne({ _id: pet }, { $inc: { count: 1 } }, { upsert: true });
  else votes[pet] += 1;
  res.redirect('/');
});

app.get('/health', (req, res) => res.json({ status: 'ok', version: VERSION }));

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Used only to simulate high CPU for the monitoring task
app.get('/load', (req, res) => {
  const end = Date.now() + 120000;
  (function burn() {
    const slice = Date.now() + 50;
    while (Date.now() < slice) Math.sqrt(Math.random());
    if (Date.now() < end) setImmediate(burn);
  })();
  res.send('CPU load started for 2 minutes');
});

async function start(port = 3000) {
  if (process.env.MONGO_URL) {
    const { MongoClient } = require('mongodb');
    const mongo = new MongoClient(process.env.MONGO_URL);
    await mongo.connect();
    collection = mongo.db('catsdogs').collection('votes');
    console.log('Connected to MongoDB');
  }
  return app.listen(port, () => console.log(`Cats vs Dogs ${VERSION} running on port ${port}`));
}

if (require.main === module) start();
module.exports = { start };
