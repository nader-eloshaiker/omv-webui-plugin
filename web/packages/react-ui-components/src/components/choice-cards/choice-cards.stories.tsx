// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { expect, userEvent, within } from "storybook/test";
import { DrivePicture } from "../drive-picture/drive-picture";
import { Icon } from "../icon/icon";
import { ChoiceCard, ChoiceCardGroup, ChoiceCards } from "./choice-cards";

const meta = {
  title: "Components/Form/Choice cards",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** How the disks keep files, story only: a column per disk, a letter per block of files. */
function Blocks({ rows }: { rows: readonly (readonly string[])[] }) {
  const disks = rows[0]?.length ?? 2;
  const width = disks * 14 + (disks - 1) * 4;
  return (
    <svg
      width={width}
      height={40}
      viewBox={`0 0 ${String(width)} 40`}
      className="block overflow-visible"
    >
      {Array.from({ length: disks }, (_, d) => {
        const left = d * 18;
        return (
          <g key={`disk-${String(d)}`}>
            <rect
              x={left + 0.75}
              y={0.75}
              width={12.5}
              height={38.5}
              rx={3}
              className="fill-surface stroke-art-line stroke-[1.5]"
            />
            {rows.map((row, r) =>
              row[d] ? (
                <g key={`row-${String(r)}`}>
                  <rect
                    x={left + 2.5}
                    y={4 + r * 11.5}
                    width={9}
                    height={9}
                    rx={1.5}
                    className="fill-art-surface stroke-trace stroke-1"
                  />
                  <text
                    x={left + 7}
                    y={11 + r * 11.5}
                    className="fill-foreground text-[7px] font-semibold [text-anchor:middle]"
                  >
                    {row[d]}
                  </text>
                </g>
              ) : null,
            )}
          </g>
        );
      })}
    </svg>
  );
}

const MIRROR = [
  ["A", "A"],
  ["B", "B"],
  ["C", "C"],
] as const;
const STRIPE = [
  ["A", "B"],
  ["C", "D"],
  ["E", "F"],
] as const;
const PARITY = [
  ["A", "B", "P"],
  ["C", "P", "D"],
  ["P", "E", "F"],
] as const;

function Ways({ chosen = 2 }: { chosen?: number }) {
  const [way, setWay] = React.useState<string | null>("raid1");
  return (
    <ChoiceCards
      aria-label="How they are combined"
      value={way}
      onValueChange={setWay}
    >
      <ChoiceCard
        value="raid1"
        title="Mirror"
        term="RAID 1"
        line="About 8.0 GiB to use of 16.0 GiB."
        fact="Keeps working if a disk fails."
        recommended="Recommended"
        glyph={<Blocks rows={MIRROR} />}
      />
      <ChoiceCard
        value="raid0"
        title="Stripe"
        term="RAID 0"
        line="About 16.0 GiB to use of 16.0 GiB."
        warning="One failing disk loses everything."
        glyph={<Blocks rows={STRIPE} />}
      />
      <ChoiceCard
        value="raid5"
        title="Parity"
        term="RAID 5"
        line="About 16.0 GiB to use of 24.0 GiB."
        unavailable={chosen < 3 ? "Choose 1 more disk." : undefined}
        glyph={<Blocks rows={PARITY} />}
      />
    </ChoiceCards>
  );
}

/** A choice with its drawing at the end; one recommended, one risky, one unavailable with its reason. */
export const HowToCombine: Story = {
  render: () => <Ways />,
};

function FormatsDemo() {
  const [format, setFormat] = React.useState<string | null>("ext4");
  return (
    <ChoiceCards aria-label="Format" value={format} onValueChange={setFormat}>
      <ChoiceCard
        value="ext4"
        title="Standard"
        term="EXT4"
        line="Works well for almost everything."
        recommended="Recommended"
      />
      <ChoiceCard
        value="xfs"
        title="Large files"
        term="XFS"
        line="Suits very large files, such as video and disk images."
      />
      <ChoiceCard
        value="btrfs"
        title="Snapshots"
        term="BTRFS"
        line="Can keep earlier versions of your files."
      />
      <ChoiceCard
        value="f2fs"
        title="Flash"
        term="F2FS"
        line="Made for memory cards and USB sticks."
      />
    </ChoiceCards>
  );
}

/** Plain cards: a title, its technical term second, one line on what it means. */
export const Formats: Story = {
  render: () => <FormatsDemo />,
};

function Drive({
  model,
  device,
  serial,
  holds,
}: {
  model: string;
  device: string;
  serial: string;
  holds?: string;
}) {
  return (
    <>
      <span className="[overflow-wrap:anywhere]">{model}</span>
      <span className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
        <code className="font-mono font-semibold text-foreground">
          {device}
        </code>
        <span>
          Serial number{" "}
          <span className="font-mono text-xs [overflow-wrap:anywhere]">
            {serial}
          </span>
        </span>
      </span>
      {holds ? <span className="mt-1 max-w-[52ch]">{holds}</span> : null}
    </>
  );
}

function Drives({ invalid = false }: { invalid?: boolean }) {
  const [disk, setDisk] = React.useState<string | null>(null);
  return (
    <ChoiceCards
      aria-label="Disk"
      value={disk}
      onValueChange={setDisk}
      invalid={invalid}
    >
      <ChoiceCardGroup heading="Empty">
        <ChoiceCard
          value="sdb"
          title="8.0 GiB"
          term="hard disk"
          titleSize="large"
          picture={<DrivePicture kind="hdd" size="tile" />}
        >
          <Drive
            model="VMware Virtual SATA Hard Drive"
            device="/dev/sdb"
            serial="EXAMPLE-SERIAL-0002"
          />
        </ChoiceCard>
        <ChoiceCard
          value="nvme0n1"
          title="256.0 GiB"
          term="NVMe SSD"
          titleSize="large"
          picture={
            <DrivePicture kind="nvme" size="tile" orientation="upright" />
          }
        >
          <Drive
            model="Example NVMe 256GB"
            device="/dev/nvme0n1"
            serial="EXAMPLE-SERIAL-0007"
          />
        </ChoiceCard>
      </ChoiceCardGroup>
      <ChoiceCardGroup heading="RAID arrays">
        <ChoiceCard
          value="md0"
          title="16.0 GiB"
          term="RAID array"
          titleSize="large"
          picture={<Icon name="raid-array" size={24} motion="none" />}
          line="A mirror of sde and sdf"
        />
      </ChoiceCardGroup>
      <ChoiceCardGroup heading="Holds something: erased if you choose it">
        <ChoiceCard
          value="sdd"
          title="8.0 GiB"
          term="hard disk"
          titleSize="large"
          picture={<DrivePicture kind="disk" size="tile" />}
        >
          <Drive
            model="VMware Virtual SATA Hard Drive"
            device="/dev/sdd"
            serial="EXAMPLE-SERIAL-0005"
            holds="Holds the file system old-pc (NTFS, 8.0 GiB), not used on this NAS."
          />
        </ChoiceCard>
      </ChoiceCardGroup>
    </ChoiceCards>
  );
}

/** Drive cards: the disk drawn as its kind, its size large, the model, the device and the serial number. */
export const WhichDisk: Story = {
  render: () => <Drives />,
};

/** Pressed with nothing chosen: the list's edges turn critical; the message stands under it. */
export const WhichDiskRefused: Story = {
  render: function Refused() {
    const id = React.useId();
    return (
      <div className="flex flex-col gap-2">
        <div aria-describedby={id}>
          <Drives invalid />
        </div>
        <p id={id} className="text-sm text-critical-label">
          Choose a disk.
        </p>
      </div>
    );
  },
};

function Several() {
  const [disks, setDisks] = React.useState<string[]>(["sdb", "sdc"]);
  return (
    <ChoiceCards
      type="checkbox"
      aria-label="Disks to combine"
      value={disks}
      onValueChange={setDisks}
    >
      <ChoiceCardGroup heading="Empty">
        {(["sdb", "sdc", "sde"] as const).map((id, i) => (
          <ChoiceCard
            key={id}
            value={id}
            title="8.0 GiB"
            term={i === 1 ? "SSD" : "hard disk"}
            titleSize="large"
            picture={
              <DrivePicture kind={i === 1 ? "ssd" : "hdd"} size="tile" />
            }
          >
            <Drive
              model="VMware Virtual SATA Hard Drive"
              device={`/dev/${id}`}
              serial={`EXAMPLE-SERIAL-000${String(i + 2)}`}
            />
          </ChoiceCard>
        ))}
      </ChoiceCardGroup>
    </ChoiceCards>
  );
}

/** Several disks: checkbox cards, each its own tab stop, Space ticks it. */
export const WhichDisks: Story = {
  render: () => <Several />,
};

function Where() {
  const [drive, setDrive] = React.useState<string | null>("data");
  return (
    <ChoiceCards aria-label="Where" value={drive} onValueChange={setDrive}>
      <ChoiceCard
        value="data"
        title="Data drive"
        line="The most free space."
        fact="412 GiB free of 931 GiB"
        used={0.56}
      />
      <ChoiceCard
        value="backup"
        title="Backup drive"
        line="Also holds the nightly copies."
        fact="38 GiB free of 465 GiB"
        used={0.92}
      />
    </ChoiceCards>
  );
}

/** A fact in tabular figures with its usage bar, filled and never outlined (style guide 5.6). */
export const WithUsage: Story = {
  render: () => <Where />,
};

function Count() {
  const [mode, setMode] = React.useState<string | null>("one");
  return (
    <ChoiceCards
      aria-label="How many disks"
      value={mode}
      onValueChange={setMode}
    >
      <ChoiceCard
        value="one"
        title="One disk"
        line="The disk becomes one new storage."
        glyph={<DrivePicture kind="hdd" size="tile" className="h-7 w-5" />}
      />
      <ChoiceCard
        value="several"
        title="Several disks, combined"
        line="They become one storage, and can keep working when one fails."
        glyph={
          <span className="flex items-end gap-1">
            <DrivePicture kind="hdd" size="tile" className="h-7 w-5" />
            <DrivePicture kind="hdd" size="tile" className="h-7 w-5" />
            <DrivePicture kind="hdd" size="tile" className="h-7 w-5" />
          </span>
        }
      />
    </ChoiceCards>
  );
}

/** The first question of Add storage: one disk or several. */
export const HowMany: Story = {
  render: () => <Count />,
};

/**
 * The control states (uiux skill): default, chosen, focused (the ring the card draws, after Tab),
 * unavailable with its reason, and refused. Hover and press are the muted ground under the pointer.
 * Loading is the "Looking for disks" line of the page, not a card state.
 */
export const States: Story = {
  render: () => <Ways />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    const [mirror] = canvas.getAllByRole("radio", { name: "Mirror RAID 1" });
    await expect(mirror).toHaveFocus();
  },
};

/** Words from the backend that look like markup stay text. */
export const InertText: Story = {
  render: function Inert() {
    const [v, setV] = React.useState<string | null>(null);
    return (
      <ChoiceCards aria-label="Shared folder" value={v} onValueChange={setV}>
        <ChoiceCard
          value="a"
          title="<script>alert(1)</script>"
          line="<img src=x onerror=alert(1)> is a folder name, shown as text."
        />
      </ChoiceCards>
    );
  },
};
