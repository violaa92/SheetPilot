import WorkspaceView from '@/components/WorkspaceView';

export const instant = false;

export default async function WorkspacePage({ params }) {
  const { tab } = await params;
  return <WorkspaceView tab={tab} />;
}
