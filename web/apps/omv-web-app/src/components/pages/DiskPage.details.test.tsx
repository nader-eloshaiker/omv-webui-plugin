// SPDX-License-Identifier: GPL-3.0-or-later
// A disk's health details through the whole app on MSW (phase 5 disks design 2.4), and the owner's rule
// that disks are not woken on their own: no read that runs smartctl is made on page load, on window
// focus, on reconnecting, after a background task ends (which invalidates every query), or on coming
// back to the page; only the reader's press reads, for that disk only, and the result is kept.
import { configApplyChangesBg } from "@atrium-ui/react-api-omv/generated";
import { taskRegistry } from "@atrium-ui/react-api-omv/tasks";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, http } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { renderApp } from "../../test/renderApp.tsx";
import { callNames, seenCalls, server } from "../../test/server.ts";
import { rowValues } from "../../test/tableText.ts";

const WAKING = [
  "Smart.getListBg",
  "Smart.getInformation",
  "Smart.getAttributes",
  "Smart.getSelfTestLogs",
  "Smart.getExtendedInformation",
  "Smart.executeScheduledTest",
  "Smart.enumerateDevices",
  "Smart.enumerateMonitoredDevices",
];
const waking = () => callNames().filter((c) => WAKING.includes(c));
/**
 * The waking reads other than the kinds the Disks list reads once per visit for its temperatures
 * (journal 2026-11-28): one Smart.getInformation per awake disk there, never on this page by itself.
 */
const wakingButKinds = () =>
  waking().filter((c) => c !== "Smart.getInformation");
const DETAILS = [
  "Smart.getInformation",
  "Smart.getAttributes",
  "Smart.getSelfTestLogs",
];
const count = (call: string) => seenCalls.filter((c) => c.call === call).length;
/** Calls of one method for one disk. */
const countFor = (call: string, devicefile: string) =>
  seenCalls.filter(
    (c) =>
      c.call === call &&
      (c.params as { devicefile?: string } | undefined)?.devicefile ===
        devicefile,
  ).length;

const SDA = "/dev/disk/by-id/ata-Example_HDD_4TB_EXAMPLE-SERIAL-0101";

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

async function diskPage(
  name: string,
  options: Parameters<typeof renderApp>[0] = {},
) {
  const app = await renderApp({
    signedIn: true,
    scenario: "disksNas",
    path: `/storage/disks/${name}`,
    ...options,
  });
  const details = await screen.findByRole("region", {
    name: "S.M.A.R.T. data",
  });
  return { ...app, details };
}

async function readDetails(
  user: Awaited<ReturnType<typeof renderApp>>["user"],
  details: HTMLElement,
) {
  await user.click(
    within(details).getByRole("button", { name: "Read S.M.A.R.T. data" }),
  );
  await within(details).findByRole("button", { name: "Read again" });
}

describe("a disk's health details", () => {
  it("makes no waking read on load, focus, reconnect, after a task ends, or on coming back", async () => {
    const { app, details } = await diskPage("sda");
    expect(
      within(details).getByText(
        "Reading the S.M.A.R.T. data will wake the disk if it is sleeping.",
      ),
    ).toBeInTheDocument();
    expect(waking()).toEqual([]);

    // Window focus and reconnecting refetch what TanStack Query may refetch.
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      await Promise.resolve();
    });
    // A background task ends: the query client invalidates every query (query.ts).
    const id = taskRegistry.start("Applying changes", () =>
      configApplyChangesBg({ modules: [], force: false }),
    );
    await waitFor(() =>
      expect(taskRegistry.get(id)?.state).not.toBe("running"),
    );
    await act(() => app.queryClient.invalidateQueries());

    // Leaving and coming back.
    await act(() => app.router.navigate({ to: "/storage/disks" }));
    await screen.findByRole("heading", { level: 1, name: "Disks" });
    await act(() =>
      app.router.navigate({
        to: "/storage/disks/$disk",
        params: { disk: "sda" },
      }),
    );
    await screen.findByRole("region", { name: "S.M.A.R.T. data" });
    await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
    // Only the Disks list's kind reads, at most one per disk; never this disk's details.
    expect(wakingButKinds()).toEqual([]);
    const kinds = seenCalls
      .filter((c) => c.call === "Smart.getInformation")
      .map((c) => (c.params as { devicefile: string }).devicefile);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(count("Smart.getAttributes")).toBe(0);
    expect(count("Smart.getSelfTestLogs")).toBe(0);
  });

  it("offers the first read when only the disk's kind was read, with no empty headings", async () => {
    const { app } = await renderApp({
      signedIn: true,
      scenario: "disksNas",
      path: "/storage/disks",
    });
    await screen.findByRole("heading", { level: 1, name: "Disks" });
    await waitFor(() =>
      expect(countFor("Smart.getInformation", SDA)).toBeGreaterThan(0),
    );
    await act(() =>
      app.router.navigate({
        to: "/storage/disks/$disk",
        params: { disk: "sda" },
      }),
    );
    const details = await screen.findByRole("region", {
      name: "S.M.A.R.T. data",
    });
    expect(
      within(details).getByRole("button", { name: "Read S.M.A.R.T. data" }),
    ).toBeInTheDocument();
    expect(
      within(details).queryByRole("button", { name: "Read again" }),
    ).not.toBeInTheDocument();
    expect(
      within(details).queryByRole("heading", { name: "Key attributes" }),
    ).not.toBeInTheDocument();
  });

  it("reads the three parts of this disk only, once, on the press, and keeps them for the session", async () => {
    const { app, user, details } = await diskPage("sda");
    const button = within(details).getByRole("button", {
      name: "Read S.M.A.R.T. data",
    });
    await user.click(button);
    await within(details).findByRole("button", { name: "Read again" });
    for (const call of DETAILS) {
      const calls = seenCalls.filter((c) => c.call === call);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.params).toEqual({ devicefile: SDA });
      expect(calls[0]?.background).toBe(false);
    }
    expect(count("Smart.getExtendedInformation")).toBe(0);
    // Focus stays on the one button, now "Read again"; the result is announced.
    expect(within(details).getByRole("button", { name: "Read again" })).toBe(
      button,
    );
    expect(button).toHaveFocus();
    expect(
      await within(details).findByText("S.M.A.R.T. data of /dev/sda read."),
    ).toHaveAttribute("role", "status");
    expect(within(details).getByText(/^Read at .*\.$/)).toBeInTheDocument();

    // A task ending, focus, and leaving and coming back read nothing again; the result is still shown.
    const id = taskRegistry.start("Applying changes", () =>
      configApplyChangesBg({ modules: [], force: false }),
    );
    await waitFor(() =>
      expect(taskRegistry.get(id)?.state).not.toBe("running"),
    );
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      await Promise.resolve();
    });
    await act(() => app.router.navigate({ to: "/storage/disks" }));
    await screen.findByRole("heading", { level: 1, name: "Disks" });
    await act(() =>
      app.router.navigate({
        to: "/storage/disks/$disk",
        params: { disk: "sda" },
      }),
    );
    const again = await screen.findByRole("region", {
      name: "S.M.A.R.T. data",
    });
    expect(
      within(again).getByText("Example NAS HDD family"),
    ).toBeInTheDocument();
    await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
    // The Disks list read the other disks' kinds once; this disk's details were kept, not read again.
    for (const call of DETAILS) {
      expect(countFor(call, SDA)).toBe(1);
    }

    // Read again reads again.
    await user.click(within(again).getByRole("button", { name: "Read again" }));
    await waitFor(() => expect(countFor("Smart.getAttributes", SDA)).toBe(2));
    expect(countFor("Smart.getInformation", SDA)).toBe(2);
    expect(countFor("Smart.getSelfTestLogs", SDA)).toBe(2);
  });

  it("shows a healthy hard disk in plain words", async () => {
    const { user, details } = await diskPage("sda");
    await readDetails(user, details);
    expect(
      within(details).getByText("Example NAS HDD family"),
    ).toBeInTheDocument();
    expect(
      within(details).getByText("Hard disk, 5,400 rpm"),
    ).toBeInTheDocument();
    expect(within(details).getByText("82.00A82").tagName).toBe("DD");
    expect(
      within(details).getByText("4,000,787,030,016 bytes [4.00 TB]"),
    ).toBeInTheDocument();
    // 26,280 hours.
    expect(within(details).getAllByText("3 years").length).toBeGreaterThan(0);
    expect(
      within(details).getByText(
        "All 14 attributes are within their thresholds.",
      ),
    ).toBeInTheDocument();
    expect(
      within(details).getByText("Reallocated sectors"),
    ).toBeInTheDocument();
    expect(
      within(details).getByText(
        "Bad sectors swapped for spares. A rising count is a warning.",
      ),
    ).toBeInTheDocument();
    expect(within(details).getByText("41 °C")).toBeInTheDocument();
    // The self-test results, newest first.
    const tests = within(details).getByRole("table", {
      name: "Self-test results of /dev/sda",
    });
    const rows = within(tests).getAllByRole("row").slice(1);
    expect(rowValues(rows[0]!)).toMatch(/^About 10 hours agoShortPassed/);
    expect(rows[2]).toHaveTextContent("Running, 40% left");
    expect(rows[3]).toHaveTextContent("Stopped");
    expect(rows[3]).toHaveTextContent("Aborted by host");
  });

  it("opens every reading behind a disclosure", async () => {
    const { user, details } = await diskPage("sda");
    await readDetails(user, details);
    const show = within(details).getByRole("button", {
      name: "Show all 14 attributes",
    });
    await user.click(show);
    expect(show).toHaveAccessibleName("Hide the attributes");
    const all = within(details).getByRole("table", {
      name: "All attributes of /dev/sda",
    });
    expect(within(all).getAllByRole("row")).toHaveLength(15);
    expect(within(all).getByText("Reallocated_Sector_Ct")).toBeInTheDocument();
    expect(within(all).getAllByText("Pre-fail").length).toBeGreaterThan(0);
  });

  it("shows a failing disk's readings and its failed test with the block", async () => {
    const { user, details } = await diskPage("sdb");
    await readDetails(user, details);
    expect(
      within(details).getByText(/^\d+ of 14 attributes: Critical$/),
    ).toBeInTheDocument();
    expect(within(details).getAllByText("Failing now").length).toBeGreaterThan(
      0,
    );
    const tests = within(details).getByRole("table", {
      name: "Self-test results of /dev/sdb",
    });
    const first = within(tests).getAllByRole("row")[1] as HTMLElement;
    expect(first).toHaveTextContent("Long");
    expect(first).toHaveTextContent("Failed");
    expect(first).toHaveTextContent("Completed: read failure");
    expect(within(first).getByText("1953524160").tagName).toBe("CODE");
    expect(first).toHaveTextContent("Block 1953524160");
  });

  it("says an NVMe disk reports no table and keeps no log in this form", async () => {
    const { user, details } = await diskPage("nvme0n1");
    await readDetails(user, details);
    expect(
      within(details).getByText(
        "No attribute table. See the full report below.",
      ),
    ).toBeInTheDocument();
    expect(
      within(details).getByText("No self-test results on this disk."),
    ).toBeInTheDocument();
  });

  it("shows each part's failure, with the server's message, for a disk that passes no readings through", async () => {
    const { user, details } = await diskPage("sdd");
    await readDetails(user, details);
    for (const part of [
      "Cannot read the disk information.",
      "Cannot read the attributes.",
      "Cannot read the self-test results.",
    ]) {
      expect(within(details).getByText(part)).toBeInTheDocument();
    }
    expect(
      within(details).getAllByText(
        "Device '/dev/sdd' does not support S.M.A.R.T. or it is not enabled.",
      ),
    ).toHaveLength(3);
    expect(
      within(details).getByText(
        "Some USB enclosures and virtual disks do not pass S.M.A.R.T. data through.",
      ),
    ).toBeInTheDocument();
    expect(details).not.toHaveTextContent("mock trace");
    // "Try again" reads that part only.
    const before = count("Smart.getAttributes");
    await user.click(
      within(details).getAllByRole("button", { name: "Try again" })[1]!,
    );
    await waitFor(() => expect(count("Smart.getAttributes")).toBe(before + 1));
    expect(count("Smart.getInformation")).toBe(1);
  });

  it("keeps the other parts when one part fails", async () => {
    const { user, details } = await diskPage("sda", {
      answers: {
        smartGetSelfTestLogs: {
          status: 500,
          message: "The log could not be read.",
        },
      },
    });
    await readDetails(user, details);
    expect(
      within(details).getByText("Cannot read the self-test results."),
    ).toBeInTheDocument();
    expect(
      within(details).getByText("Example NAS HDD family"),
    ).toBeInTheDocument();
    expect(
      within(details).queryByText(
        "Some USB enclosures and virtual disks do not pass S.M.A.R.T. data through.",
      ),
    ).not.toBeInTheDocument();
  });

  it("reads the full report once, on first opening, as text without wrapping", async () => {
    const { user, details } = await diskPage("sdb");
    await readDetails(user, details);
    const show = within(details).getByRole("button", {
      name: "Show the full report",
    });
    await user.click(show);
    const report = await within(details).findByRole("region", {
      name: "Full S.M.A.R.T. report of /dev/sdb",
    });
    expect(count("Smart.getExtendedInformation")).toBe(1);
    expect(
      seenCalls.find((c) => c.call === "Smart.getExtendedInformation")?.params,
    ).toEqual({
      devicefile: "/dev/disk/by-id/ata-Example_HDD_4TB_EXAMPLE-SERIAL-0102",
    });
    expect(report).toHaveAttribute("data-wrap", "false");
    expect(report).toHaveTextContent('<script>alert("not markup")</script>');
    expect(report.querySelector("script")).toBeNull();
    expect(report).toHaveTextContent("Line 2000:");
    await user.click(
      within(details).getByRole("button", { name: "Hide the full report" }),
    );
    await user.click(
      within(details).getByRole("button", { name: "Show the full report" }),
    );
    await within(details).findByRole("region", {
      name: "Full S.M.A.R.T. report of /dev/sdb",
    });
    expect(count("Smart.getExtendedInformation")).toBe(1);
  });

  it("says the report could not be read, and reads it again on Try again", async () => {
    const { user, details } = await diskPage("sda", {
      answers: {
        smartGetExtendedInformation: {
          status: 500,
          message: "smartctl failed.",
        },
      },
    });
    await readDetails(user, details);
    await user.click(
      within(details).getByRole("button", { name: "Show the full report" }),
    );
    expect(
      await within(details).findByText("Cannot read the full report."),
    ).toBeInTheDocument();
    expect(within(details).getByText("smartctl failed.")).toBeInTheDocument();
    await user.click(
      within(details).getByRole("button", { name: "Try again" }),
    );
    await waitFor(() => expect(count("Smart.getExtendedInformation")).toBe(2));
  });

  it("says a sleeping disk is asleep before the first read", async () => {
    const { details } = await diskPage("sdb", { scenario: "disksAsleep" });
    expect(details).toHaveTextContent(
      "Reading the S.M.A.R.T. data will wake the disk if it is sleeping. It is asleep now.",
    );
  });

  it("shows the reading state while the reads run", async () => {
    const { user, details } = await diskPage("sda");
    // Hold Smart.getInformation a moment, so the reading state can be seen.
    server.use(
      http.post("*/rpc.php", async ({ request }) => {
        const body = (await request.clone().json()) as { method?: unknown };
        if (body.method === "getInformation") {
          await delay(300);
        }
        return undefined;
      }),
    );
    await user.click(
      within(details).getByRole("button", { name: "Read S.M.A.R.T. data" }),
    );
    expect(
      await within(details).findByText(
        "Reading the S.M.A.R.T. data of /dev/sda…",
      ),
    ).toHaveAttribute("role", "status");
    expect(
      within(details).getByRole("button", { name: "Reading…" }),
    ).toHaveAttribute("aria-busy", "true");
    await within(details).findByRole("button", { name: "Read again" });
  });
});
