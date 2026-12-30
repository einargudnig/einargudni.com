import { assert, describe, it } from "@effect/vitest";
import { almanacDay } from "@/lib/almanac";

const on = (date: string) => almanacDay(new Date(`${date}T12:00:00Z`));

describe("almanacDay", () => {
  it("names the fixed days", () => {
    assert.strictEqual(on("2026-12-31"), "Gamlársdagur");
    assert.strictEqual(on("2026-12-23"), "Þorláksmessa");
  });

  it("follows Easter", () => {
    assert.strictEqual(on("2027-03-28"), "Páskadagur");
    assert.strictEqual(on("2027-02-08"), "Bolludagur");
    assert.strictEqual(on("2027-02-10"), "Öskudagur");
  });

  it("finds the days of the old calendar", () => {
    assert.strictEqual(on("2027-01-22"), "Bóndadagur");
    assert.strictEqual(on("2027-02-21"), "Konudagur");
    assert.strictEqual(on("2027-04-22"), "Sumardagurinn fyrsti");
    assert.strictEqual(on("2026-10-24"), "Fyrsti vetrardagur");
  });

  it("says nothing on an ordinary day", () => {
    assert.isNull(on("2026-12-30"));
    assert.isNull(on("2027-01-23"));
  });
});
