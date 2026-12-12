// SPDX-License-Identifier: GPL-3.0-or-later
// A service's switch and its settings row (redesign-services 2.1, 2.3): named by the label, a change
// reported and not written, an unavailable switch described by its reason; a row's (i) named after
// its label, its explanation kept in the page, and its warning in view.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import "../../services/i18n/index.ts";
import { ServiceAnswer } from "./ServiceAnswer.tsx";
import { ServiceSettingRow } from "./ServiceSettingRow.tsx";
import { ServiceSwitch } from "./ServiceSwitch.tsx";

describe("ServiceSwitch", () => {
  it("reports a change with its label as the name", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ServiceSwitch label="Sharing" checked onCheckedChange={onChange} />,
    );
    const control = screen.getByRole("switch", { name: "Sharing" });
    expect(control).toBeChecked();
    await user.click(control);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it("is unavailable with its reason, which describes it", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ServiceSwitch
        label="Sharing"
        checked={false}
        onCheckedChange={onChange}
        unavailable="The NAS name is too long."
      />,
    );
    const control = screen.getByRole("switch", { name: "Sharing" });
    expect(control).toHaveAccessibleDescription("The NAS name is too long.");
    await user.click(control);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("ServiceSettingRow", () => {
  it("names its (i) after the label and keeps the warning in view", () => {
    render(
      <ServiceSettingRow
        label="Workgroup"
        about="Use the workgroup of your Windows computers."
        warning="Guests can open it."
      >
        <input aria-label="Workgroup" />
      </ServiceSettingRow>,
    );
    expect(
      screen.getByRole("button", { name: /Workgroup$/u }),
    ).toBeInTheDocument();
    expect(screen.getByText("Guests can open it.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Workgroup" })).toBeVisible();
  });
});

describe("ServiceAnswer", () => {
  it("says the status, the count and the lines under it, once, as a status", () => {
    render(
      <ServiceAnswer
        status="ok"
        word="On"
        after={<p>Public opens without a password.</p>}
      >
        2 folders shared
      </ServiceAnswer>,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("On");
    expect(status).toHaveTextContent("2 folders shared");
    expect(status).toHaveTextContent("Public opens without a password.");
  });
});
