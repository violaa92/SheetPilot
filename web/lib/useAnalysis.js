'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

// Ek file ka formula analysis laata hai. Analysis chal rahi ho to khud dobara poochta hai.
export default function useAnalysis(fileId, refreshKey = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const timer = useRef(null);
  const tries = useRef(0);

  const load = useCallback(async () => {
    if (!fileId) return;
    try {
      const d = await api(`/files/${fileId}/analysis`);
      setData(d);
      setError('');
      if (d.version.analysisStatus === 'pending' && tries.current++ < 60) {
        timer.current = setTimeout(load, 2000);
      }
    } catch (err) {
      setError(err.message);
    }
  }, [fileId]);

  useEffect(() => {
    setData(null);
    tries.current = 0;
    load();
    return () => clearTimeout(timer.current);
  }, [load, refreshKey]);

  const rerun = useCallback(async () => {
    try {
      await api(`/files/${fileId}/analyze`, { method: 'POST' });
      clearTimeout(timer.current);
      tries.current = 0;
      load();
    } catch (err) {
      setError(err.message);
    }
  }, [fileId, load]);

  return { data, error, reload: load, rerun };
}
