// SPDX-License-Identifier: GPL-3.0-or-later
// The service pages' shared words (docs/design/redesign-services.md 2.4): a list of names as one
// phrase, "Photos, Music and Films", or "A, B, C, D, E and 2 more". Each name is isolated, so a
// name written right to left cannot reorder the sentence round it.
import { useTranslation } from "react-i18next";
import { isolateName } from "../format/isolate.ts";
import { listParts, NAMED } from "../services/servicePage.ts";

export function useServiceWords() {
  const { t } = useTranslation();
  /** Names as one phrase; `isolate` false for words that are not names (they are joined as given). */
  const list = (
    names: readonly string[],
    { most = NAMED, isolate = true }: { most?: number; isolate?: boolean } = {},
  ): string => {
    const shown = isolate ? names.map(isolateName) : [...names];
    const parts = listParts(shown, most);
    const last =
      parts.more > 0
        ? t("services.list.more", { count: parts.more })
        : parts.last;
    if (last === null) {
      return "";
    }
    return parts.head.length === 0
      ? last
      : t("services.list.and", { list: parts.head.join(", "), last });
  };
  return { list };
}
