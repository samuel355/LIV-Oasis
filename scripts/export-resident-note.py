import json
import os
import shutil
import sys
import tempfile
import zipfile
from copy import deepcopy

from lxml import etree

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W_NS}
W = f"{{{W_NS}}}"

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
        text_node.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    text_node.text = text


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
    description_run = etree.SubElement(paragraph, f"{W}r")
    if run_properties is not None:
        description_run.append(deepcopy(run_properties))
    description_node = etree.SubElement(description_run, f"{W}t")
    description_node.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    description_node.text = f"    {text[separator + 1 :].strip()}"


def set_field(paragraphs, sample, value):
    for paragraph in paragraphs:
        if paragraph_text(paragraph).strip() == sample:
            set_paragraph_text(paragraph, value or "Not specified")
            return


def remove_paragraph(paragraph):
    parent = paragraph.getparent()
    if parent is not None:
        parent.remove(paragraph)


with tempfile.TemporaryDirectory(prefix="liv-note-") as work:
    with zipfile.ZipFile(template_path) as source:
        source.extractall(work)

    document_path = os.path.join(work, "word", "document.xml")
    tree = etree.parse(document_path)
    root = tree.getroot()
    paragraphs = root.xpath(".//w:p", namespaces=NS)

    resident = payload.get("resident", "Not specified")
    resident_number = payload.get("residentNumber", "Not specified")
    staff = payload.get("staff", "Not specified")
    date_label = payload.get("date", "Not specified")
    shift = payload.get("shift", "Not specified")
    initials_source = payload.get("loggedInUser") or staff
    initials = "".join(part[0] for part in initials_source.split() if part)[:3].upper()

    set_field(paragraphs, "BEAVER-DYSON", resident)
    set_field(paragraphs, "232348-109378", resident_number)
    set_field(paragraphs, "Attendees.", staff)
    set_field(paragraphs, "Claireview Rec Centre", "LIV Oasis")
    set_field(
        paragraphs,
        "July 14, 2026 from 2:15PM to 6:16PM",
        f"{date_label} · {shift} shift",
    )
    set_field(paragraphs, "Sue N-Fajin", staff)
    set_field(paragraphs, "FC- ONCALL", "Support Staff")
    for paragraph in paragraphs:
        if paragraph_text(paragraph).strip().startswith("Initials:"):
            set_paragraph_text(paragraph, f"Initials: {initials}")
            break
    for paragraph in paragraphs:
        if paragraph_text(paragraph).strip() == "Signature:":
            next_paragraph = paragraph.getnext()
            if next_paragraph is not None and next_paragraph.tag == f"{W}p":
                set_paragraph_text(next_paragraph, "")
            break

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
                payload.get("observations", "") or "No observations recorded."
            )
            for index, text in enumerate(observation_text.split("\n\n")):
                paragraph = deepcopy(template_paragraph)
                set_labeled_paragraph(paragraph, text)
                support_heading.addprevious(paragraph)

    if support_heading is not None:
        support_body = support_heading.getnext()
        if support_body is not None and support_body.tag == f"{W}p":
            set_paragraph_text(
                support_body,
                payload.get("actions", "") or "No support actions recorded.",
            )

    if next_steps_heading is not None:
        next_steps_body = next_steps_heading.getnext()
        if next_steps_body is not None and next_steps_body.tag == f"{W}p":
            set_paragraph_text(
                next_steps_body, payload.get("notes", "") or "No next steps recorded."
            )

    tree.write(document_path, xml_declaration=True, encoding="UTF-8", standalone="yes")
    with zipfile.ZipFile(output_path, "w", zipfile.ZIP_DEFLATED) as destination:
        for folder, _, files in os.walk(work):
            for filename in files:
                path = os.path.join(folder, filename)
                destination.write(path, os.path.relpath(path, work))
