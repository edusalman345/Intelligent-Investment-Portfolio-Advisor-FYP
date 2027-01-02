export interface NewsAsset {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
}

export interface NewsSource {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly health: 'ready' | 'degraded' | 'unavailable';
}

export interface NewsArticle {
  readonly sourceDate?: string | null;
  readonly sectors?: readonly string[];
  readonly processedAt?: string | null;
  readonly processingStatus?: 'Processed' | 'Pending';
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly sourceId: string;
  readonly category: string;
  readonly categoryMethod?: string;
  readonly categoryConfidence?: number;
  readonly assetIds: readonly string[];
  readonly publishedAt: string | null;
  readonly discoveredAt: string;
  readonly ingestedAt: string;
  readonly url?: string;
  readonly href?: string;
}

export interface NewsArticleGroup {
  readonly canonical: NewsArticle;
  readonly duplicates: readonly NewsArticle[];
}

export interface NewsFeed {
  readonly sbpReferences?: readonly import('./index.js').FreeAnnouncement[];
  readonly synthetic?: boolean;
  readonly groups: readonly NewsArticleGroup[];
  readonly sources: readonly NewsSource[];
  readonly assets: readonly NewsAsset[];
  readonly categories: readonly string[];
}

export interface NewsCollectionRun {
  readonly id: string;
  readonly sourceId: string;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly status: 'completed' | 'failed' | 'running';
  readonly received: number;
  readonly accepted: number;
  readonly duplicates: number;
  readonly message: string | null;
}

export interface IssuerDiscovery {
  readonly checkedAt: string | null;
  readonly unavailable: boolean;
  readonly links: readonly {url:string; firstSeen:string}[];
}

export interface NewsOperations {
  readonly discovery?:IssuerDiscovery;
  readonly sources: readonly NewsSource[];
  readonly runs: readonly NewsCollectionRun[];
}

export interface GNewsView {
  status:string;
  updated:string|null;
  usage:Record<'company'|'general'|'history'|'manual',number>;
  observedDays:number;
  rows:{
    title:string;url:string;publisher:string;publishedAt:string;category:string;assetIds:readonly string[];
    sentiment:string|null;events:{name:string;significance:number|null;related:number}[];
  }[];
}
