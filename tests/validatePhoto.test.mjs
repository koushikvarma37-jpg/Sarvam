import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePhoto, MAX_BYTES } from "../lib/validatePhoto.js";

const file = (type, size) => new File([new Uint8Array(size)], "page", { type });

test("no photo is refused", () => {
  assert.equal(validatePhoto(null).status, 400);
  assert.equal(validatePhoto("text").status, 400);
});

test("a wrong file type is refused", () => {
  assert.match(validatePhoto(file("image/gif", 10)).error, /JPEG, PNG, TIFF or PDF/);
});

test("an empty photo is refused", () => {
  assert.match(validatePhoto(file("image/jpeg", 0)).error, /empty/);
});

test("a photo over 10 MB is refused with 413", () => {
  assert.equal(validatePhoto(file("image/jpeg", MAX_BYTES + 1)).status, 413);
});

test("JPEG, PNG, TIFF and PDF are accepted", () => {
  for (const t of ["image/jpeg", "image/png", "image/tiff", "application/pdf"]) {
    assert.equal(validatePhoto(file(t, 100)), null, t);
  }
});
