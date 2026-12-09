// SPDX-License-Identifier: GPL-3.0-or-later
// The access picture's words (redesign-users 1.1), from the app's locale: the library has no words
// of its own. Shared by a person's page and "Add a person".
import type { AccessPictureWords } from "@atrium-ui/react-ui-components";
import { useTranslation } from "react-i18next";

export function useAccessPictureWords(): AccessPictureWords {
  const { t } = useTranslation();
  return {
    own: [t("accessPicture.own1"), t("accessPicture.own2")],
    ownShort: [t("accessPicture.ownShort")],
    levels: {
      rw: t("accessPicture.rw"),
      ro: t("accessPicture.ro"),
      blocked: t("accessPicture.blocked"),
      none: t("accessPicture.none"),
    },
    guests: [t("accessPicture.guests1"), t("accessPicture.guests2")],
    nothingMore: t("accessPicture.nothingMore"),
    opensNothing: t("accessPicture.opensNothing"),
    nothingYet: t("accessPicture.nothingYet"),
    more: (count) => t("accessPicture.more", { count }),
    admin: t("accessPicture.admin"),
    ssh: t("accessPicture.ssh"),
  };
}
