const fs = require("fs");
const path = require("path");
const { expect } = require("chai");
const muhammara = require("@muhammara/native-with-source");
const Recipe = muhammara.Recipe;

/**
 * Count the open descriptors of this process that point at a file.
 * @param {string} file - The file path.
 * @returns {number} The number of open descriptors.
 */
function countOpenDescriptors(file) {
  return fs.readdirSync("/proc/self/fd").filter((fd) => {
    try {
      return fs.readlinkSync(`/proc/self/fd/${fd}`) === file;
    } catch (_) {
      return false;
    }
  }).length;
}

describe("Modify in Place", () => {
  it("Add something to an existing pdf and overwrite it.", (done) => {
    const src = path.join(__dirname, "../TestMaterials/recipe/test.pdf");
    const output = path.join(
      __dirname,
      "../output/Add something to an existing and overwrite it.pdf",
    );
    const rs = fs.createReadStream(src);
    const cp = fs.createWriteStream(output);
    rs.pipe(cp);
    cp.on("finish", () => {
      const recipe = new Recipe(output);
      recipe
        .info({
          author: "wahaha",
        })
        .editPage(1)
        .text("Add some texts to an existing pdf file", 150, 300)
        .text(`${new Date()}`, 150, 350)
        .circle("center", 100, 60, {
          stroke: "#3b7721",
          fill: "#0e0e0e",
          opacity: 0.4,
        })
        .circle("center", 100, 30, {
          stroke: "#0032FF",
        })
        .rectangle("center", "center", 450, 450, {
          color: [255, 0, 255],
          opacity: 0.2,
        })
        .comment("Add 1st comment annotaion", 200, 300)
        .endPage();
      recipe
        .editPage(2)
        .comment("Add 2nd comment annotaion", 200, 100)
        .endPage()
        .endPDF(done);
    });
  });

  (fs.existsSync("/proc/self/fd") ? it : it.skip)(
    "releases the source file when a source without xref fails to open",
    () => {
      const fixture = fs.readFileSync(
        path.join(__dirname, "../TestMaterials/recipe/AcroFormEdgeCases.pdf"),
      );
      const broken = path.join(__dirname, "../output/modify-no-xref.pdf");
      fs.writeFileSync(
        broken,
        fixture.subarray(0, fixture.lastIndexOf("xref")),
      );
      const attempts = [
        () =>
          new Recipe(broken, path.join(__dirname, "../output/no-xref-out.pdf")),
        () => new Recipe(broken),
        () => muhammara.createReader(broken),
        () => muhammara.createWriterToModify(broken),
      ];
      attempts.forEach((attempt) => {
        for (let i = 0; i < 5; i++) {
          expect(attempt).to.throw();
        }
      });
      // no gc: the descriptors must be closed by the failure path itself
      expect(countOpenDescriptors(path.resolve(broken))).to.equal(0);
    },
  );
});
