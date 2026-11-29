import os
from typing import Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from app.parser.cells import read_cells
from app.parser.formulas import AnalyzeError, analyze_workbook

app = FastAPI(title="SheetPilot Analyzer")

# Analyzer sirf is folder ke andar ki files parh sakta hai (read-only mount)
UPLOAD_ROOT = os.path.realpath(os.environ.get("UPLOAD_ROOT", "/data/uploads"))


class AnalyzeRequest(BaseModel):
    filePath: str


class CellsRequest(BaseModel):
    filePath: str
    sheet: Optional[str] = None
    row: int = 1
    rows: int = 40
    col: int = 1
    cols: int = 14


def resolve_path(file_path: str) -> str:
    rel = file_path.replace("\\", "/").lstrip("/")
    abs_path = os.path.realpath(os.path.join(UPLOAD_ROOT, rel))

    # Path traversal se bachao: rasta UPLOAD_ROOT ke andar hi rahe
    if not abs_path.startswith(UPLOAD_ROOT + os.sep):
        raise HTTPException(status_code=400, detail="Invalid file path")
    if not abs_path.lower().endswith((".xlsx", ".xlsm", ".xls", ".csv")):
        raise HTTPException(status_code=400, detail="Only .xlsx, .xlsm, .xls, and .csv files are supported")
    if not os.path.isfile(abs_path):
        raise HTTPException(status_code=404, detail="File not found")
    return abs_path


@app.get("/health")
def health():
    return {"status": "ok", "service": "analyzer"}


@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    path = resolve_path(req.filePath)
    try:
        return analyze_workbook(path)
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.post("/cells")
def cells(req: CellsRequest):
    path = resolve_path(req.filePath)
    try:
        return read_cells(path, req.sheet, req.row, req.rows, req.col, req.cols)
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
