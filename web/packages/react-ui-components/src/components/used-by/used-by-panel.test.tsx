// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UsedByPanel } from "./used-by-panel";

const base = {
  title: "Used by",
  emptyText: "Nothing uses this shared folder.",
  referrers: [],
};

describe("UsedByPanel", () => {
  it("never says nothing uses it when it could not check", () => {
    render(
      <UsedByPanel
        {...base}
        error={{
          message: "Could not check whether anything uses this shared folder.",
          retryLabel: "Check again",
          onRetry: () => undefined,
        }}
      />,
    );
    expect(screen.queryByText(base.emptyText)).toBeNull();
    expect(screen.queryByText(/can be deleted/i)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Check again" }),
    ).toBeInTheDocument();
  });

  it("never says nothing uses it while it is still checking", () => {
    render(<UsedByPanel {...base} loading={{ label: "Checking…" }} />);
    expect(screen.queryByText(base.emptyText)).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Checking…");
  });

  it("names the blocker beside the unavailable control", () => {
    render(
      <UsedByPanel
        {...base}
        referrers={[{ id: "1", kind: "SMB share", name: "media" }]}
        blockedAction={{
          label: "Delete shared folder",
          reason: "Remove the share first.",
        }}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Delete shared folder" }),
    ).toHaveAccessibleDescription("Remove the share first.");
  });

  it("uses the heading level the page asks for", () => {
    render(<UsedByPanel {...base} headingLevel={2} />);
    expect(
      screen.getByRole("heading", { level: 2, name: "Used by" }),
    ).toBeInTheDocument();
  });
  it("shows a referrer that opens nothing as a named entry with no control and no hover", () => {
    render(
      <UsedByPanel
        {...base}
        referrers={[
          {
            id: "smb-media",
            kind: "Shared with Windows and Mac computers.",
            name: "media",
          },
        ]}
      />,
    );
    const item = screen.getByRole("listitem");
    expect(item).toHaveTextContent(
      "Shared with Windows and Mac computers.media",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(item.querySelector('[data-slot="row-link"]')).toBeNull();
    expect(item.querySelector('[data-part="row-chevron"]')).toBeNull();
    expect(screen.queryByText(base.emptyText)).toBeNull();
  });

  it("opens a referrer from its whole row, named in full, with the chevron and the card's fill", () => {
    render(
      <UsedByPanel
        {...base}
        referrers={[
          {
            id: "smb-1",
            kind: "SMB share",
            name: "media",
            open: {
              render: <a href="/services/smb/shares/1" />,
              label: "Open SMB share media",
            },
          },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "Open SMB share media" });
    expect(link).toHaveAttribute("href", "/services/smb/shares/1");
    expect(link).toHaveAttribute("data-slot", "row-link");
    // The row's words are the link's content, so pointing at any of them opens it.
    expect(link).toHaveTextContent("SMB sharemedia");
    expect(link.querySelector('[data-part="row-chevron"]')).not.toBeNull();
    // No underline or link ink of its own: only the row answers the pointer.
    expect(link.className.split(" ")).not.toContain("underline");
    expect(link.className).not.toMatch(/text-link/);
    const row = screen.getByRole("listitem");
    expect(row).toHaveAttribute("data-row");
    expect(row.className).toMatch(/--row-fill:var\(--theme-row-hover\)/);
  });

  it("says an unknown use in words alone when no link is given", () => {
    render(
      <UsedByPanel
        {...base}
        unknownUse={{
          message: "Used by a setting this page does not show.",
        }}
      />,
    );
    expect(
      screen.getByText("Used by a setting this page does not show."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText(base.emptyText)).toBeNull();
  });
});

describe("UsedByPanel names", () => {
  it("sets a written name in the body face, isolated, and an identifier in mono", () => {
    render(
      <UsedByPanel
        {...base}
        referrers={[
          {
            id: "job-1",
            kind: "Copied by the copy job",
            name: "نسخ الصور",
            nameStyle: "text",
          },
          {
            id: "module-1",
            kind: "Offered to the rsync server as",
            name: "Photos",
          },
        ]}
      />,
    );
    const written = screen.getByText("نسخ الصور");
    expect(written).toHaveAttribute("dir", "auto");
    expect(written).toHaveClass("font-medium");
    expect(written).not.toHaveClass("font-mono");
    expect(screen.getByText("Photos")).toHaveClass("font-mono");
  });

  it("shows an entry that is only a sentence, opening from its whole row", () => {
    render(
      <UsedByPanel
        {...base}
        referrers={[
          {
            id: "home",
            kind: "Holds the home folders.",
            open: {
              render: <a href="/usermgmt/settings" />,
              label: "Open the setting that holds the home folders",
            },
          },
        ]}
      />,
    );
    const link = screen.getByRole("link", {
      name: "Open the setting that holds the home folders",
    });
    expect(link).toHaveTextContent("Holds the home folders.");
    expect(link).toHaveAttribute("href", "/usermgmt/settings");
    expect(link.querySelector('[data-slot="used-by-name"]')).toBeNull();
  });
});
