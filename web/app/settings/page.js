import AppShell from '@/components/AppShell';
import ComingSoon from '@/components/ComingSoon';

export default function Page() {
  return (
    <AppShell title="Settings">
      <ComingSoon icon="⚙️" title="Settings" step="Step 9: Reminders and email settings" />
    </AppShell>
  );
}