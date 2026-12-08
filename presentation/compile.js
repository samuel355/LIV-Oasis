const pptxgen = require("pptxgenjs");
const path = require("path");

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9";
pres.author = "LIV Oasis Health Services";
pres.subject = "Oasis Group Home Management System application flow";
pres.title = "Oasis Group Home Management System";
pres.company = "LIV Oasis Health Services";
pres.lang = "en-CA";
pres.theme = {
  headFontFace: "Georgia",
  bodyFontFace: "Arial",
  lang: "en-CA"
};
pres.defineSlideMaster({
  title: "MASTER",
  background: { color: "EDF6F9" },
  objects: []
});

const theme = {
  primary: "006D77",
  secondary: "006D77",
  accent: "E29578",
  light: "83C5BE",
  bg: "EDF6F9"
};

for (let i = 1; i <= 8; i++) {
  const num = String(i).padStart(2, "0");
  require(path.join(__dirname, "slides", `slide-${num}.js`)).createSlide(pres, theme);
}

pres.writeFile({ fileName: path.join(__dirname, "output", "oasis-application-flow.pptx") });
