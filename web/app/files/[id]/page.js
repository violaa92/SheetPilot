import { Suspense } from 'react';
import FileDetailView from '@/components/FileDetailView';

export const instant = false;

export default async function FileDetailPage({ params }) {
  const { id } = await params;
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-[var(--muted)]">Loading...</div>}>
      <FileDetailView id={id} />
    </Suspense>
  );
}
