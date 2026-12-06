// SPDX-License-Identifier: GPL-3.0-or-later
// The words of "Add a group" (redesign-users 7): the primary's label ("Add family", "Add group" before
// a name), and the rail's summary in its order: the group it adds, who is in it, what everyone in it
// can open, and when it takes effect, always last. Every name from the NAS is set in its own isolated
// slot (Slotted), so nothing of it is read as markup or reorders the sentence (UI-2).
import type { Consequence } from "@omv-webui/react-ui-components";
import { FolderOpen, Info, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Slotted } from "../components/atoms/Slotted.tsx";
import { inertBidi } from "../format/isolate.ts";

interface Part {
  text: string;
  node?: ReactNode;
}

const ICON_16 = "size-4";

const listOf = (items: readonly string[]): string =>
  new Intl.ListFormat(undefined, { type: "conjunction" }).format(items);

/** Past this many people the summary counts them. */
const NAMED = 4;

export interface AddGroupSummary {
  name: string;
  /** Who is in it, in natural order. */
  members: readonly string[];
  /** What it opens, in natural order of the folders' names. */
  opens: readonly { name: string; level: "rw" | "ro" }[];
}

export function useAddGroupWords() {
  const { t } = useTranslation();

  const sentence = <K extends string>(
    build: (values: Record<K, string>) => string,
    parts: Record<K, Part>,
  ): { words: string; content: ReactNode } => {
    const entries = Object.entries(parts) as [K, Part][];
    const plain = Object.fromEntries(
      entries.map(([k, v]) => [k, v.text]),
    ) as Record<K, string>;
    const nodes = Object.fromEntries(
      entries.map(([k, v]) => [k, v.node ?? v.text]),
    ) as Record<K, ReactNode>;
    return {
      words: build(plain),
      content: <Slotted sentence={build} values={nodes} />,
    };
  };
  const bold = (text: string): Part => ({
    text,
    node: <strong>{text}</strong>,
  });

  const primaryLabel = (name: string): string =>
    name.trim() === ""
      ? t("addGroup.confirm")
      : t("addGroup.add", { group: inertBidi(name) });

  const consequences = (s: AddGroupSummary): Consequence[] => {
    const out: Consequence[] = [];
    out.push({
      id: "made",
      icon: <Info aria-hidden="true" className={ICON_16} />,
      ...(s.name.trim() === ""
        ? { words: t("addGroup.sum.addsNoName") }
        : sentence((v) => t("addGroup.sum.adds", v), {
            group: bold(inertBidi(s.name)),
          })),
    });
    const count = s.members.length;
    out.push({
      id: "who",
      icon: <Users aria-hidden="true" className={ICON_16} />,
      ...(count === 0
        ? { words: t("addGroup.sum.nobody") }
        : sentence((v) => t("addGroup.sum.in", { ...v, count }), {
            who: bold(
              count > NAMED
                ? t("addShare.sum.people", { count })
                : listOf(s.members.map(inertBidi)),
            ),
          })),
    });
    out.push({
      id: "opens",
      icon: <FolderOpen aria-hidden="true" className={ICON_16} />,
      ...(s.opens.length === 0
        ? { words: t("addGroup.sum.opensNothing") }
        : sentence((v) => t("addGroup.sum.opens", v), {
            list: bold(
              listOf(
                s.opens.map((o) =>
                  t("addGroup.sum.level", {
                    folder: inertBidi(o.name),
                    level: t(`group.page.picture.${o.level}`),
                  }),
                ),
              ),
            ),
          })),
    });
    out.push({
      id: "effect",
      ...sentence((v) => t("addShare.sum.when", v), {
        button: bold(primaryLabel(s.name)),
      }),
    });
    return out;
  };

  return { primaryLabel, consequences };
}
