"""Sheet ka ek hissa (rows/columns ki window) parhta hai: value, formula aur uska matlab.
Viewer isi se grid banata hai. File kabhi badli nahi jati, sirf parhi jati hai."""
import datetime
import math
import os

from openpyxl import load_workbook
from openpyxl.worksheet.formula import ArrayFormula

from app.parser.formulas import AnalyzeError, explain, parse_formula

MAX_BYTES = 25 * 1024 * 1024
MAX_ROWS = 100
MAX_COLS = 40


def _jsonable(v):
    if v is None or isinstance(v, (bool, int, str)):
        return v
    if isinstance(v, float):
        return v if math.isfinite(v) else str(v)
    if isinstance(v, (datetime.datetime, datetime.date, datetime.time)):
        return v.isoformat()
    return str(v)


def _formula_text(cell):
    value = getattr(cell, "value", None)
    if isinstance(value, ArrayFormula):
        return value.text
    if getattr(cell, "data_type", None) == "f" and isinstance(value, str) and value.startswith("="):
        return value
    return None


def _build_cell(sheet, formula_cell, value_cell, row, col):
    """None = khali cell. Warna {v} (value) ya {f, v, fn, e, r} (formula)."""
    if formula_cell is None:
        return None

    text = _formula_text(formula_cell)
    if text:
        try:
            _, funcs, refs, _ext = parse_formula(text, sheet, row, col)
        except Exception:
            funcs, refs = [], []
        return {
            "f": text,
            "v": _jsonable(getattr(value_cell, "value", None)),  # cached value (Excel ne save ki hui)
            "fn": funcs,
            "e": explain(funcs),
            "r": refs[:8],
        }

    value = getattr(formula_cell, "value", None)
    if value is None:
        return None
    return {"v": _jsonable(value)}


def read_cells(path, sheet=None, row=1, rows=40, col=1, cols=14):
    if os.path.getsize(path) > MAX_BYTES:
        raise AnalyzeError("File is larger than 25 MB")

    row = max(1, row)
    col = max(1, col)
    rows = max(1, min(rows, MAX_ROWS))
    cols = max(1, min(cols, MAX_COLS))

    # Do baar load: ek mein formulas, dusre mein cached values
    try:
        wb_f = load_workbook(path, read_only=True, data_only=False, keep_vba=False)
        wb_v = load_workbook(path, read_only=True, data_only=True, keep_vba=False)
    except Exception as exc:
        raise AnalyzeError(f"Could not open workbook ({exc.__class__.__name__})") from exc

    try:
        names = list(wb_f.sheetnames)
        if not names:
            raise AnalyzeError("This workbook has no sheets")
        name = sheet or names[0]
        if name not in names:
            raise AnalyzeError(f"Sheet '{name}' was not found")

        window = dict(min_row=row, max_row=row + rows - 1, min_col=col, max_col=col + cols - 1)
        f_iter = wb_f[name].iter_rows(**window)
        v_iter = wb_v[name].iter_rows(**window)

        grid = []
        for i in range(rows):
            f_row = next(f_iter, None)
            if f_row is None:
                break
            v_row = next(v_iter, None)
            line = []
            for j in range(cols):
                fc = f_row[j] if j < len(f_row) else None
                vc = v_row[j] if v_row is not None and j < len(v_row) else None
                line.append(_build_cell(name, fc, vc, row + i, col + j))
            grid.append(line)

        ws = wb_f[name]
        return {
            "sheets": names,
            "sheet": name,
            "startRow": row,
            "startCol": col,
            "rows": len(grid),
            "cols": cols,
            "maxRow": ws.max_row,
            "maxCol": ws.max_column,
            "cells": grid,
        }
    finally:
        wb_f.close()
        wb_v.close()
