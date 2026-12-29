import { lazy, Suspense, useRef, useState } from 'react';
import { ArrowUpRight, ChartNoAxesCombined, CircleHelp, Compass, LayoutDashboard, LibraryBig, LogOut, Menu, Plus, Settings2, Sparkles, Wallet, X } from 'lucide-react';
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { errorMessage } from './api';
import { AuthPage } from './pages/AuthPages';
import { Dashboard } from './pages/Dashboard';
import { PortfoliosPage, PortfolioDetail } from './pages/Portfolios';
import { MarketsPage } from './pages/Markets';
import { WatchlistsPage } from './pages/Watchlists';
import { SettingsPage } from './pages/Settings';
import { SubscriptionPage } from './pages/Subscription';
import { Loading, Notice } from './ui';
import { ModuleDirectory } from './foundation/ModuleDirectory';

const EventsPreview = lazy(() => import('./events/EventsPreview'));
const RelevancePreview = import.meta.env.DEV ? lazy(() => import('./relevance/RelevancePreview')) : null;
const RiskPreview = import.meta.env.DEV ? lazy(() => import('./risk/RiskPreview')) : null;
const ForecastPreview = import.meta.env.DEV ? lazy(() => import('./forecasts/ForecastPreview')) : null;
const AlertsPreview = import.meta.env.DEV ? lazy(() => import('./alerts/AlertsPreview')) : null;
const MemoryPreview = import.meta.env.DEV ? lazy(() => import('./memory/MemoryPreview')) : null;
const ScenarioPreview = import.meta.env.DEV ? lazy(() => import('./scenarios/ScenarioPreview')) : null;
const IntelligencePreview = lazy(() => import('./intelligence/IntelligencePreview'));
const NewsPreview = lazy(() => import('./news/NewsPreview'));
const FoundationPreview = import.meta.env.DEV ? lazy(() => import('./foundation/FoundationPreview')) : null;

function Protected() {
  const { session, loading, error, refresh } = useAuth();
  if (loading) return <Loading/>;
  if (error) return <div className="connection-error"><Notice>{error}</Notice><button className="button button-primary" onClick={() => { void refresh(); }}>Try again</button></div>;
  if (!session.user) return <Navigate to="/login" replace/>;
  return <Workspace/>;
}
function Workspace() {
  const { session, logout } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const navToggle = useRef<HTMLButtonElement>(null);
  const closeNavigation = () => { setNavOpen(false); if (navOpen) navToggle.current?.focus(); };
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const user = session.user!;
  const initial = (user.displayName ?? user.email).slice(0, 1).toUpperCase();
  const nav = [{ to: '/', label: 'Overview', icon: LayoutDashboard }, { to: '/portfolios', label: 'Portfolios', icon: Wallet }, { to: '/markets', label: 'Markets', icon: ChartNoAxesCombined }, { to: '/watchlists', label: 'Watchlists', icon: Compass }, { to: '/modules', label: 'Modules', icon: LibraryBig }, { to: '/subscription', label: 'Subscription Plans', icon: Sparkles }];
  return <div className="workspace" onKeyDown={event => { if (navOpen && event.key === 'Escape') closeNavigation(); }}><button ref={navToggle} className="mobile-nav-toggle icon-button" aria-label="Open navigation" aria-expanded={navOpen} aria-controls="workspace-sidebar" onClick={() => setNavOpen(true)}><Menu/></button>{navOpen && <button className="nav-backdrop" aria-label="Close navigation" tabIndex={-1} onClick={closeNavigation}/>}
    <aside id="workspace-sidebar" className={`sidebar ${navOpen ? 'sidebar-open' : ''}`}><Link to="/" className="brand" onClick={closeNavigation}><span className="brand-icon"><ChartNoAxesCombined size={23}/></span><span>IIPA<span className="brand-subtitle">Investment workspace</span></span></Link><button className="sidebar-close icon-button" aria-label="Close navigation" onClick={closeNavigation}><X/></button><div className="nav-caption">WORKSPACE</div><nav aria-label="Main navigation">{nav.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={closeNavigation} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><item.icon size={19}/>{item.label}</NavLink>)}</nav><Link to="/portfolios?create=1" className="sidebar-create" onClick={closeNavigation}><Plus size={17}/>New portfolio</Link><div className="sidebar-note"><div className="note-icon"><CircleHelp size={18}/></div><h3>A thoughtful start</h3><p>Record your investments and explore the available market data.</p><Link to="/markets" onClick={closeNavigation}>Explore markets<ArrowUpRight size={15}/></Link></div><div className="sidebar-bottom"><NavLink to="/settings" className="nav-link" onClick={closeNavigation}><Settings2 size={19}/>Account & security</NavLink><div className="sidebar-user"><span className="avatar">{initial}</span><div><strong>{user.displayName ?? 'Investor'}</strong><span>{user.role === 'ADMIN' ? 'Administrator' : 'Personal workspace'}</span></div><button className="icon-button" title="Sign out" aria-label="Sign out" disabled={pending} onClick={() => { setPending(true); void logout().catch(failure => setError(errorMessage(failure))).finally(() => setPending(false)); }}><LogOut size={17}/></button></div></div></aside>
    <div className="workspace-main"><header className="workspace-header"><div className="header-context"><span className="status-dot"/>IIPA workspace<span className="header-separator">/</span><span className="header-subtitle">Invest with clarity</span></div><Link to="/settings" className="header-user"><span>{user.displayName ?? 'Your account'}</span><span className="avatar avatar-small">{initial}</span></Link></header><main className="content">{error && <Notice>{error}</Notice>}<Outlet/></main><footer className="workspace-footer"><span>IIPA · Investment workspace</span><span>Portfolio records & market context</span></footer></div></div>;
}
function PublicAuth({ mode }: { mode: 'login' | 'register' | 'forgot' | 'reset' }) {
  const { loading, error, refresh } = useAuth();
  if (loading) return <Loading/>;
  if (error) return <div className="connection-error"><Notice>{error}</Notice><button className="button button-primary" onClick={() => { void refresh(); }}>Reconnect</button></div>;
  return <AuthPage key={mode} mode={mode}/>;
}

export function App() { return <BrowserRouter><AuthProvider><Routes><Route path="/login" element={<PublicAuth mode="login"/>}/><Route path="/register" element={<PublicAuth mode="register"/>}/><Route path="/forgot-password" element={<PublicAuth mode="forgot"/>}/><Route path="/reset-password" element={<PublicAuth mode="reset"/>}/><Route path="/auth/complete" element={<Navigate to="/" replace/>}/><Route element={<Protected/>}><Route index element={<Dashboard/>}/><Route path="/portfolios" element={<PortfoliosPage/>}/><Route path="/pkr/portfolios" element={<PortfoliosPage key="pkr" pkr/>}/><Route path="/pkr/portfolios/:id" element={<PortfolioDetail key="pkr" pkr/>}/><Route path="/portfolios/:id" element={<PortfolioDetail/>}/><Route path="/markets" element={<MarketsPage/>}/><Route path="/markets/:id" element={<MarketsPage/>}/><Route path="/watchlists" element={<WatchlistsPage/>}/><Route path="/modules" element={<ModuleDirectory/>}/>{FoundationPreview && <Route path="/modules/preview" element={<Suspense fallback={<Loading label="Loading design preview?"/>}><FoundationPreview/></Suspense>}/>}{NewsPreview && <Route path="/news/*" element={<Suspense fallback={<Loading label="Loading news"/>}><NewsPreview/></Suspense>}/>}{IntelligencePreview && <Route path="/intelligence/*" element={<Suspense fallback={<Loading label="Loading intelligence"/>}><IntelligencePreview/></Suspense>}/>}{EventsPreview && <Route path="/events/*" element={<Suspense fallback={<Loading label="Loading events"/>}><EventsPreview/></Suspense>}/>}{RelevancePreview && <Route path="/relevance/*" element={<Suspense fallback={<Loading label="Loading relevance preview"/>}><RelevancePreview/></Suspense>}/>}{RiskPreview && <Route path="/risk/*" element={<Suspense fallback={<Loading label="Loading portfolio risk preview"/>}><RiskPreview/></Suspense>}/>}{ForecastPreview && <Route path="/forecasts/*" element={<Suspense fallback={<Loading label="Loading forecasting preview"/>}><ForecastPreview/></Suspense>}/>}{AlertsPreview && <Route path="/alerts/*" element={<Suspense fallback={<Loading label="Loading Alerts Assistant"/>}><AlertsPreview/></Suspense>}/>}{MemoryPreview && <Route path="/monitoring/*" element={<Suspense fallback={<Loading label="Loading Event Memory"/>}><MemoryPreview/></Suspense>}/>}{ScenarioPreview && <Route path="/scenarios/*" element={<Suspense fallback={<Loading label="Loading Scenario Lab"/>}><ScenarioPreview/></Suspense>}/>}<Route path="/subscription" element={<SubscriptionPage/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="/profile" element={<SettingsPage/>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes></AuthProvider></BrowserRouter>; }
