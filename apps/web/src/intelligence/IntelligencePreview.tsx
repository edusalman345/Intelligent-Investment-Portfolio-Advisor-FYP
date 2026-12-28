import { api } from '../api';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth';
import { PageLayout } from '../foundation/Primitives';
import { Badge } from '../ui';
import type { IntelligenceAdapter, IntelligenceModels, IntelligenceSignals } from './model';
import { ModelEvaluation, RunHistory } from './ModelScreens';
import { IntelligenceOverview, SignalScreen } from './SignalScreens';
import './intelligence.css';

type IntelligenceTab = { path: string; label: string; end?: boolean };

const basePath = '/intelligence';
const signalTabs: readonly IntelligenceTab[] = [
  { path: basePath, label: 'Overview', end: true },
  { path: `${basePath}/sentiment`, label: 'Sentiment' },
  { path: `${basePath}/anomalies`, label: 'Anomalies' },
  { path: `${basePath}/trends`, label: 'Activity trends' },
];
const operatorTabs: readonly IntelligenceTab[] = [
  { path: `${basePath}/runs`, label: 'Model training' },
  { path: `${basePath}/evaluation`, label: 'Model evaluation' },
];

function OperatorAccessRequired() {
  return <PageLayout eyebrow="ML INTELLIGENCE" title="Operator access required"
    description="Model training history and evaluation are available to administrators." action={<Badge tone="demo">Synthetic data</Badge>}>
      <Link className="button button-secondary" to={basePath}>Back to Intelligence</Link>
    </PageLayout>;
}

const adapter: IntelligenceAdapter = {
  loadSignals: () => api.get<IntelligenceSignals>('intelligence/signals'),
  loadModels: () => api.get<IntelligenceModels>('intelligence/models'),
};

export default function IntelligencePreview() {
  const { session } = useAuth();
  const operator = session.user?.role === 'ADMIN';
  const tabs = operator ? [...signalTabs, ...operatorTabs] : signalTabs;
  return <>
    <nav className="intelligence-tabs" aria-label="Intelligence sections">
      {tabs.map(tab => <NavLink className="intelligence-tab" key={tab.path} to={tab.path} end={tab.end}>{tab.label}</NavLink>)}
    </nav>
    <Routes>
      <Route index element={<IntelligenceOverview adapter={adapter} preview/>}/>
      <Route path="sentiment" element={<SignalScreen key="sentiment" adapter={adapter} kind="sentiment" preview/>}/>
      <Route path="anomalies" element={<SignalScreen key="anomaly" adapter={adapter} kind="anomaly" preview/>}/>
      <Route path="trends" element={<SignalScreen key="trend" adapter={adapter} kind="trend" preview/>}/>
      <Route path="runs" element={operator ? <RunHistory adapter={adapter} preview/> : <OperatorAccessRequired/>}/>
      <Route path="evaluation" element={operator ? <ModelEvaluation adapter={adapter} preview/> : <OperatorAccessRequired/>}/>
      <Route path="*" element={<Navigate to={basePath} replace/>}/>
    </Routes>
  </>;
}
