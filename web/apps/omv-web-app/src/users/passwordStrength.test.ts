// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { passwordStrength, suggestPassword } from "./passwordStrength.ts";

describe("the strength line (redesign-users 4, 9 point 2)", () => {
  it.each([
    ["", "weak"],
    ["a", "weak"],
    ["aaaaaaaaaaaaaaaaaaaa", "weak"],
    ["password-is-long-enough", "weak"],
    ["sunshine", "weak"],
    ["Sunshine42", "fair"],
    ["lanternotter", "fair"],
    ["Lantern-97", "strong"],
    ["lantern-otter-cobalt-97", "veryStrong"],
  ] as const)("%j is %s", (password, word) => {
    expect(passwordStrength(password).word).toBe(word);
  });

  it("is advice only: it has no minimum length and never says a password is refused", () => {
    const short = passwordStrength("x");
    expect(short.length).toBe(1);
    expect(short.fraction).toBeGreaterThan(0);
    expect(passwordStrength("").fraction).toBe(0);
  });

  it("counts a character outside the basic plane once", () => {
    expect(passwordStrength("🔑🔑").length).toBe(2);
  });
});

describe("a suggested password", () => {
  it("is four groups of five characters that are hard to misread", () => {
    const suggested = suggestPassword();
    expect(suggested).toMatch(
      /^[a-km-zA-HJ-NP-Z2-9]{5}(-[a-km-zA-HJ-NP-Z2-9]{5}){3}$/u,
    );
    expect(passwordStrength(suggested).word).toBe("veryStrong");
  });

  it("skips the bytes that would favour some characters", () => {
    let call = 0;
    const suggested = suggestPassword((bytes) => {
      call += 1;
      // 224 and above would bias the draw (56 characters): only the second call gives usable bytes.
      bytes.fill(call === 1 ? 250 : 0);
    });
    expect(call).toBe(2);
    expect(suggested).toBe("aaaaa-aaaaa-aaaaa-aaaaa");
  });
});
