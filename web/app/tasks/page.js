import AppShell from '@/components/AppShell';
import ComingSoon from '@/components/ComingSoon';

export default function Page() {
  return (
    <AppShell title="Tasks">
      <ComingSoon icon="✅" title="Tasks" step="Step 12: Tasks and meetings" />
    </AppShell>
  );
}