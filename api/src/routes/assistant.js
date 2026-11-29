const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');

const File = require('../models/File');
const FileVersion = require('../models/FileVersion');
const Sheet = require('../models/Sheet');
const Formula = require('../models/Formula');
const Note = require('../models/Note');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const askSchema = z.object({ question: z.string().trim().min(1).max(300) });

const SUGGESTIONS = [
  'How many formulas are in this file?',
  'Which functions are used?',
  'List the sheets',
  'Does this file depend on other workbooks?',
  'What does D2 do?',
];

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "D2:D6" ya "D7 (4 cells)" se column aur rows nikalta hai
function parseCovered(text) {
  const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?/.exec(text);
  if (!m) return null;
  return { col: m[1], from: Number(m[2]), to: Number(m[4] || m[2]) };
}

function findCell(formulas, sheets, question) {
  const m = /\b([A-Za-z]{1,3})(\d{1,7})\b/.exec(question);
  if (!m) return null;
  const col = m[1].toUpperCase();
  const row = Number(m[2]);
  const q = question.toLowerCase();
  const named = sheets.find((s) => q.includes(s.name.toLowerCase()));
  const hit = formulas.find((f) => {
    if (named && f.sheetName !== named.name) return false;
    const c = parseCovered(f.cellsCovered);
    return c && c.col === col && row >= c.from && row <= c.to;
  });
  return { col, row, hit, sheet: named?.name };
}

function answer({ file, version, sheets, formulas, functionCounts, openNotes, question }) {
  const q = question.toLowerCase();
  const s = version.summary;
  const has = (...words) => words.some((w) => q.includes(w));

  if (version.analysisStatus !== 'done') {
    return 'This file has not been analyzed yet, so I cannot answer questions about it. Wait a few seconds, or retry the analysis from the Formulas tab.';
  }

  if (/^(hi|hello|hey|salam|assalam)/.test(q)) {
    return `Hello. I can answer questions about "${file.name}" using its formula analysis. Try one of the suggestions below.`;
  }

  // Kisi cell ke baare mein (jaise "what does D2 do")
  const cell = findCell(formulas, sheets, question);
  if (cell && !has('how many', 'kitne', 'list')) {
    if (cell.hit) {
      const c = parseCovered(cell.hit.cellsCovered);
      const where = `${cell.hit.sheetName}!${cell.col}${cell.row}`;
      const lead =
        cell.row === c.from
          ? `${where} contains the formula ${cell.hit.formulaExample}.`
          : `${where} follows the same pattern as ${cell.col}${c.from}, which contains ${cell.hit.formulaExample}.`;
      const span = c.from === c.to ? '' : ` The pattern runs through ${cell.hit.cellsCovered}.`;
      return `${lead}\n${cell.hit.explanation}${span}`;
    }
    return `I did not find a formula at ${cell.col}${cell.row}${cell.sheet ? ` on ${cell.sheet}` : ''}. It may hold a typed value. Open it in the Workbook tab to check.`;
  }

  // Kisi function ke baare mein (jaise "where is VLOOKUP used")
  const fn = functionCounts.find((f) => new RegExp(`\\b${f.name.toLowerCase()}\\b`).test(q));
  if (fn) {
    const where = formulas.filter((f) => f.functionsUsed.includes(fn.name));
    const lines = where.map((f) => `- ${f.sheetName}!${f.cellsCovered}: ${f.formulaExample}`);
    return `${fn.name} is used in ${plural(fn.count, 'cell')}:\n${lines.join('\n')}`;
  }

  if (has('how many', 'kitne', 'kitni', 'count', 'total') && has('formula')) {
    return s.formulaCount === 0
      ? 'There are no formulas in this file. Every cell holds a typed value.'
      : `This file has ${plural(s.formulaCount, 'formula')} in ${plural(s.formulaGroupCount, 'pattern')} across ${plural(s.sheetCount, 'sheet')}.`;
  }

  if (has('function')) {
    if (!functionCounts.length) return 'No functions are used. The formulas only use cell references and operators.';
    return 'Functions used:\n' + functionCounts.map((f) => `- ${f.name}: ${plural(f.count, 'cell')}`).join('\n');
  }

  if (has('sheet')) {
    return (
      `This file has ${plural(sheets.length, 'sheet')}:\n` +
      sheets
        .map((sh) => `- ${sh.name}${sh.hidden ? ' (hidden)' : ''}: ${plural(sh.formulaCount, 'formula')}${sh.usedRange ? `, range ${sh.usedRange}` : ', empty'}`)
        .join('\n')
    );
  }

  if (has('external', 'depend', 'link', 'other workbook', 'other file')) {
    if (!s.externalLinkCount) return 'This file does not read from any other workbook.';
    const refs = new Set();
    formulas.forEach((f) => f.references.filter((r) => r.kind === 'external').forEach((r) => refs.add(`${r.file}, sheet ${r.sheet}`)));
    return `This file reads from ${plural(s.externalLinkCount, 'other workbook')}:\n${[...refs].map((r) => `- ${r}`).join('\n')}`;
  }

  if (has('formula') && has('has', 'any', 'contain', 'is there')) {
    return s.formulaCount ? `Yes. It has ${plural(s.formulaCount, 'formula')}.` : 'No. This file has no formulas.';
  }

  if (has('owner', 'who')) return `The owner of this file is ${file.ownerId?.name || 'not set'}.`;
  if (has('status')) return `The status of this file is "${file.status.replace('_', ' ')}".`;
  if (has('due', 'deadline')) return file.nextDueAt ? `The next update is due on ${new Date(file.nextDueAt).toLocaleDateString()}.` : 'No update schedule is set for this file.';
  if (has('note', 'issue', 'review')) return openNotes ? `There ${openNotes === 1 ? 'is' : 'are'} ${plural(openNotes, 'open note')} on this file.` : 'There are no open notes on this file.';
  if (has('version')) return `The current version is v${version.versionNo}, from ${version.originalName}.`;

  return 'I can answer questions about the formulas, functions, sheets, external links, owner, status and notes of this file. I cannot calculate totals from the data yet. Try one of the suggestions below.';
}

// POST /files/:id/ask: file ke analysis se jawab (koi bahari AI nahi)
router.post('/:id/ask', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(404).json({ error: 'File not found' });
    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Ask a short question' });

    const file = await File.findOne({ _id: id, orgId: req.user.orgId }).populate('ownerId', 'name');
    const version = file?.currentVersionId
      ? await FileVersion.findOne({ _id: file.currentVersionId, orgId: req.user.orgId })
      : null;
    if (!file || !version) return res.status(404).json({ error: 'File not found' });

    const scope = { versionId: version._id, orgId: req.user.orgId };
    const [sheets, formulas, fnAgg, openNotes] = await Promise.all([
      Sheet.find(scope).sort({ index: 1 }),
      Formula.find(scope).sort({ _id: 1 }),
      Formula.aggregate([
        { $match: scope },
        { $unwind: '$functionsUsed' },
        { $group: { _id: '$functionsUsed', count: { $sum: '$cellCount' } } },
        { $sort: { count: -1 } },
      ]),
      Note.countDocuments({ fileId: file._id, orgId: req.user.orgId, resolved: false }),
    ]);

    const text = answer({
      file,
      version,
      sheets,
      formulas,
      functionCounts: fnAgg.map((f) => ({ name: f._id, count: f.count })),
      openNotes,
      question: parsed.data.question,
    });
    res.json({ answer: text, suggestions: SUGGESTIONS });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
