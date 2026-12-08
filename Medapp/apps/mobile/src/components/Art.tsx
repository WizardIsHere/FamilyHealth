import type { StyleProp, ImageStyle } from "react-native";
import { Image } from "expo-image";

// 3D objects from Microsoft Fluent Emoji (MIT, see assets/fluent/LICENSE). Illustrations
// for content (time of day, medicine form, empty and done states), never UI controls.
const ART = {
  alarm_clock: require("../../assets/fluent/objects/alarm_clock.png"),
  bell: require("../../assets/fluent/objects/bell.png"),
  check_mark_button: require("../../assets/fluent/objects/check_mark_button.png"),
  crescent_moon: require("../../assets/fluent/objects/crescent_moon.png"),
  droplet: require("../../assets/fluent/objects/droplet.png"),
  drop_of_blood: require("../../assets/fluent/objects/drop_of_blood.png"),
  house: require("../../assets/fluent/objects/house.png"),
  lungs: require("../../assets/fluent/objects/lungs.png"),
  microscope: require("../../assets/fluent/objects/microscope.png"),
  party_popper: require("../../assets/fluent/objects/party_popper.png"),
  pill: require("../../assets/fluent/objects/pill.png"),
  red_heart: require("../../assets/fluent/objects/red_heart.png"),
  shield: require("../../assets/fluent/objects/shield.png"),
  spoon: require("../../assets/fluent/objects/spoon.png"),
  stethoscope: require("../../assets/fluent/objects/stethoscope.png"),
  sun: require("../../assets/fluent/objects/sun.png"),
  sunrise: require("../../assets/fluent/objects/sunrise.png"),
  sunset: require("../../assets/fluent/objects/sunset.png"),
  syringe: require("../../assets/fluent/objects/syringe.png"),
  tear_off_calendar: require("../../assets/fluent/objects/tear-off_calendar.png"),
  test_tube: require("../../assets/fluent/objects/test_tube.png"),
} as const;

export type ArtName = keyof typeof ART;

export function Art({ name, size = 32, style }: { name: ArtName; size?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={ART[name]} style={[{ width: size, height: size }, style]} contentFit="contain" transition={0} accessible={false} aria-hidden alt="" />;
}

/** The picture for a medicine's form. */
export function formArt(form?: string | null): ArtName {
  switch ((form ?? "").toLowerCase()) {
    case "syrup":
      return "spoon";
    case "drops":
      return "droplet";
    case "inhaler":
      return "lungs";
    case "injection":
      return "syringe";
    default:
      return "pill";
  }
}
