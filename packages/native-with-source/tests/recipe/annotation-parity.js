var assert = require("node:assert/strict");
var fs = require("node:fs");
var os = require("node:os");
var path = require("node:path");
var muhammara = require("@muhammara/native-with-source");
var { writeOutput } = require("../helpers/testOutput");

function readAnnotations(reader, pageIndex = 0) {
  var page = reader.parsePage(pageIndex).getDictionary();
  return reader
    .queryDictionaryObject(page, "Annots")
    .toPDFArray()
    .toJSArray()
    .map(function (reference) {
      var id = reference.toPDFIndirectObjectReference().getObjectID();
      return {
        id: id,
        dictionary: reader.parseNewObject(id).toPDFDictionary().toJSObject(),
      };
    });
}

function readPageContent(reader, pageIndex = 0) {
  var page = reader.parsePage(pageIndex).getDictionary();
  var contents = reader.queryDictionaryObject(page, "Contents");
  var streams =
    contents.getType() === muhammara.ePDFObjectArray
      ? contents
          .toPDFArray()
          .toJSArray()
          .map(function (reference) {
            return reader.parseNewObject(
              reference.toPDFIndirectObjectReference().getObjectID(),
            );
          })
      : [contents];
  return streams
    .map(function (stream) {
      var input = reader.startReadingFromStream(stream.toPDFStream());
      var bytes = [];
      while (input.notEnded()) bytes.push(...input.read(4096));
      return Buffer.from(bytes).toString("latin1");
    })
    .join("\n");
}

function subtypes(annotations) {
  return annotations.map(function (annotation) {
    return annotation.dictionary.Subtype.toString();
  });
}

/** Decodes the form streams that contain an edited page's drawn content. */
function readPageForms(reader, pageIndex = 0) {
  var page = reader.parsePage(pageIndex).getDictionary();
  var resources = reader
    .queryDictionaryObject(page, "Resources")
    .toPDFDictionary();
  var forms = reader
    .queryDictionaryObject(resources, "XObject")
    .toPDFDictionary()
    .toJSObject();
  return Object.values(forms)
    .map(function (reference) {
      var stream = reader
        .parseNewObject(reference.toPDFIndirectObjectReference().getObjectID())
        .toPDFStream();
      var input = reader.startReadingFromStream(stream);
      var bytes = [];
      while (input.notEnded()) bytes.push(...input.read(4096));
      return Buffer.from(bytes).toString("latin1");
    })
    .join("\n");
}

/** Reads a numeric PDF array entry, such as Rect or QuadPoints. */
function numbers(object) {
  return object
    .toPDFArray()
    .toJSArray()
    .map(function (value) {
      return value.toNumber();
    });
}

describe("Recipe annotation parity", function () {
  var directory;
  var output;
  var outputName;
  var reader;

  beforeEach(function () {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "annotation-parity-"));
    output = path.join(directory, "annotations.pdf");
    outputName =
      "annotation-parity-" +
      this.currentTest.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
  });

  afterEach(function () {
    if (reader) reader.end();
    reader = undefined;
    fs.rmSync(directory, { recursive: true, force: true });
  });

  /**
   * Finalizes the output, copies it to tests/output for review, and reads the
   * first page's annotations.
   * @param {Recipe} recipe The Recipe to finish.
   * @returns {Promise<object[]>} The first page's annotations.
   */
  async function finish(recipe) {
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    return readAnnotations(reader);
  }

  ["new", "edited"].forEach(function (mode) {
    [false, true].forEach(function (html) {
      it(`clips ${html ? "HTML" : "plain"} text markup to the box on ${mode} pages`, async function () {
        var source = path.join(directory, "source.pdf");
        await new Promise(function (resolve) {
          new muhammara.Recipe("new", source)
            .createPage(300, 300)
            .endPage()
            .endPDF(resolve);
        });
        writeOutput(`${outputName}-source`, fs.readFileSync(source));
        var recipe = new muhammara.Recipe(
          mode === "new" ? "new" : source,
          output,
        );
        if (mode === "new") recipe.createPage(300, 300);
        else recipe.editPage(1);
        ["left", "center", "right"].forEach(function (alignment, index) {
          recipe.text(
            "This sentence is much wider than the clipped text box.",
            50,
            40 + index * 70,
            {
              size: 14,
              html,
              opacity: index === 1 ? 0.5 : 1,
              highlight: true,
              squiggly: true,
              textBox: {
                width: 100,
                height: 24,
                lineHeight: 24,
                wrap: "clip",
                textAlign: `${alignment} top`,
              },
            },
          );
        });
        var annotations = await finish(recipe);
        assert.equal(annotations.length, 6);
        annotations.forEach(function (annotation, index) {
          var top = 300 - (40 + Math.floor(index / 2) * 70);
          var bottom = top - 24;
          var rect = annotation.dictionary.Rect.toPDFArray()
            .toJSArray()
            .map(function (value) {
              return value.toNumber();
            });
          assert.ok(
            rect[0] >= 49.99 && rect[2] <= 150.01 && rect[2] > rect[0],
            `horizontal bounds: ${rect}`,
          );
          assert.ok(
            rect[1] >= bottom - 0.01 && rect[3] <= top + 0.01,
            `vertical bounds: ${rect}`,
          );
          annotation.dictionary.QuadPoints.toPDFArray()
            .toJSArray()
            .forEach(function (value, coordinate) {
              var number = value.toNumber();
              assert.ok(
                coordinate % 2
                  ? number >= bottom - 0.01 && number <= top + 0.01
                  : number >= 49.99 && number <= 150.01,
              );
            });
        });
      });
    });
  });

  ["new", "edited"].forEach(function (mode) {
    [false, true].forEach(function (html) {
      it(`clips ${html ? "HTML" : "plain"} text links to the box on ${mode} pages`, async function () {
        var source = path.join(directory, "source.pdf");
        await new Promise(function (resolve) {
          new muhammara.Recipe("new", source)
            .createPage(300, 300)
            .endPage()
            .endPDF(resolve);
        });
        writeOutput(`${outputName}-source`, fs.readFileSync(source));
        var recipe = new muhammara.Recipe(
          mode === "new" ? "new" : source,
          output,
        );
        if (mode === "new") recipe.createPage(300, 300);
        else recipe.editPage(1);
        ["left", "center", "right"].forEach(function (alignment, index) {
          recipe.text(
            "OverlongClickableWordWithoutSpaces".repeat(3),
            50,
            40 + index * 70,
            {
              size: 14,
              html,
              opacity: index === 1 ? 0.5 : 1,
              link: `https://example.test/${index}`,
              textBox: {
                width: 100,
                height: 24,
                lineHeight: 24,
                wrap: "clip",
                textAlign: `${alignment} top`,
              },
            },
          );
        });
        var annotations = await finish(recipe);
        assert.deepEqual(
          annotations.map(function (annotation) {
            return annotation.dictionary.Subtype.toString();
          }),
          ["Link", "Link", "Link"],
        );
        annotations.forEach(function (annotation, index) {
          var top = 300 - (40 + index * 70);
          var rect = annotation.dictionary.Rect.toPDFArray()
            .toJSArray()
            .map(function (value) {
              return value.toNumber();
            });
          assert.ok(
            rect[0] >= 49.99 && rect[2] <= 150.01 && rect[2] > rect[0],
            `horizontal bounds: ${rect}`,
          );
          assert.ok(
            rect[1] >= top - 24.01 && rect[3] <= top + 0.01,
            `vertical bounds: ${rect}`,
          );
        });
      });
    });
  });

  it("keeps text links on their page across overflow callbacks", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(200, 200);
    var overflows = 0;
    recipe
      .layout("links", 20, 20, 100, 24, { columns: 1 })
      .text("First\nSecond\nThird", {
        size: 14,
        layout: "links",
        flow: false,
        link: "https://example.test",
        textBox: { lineHeight: 24 },
        overflow: function (currentRecipe) {
          overflows++;
          currentRecipe.endPage().createPage(200, 200);
          return { column: 0 };
        },
      });
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    assert.equal(overflows, 2);
    assert.equal(reader.getPagesCount(), 3);
    for (var index = 0; index < 3; index++) {
      assert.deepEqual(
        readAnnotations(reader, index).map(function (annotation) {
          return annotation.dictionary.Subtype.toString();
        }),
        ["Link"],
      );
    }
  });

  it("writes text links before onClip ends the page", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(200, 200);
    var clipped = false;
    recipe.text("First\nSecond", 20, 20, {
      size: 14,
      link: "https://example.test",
      textBox: {
        width: 100,
        height: 24,
        lineHeight: 24,
        clipIfExceedsBox: true,
        onClip: function (currentRecipe) {
          clipped = true;
          currentRecipe.endPage();
        },
      },
    });
    await new Promise(function (resolve) {
      recipe.endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    assert.equal(clipped, true);
    assert.deepEqual(
      readAnnotations(reader).map(function (annotation) {
        return annotation.dictionary.Subtype.toString();
      }),
      ["Link"],
    );
  });

  it("retains edited content when linked text overflows on the same page", async function () {
    var source = path.join(directory, "source.pdf");
    await new Promise(function (resolve) {
      new muhammara.Recipe("new", source)
        .createPage(300, 300)
        .endPage()
        .endPDF(resolve);
    });
    writeOutput(`${outputName}-source`, fs.readFileSync(source));
    var recipe = new muhammara.Recipe(source, output).editPage(1);
    var overflows = 0;
    recipe
      .layout("links", 20, 20, 100, 24, { columns: 1 })
      .text("First\nSecond\nThird", {
        size: 14,
        layout: "links",
        flow: false,
        link: "https://example.test",
        textBox: { lineHeight: 24 },
        overflow: function () {
          overflows++;
          return { column: [20, 20 + overflows * 50] };
        },
      });
    var annotations = await finish(recipe);
    assert.equal(overflows, 2);
    assert.equal(reader.getPagesCount(), 1);
    assert.deepEqual(
      annotations.map(function (annotation) {
        return annotation.dictionary.Subtype.toString();
      }),
      ["Link", "Link", "Link"],
    );
  });

  it("writes fractional and zero opacity while keeping the opaque default", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(595, 842);
    var opacities = [0.45, 0, 1, undefined];
    opacities.forEach(function (opacity, index) {
      recipe.annot(100, 200 + index * 30, "Highlight", {
        width: 200,
        height: 14,
        color: "#ffff00",
        opacity: opacity,
      });
    });
    var annotations = await finish(recipe);
    assert.equal(annotations.length, opacities.length);
    annotations.forEach(function (annotation, index) {
      var dictionary = annotation.dictionary;
      assert.equal(dictionary.Subtype.toString(), "Highlight");
      assert.equal(
        dictionary.CA ? dictionary.CA.toNumber() : 1,
        opacities[index] ?? 1,
      );
      assert.deepEqual(
        dictionary.C.toPDFArray()
          .toJSArray()
          .map(function (value) {
            return value.toNumber();
          }),
        [1, 1, 0],
      );
    });
  });

  it("links every comment and annot reply to its own parent dictionary", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(595, 842);
    var options = {
      title: "Review",
      replies: [
        { text: "Confirmed.", title: "Reviewer", opacity: 0.35 },
        { text: "Ready to publish.", title: "Editor" },
      ],
    };
    recipe.comment("Please review.", 300, 100, options);
    recipe.annot(300, 200, "Text", { ...options, text: "Please review." });
    recipe.comment("No replies.", 300, 300);
    recipe.comment("Empty replies.", 300, 400, { replies: [] });
    var annotations = await finish(recipe);
    // the annotation pass appends its objects to the file on their own line
    assert.doesNotMatch(fs.readFileSync(output, "latin1"), /%%EOF\d/);
    assert.equal(annotations.length, 8);
    [0, 3].forEach(function (index) {
      var parent = annotations[index];
      assert.equal(parent.dictionary.Contents.toText(), "Please review.");
      assert.equal(parent.dictionary.T.toText(), "Review");
      assert.equal(parent.dictionary.IRT, undefined);
      options.replies.forEach(function (reply, replyIndex) {
        var dictionary = annotations[index + replyIndex + 1].dictionary;
        assert.equal(dictionary.Subtype.toString(), "Text");
        assert.equal(dictionary.Contents.toText(), reply.text);
        assert.equal(dictionary.T.toText(), reply.title);
        assert.equal(
          dictionary.CA ? dictionary.CA.toNumber() : 1,
          reply.opacity ?? 1,
        );
        assert.equal(
          dictionary.IRT.toPDFIndirectObjectReference().getObjectID(),
          parent.id,
        );
        assert.equal(dictionary.RT.toString(), "R");
      });
    });
    assert.equal(annotations[0].dictionary.Name.toString(), "Comment");
    assert.equal(annotations[6].dictionary.Contents.toText(), "No replies.");
    assert.equal(annotations[7].dictionary.Contents.toText(), "Empty replies.");
    assert.doesNotThrow(() =>
      new muhammara.Recipe(Buffer.from("new"))
        .createPage(100, 100)
        .comment("Null reply.", 10, 10, { replies: [null] }),
    );
  });

  it("writes squiggly text markup options", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(595, 842);
    recipe.text("Review this text.", 50, 100, {
      squiggly: {
        text: "Needs review.",
        color: [255, 0, 0],
        opacity: 0.4,
        replies: [{ text: "Confirmed.", title: "Reviewer", opacity: 0.2 }],
      },
    });

    var annotations = await finish(recipe);
    assert.equal(annotations.length, 2);
    assert.equal(annotations[0].dictionary.Subtype.toString(), "Squiggly");
    assert.equal(annotations[0].dictionary.Contents.toText(), "Needs review.");
    assert.equal(annotations[0].dictionary.CA.toNumber(), 0.4);
    assert.deepEqual(
      annotations[0].dictionary.C.toPDFArray()
        .toJSArray()
        .map(function (value) {
          return value.toNumber();
        }),
      [1, 0, 0],
    );
    assert.equal(annotations[1].dictionary.Contents.toText(), "Confirmed.");
    assert.equal(annotations[1].dictionary.T.toText(), "Reviewer");
    assert.equal(annotations[1].dictionary.CA.toNumber(), 0.2);
    assert.equal(
      annotations[1].dictionary.IRT.toPDFIndirectObjectReference().getObjectID(),
      annotations[0].id,
    );
  });

  it("adds text markup only for requested options", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(595, 842);
    recipe.text("Marked text.", 50, 100, {
      highlight: true,
      underline: { text: "Underlined." },
      strikeOut: true,
      squiggly: false,
      title: "Reviewer",
    });
    recipe.text("Plain text.", 50, 200, { underline: false, highlight: false });
    recipe.registerFont(
      "arial",
      path.join(__dirname, "../TestMaterials/fonts/arial.ttf"),
    );
    recipe.text("<u>Decorated</u> <s>only</s>.", 50, 300, {
      font: "arial",
      html: true,
      size: 14,
      textBox: { width: 300 },
    });

    var annotations = await finish(recipe);
    assert.deepEqual(subtypes(annotations), [
      "Highlight",
      "Underline",
      "StrikeOut",
    ]);
    annotations.forEach(function (annotation) {
      assert.equal(annotation.dictionary.T.toText(), "Reviewer");
      assert.equal(
        annotation.dictionary.QuadPoints.toPDFArray().getLength(),
        8,
      );
    });
    assert.equal(annotations[1].dictionary.Contents.toText(), "Underlined.");
  });

  it("places text markup annotations from text options like native", async function () {
    var recipe = new muhammara.Recipe("new", output);
    recipe.registerFont(
      "arial",
      path.join(__dirname, "../TestMaterials/fonts/arial.ttf"),
    );
    recipe.createPage(400, 400);
    recipe
      .text("Hello", 50, 100, { font: "arial", underline: true })
      .text("Hello", 50, 150, {
        font: "arial",
        strikeOut: { color: "#0000ff", text: "cut" },
        title: "Editor",
      })
      .text("Hello", 50, 200, { font: "arial", highlight: true });
    var annotations = await finish(recipe);
    writeOutput("text-markup-annotations", fs.readFileSync(output));
    /** Reads a numeric PDF array from an annotation dictionary. */
    var numbers = (value) =>
      value
        .toPDFArray()
        .toJSArray()
        .map((item) => Number(item.toNumber().toFixed(3)));
    assert.deepEqual(
      annotations.map(({ dictionary }) => ({
        subtype: dictionary.Subtype.toString(),
        color: numbers(dictionary.C),
        rect: numbers(dictionary.Rect),
        quadPoints: numbers(dictionary.QuadPoints),
      })),
      [
        {
          subtype: "Underline",
          color: [0, 1, 0],
          rect: [50, 284.242, 81.374, 302.626],
          quadPoints: [50, 303, 81, 303, 50, 284, 81, 284],
        },
        {
          subtype: "StrikeOut",
          color: [0, 0, 1],
          rect: [50, 234.242, 81.374, 252.626],
          quadPoints: [50, 253, 81, 253, 50, 234, 81, 234],
        },
        {
          subtype: "Highlight",
          color: [1, 1, 0],
          rect: [50, 184.242, 81.374, 202.626],
          quadPoints: [50, 203, 81, 203, 50, 184, 81, 184],
        },
      ],
    );
    assert.equal(annotations[1].dictionary.Contents.toText(), "cut");
    assert.equal(annotations[1].dictionary.T.toText(), "Editor");
  });

  it("draws HTML underline and del as text-colored lines, not annotations", async function () {
    var recipe = new muhammara.Recipe("new", output);
    recipe.registerFont(
      "arial",
      path.join(__dirname, "../TestMaterials/fonts/arial.ttf"),
    );
    recipe.createPage(400, 400);
    recipe
      .text("<u>Hello</u>", 50, 100, { font: "arial", html: true })
      .text("<del>Hello</del>", 50, 150, {
        font: "arial",
        html: true,
        color: "#ff0000",
      });
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput("html-underline-strikeout-lines", fs.readFileSync(output));
    reader = muhammara.createReader(output);
    var page = reader.parsePage(0).getDictionary();
    assert.equal(page.exists("Annots"), false, "HTML markup is not annotated");
    var content = readPageContent(reader);
    var baselines = Array.from(
      content.matchAll(/1 0 0 1 50 ([\d.]+) Tm/g),
      (match) => Number(match[1]),
    );
    var lines = Array.from(
      content.matchAll(/([\d.]+) ([\d.]+) m\s+([\d.]+) ([\d.]+) l/g),
      (match) => match.slice(1).map(Number),
    );
    // Underline sits 0.1 and strike-out 0.2 text heights (13.132pt) from the baseline.
    assert.deepEqual(
      lines.map((line) => line.map((value) => Number(value.toFixed(3)))),
      [
        [
          50,
          Number((baselines[0] - 1.3132).toFixed(3)),
          81.374,
          Number((baselines[0] - 1.3132).toFixed(3)),
        ],
        [
          50,
          Number((baselines[1] + 2.6264).toFixed(3)),
          81.374,
          Number((baselines[1] + 2.6264).toFixed(3)),
        ],
      ],
    );
    assert.match(content, /\b2 w\b/, "lines are 2pt wide");
    assert.match(
      content,
      /0\.090196 0\.466667 0\.819608 RG/,
      "default text color",
    );
    assert.match(
      content,
      /(^|\s)1 0 0 RG\b/,
      "the del line uses the text color",
    );
  });

  it("rejects links between pages instead of queuing them on the next page", async function () {
    var recipe = new muhammara.Recipe("new", output)
      .createPage(595, 842)
      .endPage();
    assert.throws(function () {
      recipe.link("https://invalid.test", 50, 100, 80, 12);
    });
    recipe.createPage(595, 842).link("https://valid.test", 50, 100, 80, 12);
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    assert.equal(readAnnotations(reader, 1).length, 1);
  });

  it("writes the declared annotation flags", async function () {
    var recipe = new muhammara.Recipe("new", output)
      .createPage(200, 200)
      .annot(10, 10, "Square", {
        width: 5,
        height: 5,
        flag: muhammara.Recipe.AnnotFlag.LOCKED_CONTENTS,
      })
      .annot(20, 10, "Square", { width: 5, height: 5, flag: "ReadOnly" });
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    assert.deepEqual(
      readAnnotations(reader).map(
        (annotation) => annotation.dictionary.F.value,
      ),
      [512, 64],
    );
  });

  it("writes lower-case markup subtypes with their PDF casing and color", async function () {
    var recipe = new muhammara.Recipe("new", output)
      .createPage(200, 200)
      .annot(10, 10, "highlight", { width: 50, height: 10 });
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    var dictionary = readAnnotations(reader)[0].dictionary;
    assert.equal(dictionary.Subtype.value, "Highlight");
    assert.deepEqual(
      dictionary.C.toJSArray().map((value) => value.value),
      [1, 1, 0],
    );
  });

  it('centers a link at "center" coordinates', async function () {
    var recipe = new muhammara.Recipe("new", output)
      .createPage(200, 200)
      .link("https://center.test", "center", "center", 10, 10);
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    writeOutput(outputName, fs.readFileSync(output));
    reader = muhammara.createReader(output);
    var rect = readAnnotations(reader)[0]
      .dictionary.Rect.toJSArray()
      .map((value) => value.value);
    assert.deepEqual(rect, [100, 90, 110, 100]);
  });

  [false, true].forEach(function (html) {
    [1, 0.5].forEach(function (opacity) {
      it(`covers each justified ${html ? "HTML" : "plain"} line with markup at opacity ${opacity}`, async function () {
        var recipe = new muhammara.Recipe("new", output).createPage(300, 300);
        var highlight = { text: "Check." };
        recipe.text("alpha beta gamma delta epsilon", 50, 50, {
          html,
          opacity,
          size: 14,
          highlight,
          textBox: { width: 120, padding: 10, textAlign: "justify" },
        });
        var annotations = await finish(recipe);
        assert.ok(annotations.length > 1);
        annotations.forEach(function (annotation, index) {
          var rect = annotation.dictionary.Rect.toPDFArray()
            .toJSArray()
            .map(function (value) {
              return value.toNumber();
            });
          assert.ok(Math.abs(rect[0] - 60) < 0.01);
          if (index < annotations.length - 1)
            assert.ok(Math.abs(rect[2] - rect[0] - 100) < 0.01);
        });
        assert.deepEqual(highlight, { text: "Check." });
      });
    });
  });

  it("keeps the page content readable when annotations share the page", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(595, 842);
    recipe.text("Commented text.", 50, 100, { highlight: true });
    recipe.comment("Please review.", 300, 100);
    recipe.link("https://example.test", 50, 150, 80, 12);
    recipe.text("Linked text.", 50, 180, { link: "https://text.test" });
    await finish(recipe);
    assert.match(readPageContent(reader), /Tj[\s\S]*Q\s*$/);
    assert.deepEqual(subtypes(readAnnotations(reader)), [
      "Link",
      "Link",
      "Highlight",
      "Text",
    ]);
    reader.end();
    reader = undefined;

    var edited = path.join(directory, "edited.pdf");
    var editor = new muhammara.Recipe(output, edited);
    editor
      .editPage(1)
      .text("Edited text.", 50, 200, { underline: true, strikeOut: true })
      .link("https://edited.test", 50, 220, 80, 12);
    await new Promise(function (resolve) {
      editor.endPage().endPDF(resolve);
    });
    writeOutput(`${outputName}-edited`, fs.readFileSync(edited));
    reader = muhammara.createReader(edited);
    assert.match(readPageContent(reader), /Commented text/);
    assert.match(readPageForms(reader), /Tj/);
    assert.deepEqual(subtypes(readAnnotations(reader)), [
      "Link",
      "Link",
      "Highlight",
      "Text",
      "Link",
      "Underline",
      "StrikeOut",
    ]);
  });

  ["new", "added", "edited", "paused", "resumed"].forEach(function (mode) {
    it(`preserves structured markup on ${mode} source pages`, async function () {
      var source = path.join(directory, "source.pdf");
      await new Promise(function (resolve) {
        new muhammara.Recipe("new", source)
          .createPage(595, 842)
          .endPage()
          .endPDF(resolve);
      });
      writeOutput(`${outputName}-source`, fs.readFileSync(source));
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "added" || mode === "new") recipe.createPage(595, 842);
      else recipe.editPage(1);
      recipe.text("Reviewed text.", 50, 100, {
        subject: "Review subject",
        date: new Date("2026-01-02T03:04:05Z"),
        title: "Reviewer",
        richText: true,
        squiggly: {
          text: "<p>Needs review.</p>",
          opacity: 0.4,
          replies: [{ text: "Confirmed.", title: "Editor" }],
        },
      });
      recipe.link("https://before.test", 50, 150, 80, 12);
      recipe.link("https://after.test", 50, 250, 80, 12);
      if (mode === "paused" || mode === "resumed") recipe.pauseContext();
      if (mode === "resumed")
        recipe.resumeContext().text("After resume.", 50, 300);
      recipe.comment("After pause.", 300, 200);
      await new Promise(function (resolve) {
        recipe.endPage().endPDF(resolve);
      });
      writeOutput(outputName, fs.readFileSync(output));
      reader = muhammara.createReader(output);
      var pageIndex = mode === "added" ? 1 : 0;
      var annotations = readAnnotations(reader, pageIndex);
      var parent = annotations.find(function (annotation) {
        return annotation.dictionary.RC;
      });
      assert.equal(annotations.length, 5);
      assert.equal(parent.dictionary.Subj.toText(), "Review subject");
      assert.match(parent.dictionary.M.toText(), /^D:20260102/);
      assert.match(parent.dictionary.RC.toText(), /<p>Needs review\.<\/p>/);
      assert.equal(parent.dictionary.T.toText(), "Reviewer");
      assert.equal(parent.dictionary.CA.toNumber(), 0.4);
      var reply = annotations.find(function (annotation) {
        return annotation.dictionary.Contents?.toText() === "Confirmed.";
      });
      assert.equal(
        reply.dictionary.IRT.toPDFIndirectObjectReference().getObjectID(),
        parent.id,
      );
      assert.equal(reply.dictionary.RT.toString(), "R");
      assert.match(
        readPageContent(reader, pageIndex),
        mode === "added" || mode === "new" ? /Tj/ : /Do/,
      );
      if (mode === "edited" || mode === "paused" || mode === "resumed")
        assert.match(readPageForms(reader), /Tj/);
      if (mode === "resumed")
        assert.equal((readPageForms(reader).match(/Tj/g) || []).length, 2);
    });
  });

  it("writes non-ASCII annotation text and supplied rich text", async function () {
    var source = path.join(directory, "source.pdf");
    await new Promise(function (resolve) {
      new muhammara.Recipe("new", source)
        .createPage(595, 842)
        .endPage()
        .endPDF(resolve);
    });
    writeOutput(`${outputName}-source`, fs.readFileSync(source));
    var xml = '<?xml version="1.0"?><body><p>Supplied.</p></body>';
    for (var mode of ["new", "edited"]) {
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(595, 842);
      else recipe.editPage(1);
      recipe
        .comment("Größe ✓", 50, 50, { title: "Jürgen", subject: "Prüfung" })
        .comment(xml, 50, 100, { richText: true });
      await new Promise(function (resolve) {
        recipe.endPage().endPDF(resolve);
      });
      writeOutput(`${outputName}-${mode}`, fs.readFileSync(output));
      reader = muhammara.createReader(output);
      var annotations = readAnnotations(reader);
      assert.equal(annotations[0].dictionary.Contents.toText(), "Größe ✓");
      assert.equal(annotations[0].dictionary.T.toText(), "Jürgen");
      assert.equal(annotations[0].dictionary.Subj.toText(), "Prüfung");
      assert.equal(annotations[1].dictionary.RC.toText(), xml);
      reader.end();
      reader = undefined;
    }
  });

  ["new", "edited"].forEach(function (mode) {
    it(`inherits parent metadata for replies on ${mode} pages`, async function () {
      var source = path.join(directory, "source.pdf");
      await new Promise(function (resolve) {
        new muhammara.Recipe("new", source)
          .createPage(595, 842)
          .endPage()
          .endPDF(resolve);
      });
      writeOutput(`${outputName}-source`, fs.readFileSync(source));
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(595, 842);
      else recipe.editPage(1);
      recipe.comment("Parent.", 50, 50, {
        title: "Reviewer",
        subject: "Review subject",
        date: new Date("2026-09-19T12:00:00Z"),
        flag: "print",
        open: true,
        opacity: 0.4,
        richText: true,
        replies: [
          { text: "Inherited." },
          {
            text: "Override.",
            title: "Editor",
            subject: "Other",
            flag: "hidden",
          },
        ],
      });
      var annotations = await finish(recipe);
      var parent = annotations[0].dictionary;
      var inherited = annotations[1].dictionary;
      var overridden = annotations[2].dictionary;
      assert.equal(inherited.T.toText(), "Reviewer");
      assert.equal(inherited.Subj.toText(), "Review subject");
      assert.equal(inherited.M.toText(), parent.M.toText());
      assert.equal(inherited.F.toNumber(), 4);
      assert.equal(inherited.Name.toString(), "Comment");
      assert.equal(inherited.Open.toPDFBoolean().value, true);
      assert.equal(inherited.Contents.toText(), "Inherited.");
      assert.equal(inherited.RC, undefined);
      assert.equal(inherited.CA?.toNumber() ?? 1, 1);
      assert.equal(overridden.T.toText(), "Editor");
      assert.equal(overridden.Subj.toText(), "Other");
      assert.equal(overridden.F.toNumber(), 2);
    });
  });

  it("converts annotation text like native and inherits empty reply flags", async function () {
    var recipe = new muhammara.Recipe("new", output).createPage(595, 842);
    recipe.comment("Parent.", 50, 50, {
      title: null,
      subject: 42,
      flag: "print",
      replies: [{ text: 7, flag: "" }],
    });
    recipe.text("Marked.", 50, 100, { highlight: { text: null } });
    // A parent's `flag` wins over its `flags`, for its replies too.
    recipe.comment("Zero flag.", 50, 150, {
      flag: 0,
      flags: 4,
      replies: [{ text: "Reply." }],
    });
    var annotations = await finish(recipe);
    assert.equal(annotations[0].dictionary.T?.toText() ?? "", "");
    assert.equal(annotations[0].dictionary.Subj.toText(), "42");
    assert.equal(annotations[1].dictionary.Contents.toText(), "7");
    assert.equal(annotations[1].dictionary.F.toNumber(), 4);
    assert.equal(annotations[2].dictionary.Subtype.toString(), "Highlight");
    assert.equal(annotations[2].dictionary.Contents?.toText() ?? "", "");
    assert.equal(annotations[3].dictionary.F.toNumber(), 0);
    assert.equal(annotations[4].dictionary.F.toNumber(), 0);
  });

  ["new", "edited"].forEach(function (mode) {
    it(`preserves zero and false annotation metadata on ${mode} pages`, async function () {
      var source = path.join(directory, "source.pdf");
      await new Promise(function (resolve) {
        new muhammara.Recipe("new", source)
          .createPage(595, 842)
          .endPage()
          .endPDF(resolve);
      });
      writeOutput(`${outputName}-source`, fs.readFileSync(source));
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(595, 842);
      else recipe.editPage(1);
      recipe.comment("Parent.", 50, 50, {
        title: 0,
        subject: false,
        replies: [{ text: "Reply." }],
      });
      recipe.comment("Other.", 50, 100, { title: false, subject: 0 });
      var annotations = await finish(recipe);
      [0, 1].forEach(function (index) {
        assert.equal(annotations[index].dictionary.T?.toText(), "0");
        assert.equal(annotations[index].dictionary.Subj?.toText(), "false");
      });
      assert.equal(annotations[2].dictionary.T?.toText(), "false");
      assert.equal(annotations[2].dictionary.Subj?.toText(), "0");
    });

    it(`rejects unsupported URLs before queuing links on ${mode} pages`, async function () {
      var source = path.join(directory, "source.pdf");
      await new Promise(function (resolve) {
        new muhammara.Recipe("new", source)
          .createPage(595, 842)
          .endPage()
          .endPDF(resolve);
      });
      writeOutput(`${outputName}-source`, fs.readFileSync(source));
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(595, 842);
      else recipe.editPage(1);
      recipe.text("Keep this content.", 50, 30);
      recipe.link("https://valid.test", 50, 50, 80, 12);
      [42, "https://example.test/✓"].forEach(function (url) {
        assert.throws(function () {
          recipe.link(url, 50, 80, 80, 12);
        });
      });
      recipe.link(encodeURI("https://example.test/✓"), 50, 110, 80, 12);
      var annotations = await finish(recipe);
      assert.deepEqual(subtypes(annotations), ["Link", "Link"]);
      assert.match(
        mode === "new" ? readPageContent(reader) : readPageForms(reader),
        /Tj/,
      );
    });
  });

  ["new", "edited"].forEach(function (mode) {
    it(`keeps negative link sizes over the same area on ${mode} pages`, async function () {
      var source = path.join(directory, "source.pdf");
      await new Promise(function (resolve) {
        new muhammara.Recipe("new", source)
          .createPage(595, 842)
          .endPage()
          .endPDF(resolve);
      });
      writeOutput(`${outputName}-source`, fs.readFileSync(source));
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(595, 842);
      else recipe.editPage(1);
      recipe.link("https://negative.test", 100, 150, -40, -10);
      recipe.rectangle(100, 200, -50, 20, { link: "https://shape.test" });
      var annotations = await finish(recipe);
      assert.deepEqual(
        annotations.map(function (annotation) {
          var [left, bottom, right, top] =
            annotation.dictionary.Rect.toPDFArray()
              .toJSArray()
              .map(function (value) {
                return value.toNumber();
              });
          return [Math.abs(right - left), Math.abs(top - bottom)];
        }),
        [
          [40, 10],
          [50, 20],
        ],
      );
    });
  });

  /** Writes a one-page PDF with `draw` applied and returns its path. */
  async function writeSource(name, draw) {
    var source = path.join(directory, name);
    await new Promise(function (resolve) {
      draw(new muhammara.Recipe("new", source)).endPDF(resolve);
    });
    return source;
  }

  ["new", "edited"].forEach(function (mode) {
    it(`anchors annot() at the rectangle's top-left corner on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(200, 300).endPage();
      });
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(200, 300);
      else recipe.editPage(1);
      var annotations = await finish(
        recipe
          .annot(10, 100, muhammara.Recipe.AnnotSubtype.SQUARE, {
            width: 40,
            height: 30,
          })
          .annot(10, 100, muhammara.Recipe.AnnotSubtype.HIGHLIGHT, {
            width: 40,
            height: 30,
          }),
      );
      // Recipe y 100..130 on a 300-point page is PDF y 170..200.
      annotations.forEach(function (annotation) {
        assert.deepEqual(
          numbers(annotation.dictionary.Rect),
          [10, 170, 50, 200],
        );
      });
      assert.deepEqual(
        numbers(annotations[1].dictionary.QuadPoints),
        [10, 200, 50, 200, 10, 170, 50, 170],
      );
    });
  });

  ["new", "edited"].forEach(function (mode) {
    it(`anchors comment() at the rectangle's top-left corner on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(200, 300).endPage();
      });
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(200, 300);
      else recipe.editPage(1);
      var annotations = await finish(
        recipe.comment("note", 10, 100, { width: 40, height: 30 }),
      );
      // Recipe y 100..130 on a 300-point page is PDF y 170..200.
      assert.deepEqual(
        numbers(annotations[0].dictionary.Rect),
        [10, 170, 50, 200],
      );
    });
  });

  ["new", "added", "edited"].forEach(function (mode) {
    it(`rejects invalid link rectangles before writing on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(595, 842).endPage();
      });
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "edited") recipe.editPage(1);
      else recipe.createPage(595, 842);
      recipe.text("Before rejected links.", 50, 30);
      recipe.link("https://before.test", 50, 50, 80, 12);
      [
        [Number.NaN, 50, 80, 12],
        [50, Number.POSITIVE_INFINITY, 80, 12],
        [50, 50, Number.NaN, 12],
        [50, 50, 80, Number.NaN],
        [50, 50, Number.POSITIVE_INFINITY, 12],
        [Number.MAX_VALUE, 50, Number.MAX_VALUE, 12],
      ].forEach(function (rectangle) {
        assert.throws(
          function () {
            recipe.link("https://invalid.test", ...rectangle);
          },
          {
            name: "TypeError",
            message: "URL link requires a URL and valid PDF rectangle",
          },
        );
      });
      recipe.text("After rejected links.", 50, 80);
      recipe.link("https://after.test", 50, 100, 80, 12);
      // Zero-sized rectangles remain valid, as in the low-level writer API.
      recipe.link("https://empty.test", 50, 120, 0, 0);
      await new Promise(function (resolve) {
        recipe.endPage().endPDF(resolve);
      });
      writeOutput(outputName, fs.readFileSync(output));
      reader = muhammara.createReader(output);
      var annotations = readAnnotations(reader, mode === "added" ? 1 : 0);
      assert.deepEqual(subtypes(annotations), ["Link", "Link", "Link"]);
      annotations.forEach(function (annotation) {
        numbers(annotation.dictionary.Rect).forEach(function (value) {
          assert.ok(Number.isFinite(value));
        });
      });
    });
  });

  ["new", "edited"].forEach(function (mode) {
    it(`writes border, quad point, alias and reply options on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(200, 300).endPage();
      });
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(200, 300);
      else recipe.editPage(1);
      var annotations = await finish(
        recipe
          .annot(10, 20, "Square", {
            width: 40,
            height: 30,
            border: { width: 2, dash: [3, 1] },
          })
          .annot(10, 60, "Square", {
            width: 40,
            height: 30,
            border: { width: 5 },
            borderWidth: 1,
            borderDash: [2],
          })
          .annot(10, 100, "Highlight", {
            width: 40,
            height: 10,
            quadPoints: [10, 90, 50, 90, 10, 80, 50, 80],
          })
          .annot(10, 120, "Square", { width: 40, height: 10, border: 0 })
          .annot(10, 140, "Square", { width: 40, height: 10, border: -1 })
          .comment("", 10, 160, { contents: "Alias contents", flags: 4 })
          .annot(10, 180, "Text", { text: "Named", name: "Key" })
          .comment("Parent", 10, 200, {
            replies: [
              { contents: "Reply", open: true, icon: "Help", flags: 4 },
            ],
          }),
      );
      /**
       * Summarizes the dictionary entries the Wasm-only options used to set.
       * @param {object} annotation An annotation read from the page.
       * @returns {object} Border, QuadPoints, Contents, F, Name, and Open.
       */
      var summarize = function ({ dictionary }) {
        var values = (object) =>
          object
            .toPDFArray()
            .toJSArray()
            .map((item) =>
              item.getType() === muhammara.ePDFObjectArray
                ? values(item)
                : item.toNumber(),
            );
        return {
          border: dictionary.Border ? values(dictionary.Border) : null,
          quad: dictionary.QuadPoints ? values(dictionary.QuadPoints) : null,
          contents: dictionary.Contents ? dictionary.Contents.toText() : null,
          flags: dictionary.F.toNumber(),
          name: dictionary.Name ? dictionary.Name.toString() : null,
          open: dictionary.Open.toPDFBoolean().value,
        };
      };
      assert.deepEqual(annotations.map(summarize), [
        {
          border: [0, 0, 2, [3, 1]],
          quad: null,
          contents: null,
          flags: 0,
          name: null,
          open: false,
        },
        {
          border: [0, 0, 1, [2]],
          quad: null,
          contents: null,
          flags: 0,
          name: null,
          open: false,
        },
        {
          border: [0, 0, 0],
          quad: [10, 90, 50, 90, 10, 80, 50, 80],
          contents: null,
          flags: 0,
          name: null,
          open: false,
        },
        {
          border: [0, 0, 0],
          quad: null,
          contents: null,
          flags: 0,
          name: null,
          open: false,
        },
        {
          border: null,
          quad: null,
          contents: null,
          flags: 0,
          name: null,
          open: false,
        },
        {
          border: null,
          quad: null,
          contents: "Alias contents",
          flags: 4,
          name: "Comment",
          open: false,
        },
        {
          border: null,
          quad: null,
          contents: "Named",
          flags: 0,
          name: "Key",
          open: false,
        },
        {
          border: null,
          quad: null,
          contents: "Parent",
          flags: 0,
          name: "Comment",
          open: false,
        },
        {
          border: null,
          quad: null,
          contents: "Reply",
          flags: 4,
          name: "Help",
          open: true,
        },
      ]);
    });
  });

  it("rejects invalid annotation values alike on new and edited pages", async function () {
    var source = await writeSource("source.pdf", function (recipe) {
      return recipe.createPage(595, 842).endPage();
    });
    [
      { opacity: 2 },
      { borderDash: ["x"] },
      { quadPoints: [1, 2, 3] },
      { borderWidth: Number.NaN },
      { border: { width: Infinity } },
      { replies: [{ text: "reply", opacity: -1 }] },
    ].forEach(function (options) {
      ["new", source].forEach(function (src) {
        var recipe = new muhammara.Recipe(src, output);
        if (src === "new") recipe.createPage(595, 842);
        else recipe.editPage(1);
        // Invalid options throw at the call and never enter the queue.
        assert.throws(
          () =>
            recipe.annot(50, 50, "Square", {
              width: 10,
              height: 10,
              ...options,
            }),
          { name: "TypeError", message: "Invalid annotation options" },
        );
        assert.equal(recipe.annotationsToWrite.length, 0);
        // End the output, so Windows can remove it after the test.
        recipe.endPage().endPDF();
      });
    });
  });

  /**
   * Reads a PDF date, `D:YYYYMMDDHHmmSS` with `Z` or a `+HH'mm'` offset.
   * @param {string} text The PDF date.
   * @returns {number} Milliseconds since the Unix epoch.
   */
  function pdfDateToTime(text) {
    var match =
      /^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(Z|([+-])(\d{2})'(\d{2})'?)$/.exec(
        text,
      );
    assert.ok(match, `a PDF date: ${text}`);
    var [, year, month, day, hour, minute, second, zone, sign, hours, minutes] =
      match;
    var offset =
      zone === "Z" ? 0 : (sign === "-" ? -1 : 1) * (hours * 60 + +minutes);
    return (
      Date.UTC(year, month - 1, day, hour, minute, second) - offset * 60000
    );
  }

  ["new", "edited"].forEach(function (mode) {
    it(`writes annotation dates, text, or no /M on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(200, 300).endPage();
      });
      var recipe =
        mode === "new"
          ? new muhammara.Recipe("new", output).createPage(200, 300)
          : new muhammara.Recipe(source, output).editPage(1);
      var time = Date.UTC(2026, 0, 2, 3, 4, 5);
      [
        undefined,
        null,
        "",
        "yesterday",
        "2026-01-02T03:04:05Z",
        new Date(time),
        0,
      ].forEach(function (date, index) {
        recipe.annot(10, 10 + index * 10, "Square", {
          width: 5,
          height: 5,
          date: date,
          replies: [{ text: "Reply." }],
        });
      });
      var dates = (await finish(recipe)).map(function (annotation) {
        return annotation.dictionary.M?.toText();
      });
      // A missing date writes no /M, text is kept, and dates, 0 included,
      // are the same instant on both ends. Replies inherit the date.
      assert.deepEqual(dates.slice(0, 6), Array(6).fill(undefined));
      assert.deepEqual(dates.slice(6, 8), ["yesterday", "yesterday"]);
      dates.slice(8, 12).forEach(function (text) {
        assert.equal(pdfDateToTime(text), time);
      });
      dates.slice(12).forEach(function (text) {
        assert.equal(pdfDateToTime(text), 0);
      });
    });
  });

  ["new", "edited"].forEach(function (mode) {
    it(`rejects invalid annotation positions on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(200, 300).endPage();
      });
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(200, 300);
      else recipe.editPage(1);
      [
        [Number.NaN, 50],
        [50, Number.POSITIVE_INFINITY],
        ["50", 50],
        [50, "center "],
        [undefined, 50],
        [Number.MAX_VALUE, 50, { width: Number.MAX_VALUE }],
      ].forEach(function ([x, y, size]) {
        assert.throws(() => recipe.comment("note", x, y, size), {
          name: "TypeError",
          message: "Invalid annotation options",
        });
        assert.throws(() => recipe.annot(x, y, "Square", size), {
          name: "TypeError",
          message: "Invalid annotation options",
        });
      });
      // Rejected annotations are never queued; the center stays valid.
      var annotations = await finish(
        recipe.annot("center", "center", "Square", { width: 10, height: 10 }),
      );
      assert.deepEqual(
        annotations.map(function (annotation) {
          return numbers(annotation.dictionary.Rect);
        }),
        [[100, 140, 110, 150]],
      );
    });
  });

  it("rejects invalid text markup before drawing or moving the text", async function () {
    var recipe = new muhammara.Recipe("new", output);
    recipe.createPage(595, 842);
    recipe.text("Keep this content.", 50, 30);
    var position = recipe.position;
    assert.throws(
      function () {
        recipe.text("Do not draw this text.", 50, 50, {
          highlight: true,
          underline: { opacity: 2 },
        });
      },
      { name: "TypeError", message: "Invalid annotation options" },
    );
    assert.deepEqual(recipe.position, position);
    assert.equal(recipe.annotationsToWrite.length, 0);
    // The page ends with its content and no annotations.
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
    reader = muhammara.createReader(output);
    var page = reader.parsePage(0).getDictionary();
    assert.equal(reader.queryDictionaryObject(page, "Annots"), undefined);
    assert.match(readPageContent(reader), /Tj/);
  });

  ["new", "edited"].forEach(function (mode) {
    it(`rejects an invalid comment() or annot() size on ${mode} pages`, async function () {
      var source = await writeSource("source.pdf", function (recipe) {
        return recipe.createPage(200, 300).endPage();
      });
      var recipe = new muhammara.Recipe(
        mode === "new" ? "new" : source,
        output,
      );
      if (mode === "new") recipe.createPage(200, 300);
      else recipe.editPage(1);
      [
        { width: "40", height: 30 },
        { width: 40, height: "30" },
        { width: -40, height: 30 },
        { width: 40, height: -30 },
        { width: Number.NaN },
        { height: Infinity },
      ].forEach(function (size) {
        assert.throws(() => recipe.comment("note", 10, 100, size), {
          name: "TypeError",
          message: "Invalid annotation options",
        });
        assert.throws(() => recipe.annot(10, 100, "Square", size), {
          name: "TypeError",
          message: "Invalid annotation options",
        });
      });
      // Rejected annotations are never queued; a missing size is zero.
      var annotations = await finish(
        recipe.comment("note", 10, 100, { width: null, height: undefined }),
      );
      assert.deepEqual(
        annotations.map(function (annotation) {
          return numbers(annotation.dictionary.Rect);
        }),
        [[10, 200, 10, 200]],
      );
    });
  });

  it("anchors annot() at the top-left corner on a rotated page", async function () {
    var source = await writeSource("rotated.pdf", function (recipe) {
      return recipe
        .createPage(200, 300)
        .setPageBox(muhammara.ePDFPageBoxMediaBox, 10, 20, 210, 320)
        .rotate(90)
        .endPage();
    });
    var annotations = await finish(
      new muhammara.Recipe(source, output)
        .editPage(1)
        .annot(110, 120, muhammara.Recipe.AnnotSubtype.SQUARE, {
          width: 30,
          height: 40,
        }),
    );
    // The 40-point height runs down the visual page, +x in PDF space.
    assert.deepEqual(
      numbers(annotations[0].dictionary.Rect),
      [130, 130, 170, 160],
    );
  });

  it("anchors annot() on a rotated page with a shifted MediaBox", async function () {
    var expected = { 180: [230, 80, 260, 120], 270: [210, 340, 250, 370] };
    for (var rotation of [180, 270]) {
      // finish() replaces the shared reader; close the previous one first.
      if (reader) reader.end();
      reader = undefined;
      var source = await writeSource("rotated-" + rotation + ".pdf", (recipe) =>
        recipe
          .createPage(300, 400)
          .setPageBox(muhammara.ePDFPageBoxMediaBox, 10, 20, 310, 420)
          .rotate(rotation)
          .endPage(),
      );
      var annotations = await finish(
        new muhammara.Recipe(source, output)
          .editPage(1)
          .annot(50, 60, muhammara.Recipe.AnnotSubtype.SQUARE, {
            width: 30,
            height: 40,
          }),
      );
      assert.deepEqual(
        numbers(annotations[0].dictionary.Rect),
        expected[rotation],
      );
    }
  });

  it("anchors annot() on pages with an un-normalised /Rotate", async function () {
    // -90, 450, -270 and -180 turn the page like 270, 90, 90 and 180, and
    // used to fall back to the unrotated branch (#1082).
    async function annotRect(rotation) {
      if (reader) reader.end();
      reader = undefined;
      var source = await writeSource("rotate-" + rotation + ".pdf", (recipe) =>
        recipe
          .createPage(300, 400)
          .setPageBox(muhammara.ePDFPageBoxMediaBox, 10, 20, 310, 420)
          .rotate(rotation)
          .endPage(),
      );
      var recipe = new muhammara.Recipe(source, output);
      var rotate = recipe.pageInfo(1).rotate;
      var annotations = await finish(
        recipe.editPage(1).annot(50, 60, muhammara.Recipe.AnnotSubtype.SQUARE, {
          width: 30,
          height: 40,
        }),
      );
      return { rotate, rect: numbers(annotations[0].dictionary.Rect) };
    }
    for (var [raw, normalised] of [
      [-90, 270],
      [450, 90],
      [-270, 90],
      [-180, 180],
    ]) {
      var expected = await annotRect(normalised);
      assert.deepEqual(await annotRect(raw), expected, `/Rotate ${raw}`);
      assert.equal(expected.rotate, normalised);
    }
  });

  it("keeps rotate() page metadata within 0 to 270", async function () {
    var recipe = new muhammara.Recipe("new", output);
    recipe.createPage(300, 400).rotate(-90);
    assert.equal(recipe.pageInfo(1).rotate, 270);
    recipe.rotate(450);
    assert.equal(recipe.pageInfo(1).rotate, 90);
    await new Promise(function (resolve) {
      recipe.endPage().endPDF(resolve);
    });
  });

  it("anchors comment() with and without a size on a rotated page", async function () {
    var source = await writeSource("rotated-comment.pdf", function (recipe) {
      return recipe
        .createPage(200, 300)
        .setPageBox(muhammara.ePDFPageBoxMediaBox, 10, 20, 210, 320)
        .rotate(90)
        .endPage();
    });
    var annotations = await finish(
      new muhammara.Recipe(source, output)
        .editPage(1)
        .comment("sized", 110, 120, { width: 30, height: 40 })
        .comment("icon", 110, 120),
    );
    // A missing size is zero; it used to write nan into the rectangle.
    assert.deepEqual(
      annotations.map(function (annotation) {
        return numbers(annotation.dictionary.Rect);
      }),
      [
        [130, 130, 170, 160],
        [130, 130, 130, 130],
      ],
    );
  });

  it("underlines existing text like the Annotate Existing Text guide", async function () {
    var source = await writeSource("text.pdf", function (recipe) {
      return recipe
        .createPage(595, 842)
        .text("Draft", 72, 120, { size: 12 })
        .endPage();
    });
    var sourceReader = muhammara.createReader(source);
    var match = sourceReader.extractPageText(0)[0];
    sourceReader.end();
    var pdf = new muhammara.Recipe(source, output);
    var page = pdf.pageInfo(1);
    var annotations = await finish(
      pdf
        .editPage(1)
        .annot(
          match.textMatrix[4],
          page.height - match.textMatrix[5] - match.fontSize,
          muhammara.Recipe.AnnotSubtype.UNDERLINE,
          { width: 28, height: match.fontSize },
        ),
    );
    var baseline = match.textMatrix[5];
    var rect = numbers(annotations[0].dictionary.Rect);
    assert.equal(rect[0], match.textMatrix[4]);
    assert.ok(Math.abs(rect[1] - baseline) < 0.001);
    assert.ok(Math.abs(rect[3] - (baseline + match.fontSize)) < 0.001);
    // The underline is drawn along the quadrilateral's bottom: the baseline.
    assert.equal(
      numbers(annotations[0].dictionary.QuadPoints)[5],
      Math.round(baseline),
    );
  });
});
