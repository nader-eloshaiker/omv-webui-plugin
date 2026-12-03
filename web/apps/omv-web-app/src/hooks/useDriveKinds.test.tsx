// SPDX-License-Identifier: GPL-3.0-or-later
// Each disk's kind, kept in OMV's per-user store (journal 2026-11-28 and 2026-12-04): a sleeping disk
// is drawn as its stored kind, a stored kind is never read again, and what an awake disk's read gives
// is stored, under a hash and never a serial number. A store that fails to answer is never written.
import { createQueryClient } from "@omv-webui/react-api-omv/query";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  newMockSession,
  scenarioAnswers,
  type MockSession,
} from "../mocks/scenarios.ts";
import { answer, seenCalls } from "../test/server.ts";
import { useDiskList } from "./useDiskReads.ts";
import { useDriveKinds } from "./useDriveKinds.ts";

const reads = () =>
  seenCalls
    .filter((c) => c.call === "Smart.getInformation")
    .map((c) => (c.params as { devicefile: string }).devicefile);
const writes = () =>
  seenCalls.filter((c) => c.call === "WebGui.setLocalStorageItem");

function render(
  session: MockSession,
  scenario: "disksNas" | "disksAsleep" = "disksNas",
  overrides = {},
) {
  answer({ ...scenarioAnswers(scenario, session), ...overrides });
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => {
      const list = useDiskList();
      return {
        disks: list.data?.data,
        kinds: useDriveKinds(list.data?.data, true),
      };
    },
    { wrapper },
  );
}

describe("a disk's kind", () => {
  it("comes from the store for a sleeping disk, which is never read", async () => {
    const { result } = render(newMockSession(true), "disksAsleep");
    await waitFor(() => expect(result.current.disks).toBeDefined());
    const asleep = (result.current.disks ?? []).filter(
      (d) => d.powermode.toUpperCase() === "STANDBY",
    );
    expect(asleep.length).toBeGreaterThan(0);
    await waitFor(() =>
      for_each(asleep, (d) =>
        expect(result.current.kinds.get(d.devicename)).toBe("hdd"),
      ),
    );
    for (const d of asleep) {
      expect(reads()).not.toContain(d.devicefile);
    }
  });

  it("is read once from an awake disk and stored under a hash, then never read again", async () => {
    const session = newMockSession(true);
    const first = render(session);
    await waitFor(() => expect(first.result.current.disks).toBeDefined());
    const disks = first.result.current.disks ?? [];
    const asked = disks.filter((d) => !d.devicename.startsWith("nvme"));
    // Every awake disk read once, and what they gave stored.
    await waitFor(() => expect(reads()).toHaveLength(asked.length));
    const learned = asked.filter(
      (d) => typeof first.result.current.kinds.get(d.devicename) === "string",
    );
    expect(learned.length).toBeGreaterThan(0);
    await waitFor(() => {
      const last = writes().at(-1)?.params as { value: string } | undefined;
      expect(
        Object.keys(JSON.parse(last?.value ?? "{}").kinds ?? {}),
      ).toHaveLength(learned.length);
    });
    for (const write of writes()) {
      expect(write.params).toMatchObject({
        devicetype: "desktop",
        key: "omvwebui_drivekinds",
      });
      expect(JSON.stringify(write.params)).not.toMatch(/SERIAL/);
    }
    const readBefore = reads().length;
    const writesBefore = writes().length;
    first.unmount();

    // A new visit (a fresh query client) takes them from the store, and reads none of them again.
    const second = render(session);
    await waitFor(() =>
      for_each(learned, (d) =>
        expect(second.result.current.kinds.get(d.devicename)).toBe(
          first.result.current.kinds.get(d.devicename),
        ),
      ),
    );
    await waitFor(() => expect(second.result.current.disks).toBeDefined());
    const again = reads().slice(readBefore);
    for (const d of learned) {
      expect(again).not.toContain(d.devicefile);
    }
    expect(writes()).toHaveLength(writesBefore);
  });

  it("is still read from an awake disk when the store fails, and nothing is written", async () => {
    const { result } = render(newMockSession(true), "disksNas", {
      webGuiGetLocalStorageItems: { status: 500, message: "No store", code: 0 },
    });
    await waitFor(() => expect(result.current.kinds.get("sda")).toBe("hdd"));
    expect(writes()).toHaveLength(0);
  });
});

function for_each<T>(items: readonly T[], check: (item: T) => void): void {
  for (const item of items) {
    check(item);
  }
}
