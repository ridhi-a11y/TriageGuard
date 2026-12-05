import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

interface DeviceStatusChartProps {
  online: number;
  underReview: number;
  offline: number;
  total: number;
}

export function DeviceStatusChart({
  online,
  underReview,
  offline,
  total,
}: DeviceStatusChartProps) {
  const data = [
    { name: 'Online', value: online, color: '#7CF2C0' },
    { name: 'Under Review', value: underReview, color: '#F2B84B' },
    { name: 'Offline', value: offline, color: '#FF5A3C' },
  ];

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative h-[180px] w-[180px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={76}
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#1A211E',
                borderColor: '#2F3A36',
                borderRadius: '14px',
                fontSize: '12px',
                color: '#E9E4D8',
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[28px] font-medium leading-none text-tg-text tabular-nums">
            {total}
          </span>
          <span className="font-mono-label mt-1 text-tg-textMuted">Total</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2 px-3 py-2"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-[12px] font-medium text-tg-text">{item.name}</span>
            </div>
            <span className="font-mono text-[13px] font-semibold text-tg-text tabular-nums">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
