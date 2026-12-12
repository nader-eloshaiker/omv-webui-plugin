// SPDX-License-Identifier: GPL-3.0-or-later
import type { UserAccount } from "@atrium-ui/react-api-omv/generated";
import { describe, expect, it } from "vitest";
import { sshPeople } from "./sshPeople.ts";

const user = (name: string, groups: string[]): UserAccount => ({
  name,
  groups: ["users", ...groups],
});
const names = (list: readonly UserAccount[]) => list.map((u) => u.name);

describe("sshPeople (13.2)", () => {
  it("lists the users in _ssh or root, in natural order", () => {
    const people = sshPeople([
      user("robin", ["_ssh"]),
      user("sam", []),
      user("alex10", ["root"]),
      user("alex2", ["_ssh", "openmediavault-admin"]),
    ]);
    expect(names(people.shown)).toEqual(["alex2", "alex10", "robin"]);
    expect(people.more).toBe(0);
    expect(people.count).toBe(3);
  });

  it("shows at most five, then counts the rest", () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      user(`p${String(i + 1)}`, ["_ssh"]),
    );
    const people = sshPeople(many);
    expect(names(people.shown)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(people.more).toBe(3);
    expect(people.count).toBe(8);
  });

  it("is empty when nobody can", () => {
    expect(sshPeople([user("sam", [])])).toEqual({
      shown: [],
      more: 0,
      count: 0,
    });
  });
});
