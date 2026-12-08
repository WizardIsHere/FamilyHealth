import type { ReactNode } from "react";
import { Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { router, usePathname } from "expo-router";
import { DEMO } from "../config";
import { useFamilies } from "../api/hooks";
import { useSession } from "../stores/session";
import { color, font, space } from "../theme/tokens";

const PHONE_W = 390;
const WIDE = 1000;

type Step = { title: string; text: string; match: string; go: () => void };

/**
 * The public demo on a desktop browser: the app in a phone-sized frame, with a short tour
 * beside it so a visitor sees the best parts without hunting. Phones, narrow windows and
 * real (non-demo) builds get the app as is.
 */
export function DemoStage({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (!DEMO || Platform.OS !== "web" || width < WIDE) return <>{children}</>;
  return <Stage height={height}>{children}</Stage>;
}

function Stage({ children, height }: { children: ReactNode; height: number }) {
  const t = color.light;
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const setMemberMode = useSession((s) => s.setMemberMode);
  const families = useFamilies();
  const people = families.data?.flatMap((f) => f.members) ?? [];
  const id = (name: string) => people.find((m) => m.name === name)?.id;
  const appa = id("Appa");
  const amma = id("Amma");

  const to = (pathname: string, params?: Record<string, string>) => () => {
    setMemberMode(false);
    router.navigate({ pathname, params } as never);
  };
  const steps: Step[] = [
    { title: "The family's day", text: "Everyone's doses, what needs attention, doctor visits coming up.", match: "/today", go: to("/today") },
    ...(appa && amma
      ? [
          { title: "One person's page", text: "Doses by day, a month of how they went, appointments, readings.", match: "/member/", go: to("/member/[memberId]", { memberId: appa }) },
          { title: "Blood pressure", text: "Home readings on a chart, with the usual limits marked.", match: "/readings", go: to("/readings", { memberId: appa, kind: "BP" }) },
          { title: "Emergency card", text: "Allergies, blood group and who to call, with a QR code any camera reads.", match: "/emergency", go: to("/emergency", { memberId: amma }) },
          { title: "Summary for the doctor", text: "One printable page: medicines, doses, readings, lab values.", match: "/visit-summary", go: to("/visit-summary", { memberId: appa }) },
          {
            title: "Member Mode",
            text: "What a parent sees: large type, one big button, read aloud. Press and hold the bottom line to leave.",
            match: "/member-mode",
            go: () => {
              setMemberMode(true, appa);
              router.navigate({ pathname: "/member-mode", params: { memberId: appa } } as never);
            },
          },
        ]
      : []),
  ];
  const active = steps.findIndex((s) => pathname.startsWith(s.match));
  const frameH = Math.min(height - 48, 860);

  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(12), backgroundColor: "#EFEDE8", padding: space(6) }}>
      <View style={{ width: 360 }}>
        <Text style={{ fontFamily: font.cBold, fontSize: 14, letterSpacing: 3, textTransform: "uppercase", color: t.red }}>FamilyHealth demo</Text>
        <Text style={{ fontFamily: font.bold, fontSize: 30, lineHeight: 34, color: t.ink, marginTop: 6 }}>A family's medicine calendar</Text>
        <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: t.inkMuted, marginTop: 8 }}>
          {user ? "Tap a step, then use the app on the right like a phone. Sample data, reset every morning." : "Tap “Try the demo” on the phone to sign in to a sample family."}
        </Text>
        <ScrollView style={{ maxHeight: height - 260, marginTop: space(5) }} showsVerticalScrollIndicator={false}>
          {user
            ? steps.map((s, i) => (
                <Pressable
                  key={s.title}
                  onPress={s.go}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: "row", gap: 14, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: i === active ? "#FFFFFF" : "transparent", opacity: pressed ? 0.7 : 1 })}
                >
                  <Text style={{ fontFamily: font.cBold, fontSize: 24, width: 26, color: i === active ? t.blue : t.inkMuted }}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: font.semibold, fontSize: 17, color: i === active ? t.blue : t.ink }}>{s.title}</Text>
                    <Text style={{ fontFamily: font.regular, fontSize: 14.5, lineHeight: 20, color: t.inkMuted, marginTop: 2 }}>{s.text}</Text>
                  </View>
                </Pressable>
              ))
            : null}
        </ScrollView>
      </View>
      <View style={{ width: PHONE_W, height: frameH, borderRadius: 40, borderWidth: 8, borderColor: "#161616", overflow: "hidden", backgroundColor: "#FFFFFF" }}>{children}</View>
    </View>
  );
}
