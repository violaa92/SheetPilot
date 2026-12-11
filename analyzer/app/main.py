import hmac
import os
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from app.parser.cells import read_cells
from app.parser.formulas import AnalyzeError, analyze_workbook
from app.parser.safe import run_on_bytes

app = FastAPI(title="SheetPilot Analyzer")

# Local development: analyzer is folder ki files parh sakta hai (read-only mount)
UPLOAD_ROOT = os.path.realpath(os.environ.get("UPLOAD_ROOT", "/data/uploads"))

# Live par: sirf wohi API analyzer ko bula sake jiske paas ye token ho
ANALYZER_TOKEN = os.environ.get("ANALYZER_TOKEN", "")


def check_token(token: Optional[str]):
    if ANALYZER_TOKEN and not hmac.compare_digest(token or "", ANALYZER_TOKEN):
        raise HTTPException(status_code=401, detail="Unauthorized")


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
    if not abs_path.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Only .xlsx files are supported")
    if not os.path.isfile(abs_path):
        raise HTTPException(status_code=404, detail="File not found")
    return abs_path


@app.get("/health")
def health():
    return {"status": "ok", "service": "analyzer"}


# ---------- Live ke liye: file ke bytes seedha body mein aate hain ----------
@app.post("/analyze-bytes")
async def analyze_bytes(request: Request, x_analyzer_token: Optional[str] = Header(default=None)):
    check_token(x_analyzer_token)
    body = await request.body()
    try:
        return await run_in_threadpool(run_on_bytes, body, analyze_workbook)
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.post("/cells-bytes")
async def cells_bytes(
    request: Request,
    sheet: Optional[str] = None,
    row: int = 1,
    rows: int = 40,
    col: int = 1,
    cols: int = 14,
    x_analyzer_token: Optional[str] = Header(default=None),
):
    check_token(x_analyzer_token)
    body = await request.body()
    try:
        return await run_in_threadpool(run_on_bytes, body, lambda p: read_cells(p, sheet, row, rows, col, cols))
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


# ---------- Local development: file ka rasta (shared folder) ----------
@app.post("/analyze")
def analyze(req: AnalyzeRequest, x_analyzer_token: Optional[str] = Header(default=None)):
    check_token(x_analyzer_token)
    path = resolve_path(req.filePath)
    try:
        return analyze_workbook(path)
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.post("/cells")
def cells(req: CellsRequest, x_analyzer_token: Optional[str] = Header(default=None)):
    check_token(x_analyzer_token)
    path = resolve_path(req.filePath)
    try:
        return read_cells(path, req.sheet, req.row, req.rows, req.col, req.cols)
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
