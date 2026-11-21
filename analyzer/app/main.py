from fastapi import FastAPI

app = FastAPI(title="SheetPilot Analyzer")


@app.get("/health")
def health():
    return {"status": "ok", "service": "analyzer"}