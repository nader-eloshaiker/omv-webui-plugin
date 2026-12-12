// SPDX-License-Identifier: GPL-3.0-or-later
// The top of a service page (docs/design/redesign-services.md 2.1, with style guide 11.0): the
// service's icon on the services area tile and its standard name as the title ("SMB", "NFS"), what
// the page is for behind the (i), the cable picture to the right at wide widths and under the words on
// a narrow page, and under the title the answer and the switch. The title is the page's one h1, names
// the tab and takes focus after a navigation (PageTitle).
import { PageHeader } from "@atrium-ui/react-ui-components";
import type { ReactNode } from "react";
import { PageTitle } from "../atoms/PageTitle.tsx";
import {
  ServicePicture,
  type PictureService,
  type PictureState,
} from "../molecules/ServicePicture.tsx";

export function ServiceHeader({
  title,
  about,
  service,
  picture,
  children,
}: {
  /** The service's standard name: "SMB". */
  title: string;
  /** What the page is for, behind the (i). */
  about?: ReactNode;
  service: PictureService;
  /** How the cable picture stands; left out while it is not known (loading, unread). */
  picture?: PictureState;
  /** The answer, the switch, or the page's skeleton or read failure. */
  children?: ReactNode;
}) {
  return (
    <PageHeader
      title={<PageTitle>{title}</PageTitle>}
      about={about}
      aside={<ServicePicture service={service} state={picture} />}
    >
      {children}
    </PageHeader>
  );
}
