const path = require("path");
const fs = require("fs");
const { expect } = require("chai");
const muhammara = require("@muhammara/native-with-source");
const Recipe = muhammara.Recipe;

describe("Insert Pages", () => {
  // https://github.com/galkahana/HummusJS/blob/d4aec0ea9200f702ccea9fcada5a3e955feef65e/src/PDFWriterDriver.cpp#L861
  // https://github.com/galkahana/HummusJS/blob/5d6537c8ab5f1e607efccba49016e56a15e9399b/src/deps/PDFWriter/PDFDocumentHandler.cpp#L664
  it("Insert page from other pdf", (done) => {
    const src = path.join(__dirname, "../TestMaterials/recipe/test.pdf");
    const longPDF = path.join(
      __dirname,
      "../TestMaterials/recipe/compressed.tracemonkey-pldi-09.pdf",
    );
    const output = path.join(
      __dirname,
      "../output/Insert page from other pdf.pdf",
    );
    fs.rmSync(output, { force: true });
    const recipe = new Recipe(src, output);
    recipe
      .insertPage(0, longPDF, 3)
      .insertPage(2, longPDF, 3)
      .insertPage(1, longPDF, 10)
      .insertPage(1, longPDF, 4)
      .insertPage(1, longPDF, 2)
      .insertPage(1, longPDF, 2)
      .endPDF(done);
  });

  it("Insert page from other pdf (revert)", (done) => {
    const primary = path.join(
      __dirname,
      "../TestMaterials/recipe/compressed.tracemonkey-pldi-09.pdf",
    );
    const insertSrc = path.join(__dirname, "../TestMaterials/recipe/test.pdf");
    const output = path.join(
      __dirname,
      "../output/Insert page from other pdf (revert).pdf",
    );
    fs.rmSync(output, { force: true });
    const recipe = new Recipe(primary, output);
    for (let page = 1; page <= 14; page++) {
      recipe.insertPage(page, insertSrc, 2);
    }
    recipe.insertPage(14, insertSrc, 1);
    recipe.insertPage(2, insertSrc, 2);
    recipe.endPDF(done);
  });

  // https://github.com/julianhille/MuhammaraJS/issues/1092
  it("keeps appended pages and inserts after them", () => {
    const onePagePdf = (name, width) => {
      const file = path.join(__dirname, `../output/insert-append-${name}.pdf`);
      new Recipe("new", file).createPage(width, 100).endPage().endPDF();
      return file;
    };
    const appended = onePagePdf("appended", 200);
    const inserted = onePagePdf("inserted", 300);
    const output = path.join(__dirname, "../output/insert-append.pdf");
    fs.rmSync(output, { force: true });

    new Recipe("new", output)
      .createPage(100, 100)
      .endPage()
      .appendPage(appended)
      .insertPage(0, inserted, 1)
      .insertPage(2, inserted, 1)
      .endPDF();

    const reader = muhammara.createReader(output);
    const widths = [];
    for (let i = 0; i < reader.getPagesCount(); i++) {
      widths.push(reader.parsePage(i).getMediaBox()[2]);
    }
    expect(widths).to.deep.equal([300, 100, 200, 300]);
  });
});
