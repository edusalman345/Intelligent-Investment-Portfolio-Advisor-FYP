import { ArcElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import type { PriceBar, Valuation } from '@ifms/contracts';
import { money, shortDate } from './format';

ChartJS.register(ArcElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip);
ChartJS.defaults.font.size = 14;
ChartJS.defaults.font.family = '"Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
ChartJS.defaults.color = '#52675e';

export function PriceChart({ bars, currency }: { bars: PriceBar[]; currency: string }) {
  const data = { labels: bars.map(bar => shortDate(bar.time)), datasets: [{ label: `Closing price (${currency})`, data: bars.map(bar => Number(bar.close)), borderColor: '#177b69', backgroundColor: '#177b6912', pointRadius: 0, pointHoverRadius: 5, borderWidth: 2.5, fill: true, tension: 0.25 }] };
  return <div className="price-chart"><Line data={data} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: item => money(bars[item.dataIndex]?.close, currency) } } }, scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 4, autoSkipPadding: 12, maxRotation: 0, color: '#52675e', font: { size: 14 } }, border: { display: false } }, y: { position: 'right', grid: { color: '#eef1eb' }, border: { display: false }, ticks: { maxTicksLimit: 5, color: '#52675e', callback: value => money(String(value), currency) } } } }} role="img" aria-label={`Closing price history from ${bars[0]?.time ?? ''} to ${bars[bars.length - 1]?.time ?? ''}`}/></div>;
}
const allocationColors = ['#177b69', '#9dbdab', '#dda461', '#729399', '#bfc9b9', '#827260'];
export function AllocationValueChart({ entries, currency, label, animate = true }: {
  entries: readonly { label: string; value: string }[];
  currency: string;
  label: string;
  animate?: boolean;
}) {
  const labels = entries.map(entry => entry.label);
  const values = entries.map(entry => Number(entry.value));
  const colors = entries.map((_, index) => allocationColors[index % allocationColors.length]!);
  return <div className="allocation">
    <div className="allocation-chart"><Doughnut
      data={{ labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 4, borderColor: '#fff', hoverOffset: 3 }] }}
      options={{
        responsive: true, maintainAspectRatio: false, cutout: '76%',
        ...(!animate && { animation: false as const }),
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          label: item => `${item.label}: ${money(entries[item.dataIndex]?.value, currency)}`,
        } } },
      }}
      role="img" aria-label={label}
    /></div>
    <ul className="allocation-legend">{entries.map((entry, index) => <li key={entry.label}>
      <span className="legend-dot" style={{ backgroundColor: colors[index] }}/><span>{entry.label}</span>
      <strong>{money(entry.value, currency)}</strong>
    </li>)}</ul>
  </div>;
}

export function AllocationChart({ valuation }: { valuation: Valuation }) {
  const entries = valuation.positions.flatMap(position =>
    position.marketValue !== null && Number(position.marketValue) > 0
      ? [{ label: position.symbol, value: position.marketValue }]
      : []);
  if (Number(valuation.cashValue) > 0) entries.push({ label: 'Cash', value: valuation.cashValue });
  if (!entries.length) return <p className="muted chart-empty">Allocation appears after you add funded holdings.</p>;
  return <AllocationValueChart entries={entries} currency={valuation.baseCurrency} label="Portfolio allocation by market value"/>;
}
