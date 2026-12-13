import type { NewsFeed } from '../news/model';

export interface ArticleEvidence {
  readonly id: string;
  readonly canonicalId: string;
  readonly title: string;
  readonly source: string;
  readonly publishedAt: string | null;
  readonly href: string;
}

export function articleEvidenceFromFeed(feed: Pick<NewsFeed, 'groups' | 'sources'>): readonly ArticleEvidence[] {
  const sourceNames = new Map(feed.sources.map(source => [source.id, source.name]));
  return feed.groups.flatMap(({ canonical, duplicates }) => [canonical, ...duplicates].map(article => ({
    id: article.id,
    canonicalId: canonical.id,
    title: article.title,
    source: sourceNames.get(article.sourceId) ?? 'Source unavailable',
    publishedAt: article.publishedAt,
    href: `/news/${encodeURIComponent(canonical.id)}`,
  })));
}
