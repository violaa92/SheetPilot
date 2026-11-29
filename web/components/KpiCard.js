// Reference jaisa solid rangeen KPI card
export default function KpiCard({ value, label, sub, color, icon, delay = 0 }) {
  return (
    <div className="tilt-wrap fade-up" style={{ animationDelay: `${delay}s` }}>
      <div className="tilt relative overflow-hidden rounded-2xl p-5 text-white shadow-md" style={{ background: color }}>
        <div className="pointer-events-none absolute -right-3 -top-3 select-none text-7xl opacity-[0.16]">{icon}</div>
        <div className="text-4xl font-extrabold leading-none">{value}</div>
        <div className="mt-2 font-semibold">{label}</div>
        <div className="mt-1 text-xs text-white/85">{sub}</div>
      </div>
    </div>
  );
}