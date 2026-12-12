// SPDX-License-Identifier: GPL-3.0-or-later
// An Rsync job's name as a router link to its page (services 0.2). The address is the job's UUID from
// the list, checked against the job address pattern first (UI-4); anything else is shown as text. The
// name is the job's note or its sides in words, rendered as text (UI-2) and isolated. With `row`, it
// is its row's link (RowLink): the whole row opens the job. As a Trans slot its words come in as a
// prop, since a slot's children are empty.
import { RowLink } from "@atrium-ui/react-ui-components";
import { Link } from "@tanstack/react-router";
import { inertBidi } from "../../format/isolate.ts";
import { isJobAddress } from "../../services/jobModel.ts";
import { routerLinkClass } from "../../shell/linkClass.ts";

export function JobLink({
  uuid,
  name,
  row = false,
}: {
  uuid: string;
  name: string;
  /** The row's own link, stretched over its row; otherwise a link in running text. */
  row?: boolean;
}) {
  const words = <bdi dir="auto">{inertBidi(name)}</bdi>;
  if (!isJobAddress(uuid)) {
    return <span className="font-medium break-words">{words}</span>;
  }
  const link = <Link to="/services/rsync/jobs/$job" params={{ job: uuid }} />;
  if (row) {
    return <RowLink render={link}>{words}</RowLink>;
  }
  return (
    <Link
      to="/services/rsync/jobs/$job"
      params={{ job: uuid }}
      className={`${routerLinkClass} break-words`}
    >
      {words}
    </Link>
  );
}
