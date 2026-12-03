// SPDX-License-Identifier: GPL-3.0-or-later
// The disk kinds kept in OMV's per-user store (disks/driveKindStore.ts): read once per session (it
// reads no disk), and written when a kind is learned from a disk read anyway. A write is the whole
// value, merged into the session's copy first, so two kinds learned at once both keep. A failed read
// stores nothing, since a write would then drop what the store holds; a failed write is let go, and
// the kind is learned again next time. Neither is retried or shown: the kinds only spare a read.
import {
  getWebGuiGetLocalStorageItemsQueryKey,
  useWebGuiGetLocalStorageItems,
  webGuiSetLocalStorageItem,
} from "@omv-webui/react-api-omv/generated";
import type { DrivePictureKind } from "@omv-webui/react-ui-components";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  DRIVE_KINDS_KEY,
  readStoredKinds,
  STORE_DEVICE_TYPE,
  withLearnedKinds,
} from "../disks/driveKindStore.ts";

const STORE = { devicetype: STORE_DEVICE_TYPE } as const;

const ONCE = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: false,
} as const;

export interface StoredDriveKinds {
  /** The stored kinds by key; empty until the store answers. */
  kinds: ReadonlyMap<string, DrivePictureKind>;
  /** Whether the store has answered or failed, so a read it would spare can be decided. */
  settled: boolean;
  /** Store the kinds learned, by key; nothing is written when none is new or the store failed. */
  learn: (learned: Iterable<readonly [string, DrivePictureKind]>) => void;
}

/** `enabled` false calls nothing (a normal user, or a page that shows no kinds). */
export function useStoredDriveKinds(enabled: boolean): StoredDriveKinds {
  const queryClient = useQueryClient();
  const query = useWebGuiGetLocalStorageItems(STORE, {
    query: { enabled, ...ONCE },
  });
  const learn = useCallback(
    (learned: Iterable<readonly [string, DrivePictureKind]>) => {
      const key = getWebGuiGetLocalStorageItemsQueryKey(STORE);
      const state = queryClient.getQueryState(key);
      if (state?.status !== "success") {
        return;
      }
      const items: unknown = queryClient.getQueryData(key);
      const value = withLearnedKinds(readStoredKinds(items), learned);
      if (value === null) {
        return;
      }
      // The session's copy first, so a second kind learned before the write returns merges with it.
      queryClient.setQueryData(key, {
        ...(items as Record<string, unknown>),
        [DRIVE_KINDS_KEY]: value,
      });
      webGuiSetLocalStorageItem({
        ...STORE,
        key: DRIVE_KINDS_KEY,
        value,
      }).catch(() => undefined);
    },
    [queryClient],
  );
  return {
    kinds: readStoredKinds(query.data),
    settled: !enabled || query.status !== "pending",
    learn,
  };
}
