import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { HeadlineSentiment } from '@ifms/contracts';
import { api } from '../api';
import { DataTable, ResourceState } from '../foundation/Primitives';
import { useResource } from '../hooks';
import { Notice, Panel } from '../ui';

export function HeadlineAnalysis() {
  const load = useCallback(() => api.get<HeadlineSentiment | null>('intelligence/sentiment'), []);
  const { data, loading, error, refresh } = useResource(load);
  if (loading) return <ResourceState kind="loading" message="Classifying headlines"/>;
  if (error) return <ResourceState kind="error" message="Headline sentiment unavailable." onRetry={refresh}/>;
  if (!data?.predictions.length) return <ResourceState kind="empty"
    message={data?.pending ? 'Classification is pending. Retry collection.' : data ? 'Collect news to classify headlines.' : 'Local sentiment inference is disabled.'}/>;
  return <Panel title="Headline sentiment" subtitle={'Financial PhraseBank | Count NB | ' + data.model}>
    <div className="intelligence-detail">
      <Notice>Scores reflect model confidence in the wording of deduplicated titles. Accuracy on
        Pakistani headlines is unknown. Titles without recognized words are left unclassified.</Notice>
    </div>
    {!data.persisted && <Notice>On-demand inference. Apply migration 018 to retain classifications.</Notice>}
    {data.pending>0 && <Notice>{data.pending} headlines pending classification.</Notice>}
    <DataTable caption="Classified news headlines" rows={data.predictions} rowKey={item => item.id} columns={[
      { header: 'Headline', cell: item => <Link className="text-link" to={'/news/' + encodeURIComponent(item.id)}>{item.title}</Link> },
      { header: 'Source', cell: item => item.source },
      { header: 'Issuer', cell: item => item.symbols.join(', ') || 'Unlinked' },
      { header: 'Classified (PKT)', cell: item => new Date(item.classifiedAt).toLocaleString('en-GB',{timeZone:'Asia/Karachi'}) },
      { header: 'Tone', cell: item => item.label ?? 'Unclassified' },
      { header: 'Model score', cell: item => item.score === null ? 'Unavailable' : (100 * item.score).toFixed(1) + '%', numeric: true },
    ]}/>
  </Panel>;
}
