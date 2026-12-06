// SPDX-License-Identifier: GPL-3.0-or-later
// sharedFolders/homeNetwork.ts: the network "Computers on my home network" names (redesign-shares 7.4).
import { describe, expect, it } from "vitest";
import type { Connection } from "../network/connection.ts";
import { failed, loading, ok } from "../network/dto.ts";
import { device } from "../network/fixtures.testing.ts";
import { networkOf } from "../network/ip.ts";
import { homeNetwork } from "./homeNetwork.ts";

const lan = device("enp2s0", { address: "192.0.2.10", prefix: 24 });
const second = device("enp3s0", { address: "198.51.100.20", prefix: 24 });
const lo = device("lo", { address: "127.0.0.1", prefix: 8 });
const linkLocal = device("enp4s0", { address: "169.254.3.4", prefix: 16 });

const known = (
  address: string,
  prefix: number | null,
  iface = "enp2s0",
): Connection => ({
  kind: "known",
  host: address,
  iface,
  address,
  family: 4,
  network:
    prefix === null
      ? null
      : networkOf(
          4,
          BigInt(address.split(".").reduce((a, o) => a * 256 + Number(o), 0)),
          prefix,
        ),
  under: [],
});

describe("the home network (7.4)", () => {
  it("is the network of the interface the page reaches the NAS through", () => {
    expect(homeNetwork(known("192.0.2.10", 24), ok([lan, second]))).toBe(
      "192.0.2.0/24",
    );
  });

  it("is that interface's own network when the page came by the NAS's name", () => {
    const probable: Connection = {
      kind: "probable",
      host: "nas",
      nameForm: "short",
      iface: "enp3s0",
      under: [],
    };
    expect(homeNetwork(probable, ok([lan, second]))).toBe("198.51.100.0/24");
  });

  it("is the one network there is, leaving out loopback and link-local", () => {
    const nameOnly: Connection = {
      kind: "nameOnly",
      host: "nas",
      nameForm: "short",
    };
    expect(homeNetwork(nameOnly, ok([lo, linkLocal, lan]))).toBe(
      "192.0.2.0/24",
    );
  });

  it("is unknown with several networks, a failed read, or only link-local", () => {
    const nameOnly: Connection = {
      kind: "nameOnly",
      host: "nas",
      nameForm: "short",
    };
    expect(homeNetwork(nameOnly, ok([lan, second]))).toBeNull();
    expect(homeNetwork(nameOnly, failed)).toBeNull();
    expect(homeNetwork(nameOnly, ok([lo, linkLocal]))).toBeNull();
  });

  it("takes the one interface's network while the connection is still worked out", () => {
    const working: Connection = { kind: "loading" };
    expect(homeNetwork(working, ok([lan, lo]))).toBe("192.0.2.0/24");
    expect(homeNetwork(working, ok([lan, second]))).toBeNull();
    expect(homeNetwork(working, loading)).toBeNull();
  });

  it("never names a network wider than /8", () => {
    const wide = device("enp2s0", { address: "10.1.2.3", prefix: 4 });
    const nameOnly: Connection = {
      kind: "nameOnly",
      host: "nas",
      nameForm: "short",
    };
    expect(homeNetwork(nameOnly, ok([wide]))).toBeNull();
  });
});
