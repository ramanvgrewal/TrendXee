import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/edit.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source.replace(/^import .*\r?\n/gm, ""), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { brandGarmentOptions, brandGroupsInLane, storeShelves } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("a single retailer category does not hide garment navigation for the rest of a store", () => {
  const groups = [
    { category: "TEES", products: [{}, { browseGroup: "Vest" }] },
    { category: "POLOS", products: [{}] },
    { category: "SHIRTS", products: [{}, {}] },
    { category: "JEANS", products: [{}] },
  ];
  assert.deepEqual(brandGarmentOptions(groups, ["tees", "shirts", "jeans", "outerwear"]), [
    { id: "tees", count: 3 },
    { id: "shirts", count: 2 },
    { id: "jeans", count: 1 },
  ]);
  assert.deepEqual(storeShelves(brandGroupsInLane(groups, "tees")).map(({ label }) => label), ["All", "Vest"]);
});

test("fully labelled stores browse by the original retailer groups", () => {
  const groups = [
    { category: "JEANS", products: [{ browseGroup: "Bootcut Flare" }, { browseGroup: "Bootcut Jeans" }] },
    { category: "SHIRTS", products: [{ browseGroup: "Linen Shirts" }] },
  ];
  assert.deepEqual(brandGarmentOptions(groups, ["shirts", "jeans"]), []);
  assert.deepEqual(storeShelves(brandGroupsInLane(groups, "jeans")).map(({ label }) => label), [
    "All", "Bootcut Flare", "Bootcut Jeans",
  ]);
});

test("overlapping retailer collections keep Baggy Fit Jeans and count the item once in All", () => {
  const [all, ...categories] = storeShelves([
    { category: "JEANS", products: [
      { browseGroup: "Wide Leg", browseGroups: ["Wide Leg", "Baggy Fit Jeans", "baggy fit jeans"] },
      { browseGroup: "Bootcut Jeans" },
    ] },
  ]);
  assert.equal(all.items.length, 2);
  assert.deepEqual(categories.map(({ label, items }) => [label, items.length]), [
    ["Baggy Fit Jeans", 1], ["Bootcut Jeans", 1], ["Wide Leg", 1],
  ]);
});

test("pieces with only a broad store type still get a group, so the groups cover All", () => {
  // SNITCH: shirts typed "Shirts" have no verified collection; overshirts have a specific type.
  const shelves = storeShelves([
    { category: "SHIRTS", subcategory: "Casual & Cuban Collar Shirts", products: [
      { shopUrl: "a", type: "Shirts" }, { shopUrl: "b", type: "Shirts" }, { shopUrl: "c", type: "Shirt" },
    ] },
    { category: "SHIRTS", subcategory: "Overshirts & Flannels", products: [
      { shopUrl: "d", type: "Overshirt", browseGroup: "Overshirt" }, { shopUrl: "e", type: "Shirts" },
    ] },
    { category: "SHIRTS", subcategory: "Linen Shirts", products: [{ shopUrl: "f" }] },
  ]);
  assert.deepEqual(shelves.map(({ label, items }) => [label, items.length]), [
    ["All", 6], ["Shirts", 4], ["Linen Shirts", 1], ["Overshirt", 1],
  ]);
  const grouped = new Set(shelves.slice(1).flatMap(({ items }) => items.map((i) => i.product.shopUrl)));
  assert.equal(grouped.size, 6);
});
