var assert = require("node:assert/strict");
var fs = require("node:fs");
var path = require("node:path");
var muhammara = require("@muhammara/native-with-source");
var { pdfDateToXmp } = require("../../../native-core/lib/xmp");
var { readStreamString } = require("../../../native-core/lib/content-stream");
var { withTickingClock } = require("../helpers/tickingClock");

var Recipe = muhammara.Recipe;
var START = Date.UTC(2001, 1, 3, 4, 5, 6);
var ICC = path.join(__dirname, "../TestMaterials/icc/sRGB-v2-micro.icc");

/**
 * Returns the path of an output file of these tests.
 * @param {string} name The file name without extension.
 * @returns {string} The path.
 */
function out(name) {
  var file = path.join(__dirname, "../output", "info-dates-" + name + ".pdf");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}

/**
 * Writes a two page PDF to append and edit pages from.
 * @returns {string} The path of the PDF.
 */
function source() {
  var file = out("source");
  var recipe = new Recipe("new", file);
  recipe.createPage(200, 300).endPage().createPage(200, 300).endPage();
  recipe.endPDF();
  return file;
}

/**
 * Reads the dates of the Info dictionary and of the XMP packet that a reader
 * of a PDF sees, which are those of its last revision.
 * @param {string|Buffer} pdf The path or the bytes of the PDF.
 * @returns {{info: Object<string, string>, xmp: Object<string, string>}} The
 *   Info dates and the XMP dates, by key; a missing one is undefined.
 */
function datesOf(pdf) {
  var reader = muhammara.createReader(
    Buffer.isBuffer(pdf) ? new muhammara.PDFRStreamForBuffer(pdf) : pdf,
  );
  try {
    var info = {};
    var dictionary = reader.queryDictionaryObject(reader.getTrailer(), "Info");
    if (dictionary) {
      ["CreationDate", "ModDate"].forEach((key) => {
        var value = dictionary.toJSObject()[key];
        if (value) info[key] = value.value;
      });
    }
    var xmp = {};
    var root = reader.queryDictionaryObject(reader.getTrailer(), "Root");
    var metadata = reader.queryDictionaryObject(root, "Metadata");
    if (metadata) {
      var packet = readStreamString(reader, metadata.toPDFStream());
      ["CreateDate", "ModifyDate", "MetadataDate"].forEach((key) => {
        var match = packet.match(new RegExp("<xmp:" + key + ">([^<]*)<"));
        if (match) xmp[key] = match[1];
      });
    }
    return { info, xmp };
  } finally {
    reader.end();
  }
}

/**
 * Asserts that the Info dictionary of a PDF has the dates of its XMP packet,
 * or, for PDF/A-4, that it has no dates.
 * @param {string|Buffer} pdf The path or the bytes of the PDF.
 * @param {Object} [options] How to read the PDF.
 * @param {boolean} [options.withoutInfo] The level has no Info dictionary.
 * @returns {void}
 */
function assertDatesMatch(pdf, options = {}) {
  var { info, xmp } = datesOf(pdf);
  assert.ok(xmp.ModifyDate, "the XMP packet has a ModifyDate");
  assert.ok(xmp.CreateDate, "the XMP packet has a CreateDate");
  assert.equal(xmp.MetadataDate, xmp.ModifyDate, "XMP MetadataDate");
  if (options.withoutInfo) {
    assert.deepEqual(info, {}, "PDF/A-4 has no Info dates");
    return;
  }
  [
    ["ModDate", "ModifyDate"],
    ["CreationDate", "CreateDate"],
  ].forEach(([infoKey, xmpKey]) => {
    assert.ok(info[infoKey], "the Info dictionary has a " + infoKey);
    assert.equal(
      new Date(pdfDateToXmp(info[infoKey])).toISOString(),
      new Date(xmp[xmpKey]).toISOString(),
      "Info " + infoKey + " " + info[infoKey] + " vs XMP " + xmpKey,
    );
  });
}

// the steps of a Recipe that can write a pass, a revision or a whole new file
// after the one that writes the Info dictionary and the XMP packet; a comment
// on a new PDF goes on its first page, see newPdf()
var steps = {
  comment: (recipe) =>
    recipe.isNewPDF || recipe.editPage(1).comment("note", 72, 100).endPage(),
  bookmark: (recipe) => recipe.bookmark("One", 1),
  appendPage: (recipe, pdf) => recipe.appendPage(pdf, 1),
  deletePage: (recipe) => recipe.deletePage(1),
};

var levels = {
  xmp: { xmp: true },
  "PDF/A-3b": { pdfa: { level: Recipe.PdfA.A3B, iccProfile: ICC } },
  "PDF/A-4": { pdfa: { level: Recipe.PdfA.A4, iccProfile: ICC } },
};

// deletePage() applies to an existing PDF and does not combine with
// appendPage()
var newPdfCases = [
  [],
  ["comment"],
  ["bookmark"],
  ["appendPage"],
  ["comment", "bookmark", "appendPage"],
];

/**
 * Writes the two pages of a new PDF, with a comment on the first if the steps
 * have one, and then the steps.
 * @param {Recipe} recipe The Recipe of a new PDF.
 * @param {string[]} names The steps.
 * @param {string} pdf A PDF to append pages from.
 * @returns {void}
 */
function newPdf(recipe, names, pdf) {
  recipe.createPage(200, 300);
  if (names.includes("comment")) recipe.comment("note", 72, 100);
  recipe.endPage();
  recipe.createPage(200, 300).endPage();
  names.forEach((name) => steps[name](recipe, pdf));
}

/**
 * Names a combination of steps.
 * @param {string[]} names The steps.
 * @returns {string} The name.
 */
function label(names) {
  return names.length ? names.join(" + ") : "no other step";
}

describe("Recipe Info and XMP dates", function () {
  var pdf;
  before(function () {
    pdf = source();
  });

  Object.keys(levels).forEach((level) => {
    describe("a new " + level + " PDF", function () {
      newPdfCases.forEach((names) => {
        it("match with " + label(names), function () {
          var file = out(level.replace(/\W/g, "") + "-" + names.join("-"));
          withTickingClock(START, () => {
            var recipe = new Recipe("new", file, levels[level]);
            newPdf(recipe, names, pdf);
            recipe.endPDF();
          });
          assertDatesMatch(file, {
            withoutInfo: level === "PDF/A-4",
          });
        });
      });
    });
  });

  describe("an edited PDF with the xmp option", function () {
    [
      [],
      ["comment"],
      ["bookmark"],
      ["appendPage"],
      ["deletePage"],
      ["comment", "bookmark", "deletePage"],
    ].forEach((names) => {
      it("match with " + label(names), function () {
        var file = out("edited-" + names.join("-"));
        withTickingClock(START, () => {
          var recipe = new Recipe(pdf, file, { xmp: true });
          names.forEach((name) => steps[name](recipe, pdf));
          recipe.endPDF();
        });
        assertDatesMatch(file);
      });
    });
  });

  describe("a new PDF written to a Buffer", function () {
    newPdfCases.forEach((names) => {
      ["xmp", "PDF/A-3b"].forEach((level) => {
        it(level + " dates match with " + label(names), function () {
          var bytes = withTickingClock(START, () => {
            var recipe = new Recipe(
              Buffer.from("new"),
              undefined,
              levels[level],
            );
            newPdf(recipe, names, pdf);
            return recipe.endPDF((output) => output);
          });
          assertDatesMatch(bytes);
        });
      });
    });
  });
});
