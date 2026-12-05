import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrafficPoint } from '@/types/event';

interface TrafficChartProps {
  data: TrafficPoint[];
  mode?: 'events' | 'bandwidth';
  height?: number | string;
  threshold?: number;
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  value?: number;
  threshold?: number;
  index?: number;
  totalLength: number;
}

function PulseCrossingDot({
  cx,
  cy,
  value,
  threshold,
  index,
  totalLength,
}: CustomDotProps) {
  if (typeof cx !== 'number' || typeof cy !== 'number') return null;
  const crossesThreshold = typeof threshold === 'number' && typeof value === 'number' && value >= threshold;
  const isLatestPeak = typeof threshold === 'number' && index === totalLength - 1;

  if (!crossesThreshold && !isLatestPeak) return null;

  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={9}
        fill="#FF5A3C"
        fillOpacity={0.22}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
        className="animate-tg-pulse-dot"
      />
      <circle cx={cx} cy={cy} r={4.5} fill="#FF5A3C" stroke="#0B0F0E" strokeWidth={1.5} />
    </g>
  );
}

export function TrafficChart({
  data,
  mode = 'events',
  height = 220,
  threshold = 100,
}: TrafficChartProps) {
  return (
    <div style={{ height }} className="min-h-[180px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 14, right: 24, left: -14, bottom: 4 }}>
          <CartesianGrid stroke="#1E2623" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="time"
            padding={{ left: 6, right: 14 }}
            stroke="#8F9A94"
            tick={{ fill: '#8F9A94', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            axisLine={{ stroke: '#1E2623' }}
            tickLine={false}
          />
          <YAxis
            stroke="#8F9A94"
            domain={mode === 'events' ? [0, 120] : ['auto', 'auto']}
            tick={{ fill: '#8F9A94', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1A211E',
              borderColor: '#2F3A36',
              borderRadius: '14px',
              fontSize: '12px',
              color: '#E9E4D8',
            }}
            labelStyle={{ color: '#A9B2AD', marginBottom: '4px', fontFamily: 'JetBrains Mono' }}
          />

          {mode === 'events' && (
            <ReferenceLine
              y={threshold}
              stroke="#FF5A3C"
              strokeDasharray="4 4"
              strokeOpacity={0.85}
            />
          )}

          {mode === 'events' ? (
            <>
              <Line
                type="monotone"
                dataKey="previousEventsPerMin"
                name="Previous baseline (ev/min)"
                stroke="#8F9A94"
                strokeWidth={1.4}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="currentEventsPerMin"
                name="Hospital pulse (ev/min)"
                stroke="#7CF2C0"
                strokeWidth={2.2}
                dot={(dotProps) => (
                  <PulseCrossingDot
                    key={`dot-${dotProps.index}`}
                    cx={dotProps.cx}
                    cy={dotProps.cy}
                    value={dotProps.value as number | undefined}
                    threshold={threshold}
                    index={dotProps.index}
                    totalLength={data.length}
                  />
                )}
                activeDot={{ r: 5, fill: '#7CF2C0', stroke: '#0B0F0E', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </>
          ) : (
            <>
              <Line
                type="monotone"
                dataKey="inboundMbps"
                name="Inbound (Mbps)"
                stroke="#7CF2C0"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="outboundMbps"
                name="Outbound (Mbps)"
                stroke="#F2B84B"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </>
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
