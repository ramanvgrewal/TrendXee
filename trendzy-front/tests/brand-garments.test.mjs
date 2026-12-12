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
