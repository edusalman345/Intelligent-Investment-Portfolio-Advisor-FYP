import { Link } from 'react-router-dom';
import { moduleGroups } from './modules';
import { Badge, PageHeading, Panel, TextLink } from '../ui';
import './directory.css';

export function ModuleDirectory() {
  return <>
    <PageHeading eyebrow="WORKSPACE" title="Modules"
      action={import.meta.env.DEV ? <Link className="button button-secondary" to="/modules/preview">Open design preview</Link> : undefined}>
      Find the tools available in your workspace and see the scope of upcoming modules.
    </PageHeading>
    <nav className="module-group-links" aria-label="Module groups">
      {moduleGroups.map(group => <a className="button button-secondary" key={group.id} href={`#modules-${group.id}`}>{group.label}</a>)}
    </nav>
    {moduleGroups.map(group => <Panel key={group.id}>
      <div className="module-group" id={`modules-${group.id}`}>
        <h2>{group.label}</h2>
        <ul className="module-grid">
          {group.modules.map(module => <li key={module.id} className="module-card">
            <div className="module-card-top"><h3>{module.title}</h3><Badge>{module.liveRoute ? 'Available' : 'Planned'}</Badge></div>
            <details>
              <summary>Features</summary>
              <ul className="module-features">{module.features.map(feature => <li key={feature.id}>{feature.name}</li>)}</ul>
            </details>
            {module.liveRoute && <TextLink to={module.liveRoute}>Open {module.title}</TextLink>}
            {import.meta.env.DEV && module.id === 4 && <TextLink to="/intelligence">Open Intelligence preview</TextLink>}
            {import.meta.env.DEV && module.id === 5 && <TextLink to="/news">Open News preview</TextLink>}
            {import.meta.env.DEV && module.id === 6 && <TextLink to="/events">Open Event Detection preview</TextLink>}
            {import.meta.env.DEV && module.id === 7 && <TextLink to="/relevance">Open Impact Relevance preview</TextLink>}
            {import.meta.env.DEV && module.id === 8 && <TextLink to="/risk">Open Portfolio Risk preview</TextLink>}
            {import.meta.env.DEV && module.id === 9 && <TextLink to="/forecasts">Open Forecasting preview</TextLink>}
            {import.meta.env.DEV && module.id === 10 && <TextLink to="/scenarios">Open Scenario Lab preview</TextLink>}
            {import.meta.env.DEV && module.id === 11 && <TextLink to="/monitoring">Open Event Memory preview</TextLink>}
            {import.meta.env.DEV && module.id === 12 && <TextLink to="/alerts">Open Alerts Assistant preview</TextLink>}
          </li>)}
        </ul>
      </div>
    </Panel>)}
  </>;
}
