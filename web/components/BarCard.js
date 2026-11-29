// Reference jaisa safed card: rangeen horizontal bars aur unke saamne ginti
export const BAR_COLORS = ['#0f8b9c', '#1565a8', '#2eb67d', '#ecb22e', '#e8912d', '#e01e5a', '#8e44ad', '#3fc9ae'];

export default function BarCard({ title, count, hint, items, emptyText }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
      <h3 className="text-lg font-bold">
        {title} {count !== undefined && <span className="font-normal text-gray-500">({count})</span>}
      </h3>
      {hint && <p className="mt-1 text-sm text-gray-500">{hint}</p>}

      <div className="thin-scroll mt-5 max-h-[420px] space-y-4 overflow-y-auto pr-2">
        {items.length === 0 && (
          <p className="py-8 text-center text-sm text-gray-400">{emptyText || 'No data yet'}</p>
        )}
        {items.map((it, i) => (
          <div key={it.label} className="grid grid-cols-[minmax(80px,170px)_1fr_auto] items-center gap-4 text-sm">
            <span className="truncate" title={it.label}>
              {it.label}
            </span>
            <div className="h-2.5 overflow-hidden rounded-full bg-gray-100">
              <div
                className="bar-grow h-full rounded-full"
                style={{
                  width: `${Math.max(3, (it.value / max) * 100)}%`,
                  background: BAR_COLORS[i % BAR_COLORS.length],
                  animationDelay: `${i * 0.05}s`,
                }}
              />
            </div>
            <span className="w-12 text-right font-bold">{it.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}