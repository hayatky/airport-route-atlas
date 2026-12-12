import { test } from "node:test";
import assert from "node:assert/strict";
import {
  airports,
  active,
  installed,
  duplicate,
  valid,
  defaults,
  fits,
  region,
  rankRoutes,
  nauticalMiles,
} from "../src/model.ts";
const item = (Code, lat, lon, Status = "導入", Group = "外部") => ({
  Code,
  Geo: [
    Code,
    String(lat),
    String(lon),
    "JP",
    "",
    "large_airport",
    "",
    "",
    "AS",
  ],
  Status,
  Group,
});
const report = {
  Items: [
    item("RJTT", 35.55, 139.78),
    item("RJTT", 35.55, 139.78, "導入", "公式標準等"),
    item("RJCC", 42.78, 141.69),
    item("FIX", 35, 135, "導入", "部分改修"),
    item("PARK", 36, 135, "退避"),
    { Code: "?", Geo: null },
  ],
  Strips: {
    RJTT: [
      { Length: 3000, Width: 29, Source: "BGL" },
      { Length: 1700, Width: 60, Source: "BGL" },
    ],
    RJCC: [{ Length: 3000, Width: 45, Source: "Fenix" }],
  },
};
const list = airports(report, false),
  get = (c) => list.find((a) => a.code === c);
test("duplicates merge, parked and patch-only airports stay out of routes", () => {
  assert.equal(list.length, 4);
  assert.equal(list.filter(installed).length, 2);
  assert.ok(duplicate(get("RJTT")));
  assert.equal(active(get("PARK").items[0]), false);
});
test("one runway must meet both requirements", () => {
  assert.ok(fits(get("RJTT"), defaults()[1]));
  assert.equal(fits(get("RJTT"), defaults()[2]), false);
  assert.ok(fits(get("RJCC"), defaults()[3]));
  assert.ok(!fits(get("RJCC"), defaults()[3], 3100));
});
test("unknowns remain visible only on All in BGL-only mode", () => {
  const a = airports(report, true).find((a) => a.code === "RJCC");
  assert.ok(fits(a, [0, 0]));
  assert.ok(!fits(a, [1500, 30]));
});
test("settings reject negative and descending cutoffs", () => {
  assert.ok(valid(defaults()));
  assert.ok(
    !valid([
      [0, 0],
      [2, 3],
      [1, 5],
      [8, 8],
    ]),
  );
  assert.ok(
    !valid([
      [0, 0],
      [-1, 3],
      [2, 4],
      [5, 6],
    ]),
  );
});
test("route ranking, region, reverse departure and date line", () => {
  const a = list.filter(installed);
  assert.ok(region(a[0], "#JP") && region(a[0], "EA"));
  assert.equal(rankRoutes(a, "", "EU", 90, 440, 26).length, 0);
  assert.equal(rankRoutes(a, "", "AS", 90, 440, 26).length, 1);
  const [route] = rankRoutes(a, "RJTT", "", 90, 440, 26);
  assert.equal(route.b.code, "RJCC");
  assert.equal(route.minutes, 91);
  assert.ok(nauticalMiles([0, 179], [0, -179]) < 121);
});
