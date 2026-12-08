const { addBadge } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: theme.primary };
  slide.addShape(pres.ShapeType.ellipse, { x: 7.9, y: -0.5, w: 2.8, h: 2.8, fill: { color: theme.secondary, transparency: 8 }, line: { color: theme.secondary, transparency: 100 } });
  slide.addShape(pres.ShapeType.ellipse, { x: -0.45, y: 4.25, w: 1.55, h: 1.55, fill: { color: theme.accent }, line: { color: theme.accent } });
  slide.addText("The outcome", { x: 0.7, y: 0.8, w: 2.5, h: 0.3, fontFace: "Arial", fontSize: 13, bold: true, color: theme.accent, charSpacing: 1.4, margin: 0 });
  slide.addText("Better records.\nSafer care.\nClearer decisions.", { x: 0.7, y: 1.35, w: 5.7, h: 1.75, fontFace: "Georgia", fontSize: 35, bold: true, color: "FFFFFF", margin: 0, breakLine: false, fit: "shrink" });
  slide.addText("Oasis brings the daily reality of a group home into one calm, connected workflow—so staff can focus on people and leaders can act on facts.", { x: 0.72, y: 3.55, w: 5.7, h: 0.85, fontFace: "Arial", fontSize: 17, color: theme.bg, margin: 0, fit: "shrink" });
  slide.addShape(pres.ShapeType.roundRect, { x: 6.95, y: 2.0, w: 2.05, h: 1.2, rectRadius: 0.15, fill: { color: theme.bg }, line: { color: theme.bg } });
  slide.addText("LIV\nOASIS", { x: 7.2, y: 2.3, w: 1.55, h: 0.55, fontFace: "Arial", fontSize: 21, bold: true, color: theme.primary, align: "center", margin: 0 });
  slide.addText("Group Home Management System", { x: 6.7, y: 3.65, w: 2.6, h: 0.3, fontFace: "Arial", fontSize: 11, color: "FFFFFF", align: "center", margin: 0 });
  addBadge(slide, pres, theme, 8);
  return slide;
}

module.exports = { createSlide };
