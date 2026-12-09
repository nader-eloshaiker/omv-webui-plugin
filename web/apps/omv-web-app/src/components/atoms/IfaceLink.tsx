// SPDX-License-Identifier: GPL-3.0-or-later
// An interface's name as a router link to its page (phase 5 network design 0.2, 3.2, 4.2, 13.2): the
// name in mono, isolated, with any bidirectional control shown (UI-2). The address takes the name from
// a reply only when it passes the route's pattern (D3); otherwise the name stays text, with no link.
// With `row`, it is its row's link (RowLink): the whole row opens the interface.
import { IsolatedIdentifier, RowLink } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { inertBidi } from "../../format/isolate.ts";
import { isInterfaceName } from "../../network/ifaceName.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";

export function IfaceLink({
  devicename,
  className,
  row = false,
}: {
  devicename: string;
  className?: string;
  /** The row's own link, stretched over its row; otherwise a link in running text. */
  row?: boolean;
}) {
  const shown = <IsolatedIdentifier value={inertBidi(devicename)} />;
  if (!isInterfaceName(devicename)) {
    return shown;
  }
  if (row) {
    return (
      <RowLink
        render={
          <Link
            to="/network/interfaces/$iface"
            params={{ iface: devicename }}
          />
        }
        className={className}
      >
        {shown}
      </RowLink>
    );
  }
  return (
    <Link
      to="/network/interfaces/$iface"
      params={{ iface: devicename }}
      className={className ?? routerLinkClass}
    >
      {shown}
    </Link>
  );
}
