// SPDX-License-Identifier: GPL-3.0-or-later
// Choice cards as a person meets them (rethink 3.6): a radio group moved with the arrows, a card
// that cannot be chosen still read with its reason, and several disks ticked one by one.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { ChoiceCard, ChoiceCardGroup, ChoiceCards } from "./choice-cards";

function Ways() {
  const [way, setWay] = React.useState<string | null>("raid1");
  return (
    <ChoiceCards
      aria-label="How they are combined"
      value={way}
      onValueChange={setWay}
    >
      <ChoiceCard
        value="raid1"
        title="Mirror"
        term="RAID 1"
        line="About 8.0 GiB to use of 16.0 GiB."
        recommended="Recommended"
      />
      <ChoiceCard
        value="raid0"
        title="Stripe"
        term="RAID 0"
        line="About 16.0 GiB to use of 16.0 GiB."
        warning="One failing disk loses everything."
      />
      <ChoiceCard
        value="raid5"
        title="Parity"
        term="RAID 5"
        line="About 16.0 GiB to use of 24.0 GiB."
        unavailable="Choose 1 more disk."
      />
    </ChoiceCards>
  );
}

function Disks() {
  const [disks, setDisks] = React.useState<string[]>([]);
  return (
    <ChoiceCards
      type="checkbox"
      aria-label="Disks to combine"
      value={disks}
      onValueChange={setDisks}
    >
      <ChoiceCardGroup heading="Empty">
        <ChoiceCard
          value="sdb"
          title="8.0 GiB"
          term="hard disk"
          titleSize="large"
        />
        <ChoiceCard value="sdc" title="8.0 GiB" term="SSD" titleSize="large" />
      </ChoiceCardGroup>
    </ChoiceCards>
  );
}

describe("choice cards, one of a few", () => {
  it("names each card by its title and describes it by its line", () => {
    render(<Ways />);
    const mirror = screen.getByRole("radio", { name: "Mirror RAID 1" });
    expect(mirror).toHaveAttribute("aria-checked", "true");
    expect(mirror).toHaveAccessibleDescription(
      /About 8\.0 GiB to use of 16\.0 GiB\./u,
    );
    expect(
      screen.getByRole("radio", { name: "Stripe RAID 0" }),
    ).toHaveAccessibleDescription(/One failing disk loses everything\./u);
  });

  it("moves and chooses with the arrows", async () => {
    const user = userEvent.setup();
    render(<Ways />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Mirror RAID 1" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    const stripe = screen.getByRole("radio", { name: "Stripe RAID 0" });
    expect(stripe).toHaveFocus();
    expect(stripe).toHaveAttribute("aria-checked", "true");
  });

  it("keeps an unavailable card readable, with its reason, and never chosen", async () => {
    const user = userEvent.setup();
    render(<Ways />);
    const parity = screen.getByRole("radio", { name: "Parity RAID 5" });
    expect(parity).toHaveAttribute("aria-disabled", "true");
    expect(parity).toHaveAccessibleDescription("Choose 1 more disk.");
    expect(screen.queryByText("About 16.0 GiB to use of 24.0 GiB.")).toBeNull();
    await user.click(screen.getByText("Parity"));
    expect(parity).toHaveAttribute("aria-checked", "false");
  });
});

describe("choice cards, several at once", () => {
  it("ticks each card on its own, in a group named by its heading", async () => {
    const user = userEvent.setup();
    render(<Disks />);
    expect(screen.getByRole("group", { name: "Empty" })).toBeInTheDocument();
    const sdb = screen.getByRole("checkbox", { name: "8.0 GiB hard disk" });
    const sdc = screen.getByRole("checkbox", { name: "8.0 GiB SSD" });
    await user.click(sdb);
    await user.click(screen.getByText("SSD"));
    expect(sdb).toHaveAttribute("aria-checked", "true");
    expect(sdc).toHaveAttribute("aria-checked", "true");
    await user.keyboard(" ");
    expect(sdc).toHaveAttribute("aria-checked", "false");
  });
});
