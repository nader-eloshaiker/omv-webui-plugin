// SPDX-License-Identifier: GPL-3.0-or-later
// Services > SSH through the whole app on MSW serving the contract's examples (redesign-services 2 and
// 6): the answer, the root-with-password card and its change, every field as a change counted by the
// one save bar, the save read-change-write with only the changed fields, the port's check, the
// keys-only and nobody warnings, turning off naming what it cuts, a failed save, the leave prompt,
// pending on arrival, a failed read, no write on load and a normal user kept off the page (UI-4).
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { findDashboard } from "../../test/dashboard.ts";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls } from "../../test/server.ts";

const LONG = { timeout: 15_000 };
const WRITES = new RegExp("\\.(get|is|getInformation|enumerate)", "u");

async function sshPage(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({
    signedIn: true,
    path: "/services/ssh",
    ...options,
  });
  await screen.findByRole("switch", { name: "Sign-in over SSH" }, LONG);
  return app;
}

const answer = () =>
  screen
    .getAllByRole("status")
    .find((s) => s.querySelector("[data-slot=status-pill]") !== null);
const answerSays = async (words: string) =>
  waitFor(() => expect(answer()?.textContent).toContain(words), LONG);
const toggle = (name: string) => screen.getByRole("switch", { name });
const port = () => screen.getByRole("textbox", { name: "Port" });
const bar = () => screen.getByRole("region", { name: "Changes not saved" });
const noBar = () =>
  expect(
    screen.queryByRole("region", { name: "Changes not saved" }),
  ).toBeNull();
const saveButton = () =>
  within(bar()).getByRole("button", {
    name: /^Save (the change|\d+ changes)$/u,
  });
const sent = () =>
  seenCalls
    .filter((c) => c.call === "SSH.set")
    .map((c) => c.params as Record<string, unknown>);

describe("the SSH page", () => {
  it("says it is on with the port, warns that Root password sign-in is on, and shows the settings", async () => {
    await sshPage();
    await answerSays("On");
    expect(answer()).toHaveTextContent("Port 22");
    expect(toggle("Sign-in over SSH")).toBeChecked();
    const root = screen.getByRole("heading", {
      level: 2,
      name: "Root password sign-in is on",
    });
    expect(root).toBeVisible();
    expect(toggle("With a key")).toBeChecked();
    expect(toggle("With a password")).toBeChecked();
    expect(toggle("Root sign-in")).toBeChecked();
    expect(toggle("Port forwarding")).not.toBeChecked();
    expect(toggle("Compression")).not.toBeChecked();
    expect(port()).toHaveValue("22");
    expect(port()).toHaveAttribute("inputmode", "numeric");
    expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute(
      "href",
      "/ui/usermgmt/users",
    );
    noBar();
  });

  it("turns off root sign-in from the card as a change, and saves only that field on what is read just before", async () => {
    const { user } = await sshPage();
    await user.click(
      screen.getByRole("button", { name: "Turn off root sign-in" }),
    );
    expect(toggle("Root sign-in")).not.toBeChecked();
    expect(
      screen.queryByRole("button", { name: "Turn off root sign-in" }),
    ).toBeNull();
    expect(bar()).toHaveTextContent("1 change not saved");
    expect(bar()).toHaveTextContent("Root sign-in turned off.");
    expect(callNames()).not.toContain("SSH.set");
    await user.click(saveButton());
    expect(
      await screen.findByText(
        "Saved. Apply the changes to use them.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(sent()).toEqual([
      {
        enable: true,
        port: 22,
        passwordauthentication: true,
        pubkeyauthentication: true,
        permitrootlogin: false,
        tcpforwarding: false,
        compression: false,
        extraoptions: "",
      },
    ]);
    const calls = callNames();
    expect(
      calls.lastIndexOf("SSH.get", calls.indexOf("SSH.set")),
    ).toBeGreaterThan(-1);
    await waitFor(noBar, LONG);
    expect(
      await screen.findByRole("region", { name: "Pending changes" }, LONG),
    ).toBeVisible();
  }, 30_000);

  it("keeps a change made in another place for every field not changed here", async () => {
    let compression = false;
    const { user } = await sshPage({
      answers: {
        sshGet: () => ({
          status: 200,
          value: {
            enable: true,
            port: 22,
            passwordauthentication: true,
            pubkeyauthentication: true,
            permitrootlogin: false,
            tcpforwarding: false,
            compression,
            extraoptions: "",
          },
        }),
      },
    });
    await user.click(toggle("Port forwarding"));
    compression = true;
    await user.click(saveButton());
    await waitFor(() => expect(sent()).toHaveLength(1), LONG);
    expect(sent()[0]).toMatchObject({ tcpforwarding: true, compression: true });
  }, 30_000);

  it("refuses a port it knows cannot work, in words, and sends nothing", async () => {
    const { user } = await sshPage();
    await user.clear(port());
    await user.tab();
    expect(
      screen.getByText("Enter a port number such as 22."),
    ).toBeInTheDocument();
    expect(port()).toHaveAttribute("aria-invalid", "true");
    await user.type(port(), "70000");
    expect(
      screen.getByText("Enter a number from 1 to 65535."),
    ).toBeInTheDocument();
    await user.clear(port());
    await user.type(port(), "80");
    await user.click(saveButton());
    expect(
      await within(bar()).findByText(
        "This web interface uses port 80. Choose another port such as 22.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(callNames()).not.toContain("SSH.set");
  });

  it("says what turning SSH off cuts, and warns about keys only and nobody signing in", async () => {
    const { user } = await sshPage();
    await user.click(toggle("Sign-in over SSH"));
    expect(bar()).toHaveTextContent("SSH turned off.");
    expect(bar()).toHaveTextContent(
      "SSH refuses new connections after you apply. Backups and other jobs that use SSH stop.",
    );
    await user.click(toggle("Sign-in over SSH"));
    noBar();
    await user.click(toggle("With a password"));
    expect(
      screen.getByText(
        "Only users with a public key can sign in. Add your key before you apply.",
      ),
    ).toBeVisible();
    await user.click(toggle("With a key"));
    expect(bar()).toHaveTextContent("2 changes not saved");
    expect(bar()).toHaveTextContent(
      "Nobody can sign in over SSH. Turn off SSH at the top to stop it.",
    );
  });

  it("counts the extra lines under Advanced, opened by itself when they hold text", async () => {
    const { user } = await sshPage();
    const advanced = screen.getByRole("button", { name: "Advanced" });
    expect(advanced).toHaveAttribute("aria-expanded", "false");
    await user.click(advanced);
    await user.type(
      screen.getByRole("textbox", { name: "Extra configuration lines" }),
      "MaxAuthTries 3",
    );
    expect(
      screen.getByRole("button", { name: "Advanced (1 line set)" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(bar()).toHaveTextContent("The extra lines changed.");
  });

  it("puts the saved values back with Discard", async () => {
    const { user } = await sshPage();
    await user.click(toggle("Compression"));
    await user.click(within(bar()).getByRole("button", { name: "Discard" }));
    expect(toggle("Compression")).not.toBeChecked();
    noBar();
  });

  it("shows a failed save with the server's words, as text, and keeps the change", async () => {
    const { user } = await sshPage({
      answers: { sshSet: { status: 500, message: "<b>Failed</b> to write." } },
    });
    await user.click(toggle("Compression"));
    await user.click(saveButton());
    const alert = await within(bar()).findByRole("alert", {}, LONG);
    expect(alert).toHaveTextContent(
      "Saving stopped at “Save the SSH settings”.",
    );
    expect(alert).toHaveTextContent("<b>Failed</b> to write.");
    expect(alert.querySelector("b")).toBeNull();
    expect(toggle("Compression")).toBeChecked();
  }, 30_000);

  it("asks before leaving with unsaved changes, and can stay or leave", async () => {
    const { user } = await sshPage();
    await user.click(toggle("Compression"));
    const nav = screen.getAllByRole("navigation", {
      name: "Main navigation",
    })[0]!;
    await user.click(within(nav).getByRole("link", { name: "Dashboard" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Your changes are not saved.",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Keep my changes" }),
    );
    expect(window.location.pathname).toBe("/ui/services/ssh");
    expect(toggle("Compression")).toBeChecked();
    await user.click(within(nav).getByRole("link", { name: "Dashboard" }));
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Leave and lose them",
      }),
    );
    await findDashboard();
  });

  it("says when saved settings already wait to be applied on arrival", async () => {
    await sshPage({ scenario: "pendingChanges" });
    expect(
      await screen.findByText(
        "Saved settings are waiting to be applied.",
        {},
        LONG,
      ),
    ).toBeVisible();
    expect(answer()).toHaveTextContent("Not applied");
  });

  it("says plainly when the settings cannot be read, with a retry", async () => {
    let fail = true;
    const { user } = await renderApp({
      signedIn: true,
      path: "/services/ssh",
      answers: {
        sshGet: () =>
          fail ? { status: 500, message: "No database." } : "defaults",
      },
    });
    expect(
      await screen.findByText("Cannot read the SSH settings.", {}, LONG),
    ).toBeVisible();
    expect(screen.getByText("No database.")).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("switch", { name: "Sign-in over SSH" }, LONG),
    ).toBeVisible();
  });

  it("sends no state-changing call on load (UI-4)", async () => {
    await sshPage();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(
      callNames().filter(
        (c) => !WRITES.test(c) && c !== "Zfs.listCompressionTypes",
      ),
    ).toEqual([]);
  });

  it("keeps a normal user off the page without asking the server (UI-4)", async () => {
    await renderApp({
      signedIn: true,
      scenario: "user",
      path: "/services/ssh",
    });
    expect(
      await screen.findByText("Only administrators can open this page."),
    ).toBeInTheDocument();
    expect(callNames()).not.toContain("SSH.get");
  });
});
