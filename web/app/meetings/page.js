import AppShell from '@/components/AppShell';
import ComingSoon from '@/components/ComingSoon';

export default function Page() {
  return (
    <AppShell title="Meetings">
      <ComingSoon icon="📅" title="Meetings" step="Step 12: Tasks and meetings" />
    </AppShell>
  );
}