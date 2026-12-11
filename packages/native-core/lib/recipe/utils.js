const { trimBreakableEnd } = require("../text-direction");

const ANNOTATION_PREFIX = "Annots";

/** Recipe page content-stream lifecycle states. */
const PAGE_CONTEXT_STATE = Object.freeze({
  IDLE: "idle",
  ACTIVE_NEW: "active-new",
  ACTIVE_EDIT: "active-edit",
  PAUSED_NEW: "paused-new",
  PAUSED_EDIT: "paused-edit",
});

/**
 * Copies nested option objects and arrays without discarding callback values.
 * @private
 * @param {*} value - The options or value to copy.
 * @returns {*} The copy; functions and primitives are returned as they are.
 */
function cloneOptions(value) {
  if (Array.isArray(value)) return value.map(cloneOptions);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cloneOptions(item)]),
    );
  }
  return value;
}

/**
 * Append PDF Page with annotations.
 *
 * @param {any} pdfWriter - Hummus writer.
 * @param {string|any} sourcePDFPath - The source PDF path or read stream.
 * @param {number} pageNumber - The zero-based page index.
 * @private
 * @returns {void}
 * @throws {Error} If the source cannot be read or the page does not exist.
 */
function appendPDFPageFromPDFWithAnnotations(
  pdfWriter,
  sourcePDFPath,
  pageNumber,
) {
  const cpyCxt = pdfWriter.createPDFCopyingContext(sourcePDFPath);
  try {
    appendPageWithAnnotations(pdfWriter, cpyCxt, pageNumber);
  } finally {
    cpyCxt.end();
  }
}

/**
 * Append one page and its annotations through an open copying context.
 *
 * @param {any} pdfWriter - Hummus writer.
 * @param {any} cpyCxt - A copying context of the source PDF.
 * @param {number} pageNumber - The zero-based page index.
 * @private
 * @returns {void}
 * @throws {Error} If the page does not exist or cannot be copied.
 */
function appendPageWithAnnotations(pdfWriter, cpyCxt, pageNumber) {
  const pageDictionary = cpyCxt
    .getSourceDocumentParser()
    .parsePageDictionary(pageNumber);

  if (!pageDictionary.exists(ANNOTATION_PREFIX)) {
    cpyCxt.appendPDFPageFromPDF(pageNumber);
    return;
  }
  let reffedObjects;
  pdfWriter.getEvents().once("OnPageWrite", (params) => {
    params.pageDictionaryContext.writeKey(ANNOTATION_PREFIX);
    reffedObjects = cpyCxt.copyDirectObjectWithDeepCopy(
      pageDictionary.queryObject(ANNOTATION_PREFIX),
    );
  });

  cpyCxt.appendPDFPageFromPDF(pageNumber);

  if (reffedObjects && reffedObjects.length > 0) {
    cpyCxt.copyNewObjectsForDirectObject(reffedObjects);
  }
}

/**
 * Append PDF Pages with annotations.
 *
 * @param {any} pdfWriter - Hummus writer.
 * @param {string|any} sourcePDFPath - The source PDF path or read stream.
 * @param {Object} [options] - The options.
 * @param {number[][]} [options.specificRanges] - Zero-based inclusive
 *   [start, end] page ranges; all pages when omitted.
 * @private
 * @returns {void}
 * @throws {Error} If the source cannot be read or a page does not exist.
 */
function appendPDFPagesFromPDFWithAnnotations(
  pdfWriter,
  sourcePDFPath,
  options = {},
) {
  // One context for all pages: a context parses the whole source when it is
  // opened, so opening one per page made copying quadratic in the page count.
  const cpyCxt = pdfWriter.createPDFCopyingContext(sourcePDFPath);
  try {
    const cpyCxtParser = cpyCxt.getSourceDocumentParser();

    if (options.specificRanges && options.specificRanges.length) {
      for (const [start, end] of options.specificRanges) {
        for (let i = start; i <= end; ++i) {
          appendPageWithAnnotations(pdfWriter, cpyCxt, i);
        }
      }
    } else {
      for (let i = 0; i < cpyCxtParser.getPagesCount(); ++i) {
        appendPageWithAnnotations(pdfWriter, cpyCxt, i);
      }
    }
  } finally {
    cpyCxt.end();
  }
}

/**
 * Resolves a text font size from `size`, its `fontSize` alias, or a fallback,
 * rejecting a size that is not a finite number greater than zero. Zero,
 * negative, and infinite sizes have
 * no usable meaning: they draw nothing readable and measure to nonsensical font
 * metrics, so they are reported as invalid input naming the option and the
 * value. Omitting both options, or passing `null` or `undefined`, selects the
 * fallback.
 * @param {Object} [options] - Options holding `size` or `fontSize`.
 * @param {number} [fallback] - Size used when neither option is given.
 * @returns {number} The resolved font size in PDF points.
 * @throws {RangeError} If the given size is not a finite number greater than
 *   zero.
 */
function resolveFontSize(options = {}, fallback) {
  const name = options.size == null ? "fontSize" : "size";
  const size = options[name];
  if (size == null) {
    return fallback;
  }
  if (!(size > 0) || size === Infinity) {
    throw new RangeError(
      `Text ${name} must be a number greater than zero, received ${size}`,
    );
  }
  return size;
}

/**
 * Forget the runs and the paragraph state of a text flow, as a new text box,
 * a table or a new page starts without them.
 * @param {Object} recipe - The Recipe.
 * @returns {void}
 */
function clearTextFlow(recipe) {
  recipe._previousTextObjects = [];
  recipe._flowLines = [];
  recipe._flowParagraph = "";
  recipe._flowWaits = false;
}

exports.ANNOTATION_PREFIX = ANNOTATION_PREFIX;
exports.PAGE_CONTEXT_STATE = PAGE_CONTEXT_STATE;
exports.cloneOptions = cloneOptions;
exports.resolveFontSize = resolveFontSize;
exports.trimBreakableEnd = trimBreakableEnd;
exports.clearTextFlow = clearTextFlow;
exports.appendPDFPageFromPDFWithAnnotations =
  appendPDFPageFromPDFWithAnnotations;
exports.appendPDFPagesFromPDFWithAnnotations =
  appendPDFPagesFromPDFWithAnnotations;
