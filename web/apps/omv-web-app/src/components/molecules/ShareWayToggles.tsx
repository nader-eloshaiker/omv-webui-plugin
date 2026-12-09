// SPDX-License-Identifier: GPL-3.0-or-later
// "How will computers reach it?" (redesign-shares 4): the two ways in as toggle cards, as the approved
// add-folder prototype drew them. Each card is a row with the way's service icon, its title and the
// technical term after it, one line of what it means, and a switch with its word ("On", "Off"), so
// the state is never colour or position alone. The whole row is the switch's label; what a way needs
// when it is on (Linux's "Which computers?") follows its row. The row opens nothing, so it has no
// hover fill (owner, 2026-12-07: a row either opens as a whole or has no hover).
import { Icon, Switch } from "@atrium-ui/react-ui-components";
import { useId, type ReactNode } from "react";

export interface ShareWay {
  id: "smb" | "nfs";
  title: string;
  term: string;
  line: string;
  checked: boolean;
  /** Why it cannot be turned on now; the switch is unavailable and this replaces its line. */
  unavailable?: ReactNode;
  onChange: (checked: boolean) => void;
  /** Under the row: a note about the whole NAS, or the way's own questions while it is on. */
  after?: ReactNode;
}

const ICON = { smb: "service-smb", nfs: "service-nfs" } as const;

function WayRow({
  way,
  onWord,
  offWord,
}: {
  way: ShareWay;
  onWord: string;
  offWord: string;
}) {
  const id = useId();
  const blocked = way.unavailable !== undefined && way.unavailable !== null;
  return (
    <li className="flex min-w-0 flex-col border-t border-border first:border-t-0">
      <label
        data-checked={way.checked || undefined}
        className="grid cursor-pointer grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-3 px-2.5 py-3 has-[[data-slot=switch]:focus-visible]:outline-2 has-[[data-slot=switch]:focus-visible]:-outline-offset-2 has-[[data-slot=switch]:focus-visible]:outline-focus-ring compact:py-2"
      >
        <span aria-hidden="true" className="flex pt-0.5 text-muted-foreground">
          <Icon name={ICON[way.id]} size={24} motion="none" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span
            id={`${id}-title`}
            className={
              way.checked
                ? "font-semibold text-selected-label"
                : "font-semibold text-foreground"
            }
          >
            {way.title}{" "}
            <span className="text-xs font-medium text-tertiary-foreground">
              {way.term}
            </span>
          </span>
          <span
            id={`${id}-line`}
            className="text-sm [overflow-wrap:anywhere] text-muted-foreground"
          >
            {blocked ? way.unavailable : way.line}
          </span>
        </span>
        <span className="flex items-center gap-2 self-center text-sm text-muted-foreground">
          <Switch
            checked={way.checked}
            disabled={blocked}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-line`}
            onCheckedChange={(next: boolean) => {
              way.onChange(next);
            }}
          />
          <span aria-hidden="true" className="w-7">
            {way.checked ? onWord : offWord}
          </span>
        </span>
      </label>
      {way.after ? (
        <div className="flex min-w-0 flex-col gap-group pb-4 ps-12.5 pe-2.5 max-sm:ps-2.5">
          {way.after}
        </div>
      ) : null}
    </li>
  );
}

export function ShareWayToggles({
  ways,
  label,
  onWord,
  offWord,
}: {
  ways: readonly ShareWay[];
  /** Names the group: "How computers reach it". */
  label: string;
  onWord: string;
  offWord: string;
}) {
  return (
    <ul
      aria-label={label}
      className="m-0 flex min-w-0 list-none flex-col border-y border-border p-0"
    >
      {ways.map((way) => (
        <WayRow key={way.id} way={way} onWord={onWord} offWord={offWord} />
      ))}
    </ul>
  );
}
