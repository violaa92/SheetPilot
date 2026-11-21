export default function ComingSoon({ icon, title, step }) {
  return (
    <div className="tilt-wrap">
      <div className="tilt mx-auto max-w-xl rounded-2xl border border-black/5 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--bg)] text-4xl">
          {icon}
        </div>
        <h2 className="mt-5 text-xl font-bold">{title}</h2>
        <p className="mt-2 text-sm text-gray-500">Ye hissa abhi banna baqi hai.</p>
        <span className="mt-4 inline-block rounded-full bg-[var(--aubergine)] px-4 py-1.5 text-xs font-semibold text-white">
          {step}
        </span>
      </div>
    </div>
  );
}