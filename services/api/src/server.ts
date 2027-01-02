import { startGNews } from './gnews-local.js';
import { permitted } from './local-sources.js';
import { readFreeMarket } from './psx-free.js';
import { localReader } from './psx-archive.js';
import { scheduleNews } from './news-schedule.js';
import { refreshHeadlines } from './sentiment.js';
import { issuerIndex } from './issuer-discovery.js';
import { collectTimes } from './publication-times.js';
import { collectNews,readNewsFeed,newsProvenance } from './news.js';
import { refreshEvents } from './events.js';
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './db/pool.js';

const config=loadConfig();
const pool=createPool(config.databaseUrl);
const reader=localReader(config);
const server=createServer(createApp({pool,config,reader}));
const collectionEnabled = config.nodeEnv === 'development' || config.nodeEnv === 'test';
const collector = collectionEnabled ? await scheduleNews(async ()=>{
  await collectNews(pool);
  await refreshHeadlines(pool);
  await refreshEvents(pool);
  if(config.nodeEnv==='development' && newsProvenance()==='pakistan-public'){
    void issuerIndex.refresh();
    void readNewsFeed(pool,true).then(collectTimes).catch(()=>process.stderr.write('Publication history unavailable.\n'));
  }
}) : undefined;
// Same local-reader restrictions and single-flight cache as manual requests.
function updateMarket() {
  if (reader && config.nodeEnv === 'development' && permitted(process.env.IIPA_DELAYED_UNTIL)) {
    void readFreeMarket().catch(()=>process.stderr.write('Delayed market collection unavailable.\n'));
  }
}
updateMarket();
const newsTimer=startGNews(config);
const marketTimer = reader && config.nodeEnv === 'development' ? setInterval(updateMarket,25_000) : undefined;
marketTimer?.unref();
server.listen(config.port,config.host,()=>process.stdout.write(`IIPA API listening on ${config.host}:${config.port}\n`));
server.on('error',()=> {process.stderr.write('API could not start. Check the configured host and port.\n');process.exitCode=1;});
async function close() { clearInterval(newsTimer); clearInterval(marketTimer); server.close(); await collector?.stop(); await reader?.pool.end(); await pool.end(); }
process.once('SIGINT',()=>void close()); process.once('SIGTERM',()=>void close());
