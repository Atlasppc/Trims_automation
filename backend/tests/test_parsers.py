import io
import openpyxl
import pypdf
import pytest
from docx import Document
from app.services.parsers import parse_document, ParseError, UnsupportedFileError

CSV_BYTES = b"model,trim,color\nX1,base,red\nX1,sport,blue\n"

def _pdf_bytes() -> bytes:
    writer = pypdf.PdfWriter()
    writer.add_blank_page(width=612, height=792)
    buf = io.BytesIO(); writer.write(buf); return buf.getvalue()

MINIMAL_PDF = _pdf_bytes()

def _xlsx_bytes() -> bytes:
    wb = openpyxl.Workbook(); ws = wb.active
    ws.append(["line", "qty"]); ws.append(["A", 10])
    buf = io.BytesIO(); wb.save(buf); return buf.getvalue()

def _docx_bytes() -> bytes:
    doc = Document(); doc.add_paragraph("Meeting notes"); doc.add_paragraph("Action: ship trims")
    buf = io.BytesIO(); doc.save(buf); return buf.getvalue()

def test_parse_csv_returns_table():
    doc = parse_document("trims", "trims.csv", CSV_BYTES)
    assert doc.tables[0][0] == ["model", "trim", "color"]
    assert "X1" in doc.text

def test_parse_xlsx_returns_table():
    doc = parse_document("factory_plan", "plan.xlsx", _xlsx_bytes())
    assert doc.tables[0] == [["line", "qty"], ["A", "10"]]

def test_parse_docx_returns_text():
    doc = parse_document("meeting", "meeting.docx", _docx_bytes())
    assert "Meeting notes" in doc.text

def test_parse_pdf_returns_document():
    doc = parse_document("meeting", "meeting.pdf", MINIMAL_PDF)
    assert doc.filename == "meeting.pdf"

def test_empty_csv_parses_to_empty_table():
    doc = parse_document("trims", "empty.csv", b"")
    assert doc.tables == [[]]

def test_unsupported_extension_raises():
    with pytest.raises(UnsupportedFileError):
        parse_document("trims", "trims.txt", b"hello")

def test_lying_extension_raises_parse_error():
    with pytest.raises(ParseError):
        parse_document("meeting", "meeting.pdf", b"not a pdf")
