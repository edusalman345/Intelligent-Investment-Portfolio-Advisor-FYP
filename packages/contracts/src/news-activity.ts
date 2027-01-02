export interface NewsActivityResult {
  sample?: {
    version:string;
    cutoff:string;
    sources:string[];
    searchStatus:string|null;
    scopes:{
      symbol:string;
      days:{date:string;count:number}[];
      evidence:null|{
        median:number;mad:number;score:number;flagged:boolean;
        prior:number;recent:number;change:number;
        direction:'Increasing'|'Decreasing'|'Stable';
      };
    }[];
  };
  stories: number;
  dated: number;
  observedDays: number;
  latest: { date: string; count: number; symbols: string[] } | null;
  completeDays: number;
  requiredDays: number;
  evidence: {
    start: string;
    end: string;
    dailyCounts: number[];
    symbols: string[];
    priorMedian: number;
    score: number;
    flagged: boolean;
    previousWeek: number;
    recentWeek: number;
    direction: 'Increasing' | 'Decreasing' | 'Stable';
  } | null;
}
