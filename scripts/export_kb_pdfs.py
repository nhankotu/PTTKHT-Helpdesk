"""Export the two reviewed KB snapshots. Requires pypdfium2, Pillow, ReportLab and the Arial font family."""
import pypdfium2 as pdfium
import json
import re
import os
import hashlib
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph, Table, TableStyle

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "frontend/public/kb"
OUTPUT.mkdir(parents=True, exist_ok=True)
FONT = Path(os.getenv("KB_FONT_DIR", "C:/Windows/Fonts"))
for name, filename in [("Regular", "arial.ttf"), ("Bold", "arialbd.ttf")]:
    pdfmetrics.registerFont(TTFont(name, str(FONT / filename)))
W, H = A4
L = 39
WIDTH = W - L * 2
NAVY, RUBY, GREY = "#132940", "#bf1642", "#50647a"
pages = {
    "CPS-DOI-TRA": [
        ("Hủy giao dịch và thời gian đổi trả", [0, 1, 2]),
        ("Hướng dẫn và điều kiện đổi trả", [3, 4]),
        ("Bảo hành và xử lý khiếu nại", [5, 6]),
    ],
    "CPS-GIAO-HANG": [
        ("Tra cứu đơn hàng và thanh toán", [0, 1, 2]),
        ("Trả góp và xuất hóa đơn VAT", [3, 4]),
        ("Phí vận chuyển và phạm vi giao hàng", [5, 6]),
        ("Hình thức và dịch vụ giao hàng", [7]),
        ("Nhận hàng, đổi mới và trả trước", [8, 9, 10]),
    ],
}


def paragraph(text, size, bold=False, color=NAVY):
    text = escape(text.strip())
    text = re.sub(r"\[([^\]]+)\]\((https?://[^\s)]+)\)", lambda m:
                  f'<link href="{m[2]}" color="#155bb0"><u>{m[1].strip()}</u></link>', text)
    return Paragraph(text, ParagraphStyle("kb", fontName="Bold" if bold else "Regular",
                     fontSize=size, leading=size * 1.36, textColor=colors.HexColor(color)))


def grid(lines, scale):
    rows = [line.strip("|").split("|") for line in lines if not line.startswith("| ---")]
    cols = len(rows[0])
    widths = {7: [.21, .13, .13, .14, .13, .13, .13], 3: [.16, .46, .38], 2: [.54, .46]}[cols]
    cells = [[paragraph(value, (8.1 if cols == 7 else 9.4) * scale, not i or not j,
                        "#ffffff" if not i else NAVY) for j, value in enumerate(row)]
             for i, row in enumerate(rows)]
    table = Table(cells, colWidths=[w * WIDTH for w in widths])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(NAVY)),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#edf3fa"), colors.white]),
        ("GRID", (0, 0), (-1, -1), .4, colors.HexColor("#ccdae6")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5 * scale),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5 * scale),
    ]))
    return table


def layout(blocks, indices, scale):
    y = H - 111
    items = []
    for idx in indices:
        heading, *lines = blocks[idx].splitlines()
        heading = heading.split(" > ")[-1].strip().rstrip(":")
        if heading.isupper():
            heading = heading.capitalize().replace("giaohàng", "giao hàng")
        items.append((idx, y))
        elements = [(paragraph(heading, 13.1 * scale, True, RUBY), 9)]
        while lines:
            line = lines.pop(0).strip()
            if line.startswith("Nguồn:") or not line:
                continue
            if line.startswith("|"):
                rows = [line]
                while lines and lines[0].startswith("|"):
                    rows.append(lines.pop(0))
                elements.append((grid(rows, scale), 10))
            else:
                line = re.sub(r"^[-*+] ", "• ", line.removeprefix(">> "))
                elements.append((paragraph(line, 11.4 * scale, line.startswith(("BƯỚC ", "2.3."))), 7))
        for element, gap in elements:
            _, height = element.wrap(WIDTH, H)
            y -= height
            items.append((element, y))
            y -= gap * scale
        y -= 10 * scale
    return items, y


def export(doc, groups):
    code = doc["articleCode"]
    blocks = re.split(r"\n\s*\n", doc["content"].strip())
    assert [index for _, group in groups for index in group] == list(range(len(blocks)))
    pdf = Canvas(str(OUTPUT / (code + ".pdf")), pagesize=A4, invariant=True)
    pdf.setAuthor("CellphoneHUST")
    pdf.setTitle(doc["title"] + " | Bản tra cứu nội bộ")
    positions = []
    for page, (label, indices) in enumerate(groups, 1):
        for percent in range(105, 69, -1):
            items, bottom = layout(blocks, indices, percent / 100)
            if bottom >= 58:
                break
        assert bottom >= 58, (code, page, bottom)
        print(code, page, percent, round(bottom))
        pdf.setFillColor(colors.HexColor(RUBY))
        pdf.rect(0, H-5, W, 5, stroke=0, fill=1)
        pdf.setFont("Bold", 10)
        pdf.drawString(L, H-39, "CellphoneHUST   /   TÀI LIỆU SỬ DỤNG")
        pdf.setFillColor(colors.HexColor(GREY))
        pdf.drawRightString(W-L, H-39, code)
        pdf.setFillColor(colors.HexColor(NAVY))
        pdf.setFont("Bold", 22)
        pdf.drawString(L, H-78, label)
        for item, y in items:
            if isinstance(item, int):
                top = round(100 * (H-y-5)/H, 3)
                if positions and positions[-1]["page"] == page:
                    positions[-1]["end"] = top
                positions.append({"page": page, "top": top, "end": round(100 * (H-bottom)/H, 3)})
                pdf.bookmarkPage(f"chunk-{item}", fit="FitH", top=y+8)
                pdf.addOutlineEntry(blocks[item].splitlines()[0].split(" > ")[-1], f"chunk-{item}")
            else:
                item.drawOn(pdf, L, y)
        pdf.setStrokeColor(colors.HexColor("#cbd7e4"))
        pdf.line(L, 58, W-L, 58)
        pdf.setFillColor(colors.HexColor(GREY))
        pdf.setFont("Regular", 8.5)
        pdf.drawString(L, 40, "Bản tra cứu nội bộ biên soạn từ tài liệu CellphoneS thu thập ngày 24/11/2026.")
        pdf.drawString(L, 26, "Phạm vi theo kho tri thức đã duyệt, không bao gồm các mục hoàn tiền chưa thống nhất.")
        pdf.setFont("Bold", 10)
        pdf.drawRightString(W-L, 32, f"{page} / {len(groups)}")
        pdf.showPage()
    pdf.save()
    with pdfium.PdfDocument(str(OUTPUT / (code + ".pdf"))) as document:
        for number, page in enumerate(document, 1):
            bitmap = page.render(scale=2.5)
            bitmap.to_pil().save(OUTPUT / f"{code}-{number}.webp", quality=93)
    return {"sha256": hashlib.sha256(doc["content"].encode()).hexdigest(), "pageCount": len(groups), "sections": positions}


if __name__ == "__main__":
    articles = (ROOT / "data/cellphones/kb/articles.jsonl").read_text(encoding="utf-8").splitlines()
    docs = {d["articleCode"]: d for d in map(json.loads, articles)}
    manifest = {code: export(docs[code], groups) for code, groups in pages.items()}
    (ROOT / "frontend/src/features/kb/pdfPages.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
