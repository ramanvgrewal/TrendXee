import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source.replace(/^import .*\r?\n/gm, ""), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
};
const { EDITS, isLive, liveEdits, editBySlug, sponsorLabel, editAttribution, indiaDate } = await load("../src/lib/edits.ts");
const { retailerHref } = await load("../src/lib/outbound.ts");

const paid = {
  slug: "winter-drop", title: "Winter drop", description: "x", publishedAt: "2026-12-20", campaignId: "brand-winter-26",
  sponsorship: { kind: "sponsored", sponsor: "Odd Grab", startsAt: "2026-12-20", endsAt: "2026-12-31" },
  pieces: [{ brand: "Odd Grab", key: "oddgrab.in/products/a" }],
};
const organic = { ...paid, slug: "racing", publishedAt: "2026-12-17", campaignId: "edit-racing", sponsorship: { kind: "organic" } };
// 23:30 UTC on 19 Dec is already 20 Dec in India.
const at = (iso) => new Date(iso);

test("a paid edit runs only on its India dates, both ends included", () => {
  assert.equal(indiaDate(at("2026-12-19T19:00:00Z")), "2026-12-20");
  assert.equal(isLive(paid, at("2026-12-19T18:00:00Z")), false);
  assert.equal(isLive(paid, at("2026-12-19T19:00:00Z")), true);
  assert.equal(isLive(paid, at("2026-12-31T18:00:00Z")), true);
  assert.equal(isLive(paid, at("2026-12-31T19:00:00Z")), false);
  assert.equal(isLive(organic, at("2030-01-01T00:00:00Z")), true);
});

test("expired edits leave the list and their page, newest first otherwise", () => {
  const edits = [organic, paid];
  assert.deepEqual(liveEdits(at("2026-12-25T06:00:00Z"), edits).map((e) => e.slug), ["winter-drop", "racing"]);
  assert.deepEqual(liveEdits(at("2027-01-05T06:00:00Z"), edits).map((e) => e.slug), ["racing"]);
  assert.equal(editBySlug("winter-drop", at("2027-01-05T06:00:00Z"), edits), undefined);
  assert.equal(editBySlug("racing", at("2027-01-05T06:00:00Z"), edits).slug, "racing");
});

test("every paid edit names its sponsor; organic edits carry no label", () => {
  assert.equal(sponsorLabel(paid), "Sponsored · Odd Grab");
  assert.equal(sponsorLabel({ ...paid, sponsorship: { ...paid.sponsorship, kind: "paid_partnership" } }), "Paid partnership · Odd Grab");
  assert.equal(sponsorLabel(organic), null);
});

test("store links opened from an edit carry its campaign and slug, and paid ones are marked sponsored", () => {
  const now = at("2026-12-25T06:00:00Z");
  assert.deepEqual(editAttribution("edit:winter-drop", now, [paid]), { campaign: "brand-winter-26", content: "winter-drop", paid: true });
  assert.deepEqual(editAttribution("edit:racing", now, [organic]), { campaign: "edit-racing", content: "racing", paid: false });
  assert.equal(editAttribution("brand_page_hero", now, [paid]), null);
  assert.equal(editAttribution("edit:unknown", now, [paid]), null);
  const href = new URL(retailerHref("https://oddgrab.in/products/a?variant=1", "brand-winter-26", "winter-drop"));
  assert.equal(href.searchParams.get("utm_campaign"), "brand-winter-26");
  assert.equal(href.searchParams.get("utm_content"), "winter-drop");
  assert.equal(href.searchParams.get("variant"), "1");
  assert.equal(new URL(retailerHref("https://oddgrab.in/products/a")).searchParams.get("utm_content"), null);
});

test("the published edits are well formed", () => {
  const slugs = new Set();
  for (const edit of EDITS) {
    assert.match(edit.slug, /^[a-z0-9-]+$/);
    assert.ok(!slugs.has(edit.slug), `duplicate slug ${edit.slug}`);
    slugs.add(edit.slug);
    assert.match(edit.campaignId, /^[a-z0-9-]+$/);
    assert.match(edit.publishedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(edit.pieces.length >= 2, `${edit.slug} needs pieces`);
    for (const piece of edit.pieces) assert.match(piece.key, /^[a-z0-9.-]+\/products\/[^/\s]+$/);
    if (edit.sponsorship.kind !== "organic") {
      assert.ok(edit.sponsorship.sponsor.trim(), `${edit.slug} must name its sponsor`);
      assert.ok(edit.sponsorship.startsAt <= edit.sponsorship.endsAt, `${edit.slug} ends before it starts`);
    }
  }
});
