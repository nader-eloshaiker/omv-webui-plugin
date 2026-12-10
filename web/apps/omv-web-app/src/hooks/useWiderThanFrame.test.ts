// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { widerThan } from "./useWiderThanFrame.ts";

describe("widerThan", () => {
  it("is true only when the table is more than a pixel wider than its frame", () => {
    expect(widerThan(704, 688)).toBe(true);
    expect(widerThan(720, 720)).toBe(false);
    expect(widerThan(720.6, 720)).toBe(false);
    expect(widerThan(640, 720)).toBe(false);
  });
});
