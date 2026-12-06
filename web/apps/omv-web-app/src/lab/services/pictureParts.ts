// SPDX-License-Identifier: GPL-3.0-or-later
// The reach picture's parts (PlateNode, PictureLine, Chip, Avatar, PictureWords) and its geometry,
// for the door picture prototype. They are internal to the library, where each picture is the public
// surface; the lab reaches them by path until `DoorPicture` moves into the library beside the reach,
// access, group and home folder pictures (redesign-services 12). Development only (UI-11): nothing
// outside src/lab imports from here.
export {
  fit,
  through,
  type Point,
} from "../../../../../packages/react-ui-components/src/components/picture-parts/picture-geometry.ts";
export {
  Avatar,
  Chip,
  PictureLine,
  PictureWords,
  PlateNode,
} from "../../../../../packages/react-ui-components/src/components/picture-parts/picture-parts.tsx";
