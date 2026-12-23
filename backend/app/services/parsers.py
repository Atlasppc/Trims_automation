import csv
import io
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Literal

import openpyxl
import pypdf
from docx import Document

Role = Literal["factory_plan", "meeting", "trims"]

_Tables = list[list[list[str]]]
_Parsed = tuple[str, _Tables, dict[str, str]]


class UnsupportedFileError(ValueError):
    pass


class ParseError(ValueError):
    pass


@dataclass
class ParsedDocument:
    role: Role
    filename: str
    text: str
    tables: _Tables
    metadata: dict[str, str]
    parsed_at: str


def _parse_csv(data: bytes) -> _Parsed:
    rows = list(csv.reader(io.StringIO(data.decode("utf-8", errors="replace"))))
    text = "\n".join(",".join(row) for row in rows)
    return text, [rows], {}


def _parse_xlsx(data: bytes) -> _Parsed:
    workbook = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    tables: _Tables = []
    try:
        for sheet in workbook.worksheets:
            tables.append(
                [
                    ["" if value is None else str(value) for value in row]
                    for row in sheet.iter_rows(values_only=True)
                ]
            )
    finally:
        workbook.close()
    text = "\n".join("\t".join(row) for table in tables for row in table)
    return text, tables, {"sheets": str(len(tables))}


def _parse_docx(data: bytes) -> _Parsed:
    document = Document(io.BytesIO(data))
    tables: _Tables = [
        [[cell.text for cell in row.cells] for row in table.rows]
        for table in document.tables
    ]
    lines = [paragraph.text for paragraph in document.paragraphs]
    lines += ["\t".join(row) for table in tables for row in table]
    return "\n".join(lines), tables, {}


def _parse_pdf(data: bytes) -> _Parsed:
    reader = pypdf.PdfReader(io.BytesIO(data))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n".join(pages), [], {"pages": str(len(reader.pages))}


_PARSERS: dict[str, Callable[[bytes], _Parsed]] = {
    ".csv": _parse_csv,
    ".xlsx": _parse_xlsx,
    ".docx": _parse_docx,
    ".pdf": _parse_pdf,
}

SUPPORTED_EXTENSIONS: set[str] = set(_PARSERS)


def parse_document(role: Role, filename: str, data: bytes) -> ParsedDocument:
    suffix = Path(filename).suffix.lower()
    parser = _PARSERS.get(suffix)
    if parser is None:
        raise UnsupportedFileError(f"{filename}: unsupported extension {suffix or '(none)'}")
    try:
        text, tables, metadata = parser(data)
    except Exception as exc:
        raise ParseError(f"{filename}: {exc}") from exc
    return ParsedDocument(
        role=role,
        filename=filename,
        text=text,
        tables=tables,
        metadata=metadata,
        parsed_at=datetime.now(timezone.utc).isoformat(),
    )
