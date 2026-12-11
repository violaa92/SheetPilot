"""Bahar se aayi file ko surakshit tareeqe se kholne ke helpers."""
import os
import tempfile
import zipfile

from app.parser.formulas import AnalyzeError

MAX_BYTES = 25 * 1024 * 1024
MAX_UNCOMPRESSED = 300 * 1024 * 1024  # zip bomb se bachao
MAX_ENTRIES = 5000


def validate_xlsx_bytes(body: bytes):
    if len(body) > MAX_BYTES:
        raise AnalyzeError("File is larger than 25 MB")
    if body[:4] != b"PK\x03\x04":
        raise AnalyzeError("File is not a valid .xlsx file")


def check_zip(path: str):
    try:
        with zipfile.ZipFile(path) as z:
            infos = z.infolist()
            if len(infos) > MAX_ENTRIES:
                raise AnalyzeError("Workbook has too many parts")
            if sum(i.file_size for i in infos) > MAX_UNCOMPRESSED:
                raise AnalyzeError("Workbook is too large when unpacked")
    except zipfile.BadZipFile as exc:
        raise AnalyzeError("File is not a valid .xlsx file") from exc


def run_on_bytes(body: bytes, fn):
    """Bytes ko temp file mein rakh kar fn(path) chalata hai, phir file hata deta hai."""
    validate_xlsx_bytes(body)
    fd, path = tempfile.mkstemp(suffix=".xlsx")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(body)
        check_zip(path)
        return fn(path)
    finally:
        try:
            os.remove(path)
        except OSError:
            pass
