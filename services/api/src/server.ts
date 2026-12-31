import { permitted } from './local-sources.js';
import { readFreeMarket } from './psx-free.js';
import { localReader } from './psx-archive.js';
import { collectNews } from './news.js';
import { refreshEvents } from './events.js';
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';

const config=loadConfig();
const pool=createPool(config.databaseUrl);
const reader=localReader(config);
const server=createServer(createApp({pool,config,reader}));
// Collect the configured feeds only in development and disposable tests.
// Avoid overlapping polls and keep M1-M3 usable if a new module is unavailable.
let running: Promise<void> | undefined;
function poll() {
  running ??= collectNews(pool).then(() => refreshEvents(pool))
    .catch(() => { process.stderr.write('News collection or event processing unavailable.\n'); })
    .finally(() => { running = undefined; });
  return running;
}
const collectionEnabled = config.nodeEnv === 'development' || config.nodeEnv === 'test';
if (collectionEnabled) await poll();
const timer = collectionEnabled ? setInterval(poll, 15 * 60_000) : undefined;
timer?.unref();
// Same local-reader restrictions and single-flight cache as manual requests.
function updateMarket() {
  if (reader && config.nodeEnv === 'development' && permitted(process.env.IIPA_DELAYED_UNTIL)) {
    void readFreeMarket().catch(()=>process.stderr.write('Delayed market collection unavailable.\n'));
  }
}
updateMarket();
const marketTimer = reader && config.nodeEnv === 'development' ? setInterval(updateMarket,25_000) : undefined;
marketTimer?.unref();
server.listen(config.port,config.host,()=>process.stdout.write(`IIPA API listening on ${config.host}:${config.port}\n`));
server.on('error',()=> {process.stderr.write('API could not start. Check the configured host and port.\n');process.exitCode=1;});
async function close() { clearInterval(marketTimer); clearInterval(timer); server.close(); await running; await reader?.pool.end(); await pool.end(); }
process.once('SIGINT',()=>void close()); process.once('SIGTERM',()=>void close());
