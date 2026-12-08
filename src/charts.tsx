import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_COLORS } from './ui';

const tick = { fontSize: 11, fill: '#64748b' };
const tooltipStyle = { borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(15,23,42,.08)', fontSize: 12 };

function NoData() {
  return <div className="flex h-40 items-center justify-center rounded-lg bg-slate-50 text-sm text-slate-500">No data for this chart yet.</div>;
}

export function BarBlock({ data, x, y, height = 240, color = CHART_COLORS[0], suffix = '', layout = 'horizontal' }: {
  data: Record<string, unknown>[]; x: string; y: string; height?: number; color?: string; suffix?: string; layout?: 'horizontal' | 'vertical';
}) {
  if (!data.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {layout === 'horizontal' ? (
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey={x} tick={tick} axisLine={{ stroke: '#cbd5e1' }} tickLine={false} interval={0} angle={data.length > 4 ? -20 : 0} textAnchor={data.length > 4 ? 'end' : 'middle'} height={data.length > 4 ? 60 : 30} />
          <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals />
          <Tooltip formatter={(v) => `${v}${suffix}`} contentStyle={tooltipStyle} cursor={{ fill: '#f1f5f9' }} />
          <Bar dataKey={y} fill={color} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
        </BarChart>
      ) : (
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
          <XAxis type="number" tick={tick} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey={x} width={150} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => `${v}${suffix}`} contentStyle={tooltipStyle} cursor={{ fill: '#f1f5f9' }} />
          <Bar dataKey={y} fill={color} radius={[0, 4, 4, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}

export function PieBlock({ data, height = 240 }: { data: { name: string; count: number }[]; height?: number }) {
  if (!data.length) return <NoData />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie data={data} dataKey="count" nameKey="name" innerRadius="40%" outerRadius="62%" paddingAngle={2} label={(e: { name?: string; value?: number }) => `${e.name ?? ''} (${e.value ?? 0})`} isAnimationActive={false}>
          {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="#fff" />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
