// SPDX-License-Identifier: GPL-3.0-or-later
// The parts the people picker's rows and the switch picker's rows share (redesign-shares 3.3,
// redesign-users 3.3, 3.4 and 6.2): the mark that leads a row, the name (text, or a link to its page),
// the word "Changed" beside it, and the row's frame with its control edge. Internal to the library.
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type * as React from "react";
import { cn } from "../../utils";
import { Icon } from "../icon/icon";
import type { IconName } from "../icon/icon-drawings";

/** What leads a row: a person's initials in a round avatar, or an icon of the set on its plate. */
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
    <span
      aria-hidden="true"
      className="grid size-8 place-items-center rounded-control bg-muted-strong text-muted-foreground"
    >
      <Icon name={mark.icon} size={20} motion="none" />
    </span>
  );
}

/**
 * The name: from the backend, in its own direction and never cut short. With `href` or `render` it
 * is a link to the item's page, underlined in the control ink and in the link ink on hover.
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
  return useRender({
    defaultTagName: isLink ? "a" : "span",
    render: link.render,
    props: mergeProps<"a">(
      {
        dir: "auto",
        className: cn(
          "min-w-0 font-medium [overflow-wrap:anywhere]",
          muted ? "text-muted-foreground" : "text-foreground",
          isLink &&
            "rounded-sm underline decoration-border-control underline-offset-3 transition-colors duration-fast hover:text-link hover:decoration-current",
        ),
        children: name,
      },
      link.href !== undefined ? { href: link.href } : {},
      { "data-slot": slot } as React.ComponentProps<"a">,
    ),
  });
}

export { PickerMarkView, PickerName };
export type { PickerMark, PickerNameLink };
