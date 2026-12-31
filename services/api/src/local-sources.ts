import { Router } from 'express';
import { z } from 'zod';
import type { FreeAnnouncement, FreeMarket } from '@ifms/contracts';
import { requireAdmin } from './auth-context.js';
import type { AppConfig } from './config.js';
import { HttpError, parse } from './errors.js';
import type { localReader } from './psx-archive.js';
import { readFreeMarket } from './psx-free.js';
import { readAnnouncements } from './news-free.js';

type Readers = {
  market: (since?: string) => Promise<FreeMarket>;
  announcements: () => Promise<FreeAnnouncement[]>;
};
const query = z.strictObject({ since:z.iso.date().optional() });

// A workbook grant never enables a third-party feed. Each permission has its own cutoff.
export function permitted(until?: string) {
  return !!until && z.iso.datetime({offset:true}).safeParse(until).success && Date.parse(until) > Date.now();
}

export function localSources(config: AppConfig, reader: ReturnType<typeof localReader>,
  providers: Readers = {market:readFreeMarket, announcements:readAnnouncements}, env = process.env) {
  const router = Router();
  let announcements: {until:number; result:Promise<FreeAnnouncement[]>} | undefined;
  function getAnnouncements() {
    if (!announcements || announcements.until <= Date.now()) {
      announcements = {until:Date.now()+60000,result:providers.announcements()};
    }
    return announcements.result;
  }
  const access = () => ({
    market:permitted(env.IIPA_DELAYED_UNTIL),
    ...(permitted(env.IIPA_DELAYED_UNTIL) ? {marketUntil:env.IIPA_DELAYED_UNTIL} : {}),
    ...(permitted(env.IIPA_ANNOUNCEMENTS_UNTIL) ? {announcementsUntil:env.IIPA_ANNOUNCEMENTS_UNTIL} : {}),
    announcements:permitted(env.IIPA_ANNOUNCEMENTS_UNTIL),
  });
  router.use('/market/pakistan',requireAdmin,(req,res,next) => {
    res.set('Cache-Control','private, no-store');
    if (!reader || req.auth?.user.id !== reader.account || config.nodeEnv !== 'development'
      || config.host !== '127.0.0.1' || config.trustProxyLoopback) {
      res.json({data:null});
      return;
    }
    next();
  });
  router.get('/market/pakistan',(_req,res) => { res.json({data:access()}); });
  for (const key of ['market','announcements'] as const) {
    router.get('/market/pakistan/'+key,async (req,res) => {
      if (!access()[key]) throw new HttpError(403,'SOURCE_DISABLED','Source permission is absent or expired.');
      const {since} = parse(query, req.query);
      if (since) {
        const today = new Date(Date.now()+5*3600000).toISOString().slice(0,10);
        if (key !== 'market' || since > today || Date.parse(today)-Date.parse(since) > 29*86400000) {
          throw new HttpError(400,'INVALID_WINDOW','Select a date within the last 30 Pakistan calendar days.');
        }
      }
      let data;
      try {
        data = key === 'market' ? await providers.market(since) : await getAnnouncements();
      } catch {
        throw new HttpError(503,'SOURCE_UNAVAILABLE','Source unavailable. Try again later.');
      }
      if (!access()[key]) throw new HttpError(403,'SOURCE_DISABLED','Source permission expired.');
      res.json({data});
    });
  }
  return router;
}
