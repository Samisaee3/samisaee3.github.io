import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG_FILE_TEMPLATE, decodeText, parseCatalogFile } from "./catalog-file.ts";

const HEAD = "id,title,description,availability,condition,price,link,image_link,brand";
const row = (o: Partial<Record<string, string>> = {}) => {
  const d: Record<string, string> = { id: "1", title: "سماعة", description: "وصف", availability: "in stock", condition: "new", price: "25.000 JOD", link: "https://example.com/1", image_link: "https://example.com/1.jpg", brand: "علامة", ...o };
  return HEAD.split(",").map((k) => d[k]).join(",");
};

test("template reads with its pictures; dinars become dollars at the peg", () => {
  const r = parseCatalogFile(CATALOG_FILE_TEMPLATE, { "1001.jpg": "data:image/jpeg;base64,AA", "1002.jpg": "data:image/jpeg;base64,BB" });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.items.map((i) => i.price), [35.26, 26.09]);
  assert.equal(r.dinars, true);
  assert.equal(parseCatalogFile(CATALOG_FILE_TEMPLATE).errors.length, 2);
});

test("each bad row says why and the good ones stay", () => {
  const r = parseCatalogFile([HEAD, row(), row(), row({ id: "2", price: "free" }), row({ id: "3", availability: "maybe" }), row({ id: "4", link: "example.com" }), row({ id: "5", title: "" }), row({ id: "6", availability: "in_stock", price: "٢٥٫٥ JOD" })].join("\n"));
  assert.deepEqual(r.items.map((i) => [i.retailerId, i.price]), [["1", 35.26], ["6", 35.97]]);
  assert.deepEqual(r.errors.map((e) => e.row), [3, 4, 5, 6, 7]);
  assert.match(parseCatalogFile("id,title\n1,x").errors[0]!.message, /Missing columns: description/);
});

test("Arabic Excel files: Windows-1256 and semicolons", () => {
  const bytes = new Uint8Array([0xd3, 0xe3, 0xc7, 0xda, 0xc9]);
  assert.equal(decodeText(bytes.buffer), "سماعة");
  assert.equal(parseCatalogFile([HEAD, row()].join("\n").replaceAll(",", ";")).items.length, 1);
});
