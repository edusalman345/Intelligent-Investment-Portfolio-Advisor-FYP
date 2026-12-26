import { useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth';
import { PageLayout, PreviewIndicator } from '../foundation/Primitives';
import { createNewsFixtureAdapter } from './fixtures';
import { NewsOperations } from './NewsOperations';
import { NewsArticleRoute, NewsFeedPage } from './NewsScreens';
import './news.css';

export default function NewsPreview() {
  const { session } = useAuth();
  const [adapter] = useState(createNewsFixtureAdapter);
  const isOperator = session.user?.role === 'ADMIN';
  return <Routes>
    <Route index element={<NewsFeedPage adapter={adapter} showOperations={isOperator} preview/>}/>
    <Route path="operations" element={isOperator
      ? <><Link className="back-link" to="/news">Back to news</Link><NewsOperations adapter={adapter} preview/></>
      : <PageLayout eyebrow="FINANCIAL NEWS" title="Operator access required" description="News sources and collection runs are available to administrators." action={<PreviewIndicator/>}>
        <Link className="button button-secondary" to="/news">Back to news</Link>
      </PageLayout>}/>
    <Route path=":id" element={<NewsArticleRoute adapter={adapter} preview/>}/>
    <Route path="*" element={<Navigate to="/news" replace/>}/>
  </Routes>;
}
