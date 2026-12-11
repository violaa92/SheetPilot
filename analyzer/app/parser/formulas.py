"""Quick formula scan: sheets, formulas, functions used.
Macros kabhi nahi chalte, sirf file parhi jati hai."""
import os
import re
import time
from collections import Counter

from openpyxl import load_workbook
from openpyxl.formula import Tokenizer
from openpyxl.formula.tokenizer import Token
from openpyxl.utils import column_index_from_string
from openpyxl.worksheet.formula import ArrayFormula

MAX_BYTES = 25 * 1024 * 1024
MAX_SECONDS = 20
MAX_CELLS_SCANNED = 500_000
MAX_GROUPS = 1000

# Jin functions ka matlab hum jaante hain. Baqi ke liye "not yet explained" aayega.
FUNCTION_NOTES = {
    "SUM": "adds up numbers",
    "AVERAGE": "calculates the average",
    "COUNT": "counts cells that contain numbers",
    "COUNTA": "counts cells that are not empty",
    "COUNTIF": "counts cells that meet one condition",
    "COUNTIFS": "counts cells that meet several conditions",
    "SUMIF": "adds numbers that meet one condition",
    "SUMIFS": "adds numbers that meet several conditions",
    "IF": "returns one result when a condition is true and another when it is false",
    "IFERROR": "shows a fallback value when a formula gives an error",
    "AND": "is true only when all conditions are true",
    "OR": "is true when at least one condition is true",
    "ROUND": "rounds a number to a given number of digits",
    "VLOOKUP": "looks a value up in the first column of a table and returns a value from the same row",
    "HLOOKUP": "looks a value up in the top row of a table and returns a value from the same column",
    "XLOOKUP": "finds a value in one range and returns the matching value from another range",
    "INDEX": "returns the value at a given position in a range",
    "MATCH": "finds the position of a value in a range",
    "TEXT": "formats a value as text using a given format",
    "CONCATENATE": "joins text together",
    "CONCAT": "joins text together",
}

CELL_RE = re.compile(r"(\$?)([A-Za-z]{1,3})(\$?)(\d+)")
EXT_RE = re.compile(r"^\[(\d+)\](.*)$")


class AnalyzeError(Exception):
    """Aisi galti jo user ko bataye ja sakti hai."""


def _formula_text(value):
    if isinstance(value, ArrayFormula):
        return value.text
    if isinstance(value, str) and value.startswith("="):
        return value
    return None


def _rel(match, row, col):
    col_abs, letters, row_abs, digits = match.groups()
    c = column_index_from_string(letters.upper())
    r = int(digits)
    cpart = f"C{c}" if col_abs else f"C[{c - col}]"
    rpart = f"R{r}" if row_abs else f"R[{r - row}]"
    return rpart + cpart


def parse_formula(text, sheet_title, row, col):
    """Return (relative_form, functions, references, external_ids)."""
    relative_parts = []
    functions = []
    references = []
    external_ids = set()

    for t in Tokenizer(text).items:
        if t.type == Token.FUNC and t.subtype == Token.OPEN:
            name = t.value.rstrip("(").upper()
            name = name.replace("_XLFN.", "").replace("_XLWS.", "")
            if name not in functions:
                functions.append(name)
            relative_parts.append(t.value)
        elif t.type == Token.OPERAND and t.subtype == Token.RANGE:
            sheet_part, sep, ref = t.value.rpartition("!")
            relative_parts.append(sheet_part + sep + CELL_RE.sub(lambda m: _rel(m, row, col), ref))

            if sep:
                sheet_name = sheet_part.strip("'")
                m = EXT_RE.match(sheet_name)
                if m:
                    external_ids.add(m.group(1))
                    references.append(
                        {"kind": "external", "file": f"external link {m.group(1)}", "sheet": m.group(2), "range": ref}
                    )
                else:
                    references.append({"kind": "internal", "file": None, "sheet": sheet_name, "range": ref})
            else:
                references.append({"kind": "internal", "file": None, "sheet": sheet_title, "range": ref})
        else:
            relative_parts.append(t.value)

    return "".join(relative_parts), functions, references, external_ids


def explain(functions):
    if not functions:
        return "A simple calculation using cell references and operators."
    notes = []
    for f in functions:
        if f in FUNCTION_NOTES:
            notes.append(f"{f} {FUNCTION_NOTES[f]}")
        else:
            notes.append(f"Uses function {f} (not yet explained)")
    return "; ".join(notes) + "."


def _covered(col_letter, first, last, count):
    if count == 1:
        return f"{col_letter}{first}"
    span = f"{col_letter}{first}:{col_letter}{last}"
    return span if count == last - first + 1 else f"{span} ({count} cells)"


def analyze_workbook(path):
    started = time.monotonic()
    warnings = []

    if os.path.getsize(path) > MAX_BYTES:
        raise AnalyzeError("File is larger than 25 MB")

    try:
        wb = load_workbook(path, data_only=False, keep_vba=False)
    except Exception as exc:
        raise AnalyzeError(f"Could not open workbook ({exc.__class__.__name__})") from exc

    sheets = []
    groups = {}
    function_counts = Counter()
    external_ids_all = set()
    total_formulas = 0
    scanned = 0
    stop = False

    try:
        for index, ws in enumerate(wb.worksheets):
            sheet_formulas = 0
            is_empty = ws.max_row <= 1 and ws.max_column <= 1 and ws.cell(1, 1).value is None

            if not stop:
                for row in ws.iter_rows():
                    if time.monotonic() - started > MAX_SECONDS:
                        warnings.append("Time limit reached: only part of the workbook was scanned")
                        stop = True
                        break
                    for cell in row:
                        scanned += 1
                        if scanned > MAX_CELLS_SCANNED:
                            warnings.append("Very large workbook: only the first 500,000 cells were scanned")
                            stop = True
                            break
                        if cell.data_type != "f":
                            continue
                        text = _formula_text(cell.value)
                        if not text:
                            continue

                        try:
                            rel, funcs, refs, ext = parse_formula(text, ws.title, cell.row, cell.column)
                        except Exception:
                            rel, funcs, refs, ext = text, [], [], set()
                            warnings.append(f"Could not read formula in {ws.title}!{cell.coordinate}")

                        total_formulas += 1
                        sheet_formulas += 1
                        external_ids_all |= ext
                        for f in funcs:
                            function_counts[f] += 1

                        key = (ws.title, cell.column_letter, rel)
                        g = groups.get(key)
                        if g is None:
                            if len(groups) >= MAX_GROUPS:
                                continue
                            groups[key] = {
                                "sheetName": ws.title,
                                "columnLetter": cell.column_letter,
                                "first": cell.row,
                                "last": cell.row,
                                "count": 1,
                                "formulaExample": text,
                                "functionsUsed": funcs,
                                "references": refs[:10],
                            }
                        else:
                            g["last"] = cell.row
                            g["count"] += 1
                    if stop:
                        break

            sheets.append(
                {
                    "name": ws.title,
                    "index": index,
                    "hidden": ws.sheet_state != "visible",
                    "usedRange": None if is_empty else ws.dimensions,
                    "formulaCount": sheet_formulas,
                }
            )
    finally:
        wb.close()

    if len(groups) >= MAX_GROUPS:
        warnings.append(f"Only the first {MAX_GROUPS} formula groups are listed")

    formulas = []
    for g in groups.values():
        formulas.append(
            {
                "sheetName": g["sheetName"],
                "columnLetter": g["columnLetter"],
                "cellsCovered": _covered(g["columnLetter"], g["first"], g["last"], g["count"]),
                "cellCount": g["count"],
                "formulaExample": g["formulaExample"],
                "functionsUsed": g["functionsUsed"],
                "references": g["references"],
                "explanation": explain(g["functionsUsed"]),
            }
        )
    order = {s["name"]: s["index"] for s in sheets}
    formulas.sort(key=lambda f: (order.get(f["sheetName"], 0), f["columnLetter"], f["cellsCovered"]))

    return {
        "summary": {
            "sheetCount": len(sheets),
            "formulaCount": total_formulas,
            "formulaGroupCount": len(formulas),
            "externalLinkCount": len(external_ids_all),
            "functionCounts": dict(function_counts),
        },
        "sheets": sheets,
        "formulas": formulas,
        "warnings": warnings,
    }
