const { addBadge, addTitle, addCard } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: theme.bg };
  addTitle(slide, theme, "05 / Safety & accountability", "The workflow closes the loop on risk", "Important events move from entry to follow-up instead of disappearing in a logbook.");
  const phases = [
    ["Capture", "Caregiver records observations, medication events, or incidents while details are fresh.", theme.secondary],
    ["Select", "Choose one resident, a date range, and the exact notes needed for review.", theme.accent],
    ["Review", "Managers review documentation, follow up on risk, and monitor patterns.", theme.secondary],
    ["Export", "Generate Word or PDF files from the original Note.docx structure.", theme.accent]
  ];
  phases.forEach((p, i) => {
    const x = 0.6 + i * 2.32;
    slide.addShape(pres.ShapeType.roundRect, { x, y: 2.0, w: 1.9, h: 2.05, rectRadius: 0.12, fill: { color: "FFFFFF" }, line: { color: p[2], width: 2 } });
    slide.addText(String(i + 1).padStart(2, "0"), { x: x + 0.2, y: 2.25, w: 0.5, h: 0.3, fontFace: "Arial", fontSize: 14, bold: true, color: p[2], margin: 0 });
    slide.addText(p[0], { x: x + 0.2, y: 2.75, w: 1.45, h: 0.3, fontFace: "Georgia", fontSize: 18, bold: true, color: theme.primary, margin: 0 });
    slide.addText(p[1], { x: x + 0.2, y: 3.2, w: 1.5, h: 0.58, fontFace: "Arial", fontSize: 10.5, color: theme.secondary, margin: 0, fit: "shrink" });
    if (i < 3) slide.addText("→", { x: x + 1.92, y: 2.82, w: 0.35, h: 0.3, fontFace: "Arial", fontSize: 20, bold: true, color: theme.accent, margin: 0, align: "center" });
  });
  addCard(slide, pres, theme, 1.15, 4.55, 7.7, 0.62, "Why it matters", "The platform makes accountability visible without adding unnecessary complexity to the caregiver’s shift. Logged-in initials are carried into exports while signatures remain ready for completion.", theme.primary);
  addBadge(slide, pres, theme, 6);
  return slide;
}

module.exports = { createSlide };
