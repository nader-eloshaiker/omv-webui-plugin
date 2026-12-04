// SPDX-License-Identifier: GPL-3.0-or-later
// Add storage opened with "Several disks, combined" chosen (redesign-add-storage 1.2; phase 5
// file-systems design 7). No parameter: no disk is chosen from the address, and opening it only reads
// (R9). Its own chunk.
import { createFileRoute } from "@tanstack/react-router";
import { CombineDisksRoutePage } from "../../../../components/pages/AddStoragePage.tsx";

export const Route = createFileRoute(
  "/_signedIn/storage/filesystems/add-multi",
)({
  component: CombineDisksRoutePage,
});
