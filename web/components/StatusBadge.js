const STYLES = {
  ok: 'bg-emerald-100 text-emerald-700',
  due_soon: 'bg-amber-100 text-amber-700',
  overdue: 'bg-red-100 text-red-700',
  stale: 'bg-sky-100 text-sky-700',
};
const LABELS = { ok: 'OK', due_soon: 'Due soon', overdue: 'Overdue', stale: 'Stale' };

export default function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[status] || STYLES.ok}`}>
      {LABELS[status] || status}
    </span>
  );
}