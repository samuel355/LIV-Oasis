import io
import json
from pathlib import Path
import sys
from html.parser import HTMLParser
from xml.sax.saxutils import escape as xml_escape

from pypdf import PdfReader, PdfWriter
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph
from reportlab.lib.utils import ImageReader

template = sys.argv[1]
output = sys.argv[2]
payload = json.load(open(sys.argv[3], encoding="utf-8"))
reader = PdfReader(template)
writer = PdfWriter()
page_width = float(reader.pages[0].mediabox.width)
page_height = float(reader.pages[0].mediabox.height)

navy = HexColor("#20351F")
teal = HexColor("#07552E")
muted = HexColor("#5D6D5E")
brand_logo = Path(__file__).resolve().parents[1] / "identity-design" / "Oasis-full.png"
styles = getSampleStyleSheet()
body_style = ParagraphStyle(
    "body",
    parent=styles["Normal"],
    fontName="Helvetica",
    fontSize=8.5,
    leading=10.5,
    textColor=navy,
    alignment=TA_LEFT,
)
small_style = ParagraphStyle(
    "small",
    parent=body_style,
    fontSize=7.5,
    leading=9,
)


def escaped(value, fallback="Not specified"):
    text = str(value or "").strip()
    return (
        (text or fallback)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\n", "<br/>")
    )


class RichTextParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in {"b", "strong", "i", "em", "u"}:
            self.parts.append(
                "<b>" if tag in {"b", "strong"} else f"<{tag if tag == 'u' else 'i'}>"
            )
        elif tag == "br":
            self.parts.append("<br/>")
        elif tag in {"p", "div", "h3", "h4", "blockquote"} and self.parts:
            self.parts.append("<br/>")
        elif tag == "li":
            self.parts.append("• ")

    def handle_endtag(self, tag):
        if tag in {"b", "strong"}:
            self.parts.append("</b>")
        elif tag in {"i", "em"}:
            self.parts.append("</i>")
        elif tag == "u":
            self.parts.append("</u>")
        elif tag in {"p", "div", "h3", "h4", "blockquote", "li"}:
            self.parts.append("<br/>")

    def handle_data(self, data):
        self.parts.append(xml_escape(data))


def rich_markup(value, fallback="Not specified"):
    text = str(value or "").strip()
    if not text:
        return escaped(fallback)
    parser = RichTextParser()
    parser.feed(text)
    return "".join(parser.parts).strip() or escaped(fallback)


def paragraph(c, x, y_top, width, height, value, style=body_style):
    p = Paragraph(rich_markup(value), style)
    p.wrapOn(c, width, height)
    p.drawOn(c, x, y_top - p.height)


def text(c, x, y, value, size=8, bold=False, color=navy):
    c.setFillColor(color)
    c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
    c.drawString(x, y, str(value or ""))


def checkbox(c, x, y, checked=False):
    c.setStrokeColor(muted)
    c.setFillColor(white)
    c.rect(x, y, 9, 9, fill=1, stroke=1)
    if checked:
        c.setStrokeColor(teal)
        c.setLineWidth(1.2)
        c.line(x + 2, y + 4, x + 4, y + 1.5)
        c.line(x + 4, y + 1.5, x + 8, y + 7.5)
        c.setLineWidth(1)


def overlay_page(index, draw):
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=(page_width, page_height))
    draw(c)
    c.save()
    buffer.seek(0)
    writer.pages[index].merge_page(PdfReader(buffer).pages[0])


resident = payload.get("resident", "Not specified")
resident_number = payload.get("residentNumber", "")
birthdate = payload.get("birthdate", "")
staff = payload.get("staff", "Not specified")
agency_program = payload.get("agencyProgram", "Oasis Care Services")
position_title = payload.get("positionTitle", "")
witnesses = payload.get("witnesses", "")
category = str(payload.get("category", "other")).replace("_", " ").title()
date = payload.get("date", "Not specified")
time_value = str(payload.get("time", "Not specified"))
time = time_value.split(" at ")[-1]
location = payload.get("location", "")
description = payload.get("description", "")
actions = payload.get("actions", "")
follow_up = payload.get("followUp", "")
people_notified = payload.get("peopleNotified", "")
outcome = payload.get("outcome", "")
recommendations = payload.get("recommendations", "")
policy_recommendations = payload.get("policyRecommendations", "")
selected_incident_types = {
    str(value).lower() for value in payload.get("incidentTypes", [])
}
other_incident_type = payload.get("otherIncidentType", "")
selected_contacted_parties = {
    str(value).lower() for value in payload.get("contactedParties", [])
}
worker_name = payload.get("workerName") or staff
worker_signature = payload.get("workerSignature", "")
worker_signature_date = payload.get("workerSignatureDate", "") or date
supervisor_name = payload.get("supervisorName", "")
supervisor_signature = payload.get("supervisorSignature", "")
supervisor_signature_date = payload.get("supervisorSignatureDate", "")


def draw_first_page(c):
    c.setFillColor(white)
    c.rect(0, 0, page_width, page_height, fill=1, stroke=0)
    c.setStrokeColor(black)
    c.setLineWidth(1)
    c.drawImage(
        ImageReader(str(brand_logo)),
        42,
        925,
        width=132,
        height=49,
        preserveAspectRatio=True,
        mask="auto",
    )
    text(c, 42, 978, "Attention:", 8, True)
    text(c, 445, 990, "Do Not Release", 7, True)
    text(c, 445, 979, "May contain 3rd party information", 6.3, color=muted)
    text(c, 225, 950, "Incident Report", 15, True)
    text(c, 42, 918, "[OCS CIR Level]", 7, True)
    text(c, 445, 950, f"OCS File # {payload.get('incidentReference', '')}", 7, True)
    c.line(42, 940, 570, 940)
    c.rect(42, 690, 528, 220, fill=0, stroke=1)
    for y in [860, 810, 760, 720]:
        c.line(42, y, 570, y)
    c.line(390, 860, 390, 910)
    c.line(390, 810, 390, 860)
    c.line(390, 760, 390, 810)
    c.line(240, 720, 240, 760)
    c.line(380, 720, 380, 760)
    c.line(42, 660, 570, 660)
    c.rect(42, 450, 528, 210, fill=0, stroke=1)
    c.rect(42, 42, 528, 408, fill=0, stroke=1)

    text(c, 58, 885, "Child's Name", 7, True, muted)
    text(c, 58, 868, resident, 9)
    text(c, 405, 885, "Child's I.D. Number", 7, True, muted)
    text(c, 405, 868, resident_number, 8)
    text(c, 58, 842, "Agency/Program/Foster Parents", 7, True, muted)
    text(c, 58, 818, agency_program, 8)
    text(c, 405, 842, "Birthdate (yyyy/mm/dd)", 7, True, muted)
    text(c, 405, 818, birthdate, 8)
    text(c, 58, 797, "Name of Person Completing Report", 7, True, muted)
    text(c, 58, 768, staff, 8)
    text(c, 405, 797, "Position/Title", 7, True, muted)
    text(c, 430, 768, position_title or "Staff", 8)
    text(c, 58, 750, "Date of Incident (yyyy/mm/dd)", 7, True, muted)
    text(c, 58, 728, date, 7.5)
    text(c, 255, 750, "Time of Incident", 7, True, muted)
    text(c, 265, 728, time, 8)
    text(c, 390, 750, "Location of Incident", 7, True, muted)
    text(c, 420, 728, location, 7.5)
    text(c, 58, 710, "Who was involved/Witness(es)", 7, True, muted)
    paragraph(c, 58, 700, 490, 22, witnesses or staff, small_style)

    text(c, 215, 635, "Type of Incident", 9, True)
    text(c, 335, 635, "(check off as many as apply)", 7, False)
    columns = [
        [
            ("threat_self_harm", "Threat of Self Harm"),
            ("serious_health_change", "Serious change in the child's health"),
            ("injury", "Injury to the child"),
            ("charges_offences", "Charges/Offences"),
            ("fire", "Fire"),
            ("abuse_neglect", "Allegation of Abuse/Neglect"),
            ("isolation", "Isolation"),
            ("other", "Other"),
        ],
        [
            ("suicide_attempt", "Suicide Attempt"),
            ("severe_acting_out", "Severe Acting Out"),
            ("confinement", "Confinement"),
            ("accident", "Accident"),
            ("infectious_disease", "Infectious Disease"),
            ("medication_error", "Error in administration of prescribed medication"),
            ("medication_refusal", "Refusal of medication"),
        ],
        [
            ("physical_restraint", "Use of Physical Restraint"),
            ("violence", "Violence"),
            ("destruction", "Destruction"),
            ("drug_alcohol_abuse", "Drug/Alcohol Abuse"),
            ("unplanned_discharge", "Unplanned Discharge"),
            ("adverse_medication_reaction", "Adverse reaction to medication"),
            ("absent_from_care", "Absent from Care"),
            ("death", "Death"),
        ],
    ]
    selected = selected_incident_types or {category.lower()}
    selected_aliases = {
        "fall": "accident",
        "aggressive behaviour": "severe_acting_out",
        "medical emergency": "serious_health_change",
        "safeguarding concern": "abuse_neglect",
    }
    selected = {selected_aliases.get(value, value) for value in selected}
    row_y = [605, 583, 561, 539, 517, 495, 473, 455]
    for col, labels in enumerate(columns):
        x = 55 + col * 180
        for y, (value, label) in zip(row_y, labels):
            checkbox(
                c, x, y, value in selected or (value == "other" and "other" in selected)
            )
            display_label = (
                f"Other: {other_incident_type}"
                if value == "other" and other_incident_type
                else label
            )
            text(c, x + 15, y + 1, display_label, 6.2)
    text(c, 55, 425, "Description of incident and action taken:", 9, True)
    narrative = "\n\n".join(
        filter(
            None,
            [
                description,
                f"Immediate actions: {actions}" if actions else "",
                f"Medical intervention: {payload.get('medicalIntervention', '')}"
                if payload.get("medicalIntervention")
                else "",
                f"Follow-up actions: {follow_up}" if follow_up else "",
                f"Outcome: {outcome}" if outcome else "",
            ],
        )
    )
    paragraph(c, 55, 410, 500, 300, narrative, body_style)
    text(c, 55, 125, "Recommendations for further action:", 8, True)
    paragraph(c, 55, 113, 500, 28, recommendations or "N/A", small_style)
    text(c, 55, 75, "Recommendations for change in policy/procedures:", 8, True)
    paragraph(c, 55, 63, 500, 28, policy_recommendations or "N/A", small_style)


def draw_second_page(c):
    c.setFillColor(white)
    c.rect(0, 0, page_width, page_height, fill=1, stroke=0)
    c.setStrokeColor(black)
    c.rect(42, 700, 528, 210, fill=0, stroke=1)
    c.line(42, 855, 570, 855)
    c.drawImage(
        ImageReader(str(brand_logo)),
        42,
        925,
        width=132,
        height=49,
        preserveAspectRatio=True,
        mask="auto",
    )
    text(c, 190, 880, "People Contacted", 12, True)
    text(c, 285, 880, "(check off as many as apply)", 7, False)
    columns = [
        [
            ("agency_director", "Agency Director"),
            ("client_family", "Client's Family"),
            ("licensing_officer", "Licensing Officer"),
            ("legal_guardian", "Client's Legal Guardian"),
        ],
        [
            ("police", "Police"),
            ("crisis_unit", "Crisis Unit"),
            ("caseworker", "Caseworker"),
        ],
        [
            ("therapist", "Therapist"),
            ("probation", "Probation"),
            ("intervention_services", "Intervention Services / Supervisor"),
        ],
    ]
    for col, labels in enumerate(columns):
        x = 55 + col * 180
        for index, (value, label) in enumerate(labels):
            y = 790 - index * 24
            checkbox(c, x, y, value in selected_contacted_parties)
            text(c, x + 15, y + 1, label, 6.8)
    checkbox(c, 55, 706, "other" in selected_contacted_parties)
    text(c, 70, 707, "Other", 7)
    paragraph(c, 110, 719, 420, 22, people_notified, small_style)
    c.rect(42, 430, 528, 220, fill=0, stroke=1)
    text(c, 250, 625, "Signatures", 12, True)
    text(c, 58, 575, f"{worker_name}", 8)
    text(c, 400, 575, worker_signature_date, 7.5)
    c.line(55, 560, 300, 560)
    c.line(330, 560, 555, 560)
    text(c, 335, 575, worker_signature, 8)
    text(
        c,
        58,
        548,
        "Name of Caregiver / Support Worker (please PRINT)",
        6.5,
        color=muted,
    )
    text(c, 335, 548, "Signature of Caregiver / Support Worker", 6.5, color=muted)
    text(c, 500, 548, "Date", 6.5, color=muted)
    text(c, 58, 525, supervisor_name or "Supervisor / Director", 8)
    text(c, 335, 525, supervisor_signature, 8)
    text(c, 400, 525, supervisor_signature_date, 7.5)
    c.line(55, 510, 300, 510)
    c.line(330, 510, 555, 510)
    text(
        c,
        58,
        498,
        "Name of Program Supervisor / Director (please PRINT)",
        6.5,
        color=muted,
    )
    text(c, 335, 498, "Signature of Program Supervisor / Director", 6.5, color=muted)
    text(c, 500, 498, "Date", 6.5, color=muted)


writer.add_blank_page(width=page_width, height=page_height)
writer.add_blank_page(width=page_width, height=page_height)
overlay_page(0, draw_first_page)
overlay_page(1, draw_second_page)
with open(output, "wb") as stream:
    writer.write(stream)
