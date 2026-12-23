/**
 * Checks when the festive decorations switch on and off.
 *
 * Usage: node --test scripts/check-festive-season.mjs   (Node 22.18 or newer)
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  getFestivePhase,
  getNewYear,
  getSeasonId,
  msUntilNextDay,
} from "../components/festive/core/season.ts";

const phaseAt = (iso) => getFestivePhase(new Date(iso));

test("switches on and off at midnight in Accra, every year", () => {
  for (let year = 2026; year <= 2046; year++) {
    assert.equal(phaseAt(`${year}-12-19T23:59:59.999Z`), null);
    assert.equal(phaseAt(`${year}-12-20T00:00:00.000Z`), "christmas");
    assert.equal(phaseAt(`${year}-12-26T23:59:59.999Z`), "christmas");
    assert.equal(phaseAt(`${year}-12-27T00:00:00.000Z`), "newyear");
    assert.equal(phaseAt(`${year + 1}-01-02T23:59:59.999Z`), "newyear");
    assert.equal(phaseAt(`${year + 1}-01-03T00:00:00.000Z`), null);
  }
});

test("runs for exactly 14 days a year", () => {
  for (const year of [2026, 2027, 2028]) {
    let days = 0;
    for (let day = 0; day < 365; day++) {
      if (getFestivePhase(new Date(Date.UTC(year, 5, 1 + day, 12)))) days++;
    }
    assert.equal(days, 14);
  }
});

test("follows Accra time, not the visitor's own time zone", () => {
  assert.equal(phaseAt("2026-12-20T08:00:00+09:00"), null); // Tokyo's 20th, Accra's 19th
  assert.equal(phaseAt("2026-12-19T19:00:00-05:00"), "christmas"); // New York's 19th
});

test("names the right new year and season on both sides of midnight", () => {
  assert.equal(getNewYear(new Date("2026-12-31T23:59:59Z")), 2027);
  assert.equal(getNewYear(new Date("2027-01-01T00:00:00Z")), 2027);
  assert.equal(getSeasonId(new Date("2026-12-20T00:00:00Z")), 2026);
  assert.equal(getSeasonId(new Date("2027-01-02T12:00:00Z")), 2026);
});

test("re-checks at the next midnight, across month and year ends", () => {
  assert.equal(msUntilNextDay(new Date("2026-12-19T23:59:00Z")), 60_000);
  assert.equal(msUntilNextDay(new Date("2026-12-31T00:00:00Z")), 86_400_000);
});
