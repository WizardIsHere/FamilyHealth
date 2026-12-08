import { View, Text } from "react-native";
import { Image } from "expo-image";
import type { MemberProfileDto } from "@familyhealth/shared";
import { useTheme } from "../theme/useTheme";
import { memberHues, type Hue } from "../theme/tokens";
import { avatarImage } from "../lib/avatars";
import { useMemberDirectory } from "../api/hooks";
import { Icon } from "./Icon";

type Who = Pick<MemberProfileDto, "id" | "name" | "sex" | "dob"> & { avatarStyle?: string | null };

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** A person's marker colour: their place in family order, so the people in one family never share one. */
export function useHue(memberId?: string): Hue {
  const { dark } = useTheme();
  const dir = useMemberDirectory();
  const set = memberHues[dark ? "dark" : "light"];
  if (!memberId) return set[0];
  const index = dir.get(memberId)?.index ?? hash(memberId);
  return set[index % set.length];
}

/**
 * The member's 3D portrait on a disc of their marker colour. Pass `member`, or just
 * `memberId` and the profile is read from the cached family list.
 */
export function MemberAvatar({
  member,
  memberId,
  size = 40,
  badge,
}: {
  member?: Who;
  memberId?: string;
  size?: number;
  badge?: "urgent" | "attention";
}) {
  const { t, font } = useTheme();
  const dir = useMemberDirectory();
  const m = member ?? (memberId ? dir.get(memberId)?.member : undefined);
  const hue = useHue(m?.id ?? memberId);
  const b = Math.max(16, Math.round(size * 0.36));

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: hue.tint, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {m ? (
          <Image source={avatarImage(m)} style={{ width: size * 0.82, height: size * 0.82, marginTop: size * 0.06 }} contentFit="contain" transition={0} alt="" />
        ) : (
          <Text style={{ color: hue.ink, fontFamily: font.cBold, fontSize: size * 0.4 }}>?</Text>
        )}
      </View>
      {badge ? (
        <View
          style={{
            position: "absolute",
            right: -2,
            bottom: -2,
            width: b,
            height: b,
            borderRadius: b / 2,
            backgroundColor: t.paper,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={badge} size={b - 4} color={badge === "urgent" ? t.red : t.saffron} />
        </View>
      ) : null}
    </View>
  );
}
