import AppShell from '@/components/AppShell';
import ComingSoon from '@/components/ComingSoon';

export default function Page() {
  return (
    <AppShell title="Files">
      <ComingSoon icon="📁" title="Files" step="Step 4: File upload and versions" />
    </AppShell>
  );
}