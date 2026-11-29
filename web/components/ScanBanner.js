'use client';

import { Calculator, CircleAlert, FileText, LayoutGrid, Link2, RotateCw, ArrowRight } from 'lucide-react';
import GradCard from './GradCard';
import Hero from './Hero';
import Logo from './Logo';

// "Formula Scan Complete" banner (mockup jaisa)
export function ScanBanner({ analysis, error, canManage, onRerun, onDetails }) {
  if (error) {
    return <p className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">{error}</p>;
  }
  if (!analysis) {
    return (
      <div className="hero-mint animate-pulse p-9">
        <div className="h-4 w-48 rounded bg-white/70" />
        <div className="mt-4 h-8 w-80 rounded bg-white/70" />
        <div className="mt-4 h-4 w-96 rounded bg-white/70" />
      </div>
    );
  }

  const { version } = analysis;
  const s = version.summary;

  if (version.analysisStatus === 'pending') {
    return (
      <Hero art="/art/scan-art.png" artWidth={420}>
        <div className="flex items-center gap-4">
          <div className="spinner h-10 w-10 rounded-full border-[3px] border-[#bfe8df] border-t-[var(--aubergine)]" />
          <div>
            <h2 className="text-[26px] font-extrabold">Scanning your workbook...</h2>
            <p className="mt-1 text-[15px] text-[var(--muted)]">Reading every sheet and finding the formulas. This takes a few seconds.</p>
          </div>
        </div>
      </Hero>
    );
  }

  if (version.analysisStatus === 'failed') {
    return (
      <div className="flex gap-4 rounded-[24px] border border-red-200 bg-red-50 p-7">
        <CircleAlert className="mt-1 shrink-0 text-red-600" size={26} />
        <div>
          <h2 className="text-xl font-extrabold text-red-800">We could not scan this file</h2>
          <p className="mt-1 text-sm text-red-700">{version.analysisError || 'Unknown error'}</p>
          {canManage && (
            <button onClick={onRerun} className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--ink)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90">
              <RotateCw size={15} /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const has = s.formulaCount > 0;
  return (
    <Hero art="/art/scan-art.png" artWidth={430}>
      <div className="flex items-center gap-2.5 text-[15px] font-semibold text-[var(--ink)]">
        <Logo size={26} /> Formula Scan Complete
      </div>
      <h2 className="mt-4 flex flex-wrap items-center gap-3 text-[30px] font-extrabold leading-tight md:text-[34px]">
        {has ? `This file has ${s.formulaCount} formula${s.formulaCount === 1 ? '' : 's'}` : 'No formulas found in this file'}
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ink)] text-white shadow">
          <Calculator size={22} />
        </span>
      </h2>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[var(--ink)]/85">
        {has
          ? `They are grouped into ${s.formulaGroupCount} pattern${s.formulaGroupCount === 1 ? '' : 's'} across ${s.sheetCount} sheet${s.sheetCount === 1 ? '' : 's'}.` +
            (s.externalLinkCount > 0
              ? ` It also pulls data from ${s.externalLinkCount} other workbook${s.externalLinkCount === 1 ? '' : 's'}, so it depends on other files.`
              : ' It does not depend on any other workbook.')
          : `Every cell holds a typed value, so nothing is calculated inside this file (${s.sheetCount} sheet${s.sheetCount === 1 ? '' : 's'} checked).`}
      </p>
      {onDetails && (
        <button
          onClick={onDetails}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[15px] font-semibold text-[var(--ink)] shadow-md hover:shadow-lg md:absolute md:right-9 md:top-8 md:mt-0"
        >
          View Details <ArrowRight size={17} />
        </button>
      )}
    </Hero>
  );
}

// Neeche ke 4 rangeen cards: sheets, formulas, patterns, external links
export function StatCards({ summary }) {
  const s = summary || {};
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <GradCard tone="teal" icon={FileText} value={s.sheetCount ?? '…'} label="Sheets" sub="Including hidden ones" href={null} delay={0} />
      <GradCard tone="purple" icon={Calculator} value={s.formulaCount ?? '…'} label="Formulas" sub="Cells that calculate" delay={0.05} />
      <GradCard tone="blue" icon={LayoutGrid} value={s.formulaGroupCount ?? '…'} label="Formula patterns" sub="Same formula, many cells" delay={0.1} />
      <GradCard tone="orange" icon={Link2} value={s.externalLinkCount ?? '…'} label="External links" sub="Other workbooks used" delay={0.15} />
    </div>
  );
}
