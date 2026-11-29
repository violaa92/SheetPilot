import Logo from './Logo';

// Login/register ka common layout: recreated SheetPilot auth experience
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[52%_48%]">
      {/* Left: animated panel (sirf bade screen par) */}
      <div className="side-bg relative hidden flex-col justify-between overflow-hidden px-12 py-10 text-white lg:flex">
        <div className="orb -left-10 top-10 h-72 w-72 bg-white" />
        <div className="orb bottom-0 right-0 h-80 w-80 bg-[var(--blue)]" style={{ animationDelay: '-4s' }} />

        <div className="relative z-10 flex items-center gap-3 text-2xl font-extrabold">
          <Logo size={46} />
          SheetPilot
        </div>

        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="scene">
            <div className="stack">
              <div className="sheet s1" />
              <div className="sheet s2" />
              <div className="sheet s3" />
            </div>
          </div>
          <div className="max-w-md text-center">
            <h2 className="text-3xl font-extrabold">Control tower for your Excel files</h2>
            <p className="mt-3 leading-relaxed text-white/80">
              See what is inside every workbook, understand formulas in plain English, and never miss an update.
            </p>
          </div>
        </div>

        <div className="relative z-10 text-sm text-white/70">Track · Explain · Compare</div>
      </div>

      {/* Right: form */}
      <div className="app-bg flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="mb-6 flex items-center gap-3 text-3xl font-extrabold text-[var(--aubergine)] lg:hidden">
          <Logo size={42} />
          SheetPilot
        </div>
        <div className="fade-up w-full max-w-[470px] rounded-[24px] border border-[var(--hair)] bg-white p-7 shadow-[0_16px_44px_rgba(15,91,99,0.12)] sm:p-9">
          <div className="mb-6 text-center">
            <h1 className="text-[28px] font-extrabold text-[var(--ink)]">{title}</h1>
            <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Field({ label, type = 'text', value, onChange, autoComplete, placeholder }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <input
        type={type}
        required
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none transition focus:border-[var(--aubergine)] focus:ring-2 focus:ring-[var(--blue)]"
      />
    </label>
  );
}