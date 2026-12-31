import type { VolumeFit } from '@ifms/contracts';

export type VolumeRow = {day:string;symbol:string;volume:string|null};
const median=(values:number[])=>{
  const sorted=[...values].sort((a,b)=>a-b);
  const mid=Math.floor(sorted.length/2);
  return (sorted[mid]!+sorted[Math.floor((sorted.length-1)/2)]!)/2;
};

// An independent robust distribution of log volume. No prediction of future volume or prices.
export function fitVolume(rows:VolumeRow[],symbol:string) {
  const days=rows.filter(row=>row.symbol==='KSE100').map(row=>row.day);
  if(days.length<100 || days.some((d,i)=>!/^2026-\d\d-\d\d$/.test(d) || (i>0 && days[i-1]!>=d))) {
    throw Error('Invalid calendar');
  }
  const values=new Map<string,number>();
  for(const row of rows.filter(r=>r.symbol===symbol)){
    if(values.has(row.day)) throw Error('Duplicate session');
    const v=Number(row.volume);
    if (Number.isSafeInteger(v) && v>0) values.set(row.day,Math.log(v));
  }
  const a=Math.floor(days.length*.6),b=Math.floor(days.length*.8);
  const parts=[days.slice(0,a),days.slice(a,b),days.slice(b)].map(part=>part.flatMap(day=>{
    const x=values.get(day);
    return x===undefined ? [] : [{day,x}];
  }));
  if(parts[0]!.length<60 || parts.some(p=>p.length<10)) throw Error('Insufficient history');
  const start=performance.now();
  const x=parts[0]!.map(row=>row.x);
  const center=median(x);
  const scale=1.4826*median(x.map(v=>Math.abs(v-center)));
  if (!(scale>0)) throw Error('No training variation');
  const mean=x.reduce((sum,n)=>sum+n,0)/x.length;
  const sd=Math.sqrt(x.reduce((sum,n)=>sum+(n-mean)**2,0)/x.length);
  const seconds=(performance.now()-start)/1000;
  const score=(v:number)=>(v-center)/scale;
  const names=['train','validation','test'] as const;
  const splits=parts.map((p,i)=>({
    name:names[i]!,size:p.length,start:p[0]!.day,end:p.at(-1)!.day,
    alerts:p.filter(r=>Math.abs(score(r.x))>=3).length,
    baseline:p.filter(r=>Math.abs(r.x-mean)>=3*sd).length,
  }));
  const last=parts[2]!.at(-1)!;
  const latest={day:last.day,score:score(last.x),flag:Math.abs(score(last.x))>=3};
  const fit:VolumeFit={symbol,seconds,splits,latest};
  return {fit,parameters:{center,scale,mean,sd,threshold:3}};
}
