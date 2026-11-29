import { Sigma } from 'lucide-react';

// File ki formulas wali pill: Analyzing / Failed / N formulas / No formulas
export default function FormulaPill({ status, count }) {
  if (!status || status === 'pending') {
    return (
      <span className="pill pill-orange">
        <span className="spinner h-3 w-3 rounded-full border-2 border-amber-300 border-t-amber-600" /> Analyzing
      </span>
    );
  }
  if (status === 'failed') return <span className="pill pill-red">Failed</span>;
  return count > 0 ? (
    <span className="pill pill-purple">
      <Sigma size={13} strokeWidth={2.2} /> {count} formula{count === 1 ? '' : 's'}
    </span>
  ) : (
    <span className="pill pill-gray">No formulas</span>
  );
}
