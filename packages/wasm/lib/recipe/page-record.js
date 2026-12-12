import { PageLayout } from "../value-sets.js";
/**
 * Creates normalized Recipe metadata for a PDF page.
 * @param {number} pageNumber - One-based page number.
 * @param {PDFRectangle} mediaBox - Media box.
 * @param {number} [rotate=0] - Page rotation in degrees.
 * @returns {object} Size, offsets, rotation, and Recipe.PageLayout.
 */
export function pageRecord(pageNumber, mediaBox, rotate = 0) {
  var side1 = Math.abs(mediaBox[2] - mediaBox[0]);
  var side2 = Math.abs(mediaBox[3] - mediaBox[1]);
  var rotated = rotate % 180 !== 0;
  var width = rotated ? side2 : side1;
  var height = rotated ? side1 : side2;
  return {
    pageNumber,
    mediaBox: mediaBox.slice(),
    // /Rotate may be negative or above 360 (-90, 450); the rotation
    // branches only know 0, 90, 180 and 270.
    rotate: ((rotate % 360) + 360) % 360,
    width,
    height,
    layout: width > height ? PageLayout.LANDSCAPE : PageLayout.PORTRAIT,
    size: [width, height].sort((left, right) => left - right),
    offsetX: mediaBox[0],
    offsetY: mediaBox[1],
  };
}
