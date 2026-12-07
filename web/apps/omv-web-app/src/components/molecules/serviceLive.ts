// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Whether a service's line flows, from its page's state: on and running, yes; off, down or waiting
 * for its changes to be applied, no (nothing passes); not read yet, nothing is said.
 */
export function serviceLive(kind: string): boolean | undefined {
  if (kind === "on") {
    return true;
  }
  if (kind === "off" || kind === "down" || kind === "pendingOn") {
    return false;
  }
  return undefined;
}
