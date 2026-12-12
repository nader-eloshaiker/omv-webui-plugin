// SPDX-License-Identifier: GPL-3.0-or-later
// A service page while its settings are on their way (docs/design/redesign-services.md 2.5): the
// header with its title (known before any read), the answer as a headline skeleton, the switch's
// line, and three rows of its table, so nothing jumps when the page fills in.
import {
  Page,
  PageAnswerHeadlineSkeleton,
  PageSection,
  Skeleton,
  Table,
  TableBody,
  TableSkeletonRows,
} from "@atrium-ui/react-ui-components";
import type { PictureService } from "../molecules/ServicePicture.tsx";
import { ServiceHeader } from "./ServiceHeader.tsx";

export function ServiceLoadingPage({
  title,
  service,
  loading,
  table,
  columns,
}: {
  title: string;
  service: PictureService;
  /** For assistive technology: "Loading the SMB settings…". */
  loading: string;
  /** The table's name. */
  table: string;
  columns: number;
}) {
  return (
    <Page aria-busy="true">
      <ServiceHeader title={title} service={service}>
        <p role="status" className="sr-only">
          {loading}
        </p>
        <div aria-hidden="true" className="flex flex-col gap-group">
          <PageAnswerHeadlineSkeleton />
          <Skeleton className="h-6 w-44" />
        </div>
      </ServiceHeader>
      <PageSection aria-hidden="true">
        <Skeleton shape="block" className="h-6 w-48" />
        <Table frameLabel={table}>
          <TableBody>
            <TableSkeletonRows rows={3} columns={columns} />
          </TableBody>
        </Table>
      </PageSection>
    </Page>
  );
}
