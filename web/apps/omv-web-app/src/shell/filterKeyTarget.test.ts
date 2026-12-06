// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { filterKeyTarget } from "./filterKeyTarget.ts";

describe("filterKeyTarget", () => {
  it("moves with the arrows, wrapping, and jumps with Home and End", () => {
    expect(filterKeyTarget("ArrowRight", 0, 4, false)).toBe(1);
    expect(filterKeyTarget("ArrowDown", 3, 4, false)).toBe(0);
    expect(filterKeyTarget("ArrowLeft", 0, 4, false)).toBe(3);
    expect(filterKeyTarget("ArrowUp", 2, 4, false)).toBe(1);
    expect(filterKeyTarget("Home", 2, 4, false)).toBe(0);
    expect(filterKeyTarget("End", 0, 4, false)).toBe(3);
    expect(filterKeyTarget("Enter", 0, 4, false)).toBeNull();
  });

  it("turns the left and right arrows round in a right-to-left page", () => {
    expect(filterKeyTarget("ArrowLeft", 0, 4, true)).toBe(1);
    expect(filterKeyTarget("ArrowRight", 0, 4, true)).toBe(3);
  });
});
