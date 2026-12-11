'use client';

import { useParams } from 'next/navigation';
import WorkspaceView from '@/components/WorkspaceView';

export default function WorkspacePage() {
  const { tab } = useParams();
  return <WorkspaceView tab={tab} />;
}
