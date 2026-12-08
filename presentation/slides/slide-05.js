const { addBadge, addTitle, addScreenshot } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: "FFFFFF" };
  addTitle(slide, theme, "04 / Documentation", "Care documentation is structured for real shifts", "The system replaces fragmented paper notes with consistent, reviewable records.");
  addScreenshot(slide, pres, theme, "ui/screen copy 5.png", 0.55, 1.67, 3.25, 3.6);
  addScreenshot(slide, pres, theme, "ui/screen copy 6.png", 4.03, 1.67, 3.25, 3.6);
  addScreenshot(slide, pres, theme, "ui/screen copy 8.png", 7.51, 1.67, 1.95, 3.6);
  slide.addText("Resident notes + observations", { x: 0.55, y: 5.27, w: 2.7, h: 0.2, fontFace: "Arial", fontSize: 11, bold: true, color: theme.primary, margin: 0, fit: "shrink" });
  slide.addText("Medication & handover", { x: 4.03, y: 5.27, w: 2.4, h: 0.2, fontFace: "Arial", fontSize: 11, bold: true, color: theme.primary, margin: 0 });
  slide.addText("Incident details", { x: 7.51, y: 5.27, w: 1.8, h: 0.2, fontFace: "Arial", fontSize: 11, bold: true, color: theme.primary, margin: 0 });
  slide.addText("Notes support rich observations, lists, emphasis, and consistent shift documentation.", { x: 0.65, y: 5.48, w: 8.2, h: 0.18, fontFace: "Arial", fontSize: 9.5, color: theme.secondary, margin: 0, align: "center", fit: "shrink" });
  addBadge(slide, pres, theme, 5);
  return slide;
}

module.exports = { createSlide };
