const { addScreenshot } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: theme.bg };
  slide.addShape(pres.ShapeType.rect, { x: 6.35, y: 0, w: 3.65, h: 5.625, fill: { color: theme.primary }, line: { color: theme.primary } });
  slide.addShape(pres.ShapeType.ellipse, { x: 7.1, y: 0.55, w: 2.15, h: 2.15, fill: { color: theme.secondary, transparency: 12 }, line: { color: theme.secondary, transparency: 100 } });
  slide.addShape(pres.ShapeType.ellipse, { x: 8.15, y: 3.35, w: 1.25, h: 1.25, fill: { color: theme.accent }, line: { color: theme.accent } });
  slide.addText("OASIS", { x: 0.65, y: 0.58, w: 2, h: 0.35, fontFace: "Arial", fontSize: 15, bold: true, color: theme.primary, charSpacing: 3, margin: 0 });
  slide.addText("Group Home\nManagement System", { x: 0.65, y: 1.45, w: 5.3, h: 1.45, fontFace: "Georgia", fontSize: 34, bold: true, color: theme.primary, margin: 0, breakLine: false, fit: "shrink" });
  slide.addText("A connected workflow for resident care, staff documentation, safety, and operational oversight.", { x: 0.68, y: 3.25, w: 4.8, h: 0.75, fontFace: "Arial", fontSize: 17, color: theme.secondary, margin: 0, fit: "shrink" });
  slide.addText("Application flow presentation", { x: 0.68, y: 4.65, w: 3.5, h: 0.25, fontFace: "Arial", fontSize: 11, bold: true, color: theme.accent, margin: 0 });
  addScreenshot(slide, pres, theme, "ui/screen copy 3.png", 6.75, 1.1, 2.85, 2.28);
  slide.addText("LIV Oasis Health Services", { x: 6.75, y: 4.85, w: 2.7, h: 0.25, fontFace: "Arial", fontSize: 11, color: "FFFFFF", margin: 0, align: "center" });
  return slide;
}

module.exports = { createSlide };
