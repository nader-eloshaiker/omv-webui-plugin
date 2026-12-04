// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Gauge, Info, ShieldCheck } from "lucide-react";
import * as React from "react";
import { Button } from "../button/button";
import { CopyButton } from "../copy-button/copy-button";
import { Icon } from "../icon/icon";
import { ConsequenceList, type Consequence } from "./consequence-list";

const meta = {
  title: "Components/Form/Consequence list",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const made = <Icon name="file-system" mark="create" size={16} motion="none" />;
const effect = <Info />;

const ONE_DISK: readonly Consequence[] = [
  {
    id: "loss",
    tone: "warning",
    words:
      "Erases sdd: the file system old-pc (NTFS, 8.0 GiB) and everything in it.",
    content: (
      <>
        <strong>Erases sdd</strong>: the file system old-pc (NTFS, 8.0 GiB) and
        everything in it.
      </>
    ),
  },
  {
    id: "made",
    icon: made,
    words: "Makes new storage with about 7.8 GiB for shared folders.",
    content: (
      <>
        Makes <strong>new storage</strong> with about <strong>7.8 GiB</strong>{" "}
        for shared folders.
      </>
    ),
  },
  {
    id: "level",
    icon: <Gauge />,
    words: "Warns you when it is 85% full.",
    content: (
      <>
        Warns you when it is <strong>85%</strong> full.
      </>
    ),
  },
  {
    id: "mount",
    icon: <Icon name="mount" size={16} motion="none" />,
    words: "Mounts it, so shared folders can use it at once.",
  },
  {
    id: "effect",
    icon: effect,
    words: "Takes effect when you press Erase and add.",
    content: (
      <>
        Takes effect when you press <strong>Erase and add</strong>.
      </>
    ),
  },
];

/** Add storage's summary: the loss first in the warning shape, when it takes effect always last. */
export const AddStorage: Story = {
  render: () => (
    <ConsequenceList
      aria-label="What pressing the button does"
      items={ONE_DISK}
      className="max-w-100"
    />
  ),
};

/** A sentence with an address to copy beside it. */
export const WithCopy: Story = {
  render: () => (
    <ConsequenceList
      aria-label="What pressing the button does"
      className="max-w-100"
      items={[
        {
          id: "made",
          icon: (
            <Icon name="shared-folder" mark="create" size={16} motion="none" />
          ),
          words: "Photos is made on Data drive, which has 412 GiB free.",
        },
        {
          id: "smb",
          icon: <Icon name="service-smb" size={16} motion="none" />,
          words: "Windows and Mac open it at \\\\NAS_HOST\\Photos.",
          action: (
            <CopyButton
              text="\\\\NAS_HOST\\Photos"
              label="Copy the address"
              copiedLabel="Copied"
              selectedLabel="Selected. Press Ctrl+C to copy."
              size="icon-sm"
            />
          ),
        },
        {
          id: "effect",
          icon: effect,
          words: "Takes effect when you press Create.",
        },
      ]}
    />
  ),
};

/** In answer to the person: a sentence arrives, leaves, or changes its words. */
export const Changing: Story = {
  render: function Changing() {
    const [several, setSeveral] = React.useState(false);
    const [level, setLevel] = React.useState(85);
    const items: Consequence[] = [
      several
        ? {
            id: "loss",
            tone: "warning",
            words: "Erases 3 disks: sdb, sdc and sdd (3 × 8.0 GiB).",
          }
        : {
            id: "loss",
            tone: "warning",
            words:
              "Erases sdb, an empty 8.0 GiB hard disk. Anything left on it is overwritten.",
          },
      {
        id: "made",
        icon: made,
        words: several
          ? "Makes new storage as a mirror with about 8.0 GiB."
          : "Makes new storage with about 7.8 GiB for shared folders.",
      },
      ...(several
        ? [
            {
              id: "survive",
              icon: <ShieldCheck />,
              words: "Keeps working if 1 disk fails.",
            },
          ]
        : []),
      {
        id: "level",
        icon: <Gauge />,
        words: `Warns you when it is ${String(level)}% full.`,
      },
      {
        id: "effect",
        icon: effect,
        words: "Takes effect when you press Erase and add.",
      },
    ];
    return (
      <div className="flex max-w-100 flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              setSeveral(!several);
            }}
          >
            {several ? "Use one disk" : "Combine 3 disks"}
          </Button>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              setLevel(level === 85 ? 90 : 85);
            }}
          >
            Change the warning level
          </Button>
        </div>
        <ConsequenceList
          aria-label="What pressing the button does"
          items={items}
        />
      </div>
    );
  },
};
