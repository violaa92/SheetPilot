export default function ComingSoon({ icon, title, step }) {
  return (
    <div className="tilt-wrap">
      <div className="tilt panel mx-auto max-w-xl p-10 text-center">
        <div className="g-teal mx-auto flex h-20 w-20 items-center justify-center rounded-2xl text-4xl text-white shadow-lg">
          {icon}
        </div>
        <h2 className="mt-5 text-[22px] font-extrabold">{title}</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">This workspace is ready for the next feature.</p>
        <span className="mt-5 inline-flex rounded-full border border-[var(--hair)] bg-[#f3faf8] px-4 py-2 text-xs font-bold text-[var(--aubergine-dark)]">
          {step}
        </span>
      </div>
    </div>
  );
}