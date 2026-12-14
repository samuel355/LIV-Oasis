import json
import sys

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

output = sys.argv[1]
template = sys.argv[2]
payload = json.load(open(sys.argv[3], encoding="utf-8"))
doc = Document(template)
body = doc._element.body
for child in list(body):
    if child.tag != qn("w:sectPr"):
        body.remove(child)

section = doc.sections[0]
section.top_margin = Inches(0.65)
section.bottom_margin = Inches(0.65)
section.left_margin = Inches(0.75)
section.right_margin = Inches(0.75)

header = doc.add_table(rows=1, cols=2)
header.columns[0].width = Inches(1.2)
header.columns[1].width = Inches(5.8)
cell = header.cell(0, 0)
shading = OxmlElement("w:shd")
shading.set(qn("w:fill"), "172F42")
cell._tc.get_or_add_tcPr().append(shading)
p = cell.paragraphs[0]
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("LIV")
r.bold = True
r.font.size = Pt(19)
r.font.color.rgb = RGBColor(141, 224, 209)
p = header.cell(0, 1).paragraphs[0]
r = p.add_run("LIV Oasis\n")
r.bold = True
r.font.size = Pt(16)
r.font.color.rgb = RGBColor(23, 47, 66)
r = p.add_run("Group Home Staff Documentation")
r.font.size = Pt(9)
r.font.color.rgb = RGBColor(90, 110, 120)

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = title.add_run("SHIFT DOCUMENTATION NOTE")
r.bold = True
r.font.size = Pt(15)
r.font.color.rgb = RGBColor(23, 47, 66)

table = doc.add_table(rows=0, cols=2)
table.style = "Table Grid"
table.autofit = False
table.columns[0].width = Inches(1.55)
table.columns[1].width = Inches(5.95)
fields = [
    ("Resident", payload.get("resident", "Not specified")),
    ("Resident ID", payload.get("residentNumber", "Not specified")),
    ("Shift", payload.get("shift", "Not specified")),
    ("Date", payload.get("date", "Not specified")),
    ("Staff member", payload.get("staff", "Not specified")),
]
for label, value in fields:
    cells = table.add_row().cells
    cells[0].text = label
    cells[1].text = value
    cells[0].width = Inches(1.55)
    cells[1].width = Inches(5.95)
    for cell in cells:
        for paragraph in cell.paragraphs:
            paragraph.paragraph_format.space_after = Pt(0)
            paragraph.paragraph_format.line_spacing = 1.0
    for run in cells[0].paragraphs[0].runs:
        run.bold = True
        run.font.color.rgb = RGBColor(23, 47, 66)

sections = [
    ("Observations", payload.get("observations", "")),
    ("Daily activities and resident updates", payload.get("activities", "")),
    ("Important events and concerns", payload.get("concerns", "")),
    ("Actions taken", payload.get("actions", "")),
    ("Additional notes", payload.get("notes", "")),
]
for heading, text in sections:
    p = doc.add_paragraph()
    r = p.add_run(heading)
    r.bold = True
    r.font.size = Pt(12)
    r.font.color.rgb = RGBColor(23, 47, 66)
    p = doc.add_paragraph(text or "None recorded.")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    p.paragraph_format.line_spacing = 1.08
    p.paragraph_format.space_after = Pt(10)

p = doc.add_paragraph()
p.add_run("Submitted by: ").bold = True
p.add_run(payload.get("staff", "Not specified"))
p.add_run("    Date: ").bold = True
p.add_run(payload.get("submittedAt", ""))

for paragraph in doc.paragraphs:
    for run in paragraph.runs:
        run.font.name = "Montserrat"
        run._element.rPr.rFonts.set(qn("w:eastAsia"), "Montserrat")
        if run.font.size is None:
            run.font.size = Pt(10)

doc.save(output)
