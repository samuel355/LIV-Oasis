const { addBadge, addTitle, addScreenshot } = require("./helpers");

function createSlide(pres, theme) {
  const slide = pres.addSlide();
  slide.background = { color: "FFFFFF" };
  addTitle(slide, theme, "02 / Daily orientation", "The dashboard turns records into a daily plan", "A role-aware home screen gives staff a fast starting point.");
  addScreenshot(slide, pres, theme, "ui/screen copy 4.png", 0.55, 1.75, 5.55, 3.5);
  const items = [
    ["Live operational view", "Resident totals, active staff, care documentation, and open incidents."],
    ["Fast actions", "Create a resident note, log an incident, search for a resident, or open notifications."],
    ["Attention signals", "Notifications and status indicators surface work that should not be missed."]
  ];
  items.forEach((item, i) => {
    const y = 1.82 + i * 1.02;
    slide.addShape(pres.ShapeType.ellipse, { x: 6.55, y: y + 0.04, w: 0.3, h: 0.3, fill: { color: i === 1 ? theme.accent : theme.secondary }, line: { color: i === 1 ? theme.accent : theme.secondary } });
    slide.addText(item[0], { x: 7.02, y, w: 2.25, h: 0.25, fontFace: "Arial", fontSize: 15, bold: true, color: theme.primary, margin: 0 });
    slide.addText(item[1], { x: 7.02, y: y + 0.35, w: 2.3, h: 0.43, fontFace: "Arial", fontSize: 11, color: theme.secondary, margin: 0, fit: "shrink" });
  });
  addBadge(slide, pres, theme, 3);
  return slide;
}

module.exports = { createSlide };
