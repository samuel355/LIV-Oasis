import json
import sys

payload = json.load(open(sys.argv[3], encoding="utf-8"))
output = sys.argv[2]


def val(k):
    return payload.get(k) or "Not recorded"


sections = [
    ("Summary", "summary"),
    ("Progress and achievements", "progress"),
    ("Assessment findings", "assessment"),
    ("Goals and recommendations", "recommendations"),
]
if output.endswith(".docx"):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Pt, RGBColor

    doc = Document()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("LIV OASIS\nPROGRESS REPORT & ASSESSMENT")
    r.bold = True
    r.font.size = Pt(16)
    r.font.color.rgb = RGBColor(0, 123, 136)
    table = doc.add_table(rows=0, cols=2)
    table.style = "Table Grid"
    for label, key in [
        ("Resident", "resident"),
        ("Reporting month", "month"),
        ("Report type", "type"),
        ("Status", "status"),
        ("Author", "author"),
    ]:
        cells = table.add_row().cells
        cells[0].text = label
        cells[1].text = val(key)
        cells[0].paragraphs[0].runs[0].bold = True
    for label, key in sections:
        p = doc.add_paragraph()
        p.add_run(label).bold = True
        doc.add_paragraph(val(key))
    doc.save(output)
else:
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import inch
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    styles = getSampleStyleSheet()
    story = [
        Paragraph("LIV OASIS", styles["Title"]),
        Paragraph("PROGRESS REPORT & ASSESSMENT", styles["Heading2"]),
        Spacer(1, 0.15 * inch),
    ]
    for label, key in [
        ("Resident", "resident"),
        ("Reporting month", "month"),
        ("Report type", "type"),
        ("Status", "status"),
        ("Author", "author"),
    ]:
        story += [Paragraph(f"<b>{label}:</b> {val(key)}", styles["BodyText"])]
    story.append(Spacer(1, 0.15 * inch))
    for label, key in sections:
        story += [
            Paragraph(label, styles["Heading3"]),
            Paragraph(
                val(key)
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\n", "<br/>"),
                styles["BodyText"],
            ),
            Spacer(1, 0.1 * inch),
        ]
    SimpleDocTemplate(
        output,
        pagesize=letter,
        rightMargin=0.65 * inch,
        leftMargin=0.65 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
    ).build(story)
