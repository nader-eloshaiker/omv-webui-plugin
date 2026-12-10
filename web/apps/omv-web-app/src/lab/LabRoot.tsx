// SPDX-License-Identifier: GPL-3.0-or-later
// The design lab at /ui/lab: the prototypes the owner reviews before a pattern moves into the library
// and the pages. Development only: main.tsx loads it behind import.meta.env.DEV, so a production
// build emits none of it (UI-11; tools/build-check looks for the lab controls' "lx-labbar" class).
// The query string selects what is shown; it never acts (UI-4):
// screen=nas-map the dashboard prototype, the NAS map (src/lab/dashboard/NasMapLab.tsx), also what
// /ui/lab opens with no screen; screen=add-folder, screen=add-person and screen=add-storage the form
// prototypes (src/lab/forms/FormsLab.tsx); screen=folders-table, screen=disks-table and
// screen=fs-table the table prototypes (src/lab/tables/TablesLab.tsx); screen=motion the motion reel (src/lab/reel/MotionLab.tsx);
// screen=guidance the guidance prototype (src/lab/guidance/GuidanceLab.tsx); screen=charts the
// chart candidates (src/lab/charts-lab/ChartsLab.tsx); screen=welcome the first visit's welcome
// candidates (src/lab/welcome/WelcomeLab.tsx); screen=raid-pictures, raid-list, raid-array, raid-create
// and raid-add the RAID prototypes (src/lab/raid/RaidLab.tsx); screen=zfs-pictures, zfs-list, zfs-pool,
// zfs-create, zfs-replace, zfs-fs and zfs-fs-add the ZFS prototypes (src/lab/zfs/ZfsLab.tsx); screen=shares-pictures and
// shares-folder the shared folder prototypes (src/lab/shares/SharesLab.tsx); screen=users-pictures,
// users-list, users-person, users-groups, users-group, add-group and users-home the users and groups
// prototypes (src/lab/users/UsersLab.tsx); screen=services-pictures, services-smb, services-nfs,
// services-rsyncd and services-ssh the service page prototypes (src/lab/services/ServicesLab.tsx);
// screen=jobs-pictures, jobs-list, jobs-job and jobs-add the copy job prototypes (src/lab/jobs/JobsLab.tsx).
import ChartsLab from "./charts-lab/ChartsLab.tsx";
import { CHARTS_SCREENS } from "./charts-lab/states.ts";
import NasMapLab from "./dashboard/NasMapLab.tsx";
import FormsLab from "./forms/FormsLab.tsx";
import { FORM_SCREENS } from "./forms/states.ts";
import GuidanceLab from "./guidance/GuidanceLab.tsx";
import { GUIDANCE_SCREENS } from "./guidance/states.ts";
import JobsLab from "./jobs/JobsLab.tsx";
import { JOBS_SCREENS } from "./jobs/states.ts";
import "./lab.css";
import RaidLab from "./raid/RaidLab.tsx";
import { RAID_SCREENS } from "./raid/states.ts";
import MotionLab from "./reel/MotionLab.tsx";
import { REEL_SCREENS } from "./reel/states.ts";
import ServicesLab from "./services/ServicesLab.tsx";
import { SERVICES_SCREENS } from "./services/states.ts";
import SharesLab from "./shares/SharesLab.tsx";
import { SHARES_SCREENS } from "./shares/states.ts";
import { TABLE_SCREENS } from "./tables/states.ts";
import TablesLab from "./tables/TablesLab.tsx";
import { USERS_SCREENS } from "./users/states.ts";
import UsersLab from "./users/UsersLab.tsx";
import { WELCOME_SCREENS } from "./welcome/states.ts";
import WelcomeLab from "./welcome/WelcomeLab.tsx";
import { ZFS_SCREENS } from "./zfs/states.ts";
import ZfsLab from "./zfs/ZfsLab.tsx";

/**
 * The dashboard, form, table, motion, guidance, chart and welcome prototypes (rethink spec 8), each
 * in the system's own look with its own controls. Any other screen, or none, opens the dashboard prototype.
 */
export default function LabRoot() {
  const screen = new URLSearchParams(window.location.search).get("screen");
  if (TABLE_SCREENS.some((s) => s === screen)) {
    return <TablesLab />;
  }
  if (REEL_SCREENS.some((s) => s === screen)) {
    return <MotionLab />;
  }
  if (GUIDANCE_SCREENS.some((s) => s === screen)) {
    return <GuidanceLab />;
  }
  if (CHARTS_SCREENS.some((s) => s === screen)) {
    return <ChartsLab />;
  }
  if (WELCOME_SCREENS.some((s) => s === screen)) {
    return <WelcomeLab />;
  }
  if (SHARES_SCREENS.some((s) => s === screen)) {
    return <SharesLab />;
  }
  if (SERVICES_SCREENS.some((s) => s === screen)) {
    return <ServicesLab />;
  }
  if (JOBS_SCREENS.some((s) => s === screen)) {
    return <JobsLab />;
  }
  if (USERS_SCREENS.some((s) => s === screen)) {
    return <UsersLab />;
  }
  if (ZFS_SCREENS.some((s) => s === screen)) {
    return <ZfsLab />;
  }
  if (RAID_SCREENS.some((s) => s === screen)) {
    return <RaidLab />;
  }
  if (FORM_SCREENS.some((s) => s === screen)) {
    return <FormsLab />;
  }
  return <NasMapLab />;
}
