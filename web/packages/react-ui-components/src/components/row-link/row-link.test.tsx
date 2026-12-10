// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MouseEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { floatingListClass } from "../menu/item-class";
import { RowIcon } from "../row-icon/row-icon";
import { Switch } from "../switch/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../table/table";
import { List, ListRow, RowControl, RowLink } from "./row-link";

describe("RowLink", () => {
  it("is a real link named by its words, with the chevron hidden from assistive technology", () => {
    render(<RowLink href="/storage/shared-folders/a4share">a4share</RowLink>);
    const link = screen.getByRole("link", { name: "a4share" });
    expect(link).toHaveAttribute("href", "/storage/shared-folders/a4share");
    expect(link).toHaveAttribute("data-slot", "row-link");
    const chevron = link.querySelector('[data-part="row-chevron"]');
    expect(chevron).toHaveAttribute("aria-hidden", "true");
    expect(chevron?.querySelector("svg")).not.toBeNull();
  });

  it("reads as the row's title, with no hover of its own, and merges the caller's class last", () => {
    render(
      <RowLink href="/users/alex" className="text-muted-foreground">
        alex
      </RowLink>,
    );
    const link = screen.getByRole("link", { name: "alex" });
    expect(link).toHaveClass(
      "font-medium",
      "no-underline",
      "text-muted-foreground",
    );
    expect(link).not.toHaveClass("text-foreground");
    expect(link.className).not.toMatch(/hover:|underline-offset/);
  });

  it("renders the router's element with `render`, keeping its own attributes", () => {
    render(
      <RowLink render={<a href="/storage/disks/sda" data-router="yes" />}>
        sda
      </RowLink>,
    );
    const link = screen.getByRole("link", { name: "sda" });
    expect(link).toHaveAttribute("href", "/storage/disks/sda");
    expect(link).toHaveAttribute("data-router", "yes");
    expect(link).toHaveAttribute("data-slot", "row-link");
  });

  it("leaves the chevron out when asked", () => {
    render(
      <RowLink href="/users/alex" chevron="none">
        alex
      </RowLink>,
    );
    expect(
      screen
        .getByRole("link", { name: "alex" })
        .querySelector('[data-part="row-chevron"]'),
    ).toBeNull();
  });
});

describe("a row that opens something", () => {
  it("marks a table row for the row link, and gives no table row a hover fill of its own", () => {
    render(
      <Table aria-label="Shared folders">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Sharing</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell narrow="title">
              <RowLink href="/storage/shared-folders/a4share">a4share</RowLink>
            </TableCell>
            <TableCell label="Sharing">Windows and Mac</TableCell>
          </TableRow>
          <TableRow>
            <TableCell narrow="title">backup</TableCell>
            <TableCell label="Sharing">Not shared</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const rows = screen.getAllByRole("row");
    for (const row of rows) {
      expect(row).toHaveAttribute("data-row");
      // The fill is the row link's, in css-ui-style src/rows.css: a row without one has none.
      expect(row.className).not.toMatch(/hover:bg-/);
    }
    const opening = screen.getByRole("link", { name: "a4share" }).closest("tr");
    expect(opening).toBe(rows[1]);
    // Room for the chevron after the last cell, only on a row that holds a row link.
    expect(opening?.className).toMatch(/has-\[\[data-slot=row-link\]\]/);
  });

  it("keeps a control in the row pressable without opening the row", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn((event: MouseEvent) => {
      event.preventDefault();
    });
    const onChange = vi.fn();
    render(
      <List aria-label="Groups">
        <ListRow>
          <RowIcon>
            <svg viewBox="0 0 24 24" />
          </RowIcon>
          <span className="min-w-0 flex-1">
            <RowLink href="/users/groups/family" onClick={onOpen}>
              family
            </RowLink>
          </span>
          <RowControl>
            <Switch aria-label="In family" onCheckedChange={onChange} />
          </RowControl>
        </ListRow>
      </List>,
    );
    const row = screen.getByRole("listitem");
    expect(row).toHaveAttribute("data-row");
    expect(row).toHaveAttribute("data-slot", "list-row");
    await user.click(screen.getByRole("switch", { name: "In family" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    expect(
      screen.getByRole("switch").closest('[data-slot="row-control"]'),
    ).not.toBeNull();
    await user.click(screen.getByRole("link", { name: "family" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("stands a list row on the page ground by default, with its fill clear of its words", () => {
    render(
      <List aria-label="Groups">
        <ListRow>Plain row</ListRow>
        <ListRow ground="surface">On a card</ListRow>
      </List>,
    );
    const [page, surface] = screen.getAllByRole("listitem");
    expect(page?.className).toMatch(/--row-fill:var\(--theme-muted-strong\)/);
    expect(page?.className).toMatch(/--row-bleed/);
    expect(surface?.className).toMatch(/--row-fill:var\(--theme-row-hover\)/);
  });
});

describe("RowIcon", () => {
  it("stands the icon on the row with no tile, hidden from assistive technology", () => {
    render(
      <RowIcon size="lg" data-testid="icon">
        <svg viewBox="0 0 24 24" />
      </RowIcon>,
    );
    const icon = screen.getByTestId("icon");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveAttribute("data-slot", "row-icon");
    expect(icon.className).not.toMatch(/bg-|rounded/);
    expect(icon).toHaveClass("size-9");
  });
});

describe("floating surfaces", () => {
  it("draw menus and select lists on the popover surface", () => {
    expect(floatingListClass).toMatch(/\bsurface-popover\b/);
    expect(floatingListClass).not.toMatch(/\bsurface-floating\b/);
  });
});
