export interface NewsActivityResult {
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
