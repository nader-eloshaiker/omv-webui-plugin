// SPDX-License-Identifier: GPL-3.0-or-later
// A job's time of day in one convention: a 12-hour clock without a leading zero, a 24-hour clock
// with one, never both ("03:00 AM").
import { describe, expect, it } from "vitest";
import { timeText } from "./useJobWords.ts";

/** The text without the narrow and plain spaces a locale may put before AM and PM. */
const plain = (text: string) => text.replace(/[\u202f\u00a0]/gu, " ");

describe("timeText", () => {
  it("says a time on a 12-hour clock without a leading zero", () => {
    expect(plain(timeText(3, 0, "en-US"))).toBe("3:00 AM");
    expect(plain(timeText(15, 30, "en-US"))).toBe("3:30 PM");
  });

  it("says a time on a 24-hour clock with two digits for the hour", () => {
    expect(timeText(3, 0, "en-GB")).toBe("03:00");
    expect(timeText(15, 30, "en-GB")).toBe("15:30");
  });

  it("never mixes a leading zero with AM or PM in the browser's own locale", () => {
    for (const hour of [0, 1, 3, 9, 12, 13, 23]) {
      expect(timeText(hour, 0)).not.toMatch(/^0\d.*[AaPp]\.?[Mm]/u);
    }
  });
});
