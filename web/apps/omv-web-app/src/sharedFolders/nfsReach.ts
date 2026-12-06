// SPDX-License-Identifier: GPL-3.0-or-later
// "Which computers?" for Linux sharing (redesign-shares 3.5, 4; services 0.4; 7.4), the one answer the
// add form and a folder's page ask for: the NAS's own network, one computer, or any computer, and what
// they may do. Pure.
import { checkComputer } from "../services/clientRules.ts";
import type { AccessChoice } from "../services/nfsModel.ts";

/** Which computers may reach it over NFS. */
export type NfsReach = "home" | "one" | "any";

export interface NfsReachAnswer {
  reach: NfsReach;
  /** "One computer": its address or name, as typed. */
  text: string;
  access: AccessChoice;
}

/** The answer it starts at: the NAS's own network when it is known (7.4), else one computer; Read only. */
export const firstNfsReach = (home: string | null): NfsReachAnswer => ({
  reach: home === null ? "one" : "home",
  text: "",
  access: "ro",
});

/** Who may connect, as sent (services 0.4): the network, one address or name, or "*"; null while not valid. */
export function reachClient(
  answer: Pick<NfsReachAnswer, "reach" | "text">,
  home: string | null,
): string | null {
  switch (answer.reach) {
    case "home":
      return home;
    case "any":
      return "*";
    case "one": {
      const check = checkComputer(answer.text);
      return check.ok ? check.client : null;
    }
  }
}
