// SPDX-License-Identifier: GPL-3.0-or-later
// The service pages' one save bar (redesign-services 2.4) with its save flow (useServiceSaveFlow):
// nothing while nothing changed; the count, the sentence and what a change cuts; the page's checks as
// an error summary with no write; the writes in their fixed order, each a line; a failure that stops,
// shows the server's words and starts again at the write that failed; a write's own refusal.
import { RpcError } from "@atrium-ui/react-api-omv/transport";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import {
  ServiceSaveRefused,
  useServiceSaveFlow,
  type ServiceSaveProblem,
} from "../../hooks/useServiceSaveFlow.ts";
import "../../services/i18n/index.ts";
import { ServiceSaveBar } from "./ServiceSaveBar.tsx";

const STEPS = [
  { id: "settings", label: "Save the settings" },
  { id: "rows", label: "Save the rows" },
];

function Harness({
  count = 2,
  problems = [],
  fail = {},
  refuse = false,
  writes,
}: {
  count?: number;
  problems?: ServiceSaveProblem[];
  /** How many times each step fails before it succeeds. */
  fail?: Record<string, number>;
  refuse?: boolean;
  writes: string[];
}) {
  const flow = useServiceSaveFlow();
  const [left, setLeft] = useState(count);
  const failures = { ...fail };
  return (
    <ServiceSaveBar
      count={left}
      words="SMB turned off and the workgroup changed."
      cuts={[
        { id: "off", text: "SMB clients cannot open Photos after you apply." },
      ]}
      flow={flow.flow}
      onDiscard={() => {
        flow.reset();
        setLeft(0);
      }}
      onSave={() =>
        void flow.save({
          problems,
          steps: STEPS,
          write: (step) => {
            writes.push(step.id);
            if (refuse) {
              return Promise.reject(
                new ServiceSaveRefused({
                  id: "host",
                  message: "The name is too long.",
                }),
              );
            }
            if ((failures[step.id] ?? 0) > 0) {
              failures[step.id] = (failures[step.id] ?? 0) - 1;
              return Promise.reject(
                new RpcError({
                  status: 500,
                  code: 0,
                  message: "Refused by the NAS.",
                  operationId: "smbSetSettings",
                }),
              );
            }
            return Promise.resolve();
          },
          onSaved: () => setLeft(0),
        })
      }
    />
  );
}

const bar = () => screen.getByRole("region", { name: "Changes not saved" });

describe("ServiceSaveBar", () => {
  it("shows nothing while nothing changed", () => {
    render(<Harness count={0} writes={[]} />);
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("counts the changes, names them and says what they cut", () => {
    render(<Harness writes={[]} />);
    expect(bar()).toHaveTextContent("2 changes not saved");
    expect(bar()).toHaveTextContent(
      "SMB turned off and the workgroup changed.",
    );
    expect(
      within(bar()).getByText(
        "SMB clients cannot open Photos after you apply.",
      ),
    ).toBeVisible();
    expect(
      within(bar()).getByRole("button", { name: "Save 2 changes" }),
    ).toBeVisible();
  });

  it("stops before any write on the page's own problems", async () => {
    const writes: string[] = [];
    const user = userEvent.setup();
    render(
      <Harness
        writes={writes}
        problems={[{ id: "wg", message: "Use 1 to 15 letters." }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Save 2 changes" }));
    expect(bar()).toHaveTextContent("Fix this before saving:");
    expect(bar()).toHaveTextContent("Use 1 to 15 letters.");
    expect(writes).toEqual([]);
  });

  it("writes in order and is gone when every write is saved", async () => {
    const writes: string[] = [];
    const user = userEvent.setup();
    render(<Harness writes={writes} />);
    await user.click(screen.getByRole("button", { name: "Save 2 changes" }));
    expect(writes).toEqual(["settings", "rows"]);
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });

  it("stops at a failed write with the server's words, and starts again there", async () => {
    const writes: string[] = [];
    const user = userEvent.setup();
    render(<Harness writes={writes} fail={{ rows: 1 }} />);
    await user.click(screen.getByRole("button", { name: "Save 2 changes" }));
    const alert = await within(bar()).findByRole("alert");
    expect(alert).toHaveTextContent(
      "Saving stopped at “Save the rows”. Steps marked Saved are saved.",
    );
    expect(alert).toHaveTextContent("Refused by the NAS.");
    const steps = within(bar()).getByRole("list", {
      name: "Saving the changes",
    });
    expect(steps).toHaveTextContent("Save the settings");
    expect(steps).toHaveTextContent("Saved");
    expect(steps).toHaveTextContent("Not saved");
    await user.click(within(bar()).getByRole("button", { name: "Try again" }));
    // The page plans again from what is still to save; this harness plans both again.
    expect(writes).toEqual(["settings", "rows", "settings", "rows"]);
  });

  it("shows a write's own refusal as a problem", async () => {
    const writes: string[] = [];
    const user = userEvent.setup();
    render(<Harness writes={writes} refuse />);
    await user.click(screen.getByRole("button", { name: "Save 2 changes" }));
    expect(
      await within(bar()).findByText("The name is too long."),
    ).toBeVisible();
    expect(writes).toEqual(["settings"]);
  });

  it("discards", async () => {
    const user = userEvent.setup();
    render(<Harness writes={[]} />);
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(
      screen.queryByRole("region", { name: "Changes not saved" }),
    ).toBeNull();
  });
});
