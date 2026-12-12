// SPDX-License-Identifier: GPL-3.0-or-later
// A list of names as one phrase (redesign-services 2.4): "Photos, Music and Films", at most five names
// and then "and 2 more", each name isolated so it cannot reorder the sentence.
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../services/i18n/index.ts";
import { useServiceWords } from "./useServiceWords.ts";

const FSI = "⁨";
const PDI = "⁩";
const plain = (text: string) => text.replaceAll(FSI, "").replaceAll(PDI, "");

describe("useServiceWords().list", () => {
  const { result } = renderHook(() => useServiceWords());
  const list = (names: string[]) => plain(result.current.list(names));

  it.each([
    [[], ""],
    [["Photos"], "Photos"],
    [["Photos", "Music"], "Photos and Music"],
    [["Photos", "Music", "Films"], "Photos, Music and Films"],
    [["A", "B", "C", "D", "E"], "A, B, C, D and E"],
    [["A", "B", "C", "D", "E", "F", "G"], "A, B, C, D, E and 2 more"],
  ])("says %j as %j", (names, words) => {
    expect(list(names)).toBe(words);
  });

  it("isolates each name", () => {
    expect(result.current.list(["Photos"])).toBe(`${FSI}Photos${PDI}`);
  });

  it("joins words that are not names as given", () => {
    expect(
      result.current.list(["SMB turned off", "the workgroup changed"], {
        isolate: false,
      }),
    ).toBe("SMB turned off and the workgroup changed");
  });
});
