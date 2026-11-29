// SheetPilot ka logo: rangeen bars (mockup jaisa)
export default function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="lg-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5aa8ff" /><stop offset="1" stopColor="#2a6fe0" /></linearGradient>
        <linearGradient id="lg-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#52e39a" /><stop offset="1" stopColor="#12b27a" /></linearGradient>
        <linearGradient id="lg-t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5eead4" /><stop offset="1" stopColor="#0f9d93" /></linearGradient>
        <linearGradient id="lg-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd166" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
      </defs>
      <rect x="3" y="26" width="9" height="18" rx="3" fill="url(#lg-b)" />
      <rect x="14" y="16" width="9" height="28" rx="3" fill="url(#lg-g)" />
      <rect x="25" y="4" width="9" height="40" rx="3" fill="url(#lg-t)" />
      <rect x="36" y="20" width="9" height="24" rx="3" fill="url(#lg-o)" />
    </svg>
  );
}
