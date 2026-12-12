// SPDX-License-Identifier: GPL-3.0-or-later
// The SSH page and the firewall (phase 5 network design 13.4; redesign-services 6) through the whole
// app on MSW: when the stored rules block SSH for every computer the answer says Blocked and a warning
// card links to the firewall rules; rules that block some computers only say nothing.
import type { FixedAnswer } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames } from "../../test/server.ts";

const LONG = { timeout: 15_000 };

const rule = (over: Record<string, unknown>) => ({
  uuid: "00000000-0000-4000-8000-000000000201",
  family: "inet",
  rulenum: 0,
  chain: "INPUT",
  action: "REJECT",
  source: "",
  sport: "",
  destination: "",
  dport: "22",
  protocol: "tcp",
  extraoptions: "",
  comment: "",
  ...over,
});

const rules = (list: unknown[]): FixedAnswer => ({ status: 200, value: list });

async function sshPage(list: unknown[]) {
  const view = await renderApp({
    signedIn: true,
    path: "/services/ssh",
    answers: { iptablesGetRules: () => rules(list) },
  });
  await screen.findByRole("switch", { name: "Sign-in over SSH" }, LONG);
  await waitFor(() => expect(callNames()).toContain("Iptables.getRules"), LONG);
  return view;
}

describe("the SSH page and the firewall (13.4)", () => {
  it("says Blocked, with a card that links to the firewall rules", async () => {
    const { user } = await sshPage([rule({})]);
    const card = await screen.findByRole(
      "heading",
      { level: 2, name: "The firewall blocks all SSH" },
      LONG,
    );
    expect(card).toBeVisible();
    expect(screen.getAllByText("Blocked").length).toBeGreaterThan(0);
    await user.click(
      screen.getByRole("link", { name: "Open the firewall rules" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Firewall rules" }, LONG),
    ).toBeInTheDocument();
  });

  it("says nothing when the rules block SSH for some computers only", async () => {
    await sshPage([rule({ source: "203.0.113.0/24" })]);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(
      screen.queryByRole("heading", {
        name: "The firewall blocks all SSH",
      }),
    ).toBeNull();
    expect(screen.queryAllByText("Blocked")).toEqual([]);
  });
});
