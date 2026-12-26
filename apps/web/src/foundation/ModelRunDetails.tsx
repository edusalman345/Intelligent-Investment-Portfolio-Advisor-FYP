import { Badge } from '../ui';
import { StatusIndicator } from './Primitives';

const pkTime = new Intl.DateTimeFormat('en-PK', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
});

export function ModelRunTime({ value }: { value: string | null }) {
  if (!value || !Number.isFinite(Date.parse(value))) return <>Not recorded</>;
  return <time dateTime={value}>{pkTime.format(new Date(value))} PKT</time>;
}

export function ModelRunStatus({ status }: { status: 'queued' | 'running' | 'completed' | 'failed' }) {
  return status === 'queued' ? <Badge>Queued</Badge> : <StatusIndicator status={status}/>;
}

export function ModelRunParameters({ parameters, className }: {
  parameters: readonly { name: string; value: string }[];
  className: string;
}) {
  return <>
    <h3>Run parameters</h3>
    {parameters.length ? <dl className={className}>
      {parameters.map(parameter => <div key={parameter.name}><dt>{parameter.name}</dt><dd>{parameter.value}</dd></div>)}
    </dl> : <p className="muted">No parameters were recorded for this run.</p>}
  </>;
}
