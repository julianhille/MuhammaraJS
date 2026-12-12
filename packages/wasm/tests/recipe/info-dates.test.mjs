// Ports tests/recipe/info-dates.js.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMuhammaraWasm } from "../../index.js";
import { PdfA } from "../../lib/pdfa.js";
import { pdfDateToXmp } from "../../lib/xmp.js";
import { getRecipe } from "./recipe.mjs";
import { writeOutput } from "../testOutput.mjs";
import { withTickingClock } from "../tickingClock.mjs";

var muhammara;
var Recipe;
var START = Date.UTC(2001, 1, 3, 4, 5, 6);
var ICC = readFileSync(
  new URL(
    "../../../native-with-source/tests/TestMaterials/icc/sRGB-v2-micro.icc",
    import.meta.url,
  ),
);

/**
 * Reads the bytes of a stream as a latin1 string.
 * @param {Object} reader The reader.
 * @param {Object} stream The stream.
 * @returns {string} The decoded bytes.
 */
function readStream(reader, stream) {
  var bytes = reader.startReadingFromStream(stream);
  var text = "";
  while (bytes.notEnded()) {
    var chunk = bytes.read(65536);
    if (!chunk?.length) break;
    text += Buffer.from(chunk).toString("latin1");
  }
  return text;
}

/**
 * Reads the dates of the Info dictionary and of the XMP packet that a reader
 * of a PDF sees, which are those of its last revision.
 * @param {Uint8Array} pdf The PDF.
 * @returns {{info: Object<string, string>, xmp: Object<string, string>}} The
 *   Info dates and the XMP dates, by key; a missing one is undefined.
 */
function datesOf(pdf) {
  var reader = muhammara.createReader(pdf);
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
      var packet = readStream(reader, metadata.toPDFStream());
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
 * @param {Uint8Array} pdf The PDF.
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
  comment: (recipe, isNew) =>
    isNew || recipe.editPage(1).comment("note", 72, 100).endPage(),
  bookmark: (recipe) => recipe.bookmark("One", 1),
  appendPage: (recipe) => recipe.appendPage("info-dates-source", 1),
  deletePage: (recipe) => recipe.deletePage(1),
};

var levels = {
  xmp: { xmp: true },
  "PDF/A-3b": { pdfa: { level: PdfA.A3B, iccProfile: ICC } },
  "PDF/A-4": { pdfa: { level: PdfA.A4, iccProfile: ICC } },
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
 * @returns {void}
 */
function newPdf(recipe, names) {
  recipe.createPage(200, 300);
  if (names.includes("comment")) recipe.comment("note", 72, 100);
  recipe.endPage();
  recipe.createPage(200, 300).endPage();
  names.forEach((name) => steps[name](recipe, true));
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
  var source;
  before(async function () {
    muhammara = await createMuhammaraWasm();
    Recipe = await getRecipe();
    source = new Recipe()
      .createPage(200, 300)
      .endPage()
      .createPage(200, 300)
      .endPage()
      .endPDF();
    Recipe.registerPdf("info-dates-source", source);
  });

  Object.keys(levels).forEach((level) => {
    describe("a new " + level + " PDF", function () {
      newPdfCases.forEach((names) => {
        it("match with " + label(names), function () {
          var bytes = withTickingClock(START, () => {
            var recipe = new Recipe(levels[level]);
            newPdf(recipe, names);
            return recipe.endPDF();
          });
          writeOutput(
            "info-dates-" + level.replace(/\W/g, "") + "-" + names.join("-"),
            bytes,
          );
          assertDatesMatch(bytes, {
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
        var bytes = withTickingClock(START, () => {
          var recipe = new Recipe(source, { xmp: true });
          names.forEach((name) => steps[name](recipe, false));
          return recipe.endPDF();
        });
        writeOutput("info-dates-edited-" + names.join("-"), bytes);
        assertDatesMatch(bytes);
      });
    });
  });
});
