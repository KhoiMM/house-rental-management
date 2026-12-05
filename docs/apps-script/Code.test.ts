import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

interface HouseRecord {
  houseId: string;
  houseName: string;
  aliases: string[];
}

interface HouseMappingResult {
  ok: boolean;
  houseId?: string;
  houseName?: string;
  code?: string;
}

interface AppsScriptHelpers {
  normalizeHouseName(value: string): string;
  mapHouseNameToHouse(name: string, houses: HouseRecord[]): HouseMappingResult;
}

const appScriptHelpers = {} as AppsScriptHelpers;
runInNewContext(readFileSync("docs/apps-script/Code.gs", "utf8"), appScriptHelpers);

const houses: HouseRecord[] = [
  { houseId: "House 1", houseName: "Đặng Linh", aliases: ["Linh trọ"] },
  { houseId: "House 2", houseName: "Bình", aliases: ["Binh nha"] },
];

describe("Apps Script house name mapping", () => {
  it("normalizes Vietnamese accents, case, punctuation, and whitespace", () => {
    expect(appScriptHelpers.normalizeHouseName("  ĐẶNG-Linh  ")).toBe("dang linh");
  });

  it("maps a normalized house name and alias to the stable houseId", () => {
    expect(appScriptHelpers.mapHouseNameToHouse("linh tro", houses)).toMatchObject({
      ok: true,
      houseId: "House 1",
      houseName: "Đặng Linh",
    });
    expect(appScriptHelpers.mapHouseNameToHouse("BINH NHA", houses)).toMatchObject({
      ok: true,
      houseId: "House 2",
    });
  });

  it("does not guess for unknown or ambiguous names", () => {
    expect(appScriptHelpers.mapHouseNameToHouse("unknown", houses)).toMatchObject({
      ok: false,
      code: "missing_house",
    });
    expect(appScriptHelpers.mapHouseNameToHouse("shared", [
      ...houses,
      { houseId: "House 3", houseName: "Other", aliases: ["shared"] },
      { houseId: "House 4", houseName: "Another", aliases: ["shared"] },
    ])).toMatchObject({
      ok: false,
      code: "ambiguous_house",
    });
  });
});
