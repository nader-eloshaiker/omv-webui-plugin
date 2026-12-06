// SPDX-License-Identifier: GPL-3.0-or-later
// sharedFolders/nfsReach.ts: "Which computers?" (redesign-shares 3.5, 7.4; services 0.4).
import { describe, expect, it } from "vitest";
import { firstNfsReach, reachClient } from "./nfsReach.ts";

describe("Which computers?", () => {
  it("starts on the NAS's own network when it is known, else one computer, read only", () => {
    expect(firstNfsReach("192.0.2.0/24")).toEqual({
      reach: "home",
      text: "",
      access: "ro",
    });
    expect(firstNfsReach(null).reach).toBe("one");
  });

  it("sends the NAS's network, one computer, or every computer", () => {
    expect(reachClient({ reach: "home", text: "" }, "192.0.2.0/24")).toBe(
      "192.0.2.0/24",
    );
    expect(reachClient({ reach: "home", text: "" }, null)).toBeNull();
    expect(reachClient({ reach: "one", text: " 192.0.2.10 " }, null)).toBe(
      "192.0.2.10",
    );
    expect(reachClient({ reach: "one", text: "not an address" }, null)).toBe(
      null,
    );
    expect(reachClient({ reach: "any", text: "" }, null)).toBe("*");
  });
});
