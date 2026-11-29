import { BAR_COLORS } from './BarCard';

// Har function ka apna pakka rang (naam se)
export function fnColor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return BAR_COLORS[h % BAR_COLORS.length];
}

export default function FunctionChip({ name }) {
  return (
    <span className="rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: fnColor(name) }}>
      {name}
    </span>
  );
}