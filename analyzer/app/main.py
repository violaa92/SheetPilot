import os

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from app.parser.formulas import AnalyzeError, analyze_workbook

app = FastAPI(title="SheetPilot Analyzer")

# Analyzer sirf is folder ke andar ki files parh sakta hai (read-only mount)
UPLOAD_ROOT = os.path.realpath(os.environ.get("UPLOAD_ROOT", "/data/uploads"))


class AnalyzeRequest(BaseModel):
    filePath: str


@app.get("/health")
def health():
    return {"status": "ok", "service": "analyzer"}


@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    rel = req.filePath.replace("\\", "/").lstrip("/")
    abs_path = os.path.realpath(os.path.join(UPLOAD_ROOT, rel))

    # Path traversal se bachao: rasta UPLOAD_ROOT ke andar hi rahe
    if not abs_path.startswith(UPLOAD_ROOT + os.sep):
        raise HTTPException(status_code=400, detail="Invalid file path")
    if not abs_path.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Only .xlsx files are supported")
    if not os.path.isfile(abs_path):
        raise HTTPException(status_code=404, detail="File not found")

    try:
        return analyze_workbook(abs_path)
    except AnalyzeError as exc:
        raise HTTPException(status_code=422, detail=str(exc))