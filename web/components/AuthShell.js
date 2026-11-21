// Login/register ka common layout: left 3D scene, right form card
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2">
      {/* Left: animated panel (sirf bade screen par) */}
      <div className="hero-bg relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <div className="orb -left-10 top-10 h-72 w-72 bg-white" />
        <div className="orb bottom-0 right-0 h-80 w-80 bg-[var(--blue)]" style={{ animationDelay: '-4s' }} />

        <div className="relative z-10 text-2xl font-extrabold">📊 SheetPilot</div>

        <div className="relative z-10 flex flex-col items-center gap-12">
          <div className="scene">
            <div className="stack">
              <div className="sheet s1" />
              <div className="sheet s2" />
              <div className="sheet s3" />
            </div>
          </div>
          <div className="max-w-md text-center">
            <h2 className="text-3xl font-bold">Control tower for your Excel files</h2>
            <p className="mt-3 text-white/80">
              See what is inside every workbook, understand formulas in plain English, and never miss an update.
            </p>
          </div>
        </div>

        <div className="relative z-10 text-sm text-white/70">Track · Explain · Compare</div>
      </div>

      {/* Right: form */}
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-10">
        <div className="mb-6 text-3xl font-extrabold text-[var(--aubergine)] lg:hidden">📊 SheetPilot</div>
        <div className="fade-up w-full max-w-md rounded-2xl border border-black/5 bg-white p-8 shadow-xl">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold">{title}</h1>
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