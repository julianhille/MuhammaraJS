# Changelog

All notable changes to `@muhammara/wasm` are documented in this file.

## [Unreleased]

### Fixed

- Place `annot()`, `comment()` and `link()` annotations and `bookmark()`
  positions correctly on pages whose `/Rotate` is negative or 360 or more
  (-90, -180, -270, 450): they were placed as if the page were unrotated.
  Recipe now reads such a rotation as its equivalent from 0 to 270, so
  `pageInfo().rotate` reports 270 for a `/Rotate` of -90; `rotate()` still
  writes the value it is given
  [#1082](https://github.com/julianhille/MuhammaraJS/issues/1082)
- Give a Recipe with bookmarks the same modification date in its Info
  dictionary as in its XMP packet: the bookmark pass stamped the current time,
  which could be a second later and made PDF/A output invalid
  [#1113](https://github.com/julianhille/MuhammaraJS/issues/1113)

## [1.4.0] - 2026-12-07

### Added

- Add Recipe `bookmark()` for PDF bookmarks (the document outline) with nesting, open or closed state, position and zoom, and Unicode titles of up to 16382 UTF-16 code units [#985](https://github.com/julianhille/MuhammaraJS/issues/985)
- Number the pages `bookmark()` opens as in the finished document, so it works with `deletePage()`, `insertPage()` and `appendPage()`, and append to the outline of a source PDF that already has one [#985](https://github.com/julianhille/MuhammaraJS/issues/985)
- Add a Bookmarks browser example that lists the parsed outline next to the preview, and an open-in-new-tab link for the preview [#985](https://github.com/julianhille/MuhammaraJS/issues/985)

### Fixed

- Speed up text measurement and layout: seeks inside the font's 256 KiB read
  buffer no longer re-read the font file from disk
  [#1076](https://github.com/julianhille/MuhammaraJS/issues/1076)
- Fix the position of `link()`, `comment()` and `annot()` annotations on rotated pages whose MediaBox does not start at 0,0 [#1079](https://github.com/julianhille/MuhammaraJS/issues/1079)

## [1.3.0] - 2026-11-21

### Breaking Changes

- Recipe `info()` without arguments reports the custom keys of a source PDF
  in their own spelling, as the PDF stores them, instead of lower-cased:
  `info().reportid` is now `info().ReportId`; see
  [Breaking Changes](docs/breaking-changes.md#recipe-information)
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Recipe `info()` without arguments returns its values as text, as native
  does: a `keywords` array reads back as `"a, b"` instead of `["a", "b"]`, and
  a number as a string; see
  [Breaking Changes](docs/breaking-changes.md#recipe-information)
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Recipe `info()` and `custom()` throw a `TypeError` for `Trapped`, the
  `source-Creator`, `source-Producer` and `source-ModDate` entries and an empty
  key, which used to write custom entries. Recipe writes these itself; use
  another key. `Trapped` is only carried over from a source PDF; see
  [Breaking Changes](docs/breaking-changes.md#recipe-information)
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Recipe `custom()` throws a `TypeError` for a `null` or `undefined` key or
  value, as native does, instead of writing the text `null` or `undefined`;
  pass the text to write [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Recipe `info({ title: "" })`, and `""` for the other standard fields, leaves
  the field as it is, as native does, instead of clearing it; pass `[]` to
  clear a field. `info(undefined)` reads the information, as native does,
  instead of returning the Recipe; pass `{}` to chain; see
  [Breaking Changes](docs/breaking-changes.md#recipe-information)
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)

### Added

- Add `StructureFormat.TREE` for Recipe `structure()`, which returns the object tree of the source PDF as native writes it to its file, without finishing the Recipe, and throws when there is no source PDF [#1016](https://github.com/julianhille/MuhammaraJS/issues/1016)
- Write PDF/A documents with the new `pdfa` Recipe option,
  `{ level, iccProfile, outputCondition }`: PDF/A-1b, 2b, 2u, 3b, 3u, 4, 4e
  and 4f (`Recipe.PdfA`), with the PDF version of the level, XMP metadata that
  identifies it, and an output intent with the caller's ICC profile bytes.
  Recipe throws where the document would not conform: transparency in
  PDF/A-1, colors the profile does not describe, hidden annotations,
  annotations without an appearance stream from PDF/A-2 on, custom Info
  entries in PDF/A-4, and encryption; see
  [Write PDF/A Documents](docs/how-to/write-pdfa-documents.md) [#1000](https://github.com/julianhille/MuhammaraJS/issues/1000)
- Attach files to a new PDF with Recipe `attach(name, file, options)`, with a
  MIME type, a description, and how each file relates to the document
  (`Recipe.AFRelationship`) [#1000](https://github.com/julianhille/MuhammaraJS/issues/1000)
- Remove the creation or modification date of an Info dictionary with
  `setCreationDate(null)` and `setModDate(null)` [#1000](https://github.com/julianhille/MuhammaraJS/issues/1000)
- Write XMP metadata that mirrors the Info dictionary with the new `xmp` option
  of Recipe, and read the XMP packet of a source PDF with `recipe.xmp()`. An
  edit keeps the existing packet, or, with `xmp: true`, replaces it with one
  built from the Info values the PDF is written with
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Draw right-to-left text such as Hebrew in visual order when `writeText()`
  or Recipe `text()` is given the new `direction` option (`TextDirection` /
  `Recipe.TextDirection`). `"auto"` takes each paragraph's direction from its
  first strong letter, and `"ltr"` and `"rtl"` set it. Text is reordered with
  the Unicode Bidirectional Algorithm ([bidi-js](https://github.com/lojjic/bidi-js),
  MIT, a new dependency that `createMuhammaraWasm()` and `createRecipe()`
  load with `import("bidi-js")` unless given `bidi: false`, and the new
  `loadBidi()` loads later; a page without a bundler maps it in an import
  map): numbers and Latin words inside
  Hebrew keep their order, brackets are mirrored, points are drawn on their
  letters, and invisible direction marks are neither drawn nor measured. Recipe reorders each wrapped line with the direction and levels of its
  whole paragraph, also across the styled runs of an HTML line,
  places justified words from right to left, and ends the last line of a
  justified right-to-left paragraph at the right edge; `textDimensions()`
  takes the same option, and `table()` takes it for the table and each
  column, whose headers take it too. The default, `"none"`, draws text exactly as given,
  as before; see [Write Right-to-Left Text](docs/how-to/write-right-to-left-text.md)
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Add Recipe `formFields()` to list the AcroForm fields of an existing PDF
  with their object IDs, fully qualified names, kinds, values, flags, options
  and widgets, and the `Recipe.FormFieldKind` and `Recipe.FormFieldFlag`
  constants to compare them against
  [#992](https://github.com/julianhille/MuhammaraJS/issues/992)
- Add Recipe `fillForm()` to fill text, checkbox, radio, combo box and list
  box fields of an existing PDF by name or id, drawing a new appearance
  stream for each changed widget, or setting `/NeedAppearances` with
  `appearances: "viewer"`, dropping the `/XFA` of a form that also has
  fields, and the `Recipe.FormAppearances` constant
  [#992](https://github.com/julianhille/MuhammaraJS/issues/992)
- Add a Fill form tab to the browser example that fills the form fields of an
  uploaded PDF, or of the built-in sample form, and returns the filled form
  [#992](https://github.com/julianhille/MuhammaraJS/issues/992)
- Add an AcroForm tab to the browser example that lists the form fields of an
  uploaded PDF, or of a built-in sample form, in a one-page report
  [#992](https://github.com/julianhille/MuhammaraJS/issues/992)

### Fixed

- Release the JS object of a modifier reader or source parser when its
  `end()` runs, instead of keeping it until the modifier ends, so loops over
  `xmp()`, `formFields()`, `replaceText()` and `getSourceDocumentParser()` no
  longer grow the heap
  [#1070](https://github.com/julianhille/MuhammaraJS/issues/1070)
- Throw `Encrypted PDF input is not supported in Wasm` from Recipe `overlay()`
  and `appendPage()`, and from `endPDF()` after `insertPage()`, for a
  registered PDF that needs a password, as `appendPDFPagesFromPDF()` and
  `mergePDFPagesToPage()` do, instead of a `TypeError`, a page range error or
  `Muhammara WebAssembly operation failed`. Decrypt such a PDF with
  `recrypt(bytes, { password })` first
  [#1040](https://github.com/julianhille/MuhammaraJS/issues/1040)
- Throw `Encrypted PDF input is not supported in Wasm` from Recipe
  `splitPdf()` for a registered PDF that needs a password, and from `split()`
  of a Recipe whose output needs one, instead of returning an empty array as
  for a PDF without pages. Decrypt such a PDF with
  `recrypt(bytes, { password })` first, and split a Recipe without `encrypt()`,
  then encrypt the parts
  [#1054](https://github.com/julianhille/MuhammaraJS/issues/1054)
- Decrypt PDFs whose crypt filter selects RC4 with `/CFM /V2`, the name the
  PDF specification uses. Their strings and streams were returned still
  encrypted, and `recrypt()` wrote them out unchanged
  [#1026](https://github.com/julianhille/MuhammaraJS/issues/1026)
- Read the document's XMP metadata stream (the catalog's `/Metadata`) of an
  encrypted PDF that keeps its metadata unencrypted (`/EncryptMetadata false`)
  as stored, instead of decrypting it into unreadable bytes, so `recrypt()`
  keeps the packet intact
  [#1027](https://github.com/julianhille/MuhammaraJS/issues/1027)
- Copy a source PDF with an empty user password, decrypted, in
  `appendPDFPagesFromPDF()` and `mergePDFPagesToPage()`, as native does and as
  `createFormXObjectsFromPDF()` and `createPDFCopyingContext()` already did,
  instead of throwing `Encrypted PDF input is not supported in Wasm`; that
  error is now thrown only for a source that needs a password. Recipe
  `appendPage()` on a Recipe created from PDF bytes copies such a PDF too
  [#1031](https://github.com/julianhille/MuhammaraJS/issues/1031)
- Decrypt streams that name their own crypt filter (`/Filter /Crypt`) when
  they are copied from an encrypted PDF (`appendPDFPagesFromPDF()`,
  `mergePDFPagesToPage()`, `createFormXObjectsFromPDF()`,
  `createPDFCopyingContext()`, `recrypt()`, Recipe `appendPage()`), and drop
  that filter from the copy, instead of copying the encrypted bytes that
  readers cannot decode
  [#1028](https://github.com/julianhille/MuhammaraJS/issues/1028)
- `writeLiteralString()`, `writeHexString()`, `startPDFStream()` and
  `startUnfilteredPDFStream()` of the objects context, a dictionary's
  `writeLiteralStringValue()` and `writeHexStringValue()`, and a copying
  context's `copyDirectObjectAsIs()` and `copyDirectObjectWithDeepCopy()`
  throw an `Error` when a writer created with a password has no indirect
  object open, as native does, instead of an internal WebAssembly
  `RuntimeError`. On a writer created with `version: ePDFVersion20`, and for
  direct copies that contain no strings, these calls used to succeed and now
  throw as well; call `startNewIndirectObject()` first
  [#1029](https://github.com/julianhille/MuhammaraJS/issues/1029)
- Decrypt strings and streams correctly when a PDF encrypted with RC4 or
  AES-128 (security handler revision 2 to 4) is opened with its owner password,
  instead of returning garbled text without an error. AES-256 was not affected
  [#1002](https://github.com/julianhille/MuhammaraJS/issues/1002)
- Return every entry from `toJSObject()` on a parsed dictionary whose key is
  not valid UTF-8, such as `/Gr#FCn`, with the key decoded as native decodes
  it, instead of throwing `key not found`
  [#1007](https://github.com/julianhille/MuhammaraJS/issues/1007)
- Draw an unknown Recipe color name with the default RGB color, as native
  does, instead of the default gray or CMYK color when the name has two or
  eight letters [#1000](https://github.com/julianhille/MuhammaraJS/issues/1000)
- Open an encrypted Recipe source as native does: `new Recipe(bytes)` without
  the right `password` throws `Unable to read/edit PDF file (pages=0)` instead
  of opening a document with no pages, and `new Recipe(bytes, { password })`
  reads its page geometry instead of throwing. `read()` and `readAsync()` also
  open encrypted bytes with the Recipe `password` and throw for bytes without
  readable pages. As in native, a source that needs a password to open cannot
  be edited: `endPDF()` throws instead of writing a corrupt PDF, and `info()`
  returns `{}` for it
  [#1003](https://github.com/julianhille/MuhammaraJS/issues/1003)
- Set the field when Recipe `info()` or `custom()` gets the Info name of a
  standard field, such as `Title`, instead of writing a value without a key,
  which broke or overrode the Info dictionary. Creator, Producer, CreationDate
  and ModDate,
  which Recipe writes itself, throw a `TypeError` before any entry is set
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Write a custom entry for `info({ creator: … })` and for the low-level
  `addAdditionalInfoEntry()` with a field name such as `title`, as native does,
  instead of setting that field
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Keep source Info entries that are stored as indirect objects, and custom
  entries named like Recipe's own fields (`creator`, `modDate`), when Recipe
  edits a PDF [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Leave a Recipe `info()` value that is `null` or `undefined` out of the PDF
  instead of writing the text `null` or `undefined`, as native does
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Keep the custom text Info entries of a source PDF, empty ones included, in their
  original spelling when Recipe edits it. They used to be dropped by the next
  edit
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Keep the Info values of a source PDF that are stored as hex strings, such as
  UTF-16 titles, when Recipe edits it, and return them from `info()`. They
  used to be dropped
  [#996](https://github.com/julianhille/MuhammaraJS/issues/996)
- Keep a word joined by a non-breaking space (U+00A0) together on a
  justified Recipe line instead of widening the gap inside it, as native does
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Keep words joined by a figure space (U+2007) or a narrow no-break space
  (U+202F) on one Recipe line, as native does and as U+00A0 already was;
  Wasm wrapped lines at them
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- End right-aligned Recipe text where its glyphs end, at the right edge of a
  text box's content, as native does. It ended the box's left padding plus
  the first glyph's side bearing past that edge. Centered text, table
  headers included, was off by half that bearing, and the text-markup
  annotations of HTML lines ended that bearing short of their glyphs
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Start a new line of Recipe text, plain, HTML or flowed, at every mandatory
  line break, as native does: `\r\n`, `\r`, vertical tab,
  form feed, U+0085, U+2028 and U+2029 no longer draw as missing glyphs on
  the same line [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Keep the blank line between two line breaks in plain Recipe text, such as
  `"a\n\nb"` or `"a\r\n\r\nb"`, as native does; it was dropped
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Draw text written after a flow that ends with a paragraph separator other
  than `\n`, or with a line break followed by a run of spaces, below the
  flow instead of over its last line
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Measure each text once for each font and size in a Recipe: every
  measurement read its glyphs from the font file, about a millisecond each,
  and Recipe measured each line's height and each flowed word again and
  again, so a flow of 3000 different words took 8.6 seconds instead of 0.8
  [#330](https://github.com/julianhille/MuhammaraJS/issues/330)
- Place Recipe `text()` lines as native does. The first line sits one ascent
  below `y` instead of one full line height, so text no longer sits about
  3 pt too low, and justified words advance by their glyph edge with the last
  word ending at the right edge [#904](https://github.com/julianhille/MuhammaraJS/issues/904)
- Stop right-aligned Recipe text from landing the left padding too far right
  [#910](https://github.com/julianhille/MuhammaraJS/issues/910)
- Clip Recipe text with `textBox.wrap: "clip"` as native does: keep the first
  word that does not fit, cut at the box edge, and drop the rest of its
  paragraph, instead of drawing the whole text under the clipping path
  [#913](https://github.com/julianhille/MuhammaraJS/issues/913)
- Draw the Recipe `text()` hilite over the run's whole line box, as native
  does, instead of over its glyphs only [#933](https://github.com/julianhille/MuhammaraJS/issues/933)
- Align center and bottom Recipe text within a box grown to
  `textBox.minHeight`, as within a box of that `height` [#934](https://github.com/julianhille/MuhammaraJS/issues/934)
- Turn a rotated Recipe `polygon()` without `rotationOrigin` around the center
  of its bounding box, as native does, instead of its first point. Pass
  `rotationOrigin: coordinates[0]` to keep the old pivot [#924](https://github.com/julianhille/MuhammaraJS/issues/924)
- Keep the Info entries of the source, such as `Title`, `Author` and custom
  entries, in a PDF modified with the low-level `createWriterToModify()`,
  `createWriterToModifyAsync()` or `createModifier()`, and start the
  `getDocumentContext().getInfoDictionary()` of a `createWriterToModify()`
  modifier with them, so that set values replace them. The update wrote an Info dictionary with only a new `ModDate`,
  and readers showed none of the others
  [#1053](https://github.com/julianhille/MuhammaraJS/issues/1053)
- Let a custom Info entry added with `addAdditionalInfoEntry()` under the key
  of a field (`Title`, `Author`, `Subject`, `Keywords`, `Creator`, `Producer`,
  `CreationDate`, `ModDate` or `Trapped`) replace that field, on every writer,
  including `createWriter()`. With the field already set, the repeated key was
  refused but its value still written, so the Info dictionary could not be read
  and readers showed none of its entries
  [#1053](https://github.com/julianhille/MuhammaraJS/issues/1053)
- Let an Info field set after a custom entry under its key replace that entry,
  on every writer: `title`, `author`, `subject`, `keywords`, `creator`,
  `producer`, `trapped`, `setCreationDate()` and `setModDate()` after
  `addAdditionalInfoEntry()` with the field's key, such as `Title`, also when
  they clear the field; clearing used to keep the entry. The custom value was
  still written after the field, so the Info dictionary could not be read and
  readers showed none of its entries
  [#1056](https://github.com/julianhille/MuhammaraJS/issues/1056)
- Retire a Recipe created from PDF bytes when `endPDF()` fails to write it,
  as native does, not only when pages were marked for deletion: a later
  `endPDF()` rethrows the original error, such as
  `PDF output exceeds maxOutputBytes`, instead of `PDF writer has ended`
  [#1068](https://github.com/julianhille/MuhammaraJS/issues/1068)

### Changed

- Update the test dependency `undici` (pulled in by `jsdom`) from 7.30.0 to
  7.30.2 for its security fixes. Only the repository's tests use it; the
  installed package is unaffected.
- Update the documentation-build dependency `mkdocs-material` from 9.7.7 to
  9.8.1. Only the repository's documentation site uses it; the installed
  package is unaffected.

## [1.2.4] - 2026-11-18

### Fixed

- Fix a security vulnerability
  [GHSA-6qj6-hc67-3vfp](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-6qj6-hc67-3vfp)
- Fix a security vulnerability
  [GHSA-wj5h-wf8p-8vhv](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-wj5h-wf8p-8vhv)
- Fix a security vulnerability
  [GHSA-7rr8-wph2-845v](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-7rr8-wph2-845v)
- Fix a security vulnerability
  [GHSA-mvmf-5vvf-74m7](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-mvmf-5vvf-74m7)
- Fix a security vulnerability
  [GHSA-32r6-f4hm-ccc4](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-32r6-f4hm-ccc4)
- Fix a security vulnerability
  [GHSA-fm69-f3cr-v22g](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-fm69-f3cr-v22g)
- Fix a security vulnerability
  [GHSA-r4mx-qx34-mrx3](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-r4mx-qx34-mrx3)
- Fix a security vulnerability
  [GHSA-7pgh-4m9g-9wrj](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-7pgh-4m9g-9wrj)
- Fix a security vulnerability
  [GHSA-rw6g-24h2-52ch](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-rw6g-24h2-52ch)
- Fix a security vulnerability
  [GHSA-7gx7-f7mg-m8w6](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-7gx7-f7mg-m8w6)
- Fix a security vulnerability
  [GHSA-rw3m-455p-xvhr](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-rw3m-455p-xvhr):
  predictor rows over 1 MiB read as empty, and a stream with more than eight
  filters fails to read
- Fix a security vulnerability
  [GHSA-7q35-5h53-wm34](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-7q35-5h53-wm34)
- Fix a security vulnerability
  [GHSA-h459-gv45-xfgv](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-h459-gv45-xfgv):
  progressive or multi-scan JPEGs whose coefficients need more than 256 MiB
  read as empty, and are copied empty when streams are not compressed
- Fix a security vulnerability
  [GHSA-pvfx-h82v-pxjj](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-pvfx-h82v-pxjj):
  a PDF with an object number over 8,388,607, or whose `/Prev`
  cross-reference sections or cross-reference stream entries add up to more
  than 16 tables of that size, fails to open, and an object fails to parse
  once the object streams read list more objects than twice the
  cross-reference table size plus 1,048,576, or when its object stream header
  did not parse before
- Fix a security vulnerability
  [GHSA-qv8r-jpjv-7hx2](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-qv8r-jpjv-7hx2):
  an object that can only be parsed after more than 31 other objects, each
  needed by the one before, fails to parse, a page tree more than 1024 levels
  deep fails to open, and copying pages that reference a long chain of
  objects no longer overflows the stack
- Throw `Unable to read image dimensions` from `getImageDimensions()` for a
  password-protected PDF or a PDF without the requested page instead of
  returning a made-up 595 by 842.
- Throw `Unable to finish PDF` instead of a spurious `maxOutputBytes`
  `RangeError` when `end()` cannot finish a PDF.

## [1.2.3] - 2026-10-27

### Fixed

- Fix a security vulnerability
  [GHSA-5pp7-hx79-5mm2](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-5pp7-hx79-5mm2)
- Fix a security vulnerability
  [GHSA-44w8-cf9c-7cwg](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-44w8-cf9c-7cwg)

## [1.2.2] - 2026-10-22

### Fixed

- Fix a security vulnerability
  [GHSA-8j62-hp3j-vp33](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-8j62-hp3j-vp33)

## [1.2.1] - 2026-10-15

### Fixed

- Fix a security vulnerability
  [GHSA-f2qr-8r8j-mm94](https://github.com/julianhille/MuhammaraJS/security/advisories/GHSA-f2qr-8r8j-mm94)

## [1.2.0] - 2026-10-12

### Added

- PDF 2.0 (AES-256) encryption, as in native: `recrypt(..., { version: 20 })`,
  `createWriter({ version: 20, userPassword })`, and Recipe `encrypt()` for a
  PDF 2.0 document now encrypt with `/V 5 /R 6 /AESV3` instead of throwing,
  and AES-256 encrypted PDFs open with their password. The SHA-2 hashes come
  from the vendored, formally verified HACL\* instead of OpenSSL, which adds
  about 8 KB brotli to the `.wasm` instead of about 500 KB
  [#701](https://github.com/julianhille/MuhammaraJS/issues/701)

### Fixed

- Stop Recipe `appendPage()`, `overlay()`, `splitPdf()`, and `inspectPdf()`
  from writing the whole input into the error message when bytes are passed
  instead of a registered PDF name. They now throw a `TypeError` that names
  only the received type
  [#968](https://github.com/julianhille/MuhammaraJS/issues/968)
- Stop Recipe `image()` from writing the whole input into the error message
  when bytes are passed instead of a registered image name. It now throws a
  `TypeError` that names only the received type
  [#978](https://github.com/julianhille/MuhammaraJS/issues/978)
- Appending a page whose `/Contents` is a stream written inline in the page
  dictionary, instead of through a reference, throws instead of reading
  through a null pointer in `appendPDFPagesFromPDF()` and
  `appendPDFPageFromPDF()`

### Changed

- Publish an index page at the GitHub Pages root,
  <https://julianhille.github.io/MuhammaraJS/>, that links every deployed
  browser example version. The root answered with a 404 before, so the
  example could only be reached through its direct URL. Wasm CI rewrites the
  page on every Pages deployment
  [#964](https://github.com/julianhille/MuhammaraJS/issues/964)
- Split the differences page into Wasm bounds, Wasm gaps and native defects,
  so permanent platform limits are told apart from fixable gaps
  [#971](https://github.com/julianhille/MuhammaraJS/issues/971)
- GitHub releases carry generated notes: the changelog section of the
  released version, the pull requests merged since the previous release with
  the issues they close, the contributors, the first-time contributors, and a
  compare link. A release tag whose version has no changelog section fails
  before anything is published
  [#962](https://github.com/julianhille/MuhammaraJS/issues/962)

## [1.1.1] - 2026-10-10

### Fixed

- Reading an encrypted PDF whose stream has a `Crypt` filter with
  `/DecodeParms` but no `/Name`, which then defaults to `Identity`, no longer
  reads through a null pointer when that stream is parsed. Native crashed on
  such a PDF; Wasm read its own low memory instead. Fixes GHSA-q3f9-hvrq-7wwh

## [1.1.0] - 2026-10-05

### Breaking Changes

These bring Wasm Recipe in line with native Recipe; see
[Breaking Changes](docs/breaking-changes.md#version-1x).

- `text()` without coordinates starts a flow unless it passes
  `flow: false`, as on native. `text("a", {})` followed by `text("b", {})`
  now draws `ab` on one line when the flow ends, instead of two lines at
  once. Pass `flow: false` to draw a call right away
  [#889](https://github.com/julianhille/MuhammaraJS/issues/889)
- After a text box, the text cursor stays on the box's last line, as on
  native, instead of below the box: one first-line height above the bottom
  of the last line, which is its top when the lines share a height, without
  padding or vertical alignment. `movedown()` now moves to the line right
  after the box, so `text()`, `movedown()`, `text()` no longer leaves a blank
  line; call `movedown(2)` to keep one
  [#889](https://github.com/julianhille/MuhammaraJS/issues/889)
- A positive Recipe `rotation` option on `text()` and the shapes (`rectangle()`,
  `circle()`, `polygon()`, `line()`, and the rest) turns content clockwise on
  the page, as native Recipe and Wasm `image()` already did; it turned
  counter-clockwise before. Text without `rotationOrigin` turns around the `x`
  and `y` given to `text()`, as one block, instead of around each line's own
  baseline start, and a clipped line's clip box and link turn with it, also
  in a flow. To keep the earlier direction, negate the angle; see
  [Breaking Changes](https://muhammarajs-wasm.readthedocs.io/latest/breaking-changes.html)
  [#916](https://github.com/julianhille/MuhammaraJS/issues/916)
  [#957](https://github.com/julianhille/MuhammaraJS/issues/957)

### Added

- A mutation fuzzer for the Wasm API, `npm run fuzz`, that feeds mutated PDFs,
  fonts and images through the reader, modifier, copying, recrypt, Recipe,
  font and image entry points. It reports crashes (traps, aborts, escaped
  exceptions), memory leaks, confirmed by repetition and attributed by
  LeakSanitizer, and denial of service: hangs, and API calls that take too
  long or grow memory too much, named by the call responsible; see
  `tests/fuzz/README.md`. `MUHAMMARA_WASM_SANITIZE=address` builds with
  AddressSanitizer, stack overflow checks and the allocator hooks the leak
  check needs, and a weekly workflow fuzzes that build and the release build
  [#951](https://github.com/julianhille/MuhammaraJS/issues/951)
- Add the `recryptWorker` module option of `createMuhammaraWasm()` and
  `createRecipe()`; `recryptWorker: false` keeps `recryptAsync()` on the
  calling thread [#943](https://github.com/julianhille/MuhammaraJS/issues/943)
- Embed every third-party license and copyright notice in
  `muhammara-wasm.wasm` as its first section, a custom section named
  `license` holding plain UTF-8 Markdown, so the notices travel with the
  binary when a bundler copies it without the package's other files. The text
  is a table of every component (PDFWriter, FreeType with its BDF and PCF
  drivers, zlib, LibAesgm, libjpeg, libpng, libtiff, the Emscripten runtime,
  musl, libc++, libc++abi, compiler-rt, dlmalloc, and the JavaScript-shipped
  Roboto Regular and Adobe Glyph List), then each component's license in full.
  It grows the `.wasm` by 129,371 bytes raw (2,106,511 to 2,235,882) and by
  28,018 bytes gzipped at level 9 (779,984 to 808,002) [#876](https://github.com/julianhille/MuhammaraJS/issues/876)
- Add `Recipe.thirdPartyLicenses(source)`, which resolves to those notices,
  read from a `muhammara-wasm.wasm` given as a URL, its bytes, or a `Blob` or
  `File`. The bytes are read without compiling them. It rejects when the binary
  has no `license` section, for example after
  `wasm-strip` [#876](https://github.com/julianhille/MuhammaraJS/issues/876)
  [#902](https://github.com/julianhille/MuhammaraJS/issues/902)
- Ship the same text as `dist/THIRD_PARTY_LICENSES.md`, exported as
  `@muhammara/wasm/THIRD_PARTY_LICENSES.md`. It replaces
  `THIRD_PARTY_NOTICES.md`, which summarized some licenses and linked to
  others instead of reproducing them. The build assembles it from the
  verbatim license files in each vendored library's `licenses/` folder and the
  Emscripten toolchain that linked the binary [#876](https://github.com/julianhille/MuhammaraJS/issues/876)
- `recryptAsync()`, which resolves with the bytes `recrypt()` returns and also
  accepts a `Blob` or `File`. It recrypts in a worker, so a page keeps
  responding; see the Changed entry below. It holds no more copies of the
  input than `recrypt()`
  [#98](https://github.com/julianhille/MuhammaraJS/issues/98)
  [#908](https://github.com/julianhille/MuhammaraJS/issues/908)
- A Benchmark tab in the browser example, which recrypts the same PDF with
  synchronous `recrypt()` and `recryptAsync()`, each on the page and in a
  module Worker, and measures how long the page stops responding. Cancel stops
  it before the next recrypt
  [#98](https://github.com/julianhille/MuhammaraJS/issues/98)
  [#908](https://github.com/julianhille/MuhammaraJS/issues/908)

### Fixed

- Reading a PDF whose object stream header ends right where its first
  object starts, as Cairo writes them, no longer reads freed memory when the
  stream's `/Length` is an indirect object. It usually trapped with
  `table index is out of bounds`, and affected `createReader()`, copying,
  appending, modifying and `recrypt()` of such PDFs since 1.0.0
  [#959](https://github.com/julianhille/MuhammaraJS/issues/959)
- `extractPageText()` and `extractPageContentItems()` stop after 64 MiB of
  decoded page content, inline images included, and throw their limit error,
  and a parser from `startReadingObjectsFromStream()` stops at a token over
  32 MiB. A few hundred KB of compressed PDF used to take minutes [#951](https://github.com/julianhille/MuhammaraJS/issues/951)
- Reading a DCTDecode stream with corrupt JPEG data, as the reader, copying
  and drawing a JPEG do, no longer leaks Wasm stack. libjpeg errors escaped the
  module as a bare number instead of being caught, and after a few such reads
  the stack overflowed into static data, so later, unrelated calls crashed with
  `memory access out of bounds`, `null function or function signature
mismatch`, or `Aborted()`. Decoding now ends at the error with the rows
  read so far [#951](https://github.com/julianhille/MuhammaraJS/issues/951)
- Fix crashes on malformed input found by fuzzing the Wasm build and the
  native addon, which share this code [#951](https://github.com/julianhille/MuhammaraJS/issues/951):
  - `calculateTextDimensions()` and text measuring crashed with `null function
or function signature mismatch` on a font with a glyph FreeType cannot
    load; such a glyph now adds no box
  - Writing a CFF (OpenType) font whose charstrings call local subroutines
    that its private dictionary does not have read through a null pointer
  - A failed `createFormXObjectsFromPDF()` or
    `createFormXObjectFromPDFPage()`, for example on a page whose content
    cannot be read, freed the writer's output stream, so `end()` threw `null
function or function signature mismatch` and later calls read freed
    memory. The writer now stays usable
  - Copying, merging, appending or making a form from a page whose
    `/Contents` array holds something other than a reference, and reading an
    encrypted PDF whose `/CF` entry is not a dictionary, used freed memory
  - Merging a page whose `/ProcSet` holds something other than a name read
    past the end of a heap buffer
  - Reading an encrypted PDF whose crypt filter has no `/CFM`, which is
    optional, read through a null pointer
  - A CFF font with an empty Name INDEX or FDArray, mismatched Top DICT count
    or out-of-range font index, and a font whose OS/2 width class is outside
    1..9, read out of bounds
  - An xref stream with a `/W` field wider than 8 bytes overflowed a signed
    shift; it is now rejected
  - A PNG that fails after its rows are read, such as one without `IEND`,
    made libpng jump into a function that had returned
- Merging a page (`mergePDFPageToPage()`, `mergePDFPageToFormXObject()`)
  whose decoded content holds one huge token, such as a name of hundreds of
  MB from a few hundred KB of compressed PDF, keeps at most 32 MiB of that
  token while scanning for resource names instead of copying all of it into
  memory several times; the merged page is unchanged [#951](https://github.com/julianhille/MuhammaraJS/issues/951)
- Fix memory leaks on malformed input found by fuzzing [#951](https://github.com/julianhille/MuhammaraJS/issues/951): a PNG
  whose rows fail to decode leaked the image stream, row buffer and decoder
  state (a 6 KB PNG leaked 1 MB per call); a CFF font whose local subroutines
  cannot be read leaked them and read past the end of a map; TIFF strip and
  tile buffers leaked on decode errors; a TrueType composite glyph naming a
  missing glyph leaked; and a failed stream copy or `recrypt()` left
  dictionaries open that leaked when the writer was disposed
- Recipe `movedown()` after `createPage()` or `editPage()` starts from the
  new page's text cursor instead of the previous page's text box origin, and
  `text({ flow: true })` no longer inherits options from the previous page's
  text [#914](https://github.com/julianhille/MuhammaraJS/issues/914)
- `Recipe#createPage()` throws "Finish the current page before creating
  another page" when a page is still active, matching native. It threw
  "Muhammara WebAssembly operation failed: \_muhammara_wasm_recipe_add_page"
  on a new document and "Finish the active page first" on a Recipe built from
  PDF bytes
  [#912](https://github.com/julianhille/MuhammaraJS/issues/912)
- Reject a PDF whose object stream declares more objects (`/N`) than its xref
  table holds. Parsing it with `createReader()`, `recrypt()`,
  `recryptAsync()`, `createWriterToModify()`, or Recipe on an existing PDF
  aborted the Wasm instance with `RuntimeError: Aborted()`; it now throws the
  usual parse error and the instance stays usable [#917](https://github.com/julianhille/MuhammaraJS/issues/917)
- Recipe `textBox.wrap: "ellipsis"` ends shortened text with the ellipsis
  glyph `…`, matching native, instead of three periods (`...`). Text that
  gets shortened can now keep more characters, because the glyph is narrower
  than three periods [#907](https://github.com/julianhille/MuhammaraJS/issues/907)
- Continue a flowed `text()` call on the line where the previous run ended,
  as native does, instead of starting a new line. Flowed runs wrap together
  in one text box, and alignment, justification, and the box style apply to
  the whole flow, which is laid out when a call passes `flow: false`. Each
  run keeps its own styles, including `rotation` and skew. A call without
  coordinates continues an open flow even when it omits `flow`.
  [#888](https://github.com/julianhille/MuhammaraJS/issues/888)
- Wrap and truncate plain `text()` with `charSpace` at the spaced width, as
  native does. The spacing was counted twice, so lines broke too early and
  ellipsized text was cut too short.
  [#893](https://github.com/julianhille/MuhammaraJS/issues/893)
- Place separately styled runs of a line where native does, in flows and in
  HTML `text()`: at the right edge of the run before, plus the width of an
  "o" when that run ends with a space. A space that ended a run was left
  out, so `<b>Hello </b>world` drew as `Helloworld`, and with `charSpace` an
  extra interval was added between runs. Every gap of a justified line gets
  the same width, as on native, whatever the size of the runs around it
  [#888](https://github.com/julianhille/MuhammaraJS/issues/888)
- Accept `null` options for `recrypt()` in `index.d.ts`, as it already does
  at runtime
  [#908](https://github.com/julianhille/MuhammaraJS/issues/908)
- Reject a `miterLimit` below 1, or one that is not a finite number, in
  Recipe `text()` with
  `RangeError: miterLimit must be a number of at least 1` before anything is
  drawn, as native Recipe and the Wasm shapes, `image()`, and `lineStyle()`
  already did; `text()` ignored the option and drew the text
  [#932](https://github.com/julianhille/MuhammaraJS/issues/932)

### Changed

- Parsing a decoded content stream reads it in blocks instead of one
  decode call per byte, about four times faster, for text extraction,
  `startReadingObjectsFromStream()` and page merging [#951](https://github.com/julianhille/MuhammaraJS/issues/951)

- Run `recryptAsync()` in a worker, like native runs it on a thread pool, so a
  page keeps responding while a PDF is recrypted: `worker_threads` in
  Node, Deno, and Bun, a module `Worker` in browsers. Results and errors do not
  change. Inside a worker, where no worker can start, or with module options a
  worker cannot receive, it recrypts on the calling thread as before. A worker
  stops after five seconds without jobs, also one that instances loaded the
  same way share
  [#943](https://github.com/julianhille/MuhammaraJS/issues/943)
  [#954](https://github.com/julianhille/MuhammaraJS/issues/954)
- Copy byte input once instead of twice while an `*Async` method reads it, and
  use the bytes a `Blob` or `File` returns without copying them again, so a
  large input needs less memory at once
  [#908](https://github.com/julianhille/MuhammaraJS/issues/908)

## [1.0.0] - 2026-10-01

### Added

- Add browser-safe, byte-first PDF creation, reading, modification, and Recipe
  APIs for browser pages and Workers, built on the PDF-Writer foundation
  shared with native (v4.9.1) and checked in Chrome pages and Workers and by a
  test suite that mirrors native's [#725](https://github.com/julianhille/MuhammaraJS/issues/725). The shared
  PDF-Writer carries local fixes: dictionaries left open when a writer ends or
  is disposed are released [#815](https://github.com/julianhille/MuhammaraJS/issues/815), pages of malformed PDFs, such as one whose
  `/Annots` is not an array or whose `/Resources` is not a dictionary, can be
  edited with the malformed entry dropped or replaced [#816](https://github.com/julianhille/MuhammaraJS/issues/816), and a failed
  image or font load frees its object IDs and leaves the writer usable [#825](https://github.com/julianhille/MuhammaraJS/issues/825)
- Bundle zlib 1.3.1, libpng 1.6.59, libtiff 4.7.2, FreeType 2.14.3, and IJG
  libjpeg 10, the vendored copies shared with native, with their upstream
  security fixes, among them CVE-2018-25032 and CVE-2022-37434 (zlib),
  CVE-2026-33416, CVE-2026-34757, and CVE-2026-46675 (libpng), CVE-2023-52356
  and CVE-2024-7006 (libtiff), and CVE-2025-27363 (FreeType); libjpeg decodes
  `DCTDecode` streams read from PDFs [#862](https://github.com/julianhille/MuhammaraJS/issues/862) [#863](https://github.com/julianhille/MuhammaraJS/issues/863) [#864](https://github.com/julianhille/MuhammaraJS/issues/864) [#865](https://github.com/julianhille/MuhammaraJS/issues/865) [#866](https://github.com/julianhille/MuhammaraJS/issues/866)
- Add the `wasmBinary` loading option, which instantiates the module from
  caller-supplied `Uint8Array` or `ArrayBuffer` bytes without fetching the
  binary and rejects other inputs with a `TypeError`; see
  [Load the Wasm Binary](docs/how-to/load-the-wasm-binary.md) [#702](https://github.com/julianhille/MuhammaraJS/issues/702)
- Bundle Apache-2.0 Roboto Regular as Recipe's automatic default font, so
  text, text measurement, and tables work without font registration in
  browsers and Workers. It loads through a separate dynamic import; custom
  `defaultFont` bytes, `defaultFont: false`, and the low-level API skip the
  download [#613](https://github.com/julianhille/MuhammaraJS/issues/613)
- Encrypt PDFs written by `createWriter()` with native's `userPassword`,
  `ownerPassword`, and `userProtectionFlag` options, open encrypted PDFs with
  the `password` option of `createReader()` and `createReaderAsync()`, and
  change or remove passwords with byte-first `recrypt()` and Recipe
  `encrypt()`, using `getentropy()` for random bytes when available. `log`,
  PDF 2.0/AES-256 encryption, encryption options on `createWriterToModify()`,
  and a source `password` in `createPDFCopyingContext()` and
  `createPDFCopyingContextAsync()` throw a clear error; decrypt such a source
  with `recrypt()` first. `createReader()` takes native's options object as
  its second argument and throws a `TypeError` for anything else; see
  [Change PDF Passwords](docs/how-to/change-pdf-passwords.md) [#595](https://github.com/julianhille/MuhammaraJS/issues/595) [#678](https://github.com/julianhille/MuhammaraJS/issues/678)
  [#742](https://github.com/julianhille/MuhammaraJS/issues/742) [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Add the low-level drawing helpers `drawRectangle()`, `drawSquare()`,
  `drawCircle()`, and `drawPath()` and `writeText()` with native's behavior:
  color and line width are set before the path, `type` is a
  `DrawingPathType` (`"stroke"`, `"fill"`, `"clip"`, or `null`, which ends the
  path without painting), and any other `type` throws
  `Unknown drawing type; use "stroke", "fill", "clip" or null`. All options are
  validated before anything is drawn, so a rejected call leaves no partial
  output; flat `drawPath(x1, y1, x2, y2, ...)` coordinates may omit the
  options object; and `writeText()` underlines use the font's underline
  position and thickness, stroked in the text color, on writer and modifier
  forms alike; see
  [drawing helpers](docs/low-level.md#drawing-helpers-and-clipping) [#750](https://github.com/julianhille/MuhammaraJS/issues/750)
  [#760](https://github.com/julianhille/MuhammaraJS/issues/760) [#794](https://github.com/julianhille/MuhammaraJS/issues/794) [#853](https://github.com/julianhille/MuhammaraJS/issues/853)
- Accept native's colors in the low-level drawing helpers, `writeText()`,
  `CompactModifier`, and Recipe annotations: every CSS color name in any case
  and `#rrggbb` strings, while a hex string without `#` or an empty string
  throws a `TypeError`. A color name, `#rrggbb` string, or `[r, g, b]` array
  with `colorspace: "gray"` or `"cmyk"` throws
  `TypeError: only a numeric color can use the gray or cmyk colorspace`; see
  [Draw in Gray and CMYK](docs/how-to/draw-in-gray-and-cmyk.md) [#796](https://github.com/julianhille/MuhammaraJS/issues/796) [#799](https://github.com/julianhille/MuhammaraJS/issues/799)
- Check content-context operators like native on every content context: an
  operator given fewer operands than it needs, such as `rg()`, `cm()`, `Tm()`,
  or `k()`, throws instead of writing `nan`; `J()` and `j()` take 0 to 2 and
  `Tr()` 0 to 7, otherwise throwing a `RangeError`; `Tf()` throws a
  `RangeError` for a non-positive size and a `TypeError` for a foreign font;
  and an ended modifier form XObject is reported by every method. `SCN` and
  `scn` accept a pattern name alone to select a colored tiling pattern,
  `TJ()`, `Tj()`, `Quote()`, and `DoubleQuote()` keep embedded NUL bytes, and
  `writeLiteralString()`, `writeHexString()`, `writeLiteralStringValue()`,
  `writeHexStringValue()`, and `PDFWStreamForBuffer.write()` accept arrays of
  byte values from 0 to 255 [#683](https://github.com/julianhille/MuhammaraJS/issues/683) [#794](https://github.com/julianhille/MuhammaraJS/issues/794) [#797](https://github.com/julianhille/MuhammaraJS/issues/797)
- Guard stateful writer and modifier methods after `end()`, `dispose()`, or a
  failed finalization with `Error("PDF writer has ended")`, as native does,
  including `calculateTextDimensions()` and `getFontMetrics()` of a font whose
  writer ended and `setCreationDate()`, `setModDate()`, and the text Info
  properties of a finished modifier; asynchronous methods reject instead of
  throwing. `end()` releases copying contexts that are still open and names an
  open objects-context operation, and a modifier's `createPDFTextString()` and
  `createPDFDate()` stay usable after `end()` [#693](https://github.com/julianhille/MuhammaraJS/issues/693) [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Release a form started with `createFormXObject()` and never ended, and the
  content stream of an open page, when a writer, writer-to-modify, or Recipe
  is disposed, so building many documents in one module does not exhaust its
  memory [#814](https://github.com/julianhille/MuhammaraJS/issues/814) [#822](https://github.com/julianhille/MuhammaraJS/issues/822)
- Add native's modifier behavior to `createWriterToModify()`: `doXObject()`
  places the modifier's own image and form XObjects on existing and new pages,
  `getImageDimensions()` and `createFormXObjectsFromPDF()` read PDFs
  registered with `registerPdf()`, a new page exposes
  `getResourcesDictionary()` and accepts `mergePDFPageToPage()` before its
  content context starts, and `addImageXObjectMapping()` accepts an image
  XObject as well as an object ID [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Validate page ranges and inputs like native: `appendPDFPagesFromPDF()`,
  `mergePDFPagesToPage()`, and `createFormXObjectsFromPDF()` throw a
  `RangeError` for an invalid range type or range on writers and modifiers
  alike; `appendPDFPagesFromPDF()` rejects unparsable or encrypted source
  bytes and out-of-range pages before writing anything, leaving the writer
  usable, while a failure during copying retires the writer; and
  `createBlankPdf()`, `registerFont()`, `registerImage()`, and `registerPdf()`
  reject invalid sizes and names [#750](https://github.com/julianhille/MuhammaraJS/issues/750) [#758](https://github.com/julianhille/MuhammaraJS/issues/758) [#794](https://github.com/julianhille/MuhammaraJS/issues/794) [#828](https://github.com/julianhille/MuhammaraJS/issues/828)
- Call `mergePDFPagesToPage()` callbacks with `globalThis` as their receiver,
  as native does, and release the copying contexts `PDFPageMergingHelper`
  creates once a merge ends [#750](https://github.com/julianhille/MuhammaraJS/issues/750) [#756](https://github.com/julianhille/MuhammaraJS/issues/756) [#759](https://github.com/julianhille/MuhammaraJS/issues/759)
- Add byte streams that match native: `PDFWStreamForBuffer` appends in linear
  time, `PDFRStreamForBuffer` seeks are clamped to the available bytes, and
  `PDFRStreamForBuffer#read()`, the `ByteReader` and `ByteReaderWithPosition`
  adapters, and the readers from `startReadingFromStream()`,
  `startReadingFromStreamForPlainCopying()`, `getParserStream()`, and
  `getSourceDocumentStream()` return a `Uint8Array`. Idempotent
  `PDFByteReader.dispose()` releases a stream reader at once, and the async
  byte inputs accept any structural `BlobLike` [#324](https://github.com/julianhille/MuhammaraJS/issues/324) [#784](https://github.com/julianhille/MuhammaraJS/issues/784) [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Validate reader indices like native: `getPageObjectID()` and
  `getXrefEntry()` throw for an invalid page index or object ID, every method
  that takes an index rejects values of 2^32 and above, and `getPageBox()`
  rejects inherited object keys such as `toString` as box names [#581](https://github.com/julianhille/MuhammaraJS/issues/581) [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Add `PDFReader#extractPageText()` with a decoded Unicode `text` field,
  decoded through the font's `/ToUnicode` CMap, `/Encoding`, and
  `/Differences`, next to the raw `content` codes; `{ decodeText: false }`
  skips decoding. Text-to-page matrices follow text positioning and `cm`,
  inline-image data is never reported as text, and `fontResource` names are
  UTF-8 text [#670](https://github.com/julianhille/MuhammaraJS/issues/670) [#673](https://github.com/julianhille/MuhammaraJS/issues/673) [#788](https://github.com/julianhille/MuhammaraJS/issues/788)
- Add `PDFReader.extractPageContentItems(pageIndex, limits?)` for detecting
  page-marking content operations, matching the Node reader, with the
  `ePDFPageContentItemText`, `ePDFPageContentItemPath`,
  `ePDFPageContentItemXObject`, and `ePDFPageContentItemShading` constants.
  Both extractors share `PDFExtractionLimits` (`PDFTextExtractionLimits` is a
  deprecated alias), clamp limits to the built-in ceilings, and report a
  malformed limits value as `Extraction limits must be an object` [#275](https://github.com/julianhille/MuhammaraJS/issues/275)
- Measure `UsedFont#calculateTextDimensions()` at the exact, possibly
  fractional, font size, and accept glyph id lists as native does [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
  [#798](https://github.com/julianhille/MuhammaraJS/issues/798)
- Export native's frozen value sets with the same member names, among them
  `LineCapStyle` and `ETokenSeparator`, plus `DeviceColorSpace`,
  `DrawingPathType`, `ImageFit`, `PageBox`, `PDFImageType`, `EEncoding`, and
  `ObjectReplacementScope`, each with a same-named type, and native's Recipe
  value constants as static properties, for example `Recipe.TextWrap.ELLIPSIS`
  and `Recipe.AnnotFlag.LOCKED_CONTENTS`: `TextWrap`, `TextAlign`,
  `TableRowNth`, `LineCap`, `LineJoin`, `ArrowAt`, `ArrowType`,
  `TriangleTrait`, `TrianglePosition`, `PageLayout`, `PageSize`,
  `HorizontalAlign`, `VerticalAlign`, `FontStyle`, `Permission`, `Coordinate`,
  `Colorspace`, `AnnotSubtype`, `AnnotFlag`, `ChromaCommand`, and `AnnotIcon`,
  plus the Wasm-only `StructureFormat` [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Ship TypeScript declarations that follow native's, so code typed for
  `@muhammara/native` compiles against both packages: a `Recipe` type
  namespace with one type per value set and the option types, such as
  `Recipe.TextOptions` and `Recipe.TableOptions`; native's low-level type
  names, such as `EPDFVersion`, `UsedFont`, `TextDimension`, and
  `PageContentContext`; `EEncoding` (`TextEncoding` is a deprecated alias);
  `Glyph` as a list of `[glyphId, unicodeCodePoint]` pairs, with `TJ()`
  accepting spread parts; readonly arrays and `"center"` coordinates
  (`RecipeCoordinate`) in Recipe options; generic `RecipeExtension` callbacks
  and `register()` overloads; `table<RecordType>()` with typed columns; and
  callbacks typed with their real receiver [#665](https://github.com/julianhille/MuhammaraJS/issues/665) [#756](https://github.com/julianhille/MuhammaraJS/issues/756) [#792](https://github.com/julianhille/MuhammaraJS/issues/792) [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Type finite options by name so an out-of-set literal fails `tsc`: `J()`,
  `j()`, and `Tr()` take `LineCapStyle`, `LineJoinStyle`, and
  `TextRenderingMode`; `trapped`, `endArray()`, `getType()`,
  `getTrailerEntryType()`, `getXrefEntry().type`, `addProcsetResource()`, and
  the page-box arguments take `EInfoTrapped`, `ETokenSeparator`,
  `PDFObjectType`, `XrefEntryType`, `ProcsetName`, and `PDFPageBoxType`;
  `DrawPathOptions.type` takes `DrawingPathType`; and Recipe `createPage()`,
  image `align`, text-box `textAlign`, and annotation `annot()` subtype,
  `flag`, and `icon` take `Recipe.PageSize`, the alignment keywords,
  `Recipe.TextBoxAlign`, `Recipe.AnnotSubtype`, `Recipe.AnnotFlag | number`,
  and `Recipe.AnnotIcon` [#760](https://github.com/julianhille/MuhammaraJS/issues/760) [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Type returned PDF bytes as `Uint8Array<ArrayBuffer>`, so `new Blob([bytes])`
  and `new Response(bytes)` compile without a cast; the declarations require
  TypeScript 5.7 or later [#794](https://github.com/julianhille/MuhammaraJS/issues/794)
- Draw Recipe text like native: 14-point text, measurement, and layout
  defaults; native's default color `#1777d1`; gray (`#gg`), CMYK
  (`#ccmmyykk`), percent (`%r,g,b`), and `chroma()` colors, with unknown names
  falling back to the default, on new and edited pages; a `size` (or
  `fontSize`) that is not a finite number greater than zero throws a
  `RangeError` before anything is drawn; `opacity` applies to that text only,
  clamped to 0 to 1; character spacing is measured correctly for boundary
  whitespace and non-BMP text; the `overflow` callback runs with the Recipe as
  `this`; `textBox.style.borderRadius: true` rounds by 5; and `null` options
  act like omitted options [#543](https://github.com/julianhille/MuhammaraJS/issues/543) [#605](https://github.com/julianhille/MuhammaraJS/issues/605) [#712](https://github.com/julianhille/MuhammaraJS/issues/712) [#733](https://github.com/julianhille/MuhammaraJS/issues/733) [#794](https://github.com/julianhille/MuhammaraJS/issues/794) [#798](https://github.com/julianhille/MuhammaraJS/issues/798) [#807](https://github.com/julianhille/MuhammaraJS/issues/807)
  [#829](https://github.com/julianhille/MuhammaraJS/issues/829)
- Keep text flow on its own cursor: Recipe `position` is the path cursor,
  written only by `moveTo()` and `lineTo()` as in native, so `text()`,
  `movedown()`, and `table()` do not move the point a following path continues
  from, and `editPage()` starts the text cursor at the page margins [#734](https://github.com/julianhille/MuhammaraJS/issues/734)
- Render Recipe HTML text like native: unordered, ordered, nested, formatted,
  and linked lists with one marker per item; whitespace, non-breaking spaces,
  inline layout, and transforms; leading `<br>` elements as blank lines;
  measured HTML table cells; character spacing across formatted runs; `<u>`
  and `<del>` drawn in the text color at native's offsets; and `center`,
  `right`, and `justify` lines aligned like plain text; see
  [Render HTML Lists](docs/how-to/render-html-lists.md) [#661](https://github.com/julianhille/MuhammaraJS/issues/661) [#667](https://github.com/julianhille/MuhammaraJS/issues/667) [#708](https://github.com/julianhille/MuhammaraJS/issues/708)
  [#714](https://github.com/julianhille/MuhammaraJS/issues/714)
- Add Recipe `text()` options `highlight`, `underline`, `strikeOut`, and
  `squiggly`, which create Highlight, Underline, StrikeOut, and Squiggly
  annotations over native's line box, one per drawn line, on new and edited
  pages, with per-annotation `text`, `color`, `opacity`, and `replies`, shared
  `title`, `date`, `subject`, `open`, `richText`, `flag`, and `icon`, a
  zero-width `/Border` by default, and clipping to the visible region with
  `textBox.wrap: "clip"`; all options are validated before any text is drawn
  [#665](https://github.com/julianhille/MuhammaraJS/issues/665) [#714](https://github.com/julianhille/MuhammaraJS/issues/714)
- Add Recipe annotations with native's behavior: `annot()` and `comment()`
  place (x, y) at the top-left corner; known subtypes are written with their
  PDF casing; colors resolve as `#rrggbb`, `%r,g,b`, `chroma()` names, then
  CSS names, with `color` arrays read as 0 to 255, and anything else throws
  `TypeError: Unknown annotation color (<value>)`; `title`, `subject`, and
  contents are written as PDF text strings; `border: 0` writes
  `/Border [0 0 0]`, dash patterns a nested `/Border` array, and a `date` of
  `0` the Unix epoch; replies inherit their parent's `title`, `subject`,
  `date`, `flag`, `open`, and icon but keep their own contents, rich-text
  mode, and opacity; `flag` accepts `lockedcontents`; and invalid options
  throw `TypeError: Invalid annotation options` when the annotation is added,
  not in `endPage()`. Annotations, metadata, and replies are kept on edited
  pages and pages added to existing documents [#665](https://github.com/julianhille/MuhammaraJS/issues/665) [#716](https://github.com/julianhille/MuhammaraJS/issues/716) [#717](https://github.com/julianhille/MuhammaraJS/issues/717) [#796](https://github.com/julianhille/MuhammaraJS/issues/796)
  [#808](https://github.com/julianhille/MuhammaraJS/issues/808) [#853](https://github.com/julianhille/MuhammaraJS/issues/853)
- Add Recipe URL links for arbitrary areas, rendered text, images, and drawing
  bounds, written after the page content stream, clipped with their text to
  `textBox.wrap: "clip"`, and validated in `link()`: non-finite rectangles,
  unsupported URLs, and links between pages throw there instead of in
  `endPage()`, and negative widths and heights cover the same area as native;
  see [Add URL Links](docs/how-to/add-url-links.md) [#614](https://github.com/julianhille/MuhammaraJS/issues/614) [#703](https://github.com/julianhille/MuhammaraJS/issues/703) [#718](https://github.com/julianhille/MuhammaraJS/issues/718)
- Add Recipe `table()` with native's layout: columns derived from every
  record, with `order` entries kept even when the first record lacks them;
  native's default 2pt cell and header padding; fixed heights counted in
  sizing and pagination; header styles resolved independently of body styles;
  a column's `cell` or `row.cell` as the cell text box, with nested styles
  merged; one `renderer` call per cell; and inherited record properties
  treated as missing cells. The `overflow` callback runs with the Recipe as
  `this`, and a continuation area too small for a row and its repeated header
  throws a `RangeError`; see [Create Tables](docs/how-to/create-tables.md)
  [#666](https://github.com/julianhille/MuhammaraJS/issues/666) [#710](https://github.com/julianhille/MuhammaraJS/issues/710)
- Draw Recipe shapes like native: `circle()`, `ellipse()`, `rectangle()`,
  `arc()`, and `pie()` keep their strokes inside positive requested bounds;
  `line()` with fewer than two coordinate pairs draws nothing; `n_gon()` and
  `star()` throw a `RangeError` for a count that is not finite or above
  100000; and a `rotation` that is no number throws a `TypeError` and a
  `miterLimit` below 1 a `RangeError` from shapes, `text()`, `image()`, and
  `lineStyle()`, before anything is drawn [#743](https://github.com/julianhille/MuhammaraJS/issues/743) [#799](https://github.com/julianhille/MuhammaraJS/issues/799) [#821](https://github.com/julianhille/MuhammaraJS/issues/821) [#857](https://github.com/julianhille/MuhammaraJS/issues/857)
- Draw Recipe Separation (spot) colors, as native Recipe does: register an ink
  with `chroma(name, value, "separation")` or pass `colorName` with a
  `separation` color, and shapes, lines, and text paint it at full tint with
  `value` as the alternate device color. Any color name, including
  `__proto__`, can be registered, and an inherited object key used as a
  colorspace throws `TypeError: Unknown colorspace: <name>` [#799](https://github.com/julianhille/MuhammaraJS/issues/799)
- Place images and PDF pages with Recipe `image()` as native Recipe does:
  `page` selects a page of a registered PDF or an image of a TIFF, one-based
  as in `overlay()`; PDF pages are sized by their media box and drawn as
  displayed, honoring `/Rotate` and offset media boxes; `scale` wins over
  `width` and `height`; `rotation` turns around the bottom-left corner unless
  `rotationOrigin` is given; `center` works with `align`; `opacity` applies to
  the image only; a falsy `keepAspectRatio` stretches; `fill`, `stroke`, or
  `color` frame the image, styled by `lineWidth`, `dash`, `dashPhase`,
  `lineCap`, `lineJoin`, and `miterLimit`, and `debug` outlines it. Invalid
  sizes, pages, and colorspaces throw before anything is drawn, and a source
  placed again on an edited page reuses one form; see
  [Place and Transform Images](docs/how-to/place-and-transform-images.md)
  [#857](https://github.com/julianhille/MuhammaraJS/issues/857)
- Add chainable Recipe `deletePage()` for removing pages from an existing PDF,
  validated when it is called, with a `pruneReferences` option that removes
  references to the deleted pages from outlines, link annotations, named
  destinations, form widgets, tagged-PDF structure elements, and the open
  action instead of refusing the deletion; see
  [Delete Pages](docs/how-to/delete-pages.md) [#548](https://github.com/julianhille/MuhammaraJS/issues/548) [#826](https://github.com/julianhille/MuhammaraJS/issues/826) [#829](https://github.com/julianhille/MuhammaraJS/issues/829)
- Add chainable Recipe `pauseContext()` and `resumeContext()` on new and
  edited pages, keeping drawn content across them and across low-level
  page-modifier `endContext()`/`startContext()` calls [#608](https://github.com/julianhille/MuhammaraJS/issues/608) [#665](https://github.com/julianhille/MuhammaraJS/issues/665)
- Finish Recipe pages and documents like native: `endPDF()` and `appendPage()`
  end an active page; a failed `endPDF()` retires the Recipe and later calls
  rethrow the original error; `rotate()` throws clear errors without an active
  page, for a rotation that is not a multiple of 90, and on pages opened with
  `editPage()`; and `setPageBox()` accepts `PageBox` names such as
  `PageBox.CROP` [#693](https://github.com/julianhille/MuhammaraJS/issues/693) [#732](https://github.com/julianhille/MuhammaraJS/issues/732) [#827](https://github.com/julianhille/MuhammaraJS/issues/827) [#829](https://github.com/julianhille/MuhammaraJS/issues/829)
- Keep the source `/Trapped`, `CreationDate`, `Title`, `Author`, `Subject`,
  and `Keywords` Info entries when a Recipe saves an existing PDF, overridable
  with `info()`, and write `Creator` as
  `Muhammara-Recipe (https://github.com/julianhille/MuhammaraJS)`, recording an
  edited PDF's own creator as `source-Creator` [#779](https://github.com/julianhille/MuhammaraJS/issues/779)
- Add Recipe `replaceText()`, which matches `text` literally through the page
  font, including composite fonts and `/Differences` encodings, inserts
  `replacement` verbatim, keeps other non-ASCII bytes of the content stream
  intact, and throws when the font lacks a needed glyph, cannot be read, or
  the page does not exist; see [Replace Text](docs/how-to/replace-text.md)
  [#622](https://github.com/julianhille/MuhammaraJS/issues/622) [#785](https://github.com/julianhille/MuhammaraJS/issues/785) [#788](https://github.com/julianhille/MuhammaraJS/issues/788)
- Add `Recipe#removeText(pageNumber, { forms })` to remove all shown text from
  an existing page, for example before adding a new OCR text layer; see
  [Replace a Text Layer](docs/how-to/replace-text-layer.md) [#388](https://github.com/julianhille/MuhammaraJS/issues/388) [#829](https://github.com/julianhille/MuhammaraJS/issues/829)
- Add how-to guides for replacing text, including what to do when nothing
  matches or the font lacks a glyph; annotating known text regions with
  Underline or StrikeOut annotations; inspecting PDF dictionaries and their
  indirect objects; reading bookmarks; watermarking in place; adding standard
  and custom Info metadata to an existing PDF; editing and removing existing
  annotations; and the text-extraction budget and page-mark detection, with
  every example runnable as written [#275](https://github.com/julianhille/MuhammaraJS/issues/275) [#290](https://github.com/julianhille/MuhammaraJS/issues/290) [#297](https://github.com/julianhille/MuhammaraJS/issues/297) [#328](https://github.com/julianhille/MuhammaraJS/issues/328) [#370](https://github.com/julianhille/MuhammaraJS/issues/370) [#385](https://github.com/julianhille/MuhammaraJS/issues/385)
  [#450](https://github.com/julianhille/MuhammaraJS/issues/450) [#740](https://github.com/julianhille/MuhammaraJS/issues/740) [#788](https://github.com/julianhille/MuhammaraJS/issues/788)
- Add byte-first documentation parallel to native's: self-contained topic
  pages, a generated API reference from the JSDoc of every public Recipe
  method with named option and result types, built on Read the Docs, notes on
  Recipe `getPageInfo()`, `opacity()`, and `lineStyle()`, the native-only
  writer events and Wasm-only `dispose()` methods, an npm README with tested
  quick-start examples, and third-party notices and security, provenance, and
  contribution guidance [#566](https://github.com/julianhille/MuhammaraJS/issues/566) [#617](https://github.com/julianhille/MuhammaraJS/issues/617) [#618](https://github.com/julianhille/MuhammaraJS/issues/618) [#621](https://github.com/julianhille/MuhammaraJS/issues/621) [#624](https://github.com/julianhille/MuhammaraJS/issues/624) [#626](https://github.com/julianhille/MuhammaraJS/issues/626) [#649](https://github.com/julianhille/MuhammaraJS/issues/649)
  [#652](https://github.com/julianhille/MuhammaraJS/issues/652) [#689](https://github.com/julianhille/MuhammaraJS/issues/689) [#772](https://github.com/julianhille/MuhammaraJS/issues/772)
- Publish versioned, executable browser examples to GitHub Pages for `develop`
  and each release, with a validated guide index, instead of shipping their
  sources in the npm package. Tabs cover tables with optional font uploads,
  password changes, `extractPageContentItems()`, the grayscale form XObject,
  watermarking, finding and highlighting text, and inspecting an uploaded PDF
  [#275](https://github.com/julianhille/MuhammaraJS/issues/275) [#595](https://github.com/julianhille/MuhammaraJS/issues/595) [#613](https://github.com/julianhille/MuhammaraJS/issues/613) [#627](https://github.com/julianhille/MuhammaraJS/issues/627) [#630](https://github.com/julianhille/MuhammaraJS/issues/630) [#684](https://github.com/julianhille/MuhammaraJS/issues/684) [#690](https://github.com/julianhille/MuhammaraJS/issues/690)
- Publish the npm package from tagged releases with a dry run first and a
  validated file list, then create the GitHub release, marked as a
  pre-release for prerelease versions; the native GYP and Wasm CMake builds
  are checked to compile the same PDF-Writer sources, the ABI exports to match
  runtime use, and Emscripten output is cached per build configuration [#568](https://github.com/julianhille/MuhammaraJS/issues/568)
  [#684](https://github.com/julianhille/MuhammaraJS/issues/684) [#690](https://github.com/julianhille/MuhammaraJS/issues/690) [#696](https://github.com/julianhille/MuhammaraJS/issues/696)

[Unreleased]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.4.0...HEAD
[1.4.0]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.3.0...wasm-v1.4.0
[1.3.0]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.2.4...wasm-v1.3.0
[1.2.4]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.2.3...wasm-v1.2.4
[1.2.3]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.2.2...wasm-v1.2.3
[1.2.2]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.2.1...wasm-v1.2.2
[1.2.1]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.2.0...wasm-v1.2.1
[1.2.0]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.1.1...wasm-v1.2.0
[1.1.1]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.1.0...wasm-v1.1.1
[1.1.0]: https://github.com/julianhille/MuhammaraJS/compare/wasm-v1.0.0...wasm-v1.1.0
[1.0.0]: https://github.com/julianhille/MuhammaraJS/releases/tag/wasm-v1.0.0
