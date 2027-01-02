import json
import os
import shutil
import sys
import tempfile
import zipfile
from copy import deepcopy
from html.parser import HTMLParser
from pathlib import Path

from lxml import etree

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W_NS}
W = f"{{{W_NS}}}"
XML_SPACE = "{http://www.w3.org/XML/1998/namespace}space"

output_path = sys.argv[1]
template_path = sys.argv[2]
payload = json.load(open(sys.argv[3], encoding="utf-8"))


def paragraph_text(paragraph):
    return "".join(paragraph.xpath(".//w:t/text()", namespaces=NS))


def set_paragraph_text(paragraph, text):
    runs = paragraph.xpath("./w:r", namespaces=NS)
    run_properties = deepcopy(runs[0].find(f"{W}rPr")) if runs else None
    for child in list(paragraph):
        if child.tag != f"{W}pPr":
            paragraph.remove(child)
    run = etree.SubElement(paragraph, f"{W}r")
    if run_properties is not None:
        run.append(run_properties)
    text_node = etree.SubElement(run, f"{W}t")
    if text.startswith(" ") or text.endswith(" ") or "\n" in text:
        text_node.set(XML_SPACE, "preserve")
    text_node.text = text


class RichTextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.runs = []
        self.bold = False
        self.italic = False
        self.list_type = None
        self.list_index = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("strong", "b"):
            self.bold = True
        elif tag in ("em", "i"):
            self.italic = True
        elif tag in ("div", "p") and self.runs:
            self.runs.append(("\n", self.bold, self.italic))
        elif tag == "ul":
            self.list_type = "ul"
        elif tag == "ol":
            self.list_type = "ol"
            self.list_index = 0
        elif tag == "li":
            if self.runs:
                self.runs.append(("\n", self.bold, self.italic))
            self.list_index += 1
            prefix = "• " if self.list_type == "ul" else f"{self.list_index}. "
            self.runs.append((prefix, self.bold, self.italic))
        elif tag == "br":
            self.runs.append(("\n", self.bold, self.italic))

    def handle_endtag(self, tag):
        if tag in ("strong", "b"):
            self.bold = False
        elif tag in ("em", "i"):
            self.italic = False
        elif tag in ("ul", "ol"):
            self.list_type = None

    def handle_data(self, data):
        if data:
            self.runs.append((data, self.bold, self.italic))


def append_rich_runs(paragraph, html_text, run_properties):
    parser = RichTextParser()
    parser.feed(html_text or "")
    for text, bold, italic in parser.runs:
        run = etree.SubElement(paragraph, f"{W}r")
        if run_properties is not None:
            run.append(deepcopy(run_properties))
        properties = run.find(f"{W}rPr")
        if properties is None:
            properties = etree.SubElement(run, f"{W}rPr")
        if bold:
            etree.SubElement(properties, f"{W}b")
        if italic:
            etree.SubElement(properties, f"{W}i")
        if text == "\n":
            etree.SubElement(run, f"{W}br")
        else:
            node = etree.SubElement(run, f"{W}t")
            node.set(XML_SPACE, "preserve")
            node.text = text


def set_labeled_paragraph(paragraph, text):
    separator = text.find(":")
    if separator == -1:
        set_paragraph_text(paragraph, text)
        return
    runs = paragraph.xpath("./w:r", namespaces=NS)
    run_properties = deepcopy(runs[0].find(f"{W}rPr")) if runs else None
    for child in list(paragraph):
        if child.tag != f"{W}pPr":
            paragraph.remove(child)
    label_run = etree.SubElement(paragraph, f"{W}r")
    if run_properties is not None:
        label_run.append(deepcopy(run_properties))
    label_properties = label_run.find(f"{W}rPr")
    if label_properties is None:
        label_properties = etree.SubElement(label_run, f"{W}rPr")
    etree.SubElement(label_properties, f"{W}b")
    label_node = etree.SubElement(label_run, f"{W}t")
    label_node.text = text[: separator + 1]
    append_rich_runs(paragraph, f"    {text[separator + 1 :].strip()}", run_properties)


def normalize_header(header_path):
    tree = etree.parse(header_path)
    header = tree.getroot()
    paragraph = header.find(f"{W}p")
    if paragraph is None:
        return
    drawing = paragraph.find(f".//{W}drawing")
    if drawing is None:
        return

    extent = drawing.find(".//{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}extent")
    if extent is not None:
        extent.set("cx", "2700000")
        extent.set("cy", "1015000")

    drawing_run = drawing.getparent()
    for child in list(paragraph):
        if child.tag != f"{W}pPr":
            paragraph.remove(child)
    paragraph_properties = paragraph.find(f"{W}pPr")
    if paragraph_properties is None:
        paragraph_properties = etree.Element(f"{W}pPr")
        paragraph.insert(0, paragraph_properties)
    justification = paragraph_properties.find(f"{W}jc")
    if justification is None:
        justification = etree.SubElement(paragraph_properties, f"{W}jc")
    justification.set(f"{W}val", "center")
    paragraph.append(drawing_run)

    for existing in list(header.findall(f"{W}p")):
        if existing is not paragraph and paragraph_text(existing).strip() == "Contact Note":
            header.remove(existing)

    title = etree.Element(f"{W}p")
    title_properties = etree.SubElement(title, f"{W}pPr")
    etree.SubElement(title_properties, f"{W}pStyle", {f"{W}val": "Header"})
    etree.SubElement(title_properties, f"{W}jc", {f"{W}val": "center"})
    run = etree.SubElement(title, f"{W}r")
    run_properties = etree.SubElement(run, f"{W}rPr")
    etree.SubElement(run_properties, f"{W}b")
    etree.SubElement(run_properties, f"{W}sz", {f"{W}val": "28"})
    text_node = etree.SubElement(run, f"{W}t")
    text_node.text = "Contact Note"
    paragraph.addnext(title)

    tree.write(header_path, xml_declaration=True, encoding="UTF-8", standalone="yes")


def set_field(paragraphs, sample, value):
    for paragraph in paragraphs:
        if paragraph_text(paragraph).strip() == sample:
            set_paragraph_text(paragraph, value or "Not specified")
            return


def remove_paragraph(paragraph):
    parent = paragraph.getparent()
    if parent is not None:
        parent.remove(paragraph)


def render_note(template_path, note):
    work = tempfile.mkdtemp(prefix="ocs-note-template-")
    with zipfile.ZipFile(template_path) as source:
        source.extractall(work)

    normalize_header(os.path.join(work, "word", "header1.xml"))
    document_path = os.path.join(work, "word", "document.xml")
    tree = etree.parse(document_path)
    root = tree.getroot()
    paragraphs = root.xpath(".//w:p", namespaces=NS)

    staff = note.get("staff", "Not specified")
    initials_source = note.get("loggedInUser") or staff
    initials = "".join(part[0] for part in initials_source.split() if part)[:3].upper()
    set_field(paragraphs, "BEAVER-DYSON", note.get("resident", "Not specified"))
    set_field(paragraphs, "232348-109378", note.get("residentNumber", "Not specified"))
    set_field(paragraphs, "Attendees.", staff)
    set_field(paragraphs, "Claireview Rec Centre", "Oasis Care Services")
    set_field(
        paragraphs,
        "July 14, 2026 from 2:15PM to 6:16PM",
        f"{note.get('date', 'Not specified')} · {note.get('shift', 'Not specified')} shift",
    )
    set_field(paragraphs, "Sue N-Fajin", staff)
    set_field(paragraphs, "FC- ONCALL", "Support Staff")
    for paragraph in paragraphs:
        if paragraph_text(paragraph).strip().startswith("Initials:"):
            set_paragraph_text(paragraph, f"Initials: {initials}")
            break
    signature_index = next(
        (
            index
            for index, paragraph in enumerate(paragraphs)
            if paragraph_text(paragraph).strip() == "Signature:"
        ),
        None,
    )
    if signature_index is not None:
        for paragraph in paragraphs[signature_index + 1 : signature_index + 3]:
            for child in list(paragraph):
                if child.tag != f"{W}pPr":
                    paragraph.remove(child)

    paragraphs = root.xpath(".//w:p", namespaces=NS)
    headings = {paragraph_text(p).strip(): p for p in paragraphs}
    observation_heading = headings.get("Observations")
    support_heading = headings.get("Support Provided")
    next_steps_heading = headings.get("Next Steps")

    if observation_heading is not None and support_heading is not None:
        observation_index = paragraphs.index(observation_heading)
        support_index = paragraphs.index(support_heading)
        observation_paragraphs = paragraphs[observation_index + 1 : support_index]
        if observation_paragraphs:
            template_paragraph = observation_paragraphs[0]
            for paragraph in observation_paragraphs:
                remove_paragraph(paragraph)
            observation_text = (
                note.get("observations", "") or "No observations recorded."
            )
            for text in observation_text.split("\n\n"):
                paragraph = deepcopy(template_paragraph)
                set_labeled_paragraph(paragraph, text)
                support_heading.addprevious(paragraph)

    if support_heading is not None:
        support_body = support_heading.getnext()
        if support_body is not None and support_body.tag == f"{W}p":
            set_paragraph_text(
                support_body, note.get("actions", "") or "No support actions recorded."
            )

    if next_steps_heading is not None:
        next_steps_body = next_steps_heading.getnext()
        if next_steps_body is not None and next_steps_body.tag == f"{W}p":
            set_paragraph_text(
                next_steps_body, note.get("notes", "") or "No next steps recorded."
            )

    tree.write(document_path, xml_declaration=True, encoding="UTF-8", standalone="yes")
    return work, document_path


def page_break():
    paragraph = etree.Element(f"{W}p")
    run = etree.SubElement(paragraph, f"{W}r")
    break_node = etree.SubElement(run, f"{W}br")
    break_node.set(f"{W}type", "page")
    return paragraph


notes = payload.get("notes", [])
if not notes:
    raise ValueError("At least one resident note is required")

rendered = []
try:
    for note in notes:
        rendered.append(render_note(template_path, note))

    base_tree = etree.parse(rendered[0][1])
    base_root = base_tree.getroot()
    base_body = base_root.find(f".//{W}body")
    sect_pr = base_body.find(f"{W}sectPr")
    for child in list(base_body):
        if child is not sect_pr:
            base_body.remove(child)

    for index, (_, document_path) in enumerate(rendered):
        tree = etree.parse(document_path)
        body = tree.getroot().find(f".//{W}body")
        if index:
            base_body.append(page_break())
        for child in list(body):
            if child.tag != f"{W}sectPr":
                base_body.append(deepcopy(child))

    document_xml = etree.tostring(
        base_tree, xml_declaration=True, encoding="UTF-8", standalone="yes"
    )
    with zipfile.ZipFile(output_path, "w", zipfile.ZIP_DEFLATED) as destination:
        for folder, _, names in os.walk(rendered[0][0]):
            for name in names:
                file_path = os.path.join(folder, name)
                archive_name = os.path.relpath(file_path, rendered[0][0])
                if archive_name == "word/document.xml":
                    destination.writestr(archive_name, document_xml)
                else:
                    destination.write(file_path, archive_name)
finally:
    for work, _ in rendered:
        shutil.rmtree(work, ignore_errors=True)
