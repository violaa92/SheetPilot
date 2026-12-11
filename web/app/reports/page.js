import { ClipboardList } from 'lucide-react';
import AppShell from '@/components/AppShell';
import ComingSoon from '@/components/ComingSoon';

export default function Page() {
  return (
    <AppShell title="Reports">
      <ComingSoon icon={<ClipboardList size={36} />} title="Reports" step="Coming soon" />
    </AppShell>
  );
}
