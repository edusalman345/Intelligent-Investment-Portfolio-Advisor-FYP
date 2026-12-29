export interface HeadlineSentiment {
  model: 'fpb-v1';
  predictions: {
    id: string;
    title: string;
    source: string;
    label: 'negative' | 'neutral' | 'positive' | null;
    score: number | null;
  }[];
}
