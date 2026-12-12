// SPDX-License-Identifier: GPL-3.0-or-later
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CopyGhostPicture, CopyPicture } from "./copy-picture";

const photos = { kind: "folder", name: "Photos" } as const;
const backup = { kind: "computer", name: "backup.example.org" } as const;

const parts = (root: ParentNode, part: string) => [
  ...root.querySelectorAll(`[data-part="${part}"]`),
];

describe("CopyPicture, the row", () => {
  it("is one image named by its sentence, with both names and one arrow", () => {
    const { container } = render(
      <CopyPicture
        size="row"
        from={photos}
        to={backup}
        label="Photos is copied to backup.example.org"
      />,
    );
    const picture = screen.getByRole("img", {
      name: "Photos is copied to backup.example.org",
    });
    expect(picture).toHaveAttribute("data-size", "row");
    expect(picture).toHaveTextContent("Photosbackup.example.org");
    expect(parts(container, "head")).toHaveLength(1);
    expect(parts(container, "side")).toHaveLength(2);
  });

  it("draws the line solid when on, dashed when off, and in the pending stroke when not applied", () => {
    const line = (state: "on" | "off" | "pending") => {
      const { container, unmount } = render(
        <CopyPicture
          size="row"
          state={state}
          from={photos}
          to={backup}
          label="x"
        />,
      );
      const found = parts(container, "line")[0] as SVGElement;
      const look = {
        dashed: found.getAttribute("stroke-dasharray") !== null,
        pending: found.classList.contains("stroke-pending-stroke"),
      };
      unmount();
      return look;
    };
    expect(line("on")).toEqual({ dashed: false, pending: false });
    expect(line("off")).toEqual({ dashed: true, pending: false });
    expect(line("pending")).toEqual({ dashed: true, pending: true });
  });

  it("moves files along the line only while it runs", () => {
    const { container, rerender } = render(
      <CopyPicture size="row" from={photos} to={backup} label="x" />,
    );
    expect(parts(container, "travel")).toHaveLength(0);
    rerender(
      <CopyPicture
        size="row"
        state="running"
        from={photos}
        to={backup}
        label="x"
      />,
    );
    expect(parts(container, "travel")).toHaveLength(1);
    expect(
      container.querySelector('[data-slot="copy-picture"]'),
    ).toHaveAttribute("data-state", "running");
  });

  it("cuts the line at the end that cannot be reached", () => {
    const { container } = render(
      <CopyPicture
        size="row"
        from={{ ...photos, broken: true }}
        to={backup}
        label="x"
      />,
    );
    expect(parts(container, "cut")).toHaveLength(1);
    expect(parts(container, "name")[0]).toHaveClass("text-muted-foreground");
  });

  it("mirrors the arrow in right-to-left", () => {
    const { container } = render(
      <CopyPicture size="row" from={photos} to={backup} label="x" />,
    );
    expect(container.querySelector("svg.rtl\\:-scale-x-100")).not.toBeNull();
  });

  it("renders a name that looks like markup as text", () => {
    render(
      <CopyPicture
        size="row"
        from={{ kind: "folder", name: "<img src=x onerror=alert(1)>" }}
        to={backup}
        label="x"
      />,
    );
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
    expect(document.querySelector("img")).toBeNull();
  });
});

describe("CopyPicture, large", () => {
  it("lets a host name break only after its dots, keeping its text whole", () => {
    const { container } = render(
      <CopyPicture size="large" from={photos} to={backup} label="x" />,
    );
    const names = parts(container, "side-name").filter(
      (name) => name.textContent === "backup.example.org",
    );
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(name.querySelectorAll("wbr")).toHaveLength(2);
    }
  });

  it("isolates a name given as text, in the row and in the large picture", () => {
    for (const size of ["row", "large"] as const) {
      const { container, unmount } = render(
        <CopyPicture size={size} from={photos} to={backup} label="x" />,
      );
      const isolated = [...container.querySelectorAll("bdi")].map(
        (bdi) => bdi.textContent,
      );
      expect(isolated).toContain("Photos");
      expect(isolated).toContain("backup.example.org");
      unmount();
    }
  });

  it("is one image, with the words under the line and This NAS under this NAS's side", () => {
    const { container } = render(
      <CopyPicture
        size="large"
        from={photos}
        to={backup}
        when="Every Sunday at 01:00"
        nasLabel="This NAS"
        label="Photos is copied to backup.example.org every Sunday at 01:00."
      />,
    );
    const picture = screen.getByRole("img", {
      name: "Photos is copied to backup.example.org every Sunday at 01:00.",
    });
    expect(picture).toHaveAttribute("data-size", "large");
    // Drawn twice, wide and stacked; the container query shows one.
    expect(parts(container, "wide")).toHaveLength(1);
    expect(parts(container, "stack")).toHaveLength(1);
    const wide = parts(container, "wide")[0] as HTMLElement;
    expect(wide).toHaveTextContent("Every Sunday at 01:00");
    expect(parts(wide, "nas")).toHaveLength(1);
    expect(parts(wide, "nas")[0]).toHaveTextContent("This NAS");
  });

  it("says This NAS on neither side when both are on this NAS", () => {
    const { container } = render(
      <CopyPicture
        size="large"
        from={photos}
        to={{ kind: "folder", name: "Backup" }}
        nasLabel="This NAS"
        label="x"
      />,
    );
    expect(parts(container, "nas")).toHaveLength(0);
  });

  it("stacks narrower than its full width: the source above, the line downward, the destination below", () => {
    const { container } = render(
      <CopyPicture size="large" from={photos} to={backup} label="x" />,
    );
    const root = container.querySelector('[data-slot="copy-picture"]');
    expect(root).toHaveClass("@container");
    expect(parts(container, "wide")[0]).toHaveClass("hidden");
    expect(parts(container, "wide")[0]).toHaveClass("@min-[24rem]:flex");
    expect(parts(container, "stack")[0]).toHaveClass("@min-[24rem]:hidden");
    const steps = parts(parts(container, "stack")[0] as HTMLElement, "step");
    expect(steps.map((s) => s.textContent)).toEqual([
      "Photos",
      "backup.example.org",
    ]);
  });

  it("keeps files only at the destination, or strikes them through in the warning ink when it deletes", () => {
    const { container, rerender } = render(
      <CopyPicture
        size="large"
        from={photos}
        to={backup}
        onlyThere={{ files: "kept", label: "Files only there: kept" }}
        label="x"
      />,
    );
    const kept = parts(container, "only-there")[0] as HTMLElement;
    expect(kept).toHaveAttribute("data-files", "kept");
    expect(kept).toHaveTextContent("Files only there: kept");
    expect(parts(kept, "strike")).toHaveLength(0);
    rerender(
      <CopyPicture
        size="large"
        from={photos}
        to={backup}
        onlyThere={{ files: "deleted", label: "Files only there: deleted" }}
        label="x"
      />,
    );
    const deleted = parts(container, "only-there")[0] as HTMLElement;
    expect(deleted).toHaveClass("text-warning-label");
    expect(parts(deleted, "strike")).toHaveLength(1);
  });

  it("says why it cannot run in place of when, in the critical label, and cuts the line", () => {
    const { container } = render(
      <CopyPicture
        size="large"
        from={{ ...photos, broken: true }}
        to={backup}
        when="Every day at 03:00"
        brokenLabel="Folder gone"
        label="x"
      />,
    );
    const words = parts(container, "when");
    expect(words[0]).toHaveTextContent("Folder gone");
    expect(words[0]).toHaveAttribute("data-tone", "critical");
    expect(container).not.toHaveTextContent("Every day at 03:00");
    expect(parts(container, "cut")).toHaveLength(1);
    // Nothing travels on a line that cannot be used.
    expect(
      container.querySelector('[data-slot="flow-picture"]'),
    ).toHaveAttribute("data-live", "false");
  });

  it("moves only while it runs: live while running, still when off or not applied", () => {
    const live = (state: "on" | "off" | "pending" | "running") => {
      const { container, unmount } = render(
        <CopyPicture
          size="large"
          state={state}
          from={photos}
          to={backup}
          label="x"
        />,
      );
      const value = container
        .querySelector('[data-slot="flow-picture"]')
        ?.getAttribute("data-live");
      const travel = parts(container, "travel").length;
      unmount();
      return { value, travel };
    };
    expect(live("running")).toEqual({ value: "true", travel: 1 });
    expect(live("off")).toEqual({ value: "false", travel: 0 });
    expect(live("pending")).toEqual({ value: "false", travel: 0 });
    // On and waiting for its time: FlowPicture's arrival, one packet once, then still.
    expect(live("on")).toEqual({ value: null, travel: 0 });
  });

  it("dashes the cable when off and draws it in the pending stroke when not applied", () => {
    const { container, rerender } = render(
      <CopyPicture
        size="large"
        state="off"
        from={photos}
        to={backup}
        label="x"
      />,
    );
    expect(parts(container, "wide")[0]?.className).toContain(
      "[&_[data-part=cable]]:border-dashed",
    );
    rerender(
      <CopyPicture
        size="large"
        state="pending"
        from={photos}
        to={backup}
        label="x"
      />,
    );
    expect(parts(container, "wide")[0]?.className).toContain(
      "[&_[data-part=link]]:text-pending-stroke",
    );
  });
});

describe("CopyGhostPicture", () => {
  it("is decorative, with two folders and no words", () => {
    const { container } = render(<CopyGhostPicture />);
    const root = container.querySelector('[data-slot="copy-picture"]');
    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root).toHaveAttribute("data-state", "ghost");
    expect(screen.queryByRole("img")).toBeNull();
    expect(root?.textContent).toBe("");
    expect(parts(container, "travel")).toHaveLength(0);
  });
});
