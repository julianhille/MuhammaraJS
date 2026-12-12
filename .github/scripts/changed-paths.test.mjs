import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { touches } from "./changed-paths.mjs";

var wasmPaths = [
  "package.json",
  "packages/native-with-source/src/**",
  "packages/wasm/**",
  "!packages/wasm/docs/**",
  "!packages/wasm/mkdocs.yml",
];

describe("touches", function () {
  it("matches a file deep below a ** pattern", function () {
    assert.equal(touches(["packages/wasm/src/a/b.ts"], wasmPaths), true);
  });

  it("does not match native-only changes", function () {
    var files = [
      "CHANGELOG.md",
      "packages/native-core/lib/recipe/utils.js",
      "packages/native-with-source/tests/recipe/appendPages.js",
    ];
    assert.equal(touches(files, wasmPaths), false);
  });

  it("lets a later ! pattern exclude a file", function () {
    assert.equal(touches(["packages/wasm/docs/index.md"], wasmPaths), false);
    assert.equal(touches(["packages/wasm/mkdocs.yml"], wasmPaths), false);
  });

  it("matches when any one file is included", function () {
    var files = ["packages/wasm/docs/index.md", "package.json"];
    assert.equal(touches(files, wasmPaths), true);
  });

  it("keeps * inside one folder", function () {
    assert.equal(touches(["a/b/c.yml"], ["a/*.yml"]), false);
    assert.equal(touches(["a/c.yml"], ["a/*.yml"]), true);
  });

  it("matches nothing without files", function () {
    assert.equal(touches([], wasmPaths), false);
  });
});
