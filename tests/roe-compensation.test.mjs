import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseQuantity, mergeLosses, calculateLine, calculateCompensation,
  generateReport, splitReport
} from "../src/lib/calculators/roe-compensation.ts";
import rules from "../src/data/k344/compensation.json" with { type: "json" };

const line = loss => calculateLine(loss, rules);
const calc = (losses, fee = false) => calculateCompensation(losses, rules, fee);

test("plain and empty quantities", () => {
  for (const [input, expected] of [["", 0], ["0", 0], [" 25000 ", 25000],
    [120, 120], ["001", 1]]) assert.equal(parseQuantity(input), expected);
});
test("abbreviations and decimal separators", () => {
  for (const [input, expected] of [["25K", 25000], ["2m", 2000000],
    ["1.5M", 1500000], ["1,5B", 1500000000], ["0.001K", 1]]) {
    assert.equal(parseQuantity(input), expected);
  }
});
test("grouped integers", () => {
  for (const v of ["1,234,567", "1.234.567", "1 234 567", "1\u202f234\u202f567"]) {
    assert.equal(parseQuantity(v), 1234567);
  }
});
test("invalid and fractional quantities", () => {
  for (const v of ["-1", "1.5", "1e6", "NaN", "1,23", "2.3.4", "1.001,2",
    "0.0001K", "1.2X", "2Kx", -1, 0.1, Infinity, NaN]) {
    assert.throws(() => parseQuantity(v), RangeError);
  }
});
test("safe integer boundary", () => {
  assert.equal(parseQuantity("9007199254740991"), Number.MAX_SAFE_INTEGER);
  assert.throws(() => parseQuantity("9007199254740992"), RangeError);
  assert.throws(() => parseQuantity("999999999999B"), RangeError);
  assert.throws(() => line({ kind: "portals", quantity: Number.MAX_SAFE_INTEGER }), RangeError);
});
test("hero and captains each use 1200 per level", () => {
  assert.equal(line({ kind: "hero", level: 102, quantity: 1 }).amount, 122400);
  assert.equal(line({ kind: "captain", level: 150, quantity: 2 }).amount, 360000);
});
test("all guards and specialists levels", () => {
  for (const kind of ["guards", "specialists"]) for (let level = 1; level <= 9; level++) {
    assert.equal(line({ kind, level, quantity: 7 }).amount, 7 * 80 * level);
  }
});
test("all monster levels", () => {
  for (const [level, rate] of [[3,2600],[4,4800],[5,7040],[6,9320],
    [7,11640],[8,14000],[9,16400]]) {
    assert.equal(line({ kind: "monsters", level, quantity: 2 }).amount, 2 * rate);
  }
});
test("unsupported levels reject rather than silently returning zero", () => {
  for (const loss of [{kind:"monsters",level:2,quantity:1},
    {kind:"guards",level:10,quantity:1}, {kind:"hero",level:0,quantity:1},
    {kind:"specialists",level:1.5,quantity:1}]) {
    assert.throws(() => line(loss), RangeError);
  }
});
test("all flat rates and proportional gold and tar", () => {
  for (const [kind, rate] of [["siegeEngines",400],["mercenaries",400],
    ["portals",2000000],["gold",2000],["tar",2000],
    ["clanCapital",500000000],["otherClanBuildings",3000000]]) {
    assert.equal(line({ kind, quantity: 3 }).amount, rate * 3);
  }
  assert.equal(line({kind:"tar",quantity:500}).amount, 1000000);
});
test("fort silver and resource modes remain separate", () => {
  const result = calc([{kind:"clanForts",mode:"silver",quantity:1},
    {kind:"clanForts",mode:"resources",quantity:2}], true);
  assert.equal(result.silverCompensation, 100000000);
  assert.equal(result.fortResources.amount, 60000000);
  assert.equal(result.fortResources.allocation, "unspecified");
  assert.equal(result.courtFee, 10000000);
  assert.deepEqual(result.resourcesToReturn, {wood:0,stone:0,iron:0,food:0,silver:0});
});
test("resource returns remain in kind including silver", () => {
  const result = calc(["wood","stone","iron","food","silver"].map(resource =>
    ({kind:"resources",resource,quantity:100})), true);
  assert.deepEqual(result.resourcesToReturn, {wood:100,stone:100,iron:100,food:100,silver:100});
  assert.equal(result.silverCompensation, 0);
  assert.equal(result.courtFee, 0);
});
test("group equal losses, keep levels and categories separate", () => {
  const result = mergeLosses([{kind:"guards",level:4,quantity:100},
    {kind:"guards",level:4,quantity:150}, {kind:"guards",level:5,quantity:1},
    {kind:"specialists",level:4,quantity:2}, {kind:"portals",quantity:0}]);
  assert.deepEqual(result, [{kind:"guards",level:4,quantity:250},
    {kind:"guards",level:5,quantity:1}, {kind:"specialists",level:4,quantity:2}]);
});
test("combined example including court fee", () => {
  const result = calc([{kind:"hero",level:102,quantity:1},
    {kind:"guards",level:4,quantity:250},{kind:"portals",quantity:1},
    {kind:"resources",resource:"wood",quantity:500000}], true);
  assert.equal(result.silverCompensation, 2202400);
  assert.equal(result.courtFee, 220240);
  assert.equal(result.silverWithCourtFee, 2422640);
  assert.equal(result.resourcesToReturn.wood, 500000);
});
test("court fee disabled by default and empty calculations", () => {
  const result = calculateCompensation([{kind:"portals",quantity:1}], rules);
  assert.equal(result.courtFee, 0);
  assert.equal(result.courtFeeEnabled, false);
  assert.equal(calc([]).silverWithCourtFee, 0);
});
test("court rounding half-up using a configurable rate", () => {
  const adjusted = structuredClone(rules);
  adjusted.rates.mercenaries.silverPerUnit = 15;
  assert.equal(calculateCompensation([{kind:"mercenaries",quantity:1}], adjusted, true).courtFee, 2);
});
test("report is English, includes names, resources and fee only when enabled", () => {
  const result = calc([{kind:"portals",quantity:1},
    {kind:"resources",resource:"silver",quantity:500},
    {kind:"clanForts",mode:"resources",quantity:1}], true);
  const report = generateReport(result, rules,
    {affectedPlayer:" Alice ", responsiblePlayer:"Bob"});
  assert.match(report.text, /Affected player: Alice/);
  assert.match(report.text, /Responsible player: Bob/);
  assert.match(report.text, /Court fee \(10%\): 200,000/);
  assert.match(report.text, /silver: 500/);
  assert.match(report.text, /30,000,000 resources; allocation unspecified/);
  assert.equal(report.characterCount, report.text.length);
  assert.deepEqual(report.messages, [report.text]);
  assert.doesNotMatch(generateReport(calc([]), rules).text, /Court fee/);
});
test("optional names are normalized and limited", () => {
  const result = calc([]);
  assert.match(generateReport(result, rules, {affectedPlayer:"A\nB"}).text, /Affected player: A B/);
  assert.throws(() => generateReport(result, rules, {affectedPlayer:"a".repeat(101)}), RangeError);
});
test("900 character limit includes numbered headers and preserves lines", () => {
  const text = Array.from({length: 130}, (_, i) =>
    "Loss " + i + " - " + "x".repeat(70)).join("\n");
  const parts = splitReport(text, 900);
  assert.ok(parts.length > 9);
  assert.ok(parts.every(p => p.length <= 900));
  assert.equal(parts.map(p => p.slice(p.indexOf("\n") + 1)).join("\n"), text);
  assert.equal(parts[0].split("\n")[0], "Part 1/" + parts.length);
});
test("message boundary and oversized indivisible line", () => {
  assert.deepEqual(splitReport("a".repeat(900), 900), ["a".repeat(900)]);
  assert.throws(() => splitReport("a".repeat(901), 900), RangeError);
  assert.deepEqual(splitReport("", 900), [""]);
});
test("invalid input and overflow during aggregation", () => {
  assert.throws(() => calc([{kind:"resources",resource:"oil",quantity:1}]), RangeError);
  assert.throws(() => calc([{kind:"clanForts",mode:"invalid",quantity:1}]), RangeError);
  assert.throws(() => calc([{kind:"portals",quantity:-1}]), RangeError);
  assert.throws(() => mergeLosses([{kind:"gold",quantity:Number.MAX_SAFE_INTEGER},
    {kind:"gold",quantity:1}]), RangeError);
});
