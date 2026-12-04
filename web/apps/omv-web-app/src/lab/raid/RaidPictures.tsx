// SPDX-License-Identifier: GPL-3.0-or-later
// Every role and level of the array picture side by side (docs/design/redesign-raid.md 1), for the
// owner to judge the drawing before the pages use it. Development only (UI-11).
import { Page, PageHeader, PageSection } from "@omv-webui/react-ui-components";
import { LevelGlyph } from "../../components/atoms/LevelBlocks.tsx";
import { ArrayPicture } from "../../components/molecules/ArrayPicture.tsx";
import type { PictureMember } from "../../raid/arrayPicture.ts";
import type { KnownLevel } from "../../raid/raidModel.ts";
import "./raid.css";
import { LEVEL_WORD, ROLE_WORDS } from "./words.ts";

const m = (
  id: string,
  role: PictureMember["role"],
  shape: PictureMember["shape"] = "hdd",
  progress?: number,
): PictureMember => ({ id, role, shape, progress });

const CASES: {
  title: string;
  level: KnownLevel;
  members: PictureMember[];
}[] = [
  {
    title: "A mirror with a spare",
    level: "raid1",
    members: [m("sdb", "working"), m("sdc", "working"), m("sdd", "spare")],
  },
  {
    title: "A mirror with a failed disk",
    level: "raid1",
    members: [m("sdb", "failed"), m("sdc", "working")],
  },
  {
    title: "Rebuilding onto the spare",
    level: "raid1",
    members: [
      m("sdb", "failed"),
      m("sdc", "working"),
      m("sdd", "rebuilding", "hdd", 45),
    ],
  },
  {
    title: "A disk missing",
    level: "raid1",
    members: [m("", "missing"), m("sdc", "working")],
  },
  {
    title: "Parity on SSDs",
    level: "raid5",
    members: [
      m("sdb", "working", "ssd"),
      m("sdc", "working", "ssd"),
      m("sdd", "working", "ssd"),
    ],
  },
  {
    title: "Double parity, one new disk joining",
    level: "raid6",
    members: [
      m("sdb", "working"),
      m("sdc", "working"),
      m("sdd", "working"),
      m("sde", "working"),
      m("sdf", "joining"),
    ],
  },
  {
    title: "Mirror and stripe, kinds unknown",
    level: "raid10",
    members: [
      m("sdb", "working", "disk"),
      m("sdc", "working", "disk"),
      m("sdd", "working", "disk"),
      m("sde", "working", "disk"),
    ],
  },
  {
    title: "Stripe on NVMe",
    level: "raid0",
    members: [m("nvme1n1", "working", "nvme"), m("nvme2n1", "working", "nvme")],
  },
];

export function RaidPictures() {
  return (
    <Page>
      <PageHeader title="The array picture" />
      <PageSection heading="Large, on an array's page">
        <div className="lr-gallery">
          {CASES.map((c) => (
            <figure key={c.title} className="lr-figure">
              <ArrayPicture
                level={c.level}
                members={c.members}
                words={{ level: LEVEL_WORD[c.level], roles: ROLE_WORDS }}
              />
              <figcaption>{c.title}</figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
      <PageSection heading="Small, in the list">
        <div className="lr-gallery-row">
          {CASES.map((c) => (
            <figure key={c.title} className="lr-figure">
              <ArrayPicture level={c.level} members={c.members} size="small" />
              <figcaption>{c.title}</figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
      <PageSection heading="Level glyphs, on the choice cards">
        <div className="lr-gallery-row">
          {(
            [
              ["raid1", 2],
              ["raid5", 3],
              ["raid6", 4],
              ["raid10", 4],
              ["raid0", 3],
              ["linear", 2],
            ] as const
          ).map(([level, disks]) => (
            <figure key={level} className="lr-figure">
              <LevelGlyph level={level} disks={disks} />
              <figcaption>{LEVEL_WORD[level]}</figcaption>
            </figure>
          ))}
        </div>
      </PageSection>
    </Page>
  );
}
