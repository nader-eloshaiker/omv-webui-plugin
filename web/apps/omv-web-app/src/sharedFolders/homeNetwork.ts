// SPDX-License-Identifier: GPL-3.0-or-later
// "Computers on my home network" (redesign-shares 3.5, owner-agreed 7.4): the NAS's own interface's
// IPv4 network, said in the card so the reader sees what is let in. From what the network slice
// already reads (Network.enumerateDevicesList and its connection rule, phase 5 network 0.4): the
// network of the interface this page reaches the NAS through when that is known; else the one
// interface with an IPv4 address; else nothing, and the card is unavailable. Never a loopback or a
// link-local network, nor a network NFS may not be given (services 0.4: /8 to /32). The one source for
// the add form and a folder's page. Pure.
import {
  isLoopback,
  isVirtual,
  rowNetwork,
  type Connection,
} from "../network/connection.ts";
import type { DeviceRow, Read } from "../network/dto.ts";
import { addressScope, formatNetwork, type IpNetwork } from "../network/ip.ts";

const usable = (network: IpNetwork | null): network is IpNetwork =>
  network !== null &&
  network.family === 4 &&
  network.prefix >= 8 &&
  !["loopback", "linkLocal"].includes(
    addressScope({ family: 4, value: Number(network.start) }),
  );

/** "192.0.2.0/24", or null when this page cannot tell: the card is then unavailable. */
export function homeNetwork(
  connection: Connection,
  devices: Read<readonly DeviceRow[]>,
): string | null {
  if (
    connection.kind === "known" &&
    connection.family === 4 &&
    usable(connection.network)
  ) {
    return formatNetwork(connection.network);
  }
  if (devices.state !== "ok") {
    return null;
  }
  const networks = new Map<string, string>();
  for (const row of devices.data) {
    if (isLoopback(row) || isVirtual(row)) {
      continue;
    }
    const network = rowNetwork(row, 4);
    if (usable(network)) {
      networks.set(row.devicename, formatNetwork(network));
    }
  }
  if (connection.kind === "probable" || connection.kind === "known") {
    const own = networks.get(connection.iface);
    if (own !== undefined) {
      return own;
    }
  }
  const distinct = [...new Set(networks.values())];
  return distinct.length === 1 ? (distinct[0] ?? null) : null;
}
