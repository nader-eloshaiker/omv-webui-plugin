// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Activity,
  Cpu,
  Globe,
  HardDrive,
  IdCard,
  ListChecks,
  Network,
  Share2,
  ShieldCheck,
  Thermometer,
  Users,
} from "lucide-react";
import type * as React from "react";
import { Icon } from "../icon/icon";
import { type Area, AreaTile } from "./area-tile";

/**
 * An area's icon beside the words that name where the reader is: a menu group, a section, a page.
 * No tile: the outline is the area's ink and the inside of its closed shapes the area's fill
 * (css-ui-style src/areas.css). An open line (a tick, a zigzag, a person's shoulders) stays a line.
 */
const meta = {
  title: "Components/AreaTile",
  component: AreaTile,
  args: { area: "storage", size: "page", children: <HardDrive /> },
} satisfies Meta<typeof AreaTile>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Beside a page's title: the largest, and the one that arrives once. */
export const Page: Story = {
  render: (args) => (
    <div className="flex min-w-0 items-center gap-3.5">
      <AreaTile {...args} />
      <h1 className="text-title text-foreground">Disks</h1>
    </div>
  ),
};

const GROUPS: { area: Area; name: string; icon: React.ReactElement }[] = [
  { area: "system", name: "System", icon: <Cpu /> },
  { area: "network", name: "Network", icon: <Network /> },
  { area: "storage", name: "Storage", icon: <HardDrive /> },
  { area: "services", name: "Services", icon: <Share2 /> },
  { area: "users", name: "Users", icon: <Users /> },
  { area: "brand", name: "Diagnostics", icon: <Activity /> },
];

/** Beside each menu group's name, in each area's hue. */
export const Menu: Story = {
  render: () => (
    <ul className="grid w-60 gap-1">
      {GROUPS.map((group) => (
        <li
          key={group.area}
          className="flex min-h-9 items-center gap-2.5 rounded-control px-2 py-1 font-semibold text-foreground"
        >
          <AreaTile size="nav" area={group.area}>
            {group.icon}
          </AreaTile>
          {group.name}
        </li>
      ))}
    </ul>
  ),
};

const SECTIONS: { area: Area; title: string; icon: React.ReactElement }[] = [
  { area: "storage", title: "Disk temperatures", icon: <Thermometer /> },
  {
    area: "storage",
    title: "Shared folders",
    icon: <Icon name="shared-folder" size={24} />,
  },
  { area: "network", title: "Address on the network", icon: <Globe /> },
  { area: "network", title: "Firewall rules", icon: <ShieldCheck /> },
  { area: "users", title: "Who you are", icon: <IdCard /> },
  {
    area: "services",
    title: "Windows file sharing",
    icon: <Icon name="service-smb" size={24} />,
  },
  { area: "brand", title: "First steps", icon: <ListChecks /> },
];

/**
 * Beside a section's heading. Lucide and custom icons side by side: a custom icon's plane takes the
 * fill; a lucide icon fills its closed shapes, and an icon of open lines only (the ticks of the
 * first steps) stays an outline.
 */
export const Sections: Story = {
  render: () => (
    <div className="grid gap-5">
      {SECTIONS.map((section) => (
        <div key={section.title} className="flex min-w-0 items-center gap-2">
          <AreaTile size="section" area={section.area}>
            {section.icon}
          </AreaTile>
          <h2 className="text-section text-foreground">{section.title}</h2>
        </div>
      ))}
    </div>
  ),
};

const PAGES: { area: Area; title: string; icon: React.ReactElement }[] = [
  { area: "storage", title: "Disks", icon: <Icon name="disk-hdd" size={24} /> },
  {
    area: "network",
    title: "Interfaces",
    icon: <Icon name="net-ethernet" size={24} />,
  },
  { area: "users", title: "Users", icon: <Icon name="person" size={24} /> },
  {
    area: "services",
    title: "SSH",
    icon: <Icon name="service-ssh" size={24} />,
  },
  { area: "system", title: "General settings", icon: <Cpu /> },
  { area: "brand", title: "Services", icon: <Activity /> },
];

/** Beside each page's title, in each area: the custom set's drawings and lucide's. */
export const Pages: Story = {
  render: () => (
    <div className="grid gap-6">
      {PAGES.map((page) => (
        <div key={page.title} className="flex min-w-0 items-center gap-3.5">
          <AreaTile area={page.area}>{page.icon}</AreaTile>
          <h1 className="text-title text-foreground">{page.title}</h1>
        </div>
      ))}
    </div>
  ),
};
