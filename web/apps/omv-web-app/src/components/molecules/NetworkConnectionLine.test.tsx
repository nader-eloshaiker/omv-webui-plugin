// SPDX-License-Identifier: GPL-3.0-or-later
// The connection line (phase 5 network design 0.4) for each conclusion, and the impact line under a
// form with the Save button it describes (1.4, 19.2): words for every class, values as text.
import { render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useReviewButton } from "../../hooks/useNetworkWords.ts";
import type { Connection } from "../../network/connection.ts";
import type { Impact } from "../../network/impact.ts";
import "../../services/i18n/index.ts";
import { NetworkConnectionLine } from "./NetworkConnectionLine.tsx";
import { NetworkImpactLine } from "./NetworkImpactLine.tsx";

const HOSTILE = "<script>alert(1)</script>‮nas";

describe("NetworkConnectionLine", () => {
  it.each<[string, Connection, string]>([
    [
      "known",
      {
        kind: "known",
        host: "192.0.2.10",
        iface: "enp2s0",
        address: "192.0.2.10",
        family: 4,
        network: null,
        under: [],
      },
      "This page uses enp2s0 at 192.0.2.10.",
    ],
    [
      "probable",
      {
        kind: "probable",
        host: "nas",
        nameForm: "short",
        iface: "enp2s0",
        under: [],
      },
      "This page uses nas and probably goes through enp2s0.",
    ],
    [
      "nameOnly",
      { kind: "nameOnly", host: "nas.local", nameForm: "local" },
      "This page uses the name nas.local. The interface is unknown.",
    ],
    [
      "unknownAddress",
      { kind: "unknownAddress", host: "203.0.113.9", family: 4 },
      "This page uses 203.0.113.9 but no interface has that address. A router, proxy or VPN forwards it.",
    ],
    [
      "otherName",
      { kind: "otherName", host: "files.example.org" },
      "This page uses files.example.org. The interface is unknown.",
    ],
    [
      "tunnel",
      { kind: "tunnel", host: "localhost", families: [4, 6] },
      "This page uses a tunnel or runs on the NAS. The interface is unknown.",
    ],
    [
      "unmanaged",
      {
        kind: "unmanaged",
        host: "203.0.113.5",
        iface: "wg0",
        address: "203.0.113.5",
        family: 4,
        network: null,
        virtual: true,
      },
      "This page uses wg0 at 203.0.113.5. That interface has no settings here.",
    ],
    [
      "readFailed",
      { kind: "readFailed", host: "nas" },
      "The interface this page uses is unknown because the interfaces cannot be read.",
    ],
    ["loading", { kind: "loading" }, "Finding the interface this page uses…"],
  ])("%s", (_kind, connection, words) => {
    render(<NetworkConnectionLine connection={connection} />);
    expect(screen.getByRole("status")).toHaveTextContent(words);
  });

  it("renders a hostile name as text, its direction controls shown", () => {
    const { container } = render(
      <NetworkConnectionLine
        connection={{ kind: "otherName", host: HOSTILE }}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "<script>alert(1)</script>",
    );
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByRole("status").textContent).not.toContain("‮");
  });
});

describe("NetworkImpactLine and the Save button it describes", () => {
  const location = { protocol: "http:", hostname: "192.0.2.10", port: "" };
  const impacts: [string, Impact, string, string][] = [
    [
      "none",
      { class: "none", findings: [] },
      "This page keeps working.",
      "Save",
    ],
    [
      "brief",
      { class: "brief", findings: [{ class: "brief" }] },
      "This page stops for a few seconds while the network restarts.",
      "Save",
    ],
    [
      "moves",
      {
        class: "moves",
        findings: [
          {
            class: "moves",
            effect: "netChange.effect.newAddress",
            family: 4,
            old: "192.0.2.10",
            new: "192.0.2.20",
          },
        ],
      },
      "This page stops at 192.0.2.10. The NAS moves to 192.0.2.20.This page stops at 192.0.2.10. Then open the NAS at http://192.0.2.20/ui/",
      "Review the change…",
    ],
    [
      "mayCut",
      {
        class: "mayCut",
        findings: [
          { class: "mayCut", effect: "netChange.effect.mtu", size: 9000 },
        ],
      },
      "A wrong setting cuts this page off from the NAS.Clients lose the NAS if a switch or client on this network does not support an MTU of 9000.",
      "Review the change…",
    ],
  ];

  // The class's words and the specific line are two blocks of the line: no space between them.
  it.each(impacts)("%s", (_kind, impact, words, label) => {
    const { result } = renderHook(() => useReviewButton(impact));
    render(
      <>
        <NetworkImpactLine
          impact={impact}
          location={location}
          id={result.current.impactLineId}
        />
        <button type="button" aria-describedby={result.current.impactLineId}>
          {result.current.label}
        </button>
      </>,
    );
    const line = document.getElementById(result.current.impactLineId);
    expect(line).toHaveTextContent(words);
    expect(
      screen.getByRole("button", { name: label }),
    ).toHaveAccessibleDescription(expect.stringContaining(words.slice(0, 20)));
    expect(result.current.opensFlow).toBe(label !== "Save");
  });

  it("Refused: the page's reason, and Save unavailable", () => {
    const impact: Impact = {
      class: "refused",
      findings: [
        {
          class: "refused",
          refusal: { code: "firewall.pageRefused", otherWay: false },
        },
      ],
    };
    const { result } = renderHook(() => useReviewButton(impact));
    expect(result.current.refused).toBe(true);
    render(
      <NetworkImpactLine
        impact={impact}
        location={location}
        refusal="These rules block this page for every computer."
      />,
    );
    expect(
      screen.getByText("These rules block this page for every computer."),
    ).toBeVisible();
  });
});
