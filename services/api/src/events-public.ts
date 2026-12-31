import type {
  DetectedEvent, EventEntity, EventEvidenceRef, EventRelation, EventSignificance, EventType, NewsArticle, NewsAsset,
} from '@ifms/contracts';
import { issuerLinks } from './news-analysis.js';
import { referenceReports } from './news-pakistan.js';

export type HeadlineScore = {label:string|null;score:number|null;classifiedAt:string;model:string};
const level = (score:number) => score >= .7 ? 'High' : score >= .4 ? 'Moderate' : 'Low';

export function withSentiment(base:EventSignificance, article:NewsArticle, result?:HeadlineScore):EventSignificance {
  if (!result || result.model!=='fpb-v1' || base.score===null || !base.assessedAt ||
      !result.label || !['positive','negative','neutral'].includes(result.label) ||
      result.score===null || !(result.score>=0 && result.score<=1) ||
      !(Date.parse(result.classifiedAt)>=Date.parse(article.ingestedAt) &&
        Date.parse(result.classifiedAt)<=Date.parse(base.assessedAt))) return base;
  const points=result.label!=='neutral' && result.score>=.75 ? 5 : 0;
  const score=Math.min(1,Math.round(100*base.score+points)/100);
  return {...base,score,level:level(score),factors:[...base.factors,{
    name:'Sentiment', evidence:[{kind:'article',id:article.id}],
    assessment:result.model+' headline '+result.label+' ('+(100*result.score).toFixed(1)+'% model confidence, +'+points+
      ' points). Only directional scores of at least 75% add weight. This describes wording, not realized returns.',
  }]};
}

type Trigger = {pattern:RegExp;label:EventType;points:number;limit:string};
const triggers:Trigger[]=[
  {pattern:/\bdeclares\b[^.?]*\bdividend\b/i,label:'Dividends',points:35,
    limit:'Declaration only. Payment is unverified.'},
  {pattern:/\breports\b[^.?]*\b(profit|earnings|revenue|loss)\b/i,label:'Earnings and financial results',points:30,
    limit:'Reported figures apply to the stated period and scope.'},
  {pattern:/\b(receives merger clearance|Competition Commission clears)\b/i,label:'Regulatory developments',points:40,
    limit:'Clearance only. Completion of the proposed transaction is unverified.'},
  {pattern:/\bboard nomination proposal approved\b/i,label:'Corporate developments',points:25,
    limit:'Approval concerns a nomination proposal. Appointment is unverified.'},
  {pattern:/\bmonetary policy statement from the State Bank of Pakistan\b/i,label:'Monetary policy',points:50,
    limit:'Statement issued. The title does not establish a rate change.'},
];

export function referenceEvent(article:NewsArticle,assets:readonly NewsAsset[],cutoff:string,version:string,result?:HeadlineScore) {
  // Require a reviewed source note, including its original wording and reference day.
  const reference=referenceReports(new Date(cutoff)).find(row=>row.id===article.id && row.url===article.url);
  if (!reference || reference.title!==article.title || reference.summary!==article.summary ||
      reference.sourceDate!==article.sourceDate || /\b(opinion|could|may|might|expected|rumour|denies|not)\b|\?/i.test(article.title)) return;
  const rule=triggers.find(t=>t.pattern.test(article.title));
  if (!rule) return;
  const match=rule.pattern.exec(article.title)!;
  const evidence:EventEvidenceRef[]=[{kind:'article',id:article.id,excerpt:match[0],
    trigger:{field:'title',start:match.index,end:match.index+match[0].length}}];
  const entities:EventEntity[]=[];
  const mentions:NonNullable<DetectedEvent['mentions']>[number][]=[];
  const defaults={assetId:null,candidateAssetIds:[],status:'resolved',note:null} as const;
  for (const [symbol,pattern,sector] of issuerLinks(article.title)) {
    const candidates=assets.filter(asset=>asset.symbol===symbol && article.assetIds.includes(asset.id));
    const asset=candidates.length===1 ? candidates[0] : undefined;
    const id='issuer-'+symbol;
    const span=pattern.exec(article.title);
    if (span) mentions.push({entityId:id,field:'title',start:span.index,end:span.index+span[0].length});
    if (!asset) {
      entities.push({id:'unverified-'+article.id+'-'+symbol,name:symbol,kind:'Company',
        assetId:null,candidateAssetIds:candidates.map(x=>x.id),status:candidates.length?'ambiguous':'unresolved',
        note:'No unique matching issuer in both the reviewed directory and source metadata.'});
      if (span) mentions.pop();
      continue;
    }
    entities.push({...defaults,id,name:asset.name,kind:'Company',assetId:asset.id},
      {...defaults,id:'sector-'+sector.toLowerCase().replaceAll(' ','-'),name:sector,kind:'Sector',
        note:'Industry of the verified issuer.'});
  }
  for (const [id,name,pattern] of [
    ['SBP','State Bank of Pakistan',/\bState Bank of Pakistan\b/],
    ['CCP','Competition Commission of Pakistan',/\bCompetition Commission\b/],
  ] as const) {
    const field=pattern.test(article.title)?'title':'summary';
    const span=pattern.exec(article[field]);
    if (!span) continue;
    mentions.push({entityId:id,field,start:span.index,end:span.index+span[0].length});
    entities.push({...defaults,id,name,kind:'Organization'});
  }
  const assetIds=entities.flatMap(e=>e.assetId?[e.assetId]:[]);
  const national=rule.label==='Monetary policy' && entities.some(e=>e.id==='SBP');
  const scope=national?20:assetIds.length?15:0;
  const amount=article.summary.match(/\bPKR [\d.]+(?: billion| per share)?|\b\d+(?:\.\d+)?%/)?.[0];
  const score=scope ? (rule.points+scope+5+(amount?10:0))/100 : null;
  const base:EventSignificance={
    score,level:score===null?null:level(score),confidence:null,assessedAt:cutoff,version:'reference-1',
    note:'Editorial priority on a 100-point scale. The reference day may differ from occurrence and publication. No causal inference.',
    factors:[
      {name:'Event category',assessment:rule.label+' (+'+rule.points+' points)',evidence},
      {name:'Scope',assessment:national?'National policy (+20 points)':scope?'Verified issuer (+15 points)':'Unresolved subject. Score withheld.',evidence},
      {name:'Market activity',assessment:'No verified occurrence session. Market evidence withheld (+0 points).',evidence:[]},
      {name:'Source quality',assessment:'Reviewed linked document (+5 points). No independent corroboration assumed.',evidence},
      {name:'Magnitude',assessment:amount?amount+' reported (+10 for quantified evidence, irrespective of size)':null,
        evidence:amount?[{kind:'article',id:article.id,excerpt:amount}]:[]},
    ],
  };
  const event:DetectedEvent={
    id:article.id+'-reference',title:article.title,summary:article.summary,referenceDate:reference.sourceDate,
    detectedAt:cutoff,occurredAt:null,confidence:null,status:scope?'identified':'insufficient',statusNote:rule.limit,
    classifications:[{label:rule.label,confidence:null,method:'Reviewed document and assertion rules',version}],
    assetIds,entityIds:entities.map(e=>e.id),mentions,evidence,significance:withSentiment(base,article,result),
  };
  return {articleId:article.id,entities,event};
}

export function referenceRelation(a:DetectedEvent,b:DetectedEvent,x:NewsArticle,y:NewsArticle):EventRelation|undefined {
  const category=a.classifications[0]?.label;
  if (!category || category!==b.classifications[0]?.label || x.id===y.id ||
      x.sourceId!=='pk-references' || y.sourceId!==x.sourceId ||
      a.status!=='identified' || b.status!=='identified' ||
      !a.referenceDate || !b.referenceDate || a.referenceDate!==x.sourceDate || b.referenceDate!==y.sourceDate) return;
  const days=Math.abs(Date.parse(a.referenceDate)-Date.parse(b.referenceDate))/86400000;
  const policy=category==='Monetary policy' && [a,b].every(event=>event.entityIds.includes('SBP'));
  const issuer=a.assetIds.find(id=>b.assetIds.includes(id));
  // Same issuer and category alone cannot connect unrelated reporting periods.
  const period=(article:NewsArticle)=>article.title.match(/\b(?:FY\d{4}|Q[1-4] \d{4})\b/)?.[0];
  const related=issuer && ['Dividends','Earnings and financial results'].includes(category) &&
    period(x) && period(x)===period(y);
  if (!(policy && days>0 && days<=62) && !(related && days<=30)) return;
  return {fromEventId:a.id,toEventId:b.id,type:'Temporal development',confidence:.75,
    note:(policy?'SBP monetary policy statement series':issuer+' '+category+' for '+period(x))+
      ', reference dates '+days+' days apart. Rule-based context only, without a causal claim.',
    evidence:[x,y].map(item=>({kind:'article',id:item.id}))};
}
