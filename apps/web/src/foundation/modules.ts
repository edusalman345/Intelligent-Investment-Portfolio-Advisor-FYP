export type Milestone = 'P1 Mid' | 'P1 Final' | 'P2 Mid' | 'P2 Final';

export interface ModuleFeature {
  readonly id: string;
  readonly name: string;
}

export interface ModuleDefinition {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly milestone: Milestone;
  readonly liveRoute?: string;
  readonly features: readonly ModuleFeature[];
}

const features = (prefix: string, names: readonly string[]): readonly ModuleFeature[] =>
  names.map((name, index) => ({ id: `${prefix}-${String(index + 1).padStart(2, '0')}`, name }));

// Feature titles and identifiers follow the approved PRD, section 6.
export const modules: readonly ModuleDefinition[] = [
  { id: 1, slug: 'authentication', title: 'User Authentication', milestone: 'P1 Mid', liveRoute: '/settings',
    features: features('AUTH', ['User registration and login', 'Password management', 'Role-based access', 'User profile management', 'Session management']) },
  { id: 2, slug: 'portfolio', title: 'Portfolio Management', milestone: 'P1 Mid', liveRoute: '/portfolios',
    features: features('PORT', ['Portfolio creation', 'Holdings management', 'Transaction management', 'Portfolio valuation', 'Watchlist management']) },
  { id: 3, slug: 'market-data', title: 'Market Data Management', milestone: 'P1 Mid', liveRoute: '/markets',
    features: features('MDAT', ['Market data collection', 'Current price updates', 'Historical market data', 'Trading volume', 'Data validation']) },
  { id: 4, slug: 'ml-intelligence', title: 'ML Intelligence Engine', milestone: 'P1 Final',
    features: features('ML', ['Sentiment analysis', 'Market/news anomaly detection', 'Activity trend detection', 'Model training', 'Model evaluation']) },
  { id: 5, slug: 'news', title: 'Financial News Processing', milestone: 'P1 Final',
    features: features('NEWS', ['News source integration', 'News collection', 'News categorization', 'Duplicate removal', 'News metadata management']) },
  { id: 6, slug: 'events', title: 'Event Detection Engine', milestone: 'P1 Final',
    features: features('EVENT', ['Event identification', 'Event classification', 'Entity identification', 'Event significance', 'Related event detection']) },
  { id: 7, slug: 'relevance', title: 'Impact Relevance Engine', milestone: 'P2 Mid',
    features: features('REL', ['Asset-event mapping', 'Portfolio relevance analysis', 'Sector impact analysis', 'Historical comparison', 'Relevance scoring']) },
  { id: 8, slug: 'risk', title: 'Portfolio Risk Analysis', milestone: 'P2 Mid',
    features: features('RISK', ['Portfolio allocation analysis', 'Concentration analysis', 'Volatility analysis', 'Exposure analysis', 'Risk indicators']) },
  { id: 9, slug: 'forecasts', title: 'Forecasting Engine', milestone: 'P2 Mid',
    features: features('FCST', ['Historical trend analysis', 'Model training', 'Forecast generation', 'Forecast evaluation', 'Uncertainty reporting']) },
  { id: 10, slug: 'scenarios', title: 'Scenario Analysis', milestone: 'P2 Final',
    features: features('SCEN', ['What-if analysis', 'Portfolio stress scenarios', 'Asset change scenarios', 'Exposure comparison', 'Scenario results']) },
  { id: 11, slug: 'monitoring', title: 'Event Memory Monitoring', milestone: 'P2 Final',
    features: features('MEM', ['Future event saving', 'Company monitoring', 'Topic monitoring', 'Event timeline', 'Emerging theme detection']) },
  { id: 12, slug: 'alerts-assistant', title: 'Intelligent Alerts Assistant', milestone: 'P2 Final',
    features: features('ALERT', ['Personalized alerts', 'Alert prioritization', 'Evidence-based explanations', 'Natural-language assistant', 'Alert history']) },
];

interface ModuleGroup {
  readonly id: string;
  readonly label: string;
  readonly modules: readonly ModuleDefinition[];
}

export const moduleGroups: readonly ModuleGroup[] = [
  { id: 'workspace', label: 'Workspace', modules: modules.filter(module => module.milestone === 'P1 Mid') },
  { id: 'research', label: 'Research and intelligence', modules: modules.filter(module => module.milestone === 'P1 Final') },
  { id: 'analytics', label: 'Portfolio analytics', modules: modules.filter(module => module.milestone === 'P2 Mid' || module.slug === 'scenarios') },
  { id: 'monitoring', label: 'Monitoring and alerts', modules: modules.filter(module => module.milestone === 'P2 Final' && module.slug !== 'scenarios') },
];
