// SPDX-License-Identifier: GPL-3.0-or-later
// The RAID prototypes' shared words for the array picture. Development only (UI-11).
import type { ArrayPictureWords } from "../../components/molecules/ArrayPicture.tsx";
import type { KnownLevel } from "../../raid/raidModel.ts";

export const ROLE_WORDS: ArrayPictureWords["roles"] = {
  working: "Working",
  rebuilding: "Rebuilding",
  spare: "Spare",
  failed: "Failed",
  missing: "Missing",
  joining: "New",
};

export const LEVEL_WORD: Record<KnownLevel, string> = {
  raid1: "Mirror",
  raid5: "Parity",
  raid6: "Double parity",
  raid10: "Mirror and stripe",
  raid0: "Stripe",
  raid4: "Parity (RAID4)",
  linear: "Joined",
};
