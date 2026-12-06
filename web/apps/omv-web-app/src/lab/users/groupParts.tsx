// SPDX-License-Identifier: GPL-3.0-or-later
// Pieces the group and home folder prototypes share (redesign-users 5 to 8); the switch rows and
// the pictures are the library's (`SwitchPicker`, `GroupPicture`, `HomesPicture`). Development only
// (UI-11): every button only changes the page's state or shows a note; nothing is read or written
// (UI-4). Layout lives in groups.css and the ZFS and shares prototypes' stylesheets, since the lab's
// files are not a Tailwind source.
import { Button } from "@omv-webui/react-ui-components";
import { type ReactNode, useId } from "react";
import { initials, READ_AT } from "./groupData.ts";

export type Note = (text: string) => void;

/** "Read at" and Refresh, beside a list's summary or under a page's answer. */
export function ReadAt({ what, onNote }: { what: string; onNote: Note }) {
  return (
    <p className="lzp-read-at">
      <span>Read at {READ_AT}.</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          onNote(`Reads ${what} again.`);
        }}
      >
        Refresh
      </Button>
    </p>
  );
}

/** Up to `most` round avatars, overlapping, then "+2". Decorative: the names are said beside them. */
export function AvatarStack({
  names,
  most = 4,
}: {
  names: readonly string[];
  most?: number;
}) {
  const shown = names.slice(0, most);
  const extra = names.length - shown.length;
  return (
    <span className="lg-stack" aria-hidden="true">
      {shown.map((n) => (
        <span key={n} className="lg-stack-avatar">
          {initials(n)}
        </span>
      ))}
      {extra > 0 ? (
        <span className="lg-stack-avatar" data-more>
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

/** A section heading's pending mark: saved, and waiting for Apply. */
export function PendingMark() {
  return <span className="lzs-pending lzs-heading-mark">Not applied yet</span>;
}

/** A delete or turn-off row (the shares page's form): its icon, title, sentence, blocker and button. */
export function ActRow({
  icon,
  title,
  line,
  blocked,
  button,
  onPress,
  warn,
}: {
  icon: ReactNode;
  title: string;
  line: ReactNode;
  blocked?: string | null;
  button: string;
  onPress: () => void;
  warn?: boolean;
}) {
  const whyId = useId();
  return (
    <div className="lzs-gone-row" data-warn={warn || undefined}>
      <span className="lzs-gone-icon">{icon}</span>
      <span>
        <span className="lzs-gone-title">{title}</span>
        <p className="lzs-gone-line">{line}</p>
        {blocked ? (
          <p id={whyId} className="lzs-blocked">
            {blocked}
          </p>
        ) : null}
      </span>
      <Button
        variant="neutral"
        aria-disabled={blocked ? true : undefined}
        aria-describedby={blocked ? whyId : undefined}
        onClick={() => {
          if (!blocked) {
            onPress();
          }
        }}
      >
        {button}
      </Button>
    </div>
  );
}
