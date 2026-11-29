const STYLES = {
  ok: { cls: 'pill-green', label: 'OK' },
  due_soon: { cls: 'pill-orange', label: 'Due soon' },
  overdue: { cls: 'pill-red', label: 'Overdue' },
  stale: { cls: 'pill-blue', label: 'Stale' },
};

export default function StatusBadge({ status }) {
  const s = STYLES[status] || STYLES.ok;
  return <span className={`pill ${s.cls}`}>{s.label}</span>;
}
