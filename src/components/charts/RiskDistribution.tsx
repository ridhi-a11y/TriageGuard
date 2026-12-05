import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface DistributionBarItem {
  label: string;
  count: number;
  color: string;
}

interface RiskDistributionProps {
  data: DistributionBarItem[];
  height?: number;
}

export function RiskDistribution({ data, height = 210 }: RiskDistributionProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="#1E2623" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#8F9A94"
            tick={{ fill: '#A9B2AD', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            axisLine={{ stroke: '#1E2623' }}
            tickLine={false}
          />
          <YAxis
            stroke="#8F9A94"
            tick={{ fill: '#8F9A94', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: '#1A211E', opacity: 0.6 }}
            contentStyle={{
              backgroundColor: '#1A211E',
              borderColor: '#2F3A36',
              borderRadius: '14px',
              fontSize: '12px',
              color: '#E9E4D8',
            }}
          />
          <Bar dataKey="count" name="Events" radius={[8, 8, 0, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.label} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
