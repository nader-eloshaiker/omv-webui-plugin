// SPDX-License-Identifier: GPL-3.0-or-later
// The workgroup on the SMB page, a settings row counted by the page's save bar (redesign-services 2.3,
// 2.4; services 11.2, 0.11): the stored value with its (i), OMV's NetBIOS-name rule on blur and on
// Save (1 to 15 of its characters) with no call, the one save with every other setting kept, the
// switch and the workgroup saved together in one write, and OMV's own refusal as text.
import type { Answers } from "@atrium-ui/react-api-omv/mocks";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15_000 };
const RULE =
  "Use 1 to 15 letters, digits, spaces or ! # $ % & ' ( ) - . @ ^ _ { } ~.";

async function page(answers: Answers = {}) {
  const app = await renderApp({
    signedIn: true,
    scenario: "servicesSome",
    path: "/services/smb",
    answers,
  });
  const heading = await screen.findByRole(
    "heading",
    { level: 2, name: "Settings" },
    LONG,
  );
  const section = heading.closest("section") as HTMLElement;
  const field = within(section).getByRole("textbox", { name: "Workgroup" });
  await waitFor(() => expect(field).toHaveValue("WORKGROUP"), LONG);
  return { ...app, section, field };
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const sent = () =>
  seenCalls
    .filter((c) => c.call === "SMB.setSettings")
    .map((c) => c.params as Record<string, unknown>);

describe("the workgroup (11.2)", () => {
  it("shows the stored workgroup with its (i) and the classic link", async () => {
    const { section } = await page();
    expect(
      within(section).getByRole("button", { name: /Workgroup$/u }),
    ).toBeInTheDocument();
    expect(section).toHaveTextContent(
      "Use the workgroup of your Windows computers. Most networks use WORKGROUP.",
    );
    expect(
      within(section).getByRole("link", {
        name: /^More settings in the classic interface/u,
      }),
    ).toBeVisible();
  });

  it.each(["BAD/NAME", "X".repeat(16), "Gruppé"])(
    "refuses %s on blur and on Save, without a call",
    async (value) => {
      const { section, field, user } = await page();
      await user.clear(field);
      await user.type(field, value);
      await user.tab();
      expect(within(section).getByText(RULE)).toBeVisible();
      expect(bar()).toHaveTextContent("The workgroup changed.");
      await user.click(
        within(bar()).getByRole("button", { name: "Save the change" }),
      );
      expect(bar()).toHaveTextContent("Fix this before saving:");
      expect(callNames()).not.toContain("SMB.setSettings");
    },
  );

  it("refuses an empty workgroup", async () => {
    const { section, field, user } = await page();
    await user.clear(field);
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    expect(within(section).getByText(RULE)).toBeVisible();
    expect(callNames()).not.toContain("SMB.setSettings");
  });

  it("saves a valid one with every other setting kept, to the band", async () => {
    const { section, field, user } = await page();
    await user.clear(field);
    await user.type(field, "HOME NET");
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeVisible();
    const [body] = sent();
    expect(body?.workgroup).toBe("HOME NET");
    expect(body?.enable).toBe(true);
    expect(body).toHaveProperty("serverstring");
    expect(body).toHaveProperty("homesenable");
    await waitFor(() => expect(section).toHaveTextContent("Not applied"), LONG);
    expect(field).toHaveValue("HOME NET");
  }, 30_000);

  it("saves the switch and the workgroup in one write, counted as two changes", async () => {
    const { field, user } = await page();
    await user.click(screen.getByRole("switch", { name: "Sharing" }));
    await user.clear(field);
    await user.type(field, "HOME");
    expect(bar()).toHaveTextContent("2 changes not saved");
    expect(bar()).toHaveTextContent(
      "SMB turned off and the workgroup changed.",
    );
    await user.click(
      within(bar()).getByRole("button", { name: "Save 2 changes" }),
    );
    await waitFor(() => expect(sent()).toHaveLength(1), LONG);
    expect(sent()[0]).toMatchObject({ enable: false, workgroup: "HOME" });
  }, 30_000);

  it("shows OMV's refusal as text", async () => {
    const { field, user } = await page({ smbSetSettings: "badWorkgroup" });
    await user.clear(field);
    await user.type(field, "HOME");
    await user.click(
      within(bar()).getByRole("button", { name: "Save the change" }),
    );
    const alert = await within(bar()).findByRole("alert", {}, LONG);
    expect(alert).toHaveTextContent("is not a valid NetBIOS name");
  });
});
