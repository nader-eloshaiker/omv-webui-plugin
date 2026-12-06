// SPDX-License-Identifier: GPL-3.0-or-later
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as React from "react";
import { Phone } from "../../fixtures/story-frames";
import { panelClass } from "../panel/panel-class";
import { Switch } from "../switch/switch";
import { HomesPicture } from "./homes-picture";

const PEOPLE = ["alex", "example-admin", "jo", "kim", "lee", "robin", "sam"];
const MORE = "and 4 more";

/** On the plate it stands on beside the page's answer, so the locks' ground is the plate's. */
function Plate({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={panelClass({
        ground: "plate",
        className: "w-full max-w-[31rem] px-4 pt-[18px] pb-3",
      })}
    >
      {children}
    </div>
  );
}

const meta = {
  title: "Drawings/Home folders picture",
  component: HomesPicture,
  args: {
    state: "on",
    folder: { name: "Homes", drive: "Data drive" },
    people: PEOPLE,
    more: MORE,
  },
  decorators: [
    (Story, { parameters }) =>
      parameters.phone ? (
        <Phone>
          <Plate>{Story()}</Plate>
        </Phone>
      ) : (
        <Plate>{Story()}</Plate>
      ),
  ],
} satisfies Meta<typeof HomesPicture>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On, in Homes: one private folder per person, each with its lock. */
export const On: Story = {};

/** Off, no folder chosen: the folder dashed, the home folders dashed and faded, the bracket a track. */
export const OffNoFolderChosen: Story = {
  args: {
    state: "off",
    folder: { name: "", placeholder: "A shared folder" },
    offWords: "Home folders are off",
  },
};

/** Off, Homes chosen: before Turn on, the folder is drawn, the home folders not yet. */
export const OffFolderChosen: Story = {
  args: {
    state: "off",
    offWords: "Home folders are off",
  },
};

/** Its drive is not mounted: the line cut at the folder in the critical stroke, all after it faded. */
export const NotMounted: Story = {
  args: {
    state: "broken",
    breakWords: ["Not", "mounted"],
  },
};

/** Two people: two home folders and no count. */
export const TwoPeople: Story = {
  args: { people: ["alex", "sam"] },
};

/** At a phone's width. */
export const AtPhoneWidth: Story = {
  parameters: { phone: true },
};

/** Long names are cut in the drawing; the page's words say them in full. Markup stays text. */
export const LongNamesAndMarkup: Story = {
  args: {
    folder: { name: "<b>Family home folders</b>", drive: "BTRFS on /dev/sdb1" },
    people: ["<i>robin</i>", "margaret-holiday", "sam"],
  },
};

function Motion() {
  const [on, setOn] = React.useState(false);
  return (
    <div className="flex w-full flex-col gap-4">
      <HomesPicture
        state={on ? "on" : "off"}
        folder={{ name: "Homes", drive: "Data drive" }}
        people={PEOPLE}
        more={MORE}
        offWords="Home folders are off"
      />
      <label className="flex items-center gap-2">
        <Switch checked={on} onCheckedChange={setOn} />
        Home folders
      </label>
    </div>
  );
}

/** The motion: turning home folders on draws the bracket along its length; off retracts it. */
export const MotionTurnedOn: Story = {
  render: () => <Motion />,
};
