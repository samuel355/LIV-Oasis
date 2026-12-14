import json
import os
import sys
from datetime import datetime

payload = json.load(open(sys.argv[3], encoding="utf-8"))
output = sys.argv[2]


def value(key):
    return payload.get(key) or "Not recorded"


if output.lower().endswith(".docx"):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Inches, Pt, RGBColor

    doc = Document()
    section = doc.sections[0]
    section.top_margin = section.bottom_margin = Inches(0.65)
    section.left_margin = section.right_margin = Inches(0.75)
    header = doc.add_paragraph()
    header.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = header.add_run("LIV OASIS\nBEHAVIOUR TRACKING FORM")
    run.bold = True
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0, 123, 136)
    table = doc.add_table(rows=0, cols=2)
    table.style = "Table Grid"
    fields = [
        ("Client", value("resident")),
        ("Date", value("date")),
        ("Staff", value("staff")),
        ("Location", value("location")),
        ("Start", value("start")),
        ("End", value("end")),
        ("Intensity", value("intensity")),
    ]
    for label, text in fields:
        cells = table.add_row().cells
        cells[0].text = label
        cells[1].text = text
        for run in cells[0].paragraphs[0].runs:
            run.bold = True
    for label, key in [
        ("Behaviours", "behaviour"),
        ("Antecedents", "antecedent"),
        ("Description", "description"),
        ("Interventions", "interventions"),
        ("Outcome", "outcome"),
        ("Follow-up", "follow_up"),
        ("Additional notes", "additional_notes"),
    ]:
        p = doc.add_paragraph()
        r = p.add_run(label)
        r.bold = True
        r.font.size = Pt(11)
        doc.add_paragraph(value(key))
    doc.save(output)
else:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import inch
    from reportlab.platypus import (
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=9, leading=12)
    )
    story = [
        Paragraph("LIV OASIS", styles["Title"]),
        Paragraph("BEHAVIOUR TRACKING FORM", styles["Heading2"]),
        Spacer(1, 0.15 * inch),
    ]
    rows = [
        [
            Paragraph(f"<b>{label}</b>", styles["Small"]),
            Paragraph(value(key), styles["Small"]),
        ]
        for label, key in [
            ("Client", "resident"),
            ("Date", "date"),
            ("Staff", "staff"),
            ("Location", "location"),
            ("Start", "start"),
            ("End", "end"),
            ("Intensity", "intensity"),
        ]
    ]
    table = Table(rows, colWidths=[1.35 * inch, 5.4 * inch])
    table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cfe0e3")),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#e5fbfe")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 0.18 * inch))
    for label, key in [
        ("Behaviours", "behaviour"),
        ("Antecedents", "antecedent"),
        ("Description", "description"),
        ("Interventions", "interventions"),
        ("Outcome", "outcome"),
        ("Follow-up", "follow_up"),
        ("Additional notes", "additional_notes"),
    ]:
        story.extend(
            [
                Paragraph(label, styles["Heading3"]),
                Paragraph(
                    value(key)
                    .replace("&", "&amp;")
                    .replace("<", "&lt;")
                    .replace(">", "&gt;")
                    .replace("\n", "<br/>"),
                    styles["Small"],
                ),
                Spacer(1, 0.1 * inch),
            ]
        )
    SimpleDocTemplate(
        output,
        pagesize=letter,
        rightMargin=0.65 * inch,
        leftMargin=0.65 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
    ).build(story)
