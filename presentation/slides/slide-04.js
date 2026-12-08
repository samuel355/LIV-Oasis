const { addBadge, addTitle, addScreenshot, addCard } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: theme.bg };
  addTitle(slide, theme, "03 / Resident care", "Every resident has a complete, searchable story", "Profiles bring personal information, support needs, care activity, and history into one place.");
  addScreenshot(slide, pres, theme, "ui/screen copy 7.png", 0.55, 1.7, 4.25, 3.45);
  addCard(slide, pres, theme, 5.25, 1.7, 1.85, 1.02, "Profile", "Identity, contacts, admission, goals, and support needs.", theme.secondary);
  addCard(slide, pres, theme, 7.25, 1.7, 1.85, 1.02, "Care history", "Notes, observations, outcomes, and progress.", theme.accent);
  addCard(slide, pres, theme, 5.25, 2.95, 1.85, 1.02, "Health", "Medication, appointments, allergies, and health records.", theme.secondary);
  addCard(slide, pres, theme, 7.25, 2.95, 1.85, 1.02, "Safety", "Behaviour records, incidents, and follow-up.", theme.accent);
  slide.addShape(pres.ShapeType.roundRect, { x: 5.25, y: 4.35, w: 3.85, h: 0.65, rectRadius: 0.12, fill: { color: theme.primary }, line: { color: theme.primary } });
  slide.addText("Search → select resident → act on the right record", { x: 5.48, y: 4.55, w: 3.4, h: 0.22, fontFace: "Arial", fontSize: 12, bold: true, color: "FFFFFF", align: "center", margin: 0, fit: "shrink" });
  addBadge(slide, pres, theme, 4);
  return slide;
}

module.exports = { createSlide };
