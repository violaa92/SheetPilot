'use client';

import { useMemo, useState } from 'react';

const W = 640;
const H = 230;
const M = { l: 34, r: 14, t: 16, b: 30 };

// Catmull-Rom se halka curve (Bezier)
function smooth(pts, top, bottom) {
  if (pts.length < 2) return '';
  const clamp = (y) => Math.min(bottom, Math.max(top, y));
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = clamp(p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = clamp(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const fmtDay = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function AreaChart({ data, unit = 'upload' }) {
  const [hover, setHover] = useState(null);

  const geo = useMemo(() => {
    const max = Math.max(4, ...data.map((d) => d.count));
    const step = Math.ceil(max / 4);
    const yMax = step * 4;
    const innerW = W - M.l - M.r;
    const innerH = H - M.t - M.b;
    const pts = data.map((d, i) => ({
      x: M.l + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
      y: M.t + innerH - (d.count / yMax) * innerH,
    }));
    const line = smooth(pts, M.t, M.t + innerH);
    const area = pts.length ? `${line} L ${pts[pts.length - 1].x} ${M.t + innerH} L ${pts[0].x} ${M.t + innerH} Z` : '';
    const ticks = [0, 1, 2, 3, 4].map((i) => ({ v: i * step, y: M.t + innerH - (i / 4) * innerH }));
    const every = Math.max(1, Math.floor((data.length - 1) / 4));
    const labels = data.map((d, i) => ({ i, text: fmtDay(d.date) })).filter((l) => l.i % every === 0 || l.i === data.length - 1);
    return { pts, line, area, ticks, labels, innerH };
  }, [data]);

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    let bestD = Infinity;
    geo.pts.forEach((p, i) => {
      const dd = Math.abs(p.x - x);
      if (dd < bestD) {
        bestD = dd;
        best = i;
      }
    });
    setHover(best);
  }

  const showAll = data.length <= 31;
  const hp = hover !== null ? geo.pts[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="Activity chart">
        <defs>
          <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#14b3a6" stopOpacity="0.38" />
            <stop offset="1" stopColor="#14b3a6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {geo.ticks.map((t) => (
          <g key={t.v}>
            <line x1={M.l} x2={W - M.r} y1={t.y} y2={t.y} stroke="#e3efed" strokeWidth="1" />
            <text x={M.l - 8} y={t.y + 4} textAnchor="end" fontSize="11" fill="#7a9499">
              {t.v}
            </text>
          </g>
        ))}
        {geo.labels.map((l) => (
          <text key={l.i} x={geo.pts[l.i].x} y={H - 8} textAnchor="middle" fontSize="11" fill="#7a9499">
            {l.text}
          </text>
        ))}
        <path d={geo.area} fill="url(#area-fill)" />
        <path d={geo.line} fill="none" stroke="#0f9d93" strokeWidth="2.4" strokeLinecap="round" />
        {showAll &&
          geo.pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="3.4" fill="#fff" stroke="#0f9d93" strokeWidth="2" />
          ))}
        {hp && (
          <>
            <line x1={hp.x} x2={hp.x} y1={M.t} y2={M.t + geo.innerH} stroke="#0f9d93" strokeOpacity="0.25" strokeDasharray="3 3" />
            <circle cx={hp.x} cy={hp.y} r="5" fill="#0f9d93" stroke="#fff" strokeWidth="2" />
          </>
        )}
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg border border-[var(--hair)] bg-white px-3 py-1.5 text-center text-xs shadow-lg"
          style={{ left: `${(hp.x / W) * 100}%`, top: `${(hp.y / H) * 100 - 3}%` }}
        >
          <div className="font-bold text-[var(--ink)]">
            {data[hover].count} {unit}
            {data[hover].count === 1 ? '' : 's'}
          </div>
          <div className="text-[var(--muted)]">{fmtDay(data[hover].date)}</div>
        </div>
      )}
    </div>
  );
}
