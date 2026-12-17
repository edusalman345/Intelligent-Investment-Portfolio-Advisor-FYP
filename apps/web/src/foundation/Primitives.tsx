import type { PriceBar } from '@ifms/contracts';
import { ClipboardList } from 'lucide-react';
import type { ReactNode } from 'react';
import { PriceChart } from '../charts';
import { marketDate, money } from '../format';
import { Badge, Empty, Field, Loading, Notice, PageHeading, Panel } from '../ui';
import './foundation.css';

export function PageLayout({ eyebrow, title, description, action, children }: {
  eyebrow: string;
  title: string;
  description: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return <div className="foundation-page">
    <PageHeading eyebrow={eyebrow} title={title} action={action}>{description}</PageHeading>
    {children}
  </div>;
}

export interface SelectionOption {
  id: string;
  label: string;
}

interface SelectorProps {
  options: readonly SelectionOption[];
  value: string;
  onChange?: (id: string) => void;
  label?: string;
  disabled?: boolean;
}

function EntitySelector({ label, options, value, onChange, disabled }: SelectorProps & { label: string }) {
  return <Field label={label}>
    <select value={value} onChange={event => onChange?.(event.target.value)} disabled={disabled || !onChange || !options.length}>
      <option value="" disabled>{options.length ? 'Select an option' : 'No options available'}</option>
      {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
  </Field>;
}

export function AssetSelector({ label = 'Asset', ...props }: SelectorProps) {
  return <EntitySelector label={label} {...props}/>;
}

export function PortfolioSelector({ label = 'Portfolio', ...props }: SelectorProps) {
  return <EntitySelector label={label} {...props}/>;
}

export function FinancialMetric({ label, value, currency, detail }: {
  label: string;
  value: string | null;
  currency?: string;
  detail?: ReactNode;
}) {
  return <dl className="value-card foundation-metric">
    <dt>{label}</dt>
    <dd>{currency ? money(value, currency) : value ?? 'Not available'}</dd>
    {detail && <dd className="foundation-metric-detail">{detail}</dd>}
  </dl>;
}

export interface TableColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
}

export function DataTable<T>({ caption, rows, columns, rowKey }: {
  caption: string;
  rows: readonly T[];
  columns: readonly TableColumn<T>[];
  rowKey: (row: T) => string;
}) {
  return <div className="table-scroll foundation-table" role="region" aria-label={caption} tabIndex={0}>
    <table>
      <caption>{caption}</caption>
      <thead><tr>{columns.map(column => <th key={column.header} scope="col" className={column.numeric ? 'numeric' : undefined}>{column.header}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map(row => <tr key={rowKey(row)}>
        {columns.map(column => <td key={column.header} className={column.numeric ? 'numeric' : undefined}>{column.cell(row)}</td>)}
      </tr>) : <tr><td colSpan={columns.length}>No rows available.</td></tr>}</tbody>
    </table>
  </div>;
}

export function FilterBar({ label = 'Filters', children }: { label?: string; children: ReactNode }) {
  return <fieldset className="foundation-filters">
    <legend>{label}</legend>
    <div>{children}</div>
  </fieldset>;
}

export function FinancialChart({ bars, currency, title = 'Closing prices' }: {
  bars: PriceBar[];
  currency: string;
  title?: string;
}) {
  return <Panel title={title} subtitle={currency} className="foundation-chart">
    {bars.length ? <>
      <PriceChart bars={bars} currency={currency}/>
      <details>
        <summary>View data table</summary>
        <DataTable caption={`${title} (${currency})`} rows={bars} columns={[
          { header: 'Session date', cell: bar => marketDate(bar.time) },
          { header: 'Close', cell: bar => money(bar.close, currency), numeric: true },
        ]} rowKey={bar => bar.time}/>
      </details>
    </> : <ResourceState kind="empty" message="No closing prices are available."/>}
  </Panel>;
}

export function ConfidenceIndicator({ confidence }: { confidence: number | null }) {
  if (confidence === null || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return <Badge>Confidence unavailable</Badge>;
  }
  const value = new Intl.NumberFormat('en-PK', { style: 'percent', maximumFractionDigits: 1 }).format(confidence);
  return <Badge>Confidence {value}</Badge>;
}

const statusLabels = {
  pending: 'Pending', running: 'Running', completed: 'Completed',
  failed: 'Failed', stale: 'Stale', unavailable: 'Unavailable',
} as const;

export function StatusIndicator({ status }: { status: keyof typeof statusLabels }) {
  const tone = status === 'completed' ? 'green'
    : status === 'failed' || status === 'stale' ? 'warning' : 'neutral';
  return <Badge tone={tone}>{statusLabels[status]}</Badge>;
}

export interface SourceReference {
  id: string;
  title: string;
  source: string;
  href?: string;
  asOf?: string;
}

function safeSourceLink(href?: string): string | null {
  if (!href) return null;
  try {
    const url = new URL(href);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

const evidenceTime = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});

export function EvidenceList({ items }: { items: readonly SourceReference[] }) {
  if (!items.length) return <ResourceState kind="empty" message="No supporting sources are available."/>;

  return <ul className="foundation-evidence">
    {items.map(item => {
      const href = safeSourceLink(item.href);
      const date = item.asOf && Number.isFinite(Date.parse(item.asOf)) ? item.asOf : null;
      return <li key={item.id}>
        {href ? <a href={href} rel="noreferrer">{item.title}</a> : <strong>{item.title}</strong>}
        <p>{item.source}{date && <> · <time dateTime={date}>{evidenceTime.format(new Date(date))} PKT</time></>}</p>
      </li>;
    })}
  </ul>;
}

export function PreviewIndicator() {
  return <Badge tone="demo">Design preview · synthetic data</Badge>;
}

type ResourceStateProps =
  | { kind: 'loading'; message?: string }
  | { kind: 'empty'; message: string }
  | { kind: 'error'; message: string; onRetry?: () => void };

export function ResourceState(props: ResourceStateProps) {
  if (props.kind === 'loading') return <Loading label={props.message}/>;
  if (props.kind === 'empty') {
    return <Empty icon={<ClipboardList aria-hidden="true"/>} title="No results">{props.message}</Empty>;
  }
  return <Notice>{props.message}{props.onRetry && <button type="button" className="inline-button" onClick={props.onRetry}>Try again</button>}</Notice>;
}
