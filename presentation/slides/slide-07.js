const { addBadge, addTitle, addScreenshot, addCard } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: "FFFFFF" };
  addTitle(slide, theme, "06 / Management view", "From individual records to operational insight", "Supervisors and administrators get the visibility to manage the whole home.");
  addScreenshot(slide, pres, theme, "ui/screen copy 11.png", 0.55, 1.7, 3.05, 3.6);
  addCard(slide, pres, theme, 4.05, 1.72, 2.2, 1.15, "Reports", "Review documentation activity, incidents, appointments, and resident progress.", theme.secondary);
  addCard(slide, pres, theme, 6.52, 1.72, 2.2, 1.15, "Staff & shifts", "Track assignments, attendance, handovers, and staff activity.", theme.accent);
  addCard(slide, pres, theme, 4.05, 3.15, 2.2, 1.15, "Operations", "Manage maintenance, inventory, house checks, and outstanding tasks.", theme.accent);
  addCard(slide, pres, theme, 6.52, 3.15, 2.2, 1.15, "Administration", "Manage users, roles, permissions, profile details, and audit history.", theme.secondary);
  slide.addShape(pres.ShapeType.roundRect, { x: 4.05, y: 4.65, w: 4.67, h: 0.5, rectRadius: 0.1, fill: { color: theme.bg }, line: { color: theme.light, transparency: 25 } });
  slide.addText("One source of truth for care delivery and compliance", { x: 4.2, y: 4.8, w: 4.35, h: 0.18, fontFace: "Arial", fontSize: 11, bold: true, color: theme.primary, align: "center", margin: 0 });
  addBadge(slide, pres, theme, 7);
  return slide;
}

module.exports = { createSlide };
