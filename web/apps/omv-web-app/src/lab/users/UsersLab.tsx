// SPDX-License-Identifier: GPL-3.0-or-later
// The users and groups prototypes (docs/design/redesign-users.md) in the lab: development only (UI-11). They render
// in the system's own look (react-ui-components on css-ui-style) inside a static copy of the shell, so
// a screenshot shows the real thing. The query string selects what is shown and never acts (UI-4):
// screen=users-pictures|users-list|users-person|users-groups|users-group|add-group|users-home, state=<one of the screen's states>,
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
import "../shares/shares.css";
import { AddGroupLab } from "./AddGroupLab.tsx";
import { GroupLab } from "./GroupLab.tsx";
import { GroupPictures } from "./GroupPictures.tsx";
import "./groups.css";
import { GroupsListLab } from "./GroupsListLab.tsx";
import { HomeLab } from "./HomeLab.tsx";
import "./people.css";
import { PeoplePictures } from "./PeoplePictures.tsx";
import { PersonLab } from "./PersonLab.tsx";
import {
  USERS_SCREEN_WORD,
  USERS_SCREENS,
  USERS_STATES,
  type UsersScreen,
} from "./states.ts";
import { UsersListLab } from "./UsersListLab.tsx";

function pick<T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.find((a) => a === value) ?? fallback;
}

interface View {
  screen: UsersScreen;
  state: string;
  theme: "dark" | "light";
  density: "comfortable" | "compact";
  motion: "full" | "reduced";
}

function readView(): View & { chrome: boolean } {
  const q = new URLSearchParams(window.location.search);
  const screen = pick(q.get("screen"), USERS_SCREENS, "users-pictures");
  const states = USERS_STATES[screen].map((s) => s.id);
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

export default function UsersLab() {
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
    document.title = `Lab: Users, ${USERS_SCREEN_WORD[view.screen]}`;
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
              <SideNavGroup label="Storage" icon={<HardDrive />}>
                <SideNavItem>Shared folders</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Services" icon={<Share2 />}>
                <SideNavItem>Windows and Mac (SMB)</SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Users" icon={<Users />} current>
                <SideNavItem current={view.screen === "users-home"}>
                  Settings
                </SideNavItem>
                <SideNavItem
                  current={
                    view.screen === "users-list" ||
                    view.screen === "users-person" ||
                    view.screen === "users-pictures"
                  }
                >
                  Users
                </SideNavItem>
                <SideNavItem
                  current={
                    view.screen === "users-groups" ||
                    view.screen === "users-group" ||
                    view.screen === "add-group"
                  }
                >
                  Groups
                </SideNavItem>
              </SideNavGroup>
              <SideNavGroup label="Diagnostics" icon={<Activity />}>
                <SideNavItem>System logs</SideNavItem>
              </SideNavGroup>
            </SideNav>
          }
        >
          <Screen view={view} screenKey={key} onNote={onNote} />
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
              {USERS_SCREENS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={view.screen === s}
                  onClick={() => {
                    update({ screen: s, state: USERS_STATES[s][0]?.id ?? "" });
                  }}
                >
                  {USERS_SCREEN_WORD[s]}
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
                {USERS_STATES[view.screen].map((s) => (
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

function Screen({
  view,
  screenKey,
  onNote,
}: {
  view: View;
  screenKey: string;
  onNote: (text: string) => void;
}) {
  const props = { key: screenKey, state: view.state, onNote };
  switch (view.screen) {
    case "users-list":
      return <UsersListLab {...props} />;
    case "users-person":
      return <PersonLab {...props} />;
    case "users-groups":
      return <GroupsListLab {...props} />;
    case "users-group":
      return <GroupLab {...props} />;
    case "add-group":
      return <AddGroupLab {...props} />;
    case "users-home":
      return <HomeLab {...props} />;
    case "users-pictures":
      return (
        <>
          <PeoplePictures key={`${screenKey}:people`} />
          <GroupPictures key={`${screenKey}:groups`} />
        </>
      );
  }
}
