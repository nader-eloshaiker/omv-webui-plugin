// SPDX-License-Identifier: GPL-3.0-or-later
// Whether the stored firewall rules block SSH for every computer (phase 5 network design 13.4), for the
// SSH page's warning card and its picture's Blocked state (docs/design/redesign-services.md 6): the IPv4
// rules, and the IPv6 rules when this page uses IPv6. Reads only. False while they are on their way or
// when one fails: the page does not rest on it.
import { pageFamilies } from "../network/connection.ts";
import { sshBlockedForAll } from "../network/firewallCheck.ts";
import { useFirewallContext } from "./useFirewallContext.ts";
import { useFirewallRules4, useFirewallRules6 } from "./useNetworkReads.ts";

export function useSshFirewallBlocks(): boolean {
  const context = useFirewallContext();
  const usesIpv6 = pageFamilies(context.check.connection).includes(6);
  const rules4 = useFirewallRules4();
  const rules6 = useFirewallRules6({ enabled: usesIpv6 });
  if (!context.settled) {
    return false;
  }
  return (
    (rules4.data !== undefined &&
      sshBlockedForAll(rules4.data, 4, context.check)) ||
    (usesIpv6 &&
      rules6.data !== undefined &&
      sshBlockedForAll(rules6.data, 6, context.check))
  );
}
