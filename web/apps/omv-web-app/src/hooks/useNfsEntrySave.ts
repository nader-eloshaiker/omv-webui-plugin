// SPDX-License-Identifier: GPL-3.0-or-later
// Turning NFS on for the NAS as the last write of a shared folder's save (phase 5 services design 2.3,
// 0.11; redesign-shares 3.7): NFS.setSettings with `enable` true, from the settings read just before,
// refused without a version chosen. The NFS page turns NFS on and off with its own save
// (components/pages/NfsPage.tsx). Nothing here retries by itself (UI-14).
import { hasVersions, settingsRequest } from "../services/nfsModel.ts";
import { recordNfsSwitch } from "../services/nfsSession.ts";
import type { NfsApi } from "./useNfsApi.ts";

/** After a save, the lists read again so the page shows what is stored now. */
const reread = (api: NfsApi) =>
  Promise.all([api.shares(), api.settings()]).catch(() => undefined);

/**
 * NFS.setSettings with `enable` true, from the settings read just before: the last write of a folder
 * page's save that lets a computer in while NFS is off. Refused without a version chosen.
 */
export async function turnNfsOn(
  api: NfsApi,
): Promise<
  { ok: true } | { ok: false; error: unknown } | { ok: false; noVersions: true }
> {
  try {
    const now = await api.settings();
    if (now.enable) {
      return { ok: true };
    }
    if (!hasVersions(now)) {
      return { ok: false, noVersions: true };
    }
    await api.setSettings(settingsRequest(now, true));
    recordNfsSwitch();
    await reread(api);
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}
