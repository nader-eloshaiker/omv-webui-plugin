// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BreadcrumbItem, Breadcrumbs } from "../breadcrumbs/breadcrumbs";
import { Icon } from "../icon/icon";
import { FormHeader } from "./form-header";

const meta = {
  title: "Components/Form/Form header",
  component: FormHeader,
} satisfies Meta<typeof FormHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

const parent = (name: string) => (
  <Breadcrumbs aria-label="Breadcrumb">
    <BreadcrumbItem href="#">{name}</BreadcrumbItem>
  </Breadcrumbs>
);

export const AddStorage: Story = {
  args: {
    parent: parent("File systems"),
    title: "Add storage",
    line: "Turn a disk into space for shared folders.",
    icon: <Icon name="file-system" mark="create" size={24} motion="none" />,
  },
};

export const AddSharedFolder: Story = {
  args: {
    parent: parent("Shared folders"),
    title: "Add a shared folder",
    line: "A folder on the NAS that your computers can open.",
    icon: <Icon name="shared-folder" mark="create" size={24} motion="none" />,
  },
};

/** A one-time explanation behind the (i) beside the title, rather than a line in view. */
export const AboutBehindInfo: Story = {
  args: {
    parent: parent("Rsync jobs"),
    title: "Add a job",
    about:
      "A job keeps a second copy of a shared folder on another disk of this NAS or on another computer.",
    icon: <Icon name="copy-job" mark="create" size={24} motion="none" />,
  },
};

export const WithoutIcon: Story = {
  args: {
    parent: parent("People"),
    title: "Add a person",
    line: "Someone who can sign in and open shared folders.",
  },
};

/** A long name wraps inside the column; text that looks like markup stays text. */
export const LongWords: Story = {
  args: {
    parent: parent("Shared folders"),
    title: "Create Family photos and videos from the summer holidays 2026",
    line: "<b>Photos</b> & videos are kept on Data drive, which has 1.2 TiB free.",
    icon: <Icon name="shared-folder" mark="create" size={24} motion="none" />,
  },
};
