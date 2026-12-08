function addBadge(slide, pres, theme, number) {
  slide.addShape(pres.ShapeType.ellipse, {
    x: 9.3, y: 5.1, w: 0.4, h: 0.4,
    fill: { color: theme.accent },
    line: { color: theme.accent }
  });
  slide.addText(String(number).padStart(2, "0"), {
    x: 9.3, y: 5.1, w: 0.4, h: 0.4,
    fontFace: "Arial", fontSize: 10, bold: true,
    color: "FFFFFF", align: "center", valign: "mid", margin: 0
  });
}

function addTitle(slide, theme, eyebrow, title, subtitle) {
  slide.addText(eyebrow.toUpperCase(), {
    x: 0.55, y: 0.32, w: 3.8, h: 0.22,
    fontFace: "Arial", fontSize: 10, bold: true,
    color: theme.accent, charSpacing: 1.4, margin: 0
  });
  slide.addText(title, {
    x: 0.55, y: 0.62, w: 8.4, h: 0.55,
    fontFace: "Georgia", fontSize: 28, bold: true,
    color: theme.primary, margin: 0, fit: "shrink"
  });
  if (subtitle) slide.addText(subtitle, {
    x: 0.55, y: 1.2, w: 8.4, h: 0.35,
    fontFace: "Arial", fontSize: 13,
    color: theme.secondary, margin: 0, fit: "shrink"
  });
}

function addCard(slide, pres, theme, x, y, w, h, title, body, accent) {
  slide.addShape(pres.ShapeType.roundRect, {
    x, y, w, h, rectRadius: 0.12,
    fill: { color: "FFFFFF" },
    line: { color: theme.light, transparency: 45, width: 1 }
  });
  slide.addShape(pres.ShapeType.ellipse, {
    x: x + 0.2, y: y + 0.2, w: 0.34, h: 0.34,
    fill: { color: accent || theme.accent }, line: { color: accent || theme.accent }
  });
  slide.addText(title, {
    x: x + 0.68, y: y + 0.2, w: w - 0.88, h: 0.28,
    fontFace: "Arial", fontSize: 15, bold: true,
    color: theme.primary, margin: 0, fit: "shrink"
  });
  slide.addText(body, {
    x: x + 0.2, y: y + 0.68, w: w - 0.4, h: h - 0.85,
    fontFace: "Arial", fontSize: 11,
    color: theme.secondary, breakLine: false,
    margin: 0, valign: "top", fit: "shrink"
  });
}

function addScreenshot(slide, pres, theme, path, x, y, w, h) {
  slide.addShape(pres.ShapeType.roundRect, {
    x: x - 0.05, y: y - 0.05, w: w + 0.1, h: h + 0.1,
    rectRadius: 0.12, fill: { color: "FFFFFF" },
    line: { color: theme.light, transparency: 40, width: 1 },
    shadow: { type: "outer", color: "006D77", opacity: 0.12, blur: 2, angle: 45, distance: 1 }
  });
  slide.addImage({ path, x, y, w, h });
}

module.exports = { addBadge, addTitle, addCard, addScreenshot };
