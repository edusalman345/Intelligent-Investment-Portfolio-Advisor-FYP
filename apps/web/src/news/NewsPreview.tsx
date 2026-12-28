import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth';
import { PageLayout } from '../foundation/Primitives';
import { api } from '../api';
import { Badge } from '../ui';
import type { NewsAdapter } from './model';
import { NewsOperations } from './NewsOperations';
import { NewsArticleRoute, NewsFeedPage } from './NewsScreens';
import './news.css';

const adapter: NewsAdapter = {
  loadFeed: () => api.get('news'),
  loadArticle: id => api.get('news/' + encodeURIComponent(id)),
  loadOperations: () => api.get('news/operations'),
  requestCollection: sourceId => api.post('news/collections', { sourceId }),
};

export default function NewsPreview() {
  const { session } = useAuth();
  const isOperator = session.user?.role === 'ADMIN';
  return <Routes>
    <Route index element={<NewsFeedPage adapter={adapter} showOperations={isOperator}/>}/>
    <Route path="operations" element={isOperator
      ? <><Link className="back-link" to="/news">Back to news</Link><NewsOperations adapter={adapter}/></>
      : <PageLayout eyebrow="FINANCIAL NEWS" title="Operator access required" description="News sources and collection runs are available to administrators." action={<Badge tone="demo">Synthetic data</Badge>}>
        <Link className="button button-secondary" to="/news">Back to news</Link>
      </PageLayout>}/>
    <Route path=":id" element={<NewsArticleRoute adapter={adapter}/>}/>
    <Route path="*" element={<Navigate to="/news" replace/>}/>
  </Routes>;
}
