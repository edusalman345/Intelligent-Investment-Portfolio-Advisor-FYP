export interface HeadlineSentiment {
  model: 'fpb-v1';
  persisted:boolean;
  pending: number;
  predictions: {
    id: string;
    title: string;
    source: string;
    symbols: readonly string[];
    classifiedAt: string;
    publishedAt: string | null;
    label: 'negative' | 'neutral' | 'positive' | null;
    score: number | null;
  }[];
}
