// SPDX-License-Identifier: GPL-3.0-or-later
// What each sharing and sign-in service does, drawn beside its page's title (owner, 2026-12-07): the
// computers that use it, what passes, and the NAS. It takes the place of the page's sentence, which
// stays behind the title's (i).
import { FlowPicture, Icon } from "@atrium-ui/react-ui-components";
import { Laptop, Monitor, SquareTerminal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSystemInformation } from "../../hooks/useSystemInformation.ts";

export type PictureService = "ssh" | "smb" | "nfs" | "rsync";

/**
 * How a service page's picture stands (redesign-services 1.1): running, the cable carries; off, not
 * running, turned on and not applied yet, blocked by the firewall (SSH) or with no way in (SSH with
 * both ways of signing in off), the cable lies still and says which in one word.
 */
export type PictureState =
  "running" | "off" | "notRunning" | "pending" | "blocked" | "noWay";

const STILL_WORD = {
  off: "picture.off",
  notRunning: "picture.notRunning",
  pending: "picture.pending",
  blocked: "picture.blocked",
  noWay: "picture.noWay",
} as const;

/**
 * `live`: whether the service is on and running. On, packets travel along the cable between the
 * computer and the NAS and the port lights flicker for as long as the page shows it on; off, all
 * stands still. Left out (rsync, whose copies run now and then), one packet travels once as the page
 * opens. The packets are documents for the file services and prompts for SSH. `state`, where a page
 * gives it, says the same with the still state's own word, and wins over `live`.
 */
export function ServicePicture({
  service,
  live: liveGiven,
  state,
}: {
  service: PictureService;
  live?: boolean;
  state?: PictureState;
}) {
  const { t } = useTranslation();
  const live = state === undefined ? liveGiven : state === "running";
  const still =
    state === undefined || state === "running"
      ? t("picture.off")
      : t(STILL_WORD[state]);
  const info = useSystemInformation();
  const nas = info.data?.hostname ?? t("picture.nas");
  const nasStep = {
    id: "nas",
    icon: <Icon name="nas" size={24} />,
    name: nas,
    current: true,
  };
  const from = {
    ssh: { icon: <Laptop />, name: t("picture.ssh.from") },
    smb: { icon: <Monitor />, name: t("picture.smb.from") },
    nfs: { icon: <SquareTerminal />, name: t("picture.nfs.from") },
    rsync: {
      icon: <Icon name="nas" size={24} />,
      name: t("picture.rsync.from"),
    },
  }[service];
  return (
    <FlowPicture
      className="max-w-sm"
      label={t(`picture.${service}.label`, { nas })}
      steps={[{ id: "from", ...from }, nasStep]}
      joins={[live === false ? still : t(`picture.${service}.join`)]}
      both={service === "rsync" || service === "smb" || service === "nfs"}
      carries={service === "ssh" ? "commands" : "files"}
      live={live}
    />
  );
}
