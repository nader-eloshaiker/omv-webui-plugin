// SPDX-License-Identifier: GPL-3.0-or-later
// The service pages' list rule (redesign-services 2.4): at most five names, then a count of the rest.
import { describe, expect, it } from "vitest";
import { listParts } from "./servicePage.ts";

describe("listParts", () => {
  it.each([
    [[], { head: [], last: null, more: 0 }],
    [["Photos"], { head: [], last: "Photos", more: 0 }],
    [["Photos", "Music"], { head: ["Photos"], last: "Music", more: 0 }],
    [
      ["A", "B", "C", "D", "E"],
      { head: ["A", "B", "C", "D"], last: "E", more: 0 },
    ],
    [
      ["A", "B", "C", "D", "E", "F", "G"],
      { head: ["A", "B", "C", "D", "E"], last: null, more: 2 },
    ],
  ])("splits %j", (names, parts) => {
    expect(listParts(names)).toEqual(parts);
  });

  it("takes another limit", () => {
    expect(listParts(["A", "B", "C"], 2)).toEqual({
      head: ["A", "B"],
      last: null,
      more: 1,
    });
  });
});
