// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { KeyRound, Trash2 } from "lucide-react";
import * as React from "react";
import { Button } from "../button/button";
import { Icon } from "../icon/icon";
import { MotionScope } from "../motion/motion-scope";
import { RowIcon } from "../row-icon/row-icon";
import { SegmentedChoice } from "../segmented-choice/segmented-choice";
import { StatusLabel } from "../status/status";
import { Switch } from "../switch/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../table/table";
import { List, ListRow, RowControl, RowLink } from "./row-link";

/**
 * A row whose name opens its page is one target (owner, 2026-12-07): the name is a real link stretched
 * over the row, so the whole row opens it and middle-click still opens a new tab. Only the row
 * answers the pointer: the fill sweeps in once from the start, the chevron at the end slides a little
 * and takes the body ink, and a press deepens the fill. A control in the row (`RowControl`) does its
 * own job. A row that opens nothing has no hover. The links here go nowhere: `#`.
 */
const meta = {
  title: "Components/RowLink",
  component: RowLink,
  args: { href: "#", children: "a4share" },
} satisfies Meta<typeof RowLink>;
export default meta;
type Story = StoryObj<typeof meta>;

const FOLDERS = [
  {
    name: "a4share",
    fs: "Data drive",
    sharing: "Windows and Mac",
    status: null,
  },
  {
    name: "family-photos-2019-to-2024-scanned-negatives",
    fs: "Data drive",
    sharing: "Windows and Mac, Linux",
    status: null,
  },
  {
    name: "backup",
    fs: "Backup disk (USB)",
    sharing: "Not shared",
    status: "warning" as const,
  },
];

/** A table whose rows open each folder's page: point anywhere on a row. */
export const TableRows: Story = {
  render: () => (
    <Table aria-label="Shared folders" className="min-w-0">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Kept on</TableHead>
          <TableHead>Sharing</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {FOLDERS.map((f) => (
          <TableRow key={f.name}>
            <TableCell narrow="title">
              <span className="flex min-w-0 items-center gap-2.5">
                <RowIcon>
                  <Icon name="shared-folder" size={24} motion="none" />
                </RowIcon>
                <RowLink href="#">{f.name}</RowLink>
              </span>
            </TableCell>
            <TableCell label="Kept on">{f.fs}</TableCell>
            <TableCell label="Sharing">
              {f.status ? (
                <StatusLabel status={f.status}>Disk is almost full</StatusLabel>
              ) : (
                f.sharing
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};

/** Rows that open nothing: no hover, no chevron, no hand. */
export const PlainTableRows: Story = {
  render: () => (
    <Table aria-label="Mounted file systems" className="min-w-0">
      <TableHeader>
        <TableRow>
          <TableHead>Device</TableHead>
          <TableHead numeric>Size</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell mono narrow="title">
            /dev/sda1
          </TableCell>
          <TableCell numeric label="Size">
            3.6 TiB
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell mono narrow="title">
            /dev/md0
          </TableCell>
          <TableCell numeric label="Size">
            7.3 TiB
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

function GroupRows() {
  const [groups, setGroups] = React.useState({
    family: true,
    "media-editors": false,
    "&lt;script&gt;-named-group": false,
  });
  return (
    <List aria-label="Groups of alex" className="max-w-xl">
      {Object.entries(groups).map(([name, member]) => (
        <ListRow key={name}>
          <RowIcon>
            <Icon name="group" size={24} motion="none" />
          </RowIcon>
          <span className="flex min-w-0 flex-1 flex-col">
            <RowLink href="#" dir="auto">
              {name}
            </RowLink>
            <span className="text-sm text-muted-foreground">
              {member ? "alex is in this group." : "alex is not in this group."}
            </span>
          </span>
          <RowControl
            render={<label />}
            className="flex items-center gap-2 text-sm text-foreground"
          >
            <Switch
              checked={member}
              onCheckedChange={(checked) =>
                setGroups((g) => ({ ...g, [name]: checked }))
              }
            />
            <span>In {name}</span>
          </RowControl>
        </ListRow>
      ))}
    </List>
  );
}

/**
 * A list on the page ground: each row opens its group, and its switch stays a switch. The third name
 * looks like markup and renders as text.
 */
export const ListRows: Story = { render: () => <GroupRows /> };

function AccessRows() {
  const [value, setValue] = React.useState("read");
  return (
    <List aria-label="Who can open a4share" className="max-w-2xl">
      <ListRow>
        <RowIcon>
          <Icon name="shared-folder" size={24} motion="none" />
        </RowIcon>
        <span className="flex min-w-0 flex-1 flex-col">
          <RowLink href="#">a4share</RowLink>
          <span className="text-sm text-muted-foreground">On Data drive</span>
        </span>
        <RowControl>
          <SegmentedChoice
            size="sm"
            aria-label="Access for a4share"
            value={value}
            onValueChange={setValue}
            options={[
              { value: "write", label: "Read and change" },
              { value: "read", label: "Read only" },
              { value: "none", label: "No access" },
            ]}
          />
        </RowControl>
      </ListRow>
    </List>
  );
}

/** A segmented choice in a row that opens: choosing does not open the folder. */
export const WithSegmentedChoice: Story = { render: () => <AccessRows /> };

/**
 * Rows that open nothing do their job with their button: their icons stand with no tile, larger, the
 * outline in the row's ink and the closed shapes in the area's fill.
 */
export const ActionRows: Story = {
  render: () => (
    <List aria-label="Account" className="max-w-2xl" data-area="users">
      <ListRow>
        <RowIcon size="lg">
          <KeyRound />
        </RowIcon>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold text-foreground">Password</span>
          <span className="text-sm text-muted-foreground">
            Set a new password for alex. The old password stops working at once.
          </span>
        </span>
        <Button variant="neutral" size="sm">
          Change password
        </Button>
      </ListRow>
      <ListRow>
        <RowIcon size="lg">
          <Trash2 />
        </RowIcon>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold text-foreground">Delete alex</span>
          <span className="text-sm text-muted-foreground">
            Removes the account and its home folder with 12.4 GiB of files.
          </span>
        </span>
        <Button variant="destructive" size="sm">
          Delete alex
        </Button>
      </ListRow>
    </List>
  ),
};

/** Under "Animations: Reduced" the fill is there at once and the chevron does not move. */
export const ReducedMotion: Story = {
  render: () => (
    <MotionScope reduced>
      <GroupRows />
    </MotionScope>
  ),
};
