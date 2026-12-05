// SPDX-License-Identifier: GPL-3.0-or-later
// The ZFS prototypes (docs/design/redesign-zfs.md) in the lab: development only (UI-11). They render
// in the system's own look (react-ui-components on css-ui-style) inside a static copy of the shell, so
// a screenshot shows the real thing. The query string selects what is shown and never acts (UI-4):
// screen=zfs-pictures|zfs-list|zfs-pool|zfs-create|zfs-replace|zfs-fs|zfs-fs-add, state=<one of the screen's states>,
// theme=dark|light, density=comfortable|compact, motion=full|reduced, chrome=0 hides the controls.
import {
  NoticeBanner,
  Shell,
  SideNav,
  SideNavGroup,
  SideNavItem,
  SideNavList,
  TopBar,
  TopBarBrand,
  UiProvider,
} from "@omv-webui/react-ui-components";
import {
  Activity,
  HardDrive,
  LayoutGrid,
  Network,
  Settings,
  Share2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FormIcon } from "../forms/FormIcon.tsx";
import "../forms/forms.css";
import { Toggle } from "../forms/FormsLab.tsx";
import {
  ZFS_SCREEN_WORD,
  ZFS_SCREENS,
  ZFS_STATES,
  type ZfsScreen,
} from "./states.ts";
import { ZfsCreateLab } from "./ZfsCreateLab.tsx";
import { ZfsFsAddLab } from "./ZfsFsAddLab.tsx";
import { ZfsFsLab } from "./ZfsFsLab.tsx";
import { ZfsListLab } from "./ZfsListLab.tsx";
import { ZfsPictures } from "./ZfsPictures.tsx";
import { ZfsPoolLab } from "./ZfsPoolLab.tsx";
import { ZfsReplaceLab } from "./ZfsReplaceLab.tsx";

function pick<T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.find((a) => a === value) ?? fallback;
}

interface View {
  screen: ZfsScreen;
  state: string;
  theme: "dark" | "light";
  density: "comfortable" | "compact";
  motion: "full" | "reduced";
}

function readView(): View & { chrome: boolean } {
  const q = new URLSearchParams(window.location.search);
  const screen = pick(q.get("screen"), ZFS_SCREENS, "zfs-pictures");
  const states = ZFS_STATES[screen].map((s) => s.id);
  return {
    screen,
    state: pick(q.get("state"), states, states[0] ?? ""),
    theme: pick(q.get("theme"), ["dark", "light"] as const, "dark"),
    density: pick(
      q.get("density"),
      ["comfortable", "compact"] as const,
      "comfortable",
    ),
    motion: pick(q.get("motion"), ["full", "reduced"] as const, "full"),
    chrome: q.get("chrome") !== "0",
  };
}

export default function ZfsLab() {
  const initial = useMemo(readView, []);
  const [view, setView] = useState<View>(initial);
  const [chrome, setChrome] = useState(initial.chrome);
  const [note, setNote] = useState<{ id: number; text: string } | null>(null);

  // The query string mirrors the view, so it can be reopened or screenshotted. It never acts.
  useEffect(() => {
    const q = new URLSearchParams({
      screen: view.screen,
      state: view.state,
      theme: view.theme,
      density: view.density,
      motion: view.motion,
    });
    if (!chrome) {
      q.set("chrome", "0");
    }
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${q.toString()}`,
    );
  }, [view, chrome]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", view.theme === "dark");
    root.classList.toggle("light", view.theme === "light");
    if (view.density === "compact") {
      root.dataset.density = "compact";
    } else {
      delete root.dataset.density;
    }
    root.dataset.motion = view.motion;
    document.title = `Lab: ZFS, ${ZFS_SCREEN_WORD[view.screen]}`;
  }, [view.theme, view.density, view.motion, view.screen]);

  useEffect(() => {
    if (!note) {
      return;
    }
    const timer = window.setTimeout(() => {
      setNote(null);
    }, 3600);
    return () => {
      window.clearTimeout(timer);
    };
  }, [note]);

  const onNote = (text: string) => {
    setNote({ id: Date.now(), text: `${text} (Not part of this prototype.)` });
  };
  const update = (patch: Partial<View>) => {
    setView((v) => ({ ...v, ...patch }));
  };
  const key = `${view.screen}:${view.state}`;

  return (
    <UiProvider>
      <div className="omv-lab-forms" data-motion={view.motion}>
        <Shell
          mainId="lab-main"
          topBar={
            <TopBar
              brand={
                <TopBarBrand productName="openmediavault" hostName="nas" />
              }
            />
          }
          notices={
            <NoticeBanner label="Connection notice">
              This connection is not encrypted. Passwords and settings you send
              can be read by others on the network.
            </NoticeBanner>
          }
          sidebar={
            <SideNav aria-label="Main">
              <SideNavList>
                <SideNavItem icon={<LayoutGrid />}>Dashboard</SideNavItem>
              </SideNavList>
              <SideNavGroup label="System" icon={<Settings />}>
                <SideNavItem>Web interface</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Network" icon={<Network />}>
                <SideNavItem>Interfaces</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Storage" icon={<HardDrive />} current>
                <SideNavItem>Disks</SideNavItem>
                <SideNavItem>Disk health (S.M.A.R.T.)</SideNavItem>
                <SideNavItem>RAID</SideNavItem>
                <SideNavItem current>ZFS</SideNavItem>
                <SideNavItem>File systems</SideNavItem>
                <SideNavItem>Shared folders</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Services" icon={<Share2 />}>
                <SideNavItem>Windows and Mac (SMB)</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Users" icon={<Users />}>
                <SideNavItem>People</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Diagnostics" icon={<Activity />}>
                <SideNavItem>System logs</SideNavItem>
              </SideNavGroup>
            </SideNav>
          }
        >
          {view.screen === "zfs-list" ? (
            <ZfsListLab key={key} state={view.state} onNote={onNote} />
          ) : view.screen === "zfs-pool" ? (
            <ZfsPoolLab key={key} state={view.state} onNote={onNote} />
          ) : view.screen === "zfs-create" ? (
            <ZfsCreateLab key={key} state={view.state} onNote={onNote} />
          ) : view.screen === "zfs-replace" ? (
            <ZfsReplaceLab key={key} state={view.state} onNote={onNote} />
          ) : view.screen === "zfs-fs" ? (
            <ZfsFsLab key={key} state={view.state} onNote={onNote} />
          ) : view.screen === "zfs-fs-add" ? (
            <ZfsFsAddLab key={key} state={view.state} onNote={onNote} />
          ) : (
            <ZfsPictures key={key} />
          )}
        </Shell>
        <p className="lf-note" role="status">
          {note ? <span key={note.id}>{note.text}</span> : null}
        </p>
        {chrome ? (
          <aside
            className="lx-labbar lf-labbar"
            aria-label="Design lab controls"
          >
            <span className="lx-labbar-tag">Lab</span>
            <div className="lx-labbar-group" role="group" aria-label="Screen">
              {ZFS_SCREENS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={view.screen === s}
                  onClick={() => {
                    update({ screen: s, state: ZFS_STATES[s][0]?.id ?? "" });
                  }}
                >
                  {ZFS_SCREEN_WORD[s]}
                </button>
              ))}
            </div>
            <label className="lf-labbar-select">
              <span className="sr-only">State</span>
              <select
                value={view.state}
                onChange={(event) => {
                  update({ state: event.target.value });
                }}
              >
                {ZFS_STATES[view.screen].map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <Toggle
              label="Animations"
              value={view.motion}
              options={[
                ["full", "Full"],
                ["reduced", "Reduced"],
              ]}
              onChange={(motion) => {
                update({ motion });
              }}
            />
            <Toggle
              label="Theme"
              value={view.theme}
              options={[
                ["dark", "Dark"],
                ["light", "Light"],
              ]}
              onChange={(theme) => {
                update({ theme });
              }}
            />
            <Toggle
              label="Density"
              value={view.density}
              options={[
                ["comfortable", "Comfy"],
                ["compact", "Compact"],
              ]}
              onChange={(density) => {
                update({ density });
              }}
            />
            <button
              type="button"
              className="lx-labbar-solo"
              aria-label="Hide the lab controls"
              onClick={() => {
                setChrome(false);
              }}
            >
              <FormIcon name="close" />
            </button>
          </aside>
        ) : null}
      </div>
    </UiProvider>
  );
}
