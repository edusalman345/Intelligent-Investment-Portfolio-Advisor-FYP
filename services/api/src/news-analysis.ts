const issuers = [
  ['OGDC',/\b(?:oil (?:and|&) gas development company|OGDCL)\b/i,'Oil and gas exploration'],
  ['PSO',/\bPakistan State Oil\b/i,'Oil marketing'],
  ['LUCK',/\bLucky Cement\b/i,'Cement'],
  ['HBL',/\bHabib Bank (?:Limited|Ltd)\b/i,'Banking'],
  ['SYS',/^(?:Pakistan.s )?Systems (?:Limited|Ltd)\b|\bSystems (?:Limited|Ltd) of Pakistan\b/,'Technology'],
] as const;

export function issuerLinks(title:string) {
  return issuers.filter(([ticker,pattern])=>{
    if (new RegExp('\\bPSX\\s*:\\s*'+ticker+'\\b').test(title) || pattern.test(title)) return true;
    // SYS and LUCK are ambiguous without explicit exchange or name evidence.
    return ['OGDC','PSO','HBL'].includes(ticker) && new RegExp('\\b'+ticker+'\\b').test(title) &&
      /\b(?:dividends?|profits?|earnings|shares?|results|revenue|PSX)\b/i.test(title);
  });
}
const rules = [
  ['Dividends',/\b(?:dividends?|payouts?)\b/i],
  ['Regulatory developments',/\b(?:regulator|regulations?|regulatory|antitrust|competition commission|merger clearance|SECP|enforcement|licen[cs]ing)\b/i],
  ['Earnings and financial results',/\b(?:earnings|EPS|profits?|net income|quarterly results|financial results|revenues?|net loss|losses)\b/i],
  ['Monetary policy',/\b(?:monetary policy|policy rate|interest rates?|MPC)\b/i],
  ['Corporate announcements',/\b(?:merger|acquisition|board of directors|board nomination|appoints?|partnership|supply agreement|buyback)\b/i],
  ['Commodity and sector developments',/\b(?:crude|fuel|oil prices?|wheat|commodity|cement prices?|agriculture|power|energy|electricity|solar|textiles?|banking|transport|irrigation|hydropower)\b/i],
  ['Economic developments',/\b(?:trade|exports?|imports?|investment|inflation|GDP|JETCO|economic|economy|financial aid|finance|financing|Pakistani rupee|exchange rates?|foreign exchange|KSE[- ]?100|loans?|funding|tax|budget|business|grants?)\b/i],
] as const;
export function financialCategory(title:string) {
  // An issuer name is not itself an economic development.
  const subject=title.replace(/\boil (?:and|&) gas development company\b/gi,'OGDCL');
  return rules.find(([,pattern])=>pattern.test(subject))?.[0] ?? 'Unknown';
}
type Story = {title:string;assetIds:readonly string[];sourceDate?:string|null;url?:string};
export function sameStory(a:Story,b:Story) {
  if (a.url && a.url===b.url) return true;
  if (!a.sourceDate || !b.sourceDate || !(Math.abs(Date.parse(a.sourceDate)-Date.parse(b.sourceDate))<=172800000)) return false;
  if (a.assetIds.length!==b.assetIds.length || a.assetIds.some(id=>!b.assetIds.includes(id))) return false;
  const normalized=(title:string)=>title.trim().toLowerCase().replace(/\s+/g,' ');
  if(normalized(a.title) && normalized(a.title)===normalized(b.title))return true;
  // Preserve units with each amount. Word overlap cannot establish that a
  // proposal, cancellation or different reporting period is the same story.
  const amount=/(?:\b(?:pkr|usd|eur|gbp|rs\.?)\s*|[$\u00a3\u20ac])?\d+(?:[.,]\d+)*(?:%|\s*(?:thousand|million|billion|trillion|crore|lakh|mn|bn|bps|basis points)\b)?/g;
  const direction=/\b(?:no|not|denies|rejects|rises|falls|cuts|raises|loss|profit|decline|increase|up|down|higher|lower|grew|fell|rose)\b/g;
  const status=/\b(?:may|might|could|would|expects?|expected|propos(?:es|ed|al)|plans?|cancel(?:s|led|ed)?|withdraws?|suspends?|interim|final|annual|quarterly)\b/g;
  function fingerprint(title:string) {
    const normalized=title.toLowerCase();
    return [amount,direction,status].flatMap(pattern=>normalized.match(pattern)??[]).sort().join('|');
  }
  if (fingerprint(a.title)!==fingerprint(b.title) || financialCategory(a.title)!==financialCategory(b.title)) return false;
  const words=(title:string)=>new Set((title.toLowerCase().match(/[a-z0-9]+/g)??[]).filter(w=>!['the','in','of','to','on','a','for','and'].includes(w)));
  const x=words(a.title),y=words(b.title);
  const intersection=[...x].filter(w=>y.has(w)).length;
  return intersection>=4 && intersection/new Set([...x,...y]).size >= (a.assetIds.length ? 0.7 : 0.85);
}
