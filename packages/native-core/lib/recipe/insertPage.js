const fs = require("fs");
const utils = require("./utils");
/**
 * Insert a page from the other pdf
 * @name insertPage
 * @function
 * @memberof Recipe#
 * @param {number} afterPageNumber - The one-based page number to insert after; 0 inserts before the first page.
 * @param {string} pdfSrc - The path for the other pdf
 * @param {number} srcPageNumber - The one-based page number to be inserted from the other pdf.
 * @returns {Recipe} The recipe instance. Pages are inserted by `endPDF()`;
 *   Buffer sources do not support insertion.
 * @throws {Error} If pages were deleted with deletePage() on this Recipe, or
 *   it writes PDF/A or attached files, which the inserted pages' new PDF
 *   would lose.
 * @throws {Error} If afterPageNumber is not a number, or after fillForm().
 * @throws {TypeError} If pdfSrc or srcPageNumber is missing.
 */
exports.insertPage = function insertPage(
  afterPageNumber,
  pdfSrc,
  srcPageNumber,
) {
  if (this.deletedPages?.size) {
    throw new Error("insertPage cannot be combined with deletePage");
  }
  if (this.pdfa_ || this.attachments_) {
    throw new Error("insertPage() cannot be combined with pdfa or attach()");
  }
  // the inserted pages' new PDF would lose the form
  if (this._formFills?.size)
    throw new Error("insertPage() cannot be combined with fillForm()");
  if (isNaN(afterPageNumber)) {
    throw new Error("The afterPageNumber is inValid.");
  }
  if (!pdfSrc || !srcPageNumber) {
    throw new TypeError("insertPage requires pdfSrc and srcPageNumber");
  }
  this.insertInformation = this.insertInformation || {};
  this.insertInformation[afterPageNumber] =
    this.insertInformation[afterPageNumber] || [];
  this.insertInformation[afterPageNumber].push({
    afterPageNumber,
    pdfSrc,
    srcPageNumber,
  });
  this.needToInsertPages = true;
  return this;
};

/**
 * Rebuild the output file with the pages queued by insertPage() inserted
 * after their target pages.
 * @private
 * @returns {Recipe} The recipe instance.
 * @throws {Error} If nothing was queued, or a file cannot be read, renamed or written.
 */
exports._insertPages = function _insertPages() {
  if (!this.insertInformation) {
    throw new Error("No insertInformation");
  }
  const tmp = this.output + ".tmp.pdf";
  fs.renameSync(this.output, tmp);

  const pdfWriter = this.muhammara.createWriter(this.output);
  // Walk the written file, not this.metadata: pages from appendPage() are
  // only in the file, and would otherwise be dropped (#1092).
  const copyingContext = pdfWriter.createPDFCopyingContext(tmp);
  let pageCount;
  try {
    pageCount = copyingContext.getSourceDocumentParser().getPagesCount();
  } finally {
    copyingContext.end();
  }
  // Copy the written pages in runs between insertion points, not one by one.
  let copied = 0;
  const copyUpTo = (end) => {
    if (end > copied) {
      utils.appendPDFPagesFromPDFWithAnnotations(pdfWriter, tmp, {
        specificRanges: [[copied, end - 1]],
      });
    }
    copied = end;
  };
  for (let pageNumber = 0; pageNumber <= pageCount; pageNumber++) {
    const toInserts = this.insertInformation[pageNumber];
    if (!toInserts) continue;
    copyUpTo(pageNumber);
    toInserts.forEach((info) => {
      utils.appendPDFPagesFromPDFWithAnnotations(pdfWriter, info.pdfSrc, {
        specificRanges: [[info.srcPageNumber - 1, info.srcPageNumber - 1]],
      });
    });
  }
  copyUpTo(pageCount);
  pdfWriter.end();
  fs.unlinkSync(tmp);
  return this;
};
