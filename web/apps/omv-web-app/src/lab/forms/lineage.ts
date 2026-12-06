// SPDX-License-Identifier: GPL-3.0-or-later
// The outcome pictures' helpers that are not components (LineageStrip.tsx draws with them), kept
// apart so the component files only export components. Development only (UI-11).
import type { ReachPictureProps } from "@omv-webui/react-ui-components";
import { useEffect, useRef } from "react";

/** Text that is cut to fit a node's label: the picture is a sketch; the words are in the summary. */
export function fit(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Runs the one travelling light along `path` when `go` turns true (7.4 "It is live"). */
export function useLight(go: boolean) {
  const ref = useRef<SVGPathElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!go || !node) {
      return;
    }
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      node.closest("[data-motion='reduced']") !== null;
    if (reduced) {
      return;
    }
    const glide =
      parseFloat(getComputedStyle(node).getPropertyValue("--duration-glide")) ||
      640;
    const animation = node.animate(
      [
        { strokeDashoffset: 0.14, opacity: 1 },
        { strokeDashoffset: -0.9, opacity: 1, offset: 0.92 },
        { strokeDashoffset: -1, opacity: 0 },
      ],
      // One glide (640ms), the "It is live" timing of the motion catalogue.
      { duration: glide, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
    return () => {
      animation.cancel();
    };
  }, [go]);
  return ref;
}

/** Add a shared folder's answers, as the rail's picture draws them. */
export interface FolderAnswers {
  drive: { name: string; free: string } | null;
  name: string;
  smb: boolean;
  nfs: boolean;
  /** Who can open it, in the order the avatars show. */
  people: readonly string[];
  guest: boolean;
  /** The run succeeded: the light travels once from the drive to the people. */
  live: boolean;
}

/** The library's ReachPicture at the rail's size, with the add form's words. */
export function folderPictureProps({
  drive,
  name,
  smb,
  nfs,
  people,
  guest,
  live,
}: FolderAnswers): ReachPictureProps {
  const count = people.length;
  return {
    size: "small",
    storage: drive
      ? { name: drive.name, line: `${drive.free} free` }
      : { name: "A drive", state: "new" },
    folder: name ? { name } : { name: "Its name", state: "new" },
    smb: { label: "Windows, Mac", state: smb ? "used" : "notUsed" },
    nfs: { label: "Linux, players", state: nfs ? "used" : "notUsed" },
    people: {
      avatars: people.map((p) => ({ id: p, initials: p.slice(0, 2) })),
      label:
        count === 0
          ? guest
            ? "Anyone"
            : "Nobody"
          : `${String(count)} ${count === 1 ? "person" : "people"}`,
      line: guest ? "and guests" : undefined,
      guest,
    },
    live,
  };
}
