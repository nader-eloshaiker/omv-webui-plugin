// SPDX-License-Identifier: GPL-3.0-or-later
// The access picture's words in English (docs/design/redesign-users.md 1.1). The page will take the
// same words from its locale. Development only (UI-11).
import type { AccessPictureWords } from "@omv-webui/react-ui-components";

export const ACCESS_WORDS: AccessPictureWords = {
  own: ["Their own", "access"],
  ownShort: ["Own"],
  levels: {
    rw: "read and change",
    ro: "read only",
    blocked: "blocked",
    none: "taken away",
  },
  guests: ["and anyone on", "your network"],
  nothingMore: "nothing more",
  opensNothing: "opens nothing yet",
  nothingYet: "Nothing yet",
  more: (count) => `and ${String(count)} more`,
  admin: "Administrator",
  ssh: "SSH",
};
