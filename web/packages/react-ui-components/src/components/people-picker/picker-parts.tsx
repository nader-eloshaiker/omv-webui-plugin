// SPDX-License-Identifier: GPL-3.0-or-later
// The parts the people picker's rows and the switch picker's rows share (redesign-shares 3.3,
// redesign-users 3.3, 3.4 and 6.2): the mark that leads a row, the name (text, or a link to its page),
// the word "Changed" beside it, and the row's frame with its control edge. Internal to the library.
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import type { IconName } from "../icon/icon-drawings";
import { RowIcon } from "../row-icon/row-icon";
import { RowLink } from "../row-link/row-link";

/** What leads a row: a person's initials in a round avatar, or an icon of the set with no tile. */
type PickerMark = { initials: string } | { icon: IconName };

/** A row's name as a link to its page: an address, or the router's link element. */
interface PickerNameLink {
  /** The name is a link to this address. */
  href?: string;
  /** The name is the router's link: `<Link to="/storage/shared-folders/$name" params={...} />`. */
  render?: React.ReactElement;
}

function PickerMarkView({ mark }: { mark: PickerMark }) {
  return "initials" in mark ? (
    <span
      aria-hidden="true"
      className="grid size-8 place-items-center rounded-full bg-muted-strong text-xs font-semibold text-foreground"
    >
      {mark.initials}
    </span>
  ) : (
    <RowIcon>
      <Icon name={mark.icon} size={24} motion="none" />
    </RowIcon>
  );
}

/**
 * The name: from the backend, in its own direction and never cut short. With `href` or `render` it
 * is the row's link (`RowLink`): the whole row opens the item's page, and the name reads as the
 * row's title with no hover of its own.
 */
function PickerName({
  name,
  link,
  muted,
  slot,
}: {
  name: string;
  link: PickerNameLink;
  muted: boolean;
  slot: string;
}) {
  const isLink = link.href !== undefined || link.render !== undefined;
  const className = cn(
    "min-w-0 font-medium [overflow-wrap:anywhere]",
    muted ? "text-muted-foreground" : "text-foreground",
  );
  return isLink ? (
    <RowLink
      dir="auto"
      {...(link.href === undefined ? {} : { href: link.href })}
      render={link.render}
      data-name-slot={slot}
      className={className}
    >
      {name}
    </RowLink>
  ) : (
    <span dir="auto" data-slot={slot} className={className}>
      {name}
    </span>
  );
}

export { PickerMarkView, PickerName };
export type { PickerMark, PickerNameLink };
