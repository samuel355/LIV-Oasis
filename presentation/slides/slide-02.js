const { addBadge, addTitle, addCard } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: theme.bg };
  addTitle(slide, theme, "01 / Navigation", "The sidebar mirrors the care workflow", "LIV Oasis keeps the main work areas visible and predictable for every role.");
  const links = [
    ["01", "Overview / Dashboard"],
    ["02", "Residents"],
    ["03", "Resident Notes"],
    ["04", "Shift & Handover"],
    ["05", "Medication (MAR)"],
    ["06", "Incident Reports"],
    ["07", "Policies & Procedures"],
    ["08", "Payroll"],
    ["09", "Reports & Audit"],
    ["10", "User Management"]
  ];
  links.forEach((item, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.65 + col * 3.05;
    const y = 1.9 + row * 0.92;
    slide.addShape(pres.ShapeType.roundRect, { x, y, w: 2.65, h: 0.68, rectRadius: 0.1, fill: { color: i === 0 ? theme.primary : "FFFFFF" }, line: { color: i === 0 ? theme.primary : theme.light, transparency: 20, width: 1 } });
    slide.addText(item[0], { x: x + 0.16, y: y + 0.2, w: 0.38, h: 0.2, fontFace: "Arial", fontSize: 11, bold: true, color: theme.accent, margin: 0 });
    slide.addText(item[1], { x: x + 0.65, y: y + 0.19, w: 1.82, h: 0.22, fontFace: "Arial", fontSize: 12.5, bold: true, color: i === 0 ? "FFFFFF" : theme.primary, margin: 0, fit: "shrink" });
  });
  addCard(slide, pres, theme, 1.1, 4.75, 7.75, 0.58, "Core idea", "The record is created once, then becomes visible to the people responsible for care, supervision, and reporting.", theme.secondary);
  addBadge(slide, pres, theme, 2);
  return slide;
}

module.exports = { createSlide };
