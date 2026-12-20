'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Empty } from './ui';

const PALETTE = ['#2f6b3a', '#4aa05c', '#8fc79a', '#175cd3', '#b54708', '#7a5af8', '#0e9384', '#c4320a', '#667085', '#98a2b3'];
const tooltipStyle = { borderRadius: 10, border: '1px solid #e5e7eb', boxShadow: '0 8px 24px -8px rgba(16,24,40,.2)', fontSize: 13 };

type Props = { data: Record<string, number>; labels?: Record<string, string>; colors?: Record<string, string> };

const rows = ({ data, labels, colors }: Props) =>
  Object.entries(data)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v], i) => ({ key: k, name: labels?.[k] ?? k, value: v, color: colors?.[k] ?? PALETTE[i % PALETTE.length] }));

const none = <Empty title="Ma’lumot yo‘q" text="Bu bo‘limda hali hech narsa qayd etilmagan." />;

export function DonutChart({ unit = 'ta', ...props }: Props & { unit?: string }) {
  const items = rows(props);
  if (!items.length) return none;
  const total = items.reduce((a, b) => a + b.value, 0);
  return (
    <div className="donut-wrap">
      <div className="donut-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={items} dataKey="value" nameKey="name" isAnimationActive={false} innerRadius={58} outerRadius={84} paddingAngle={2} stroke="none" startAngle={90} endAngle={-270}>
              {items.map(r => (
                <Cell key={r.key} fill={r.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-label">
          <div>
            <b>{total}</b>
            <span>jami {unit}</span>
          </div>
        </div>
      </div>
      <div className="legend">
        {items.map(r => (
          <div className="legend-row" key={r.key}>
            <i style={{ background: r.color }} />
            <span>{r.name}</span>
            <b>{r.value}</b>
            <small>{Math.round((r.value / total) * 100)}%</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HBarChart(props: Props) {
  const items = rows(props);
  if (!items.length) return none;
  const max = Math.max(...items.map(r => r.value));
  return (
    <div className="hbars">
      {items.map(r => (
        <div className="hbar" key={r.key}>
          <span className="hbar-label">{r.name}</span>
          <div className="hbar-track">
            <i style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
          </div>
          <b>{r.value}</b>
        </div>
      ))}
    </div>
  );
}
