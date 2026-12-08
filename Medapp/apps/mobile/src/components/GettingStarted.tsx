import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import type { OverviewDto } from "@familyhealth/shared";
import { useMember } from "../api/hooks";
import { storage } from "../storage";
import { useTheme } from "../theme/useTheme";
import { space, tiles } from "../theme/tokens";
import { missingEmergencyInfo } from "../lib/emergency";
import { Icon, type IconName } from "./Icon";
import { T, Row, IconTile, SectionHead, Button } from "../ui";

const KEY = "familyhealth.gettingStartedHidden";

/**
 * A short checklist for a family that has added someone but not much else: the medicine,
 * the emergency details, a parent's phone. It steps aside once the first two are done, or
 * when hidden.
 */
export function GettingStarted({ data }: { data: OverviewDto }) {
  const { t } = useTheme();
  const first = data.members[0];
  const { member } = useMember(first?.id);
  const [hidden, setHidden] = useState(true); // until storage answers, so it doesn't flash
  useEffect(() => {
    storage.getItem(KEY).then((v) => setHidden(v === "1")).catch(() => setHidden(false));
  }, []);

  if (!first || hidden) return null;
  const hasMedicine = data.stock.length > 0 || data.doses.length > 0;
  const hasEmergency = !!member && missingEmergencyInfo(member.medical).length === 0;
  if (hasMedicine && hasEmergency) return null;
  const name = first.name.split(" ")[0];

  const steps: { done: boolean; icon: IconName; color: string; title: string; text: string; go: () => void }[] = [
    { done: true, icon: "userPlus", color: tiles.teal, title: "Add your family", text: `${name} is on the calendar.`, go: () => router.push("/family") },
    {
      done: hasMedicine,
      icon: "pill",
      color: tiles.blue,
      title: `Add ${name}'s medicine`,
      text: "Each dose then shows up here, morning to night.",
      go: () => router.push({ pathname: "/medication", params: { memberId: first.id } }),
    },
    {
      done: hasEmergency,
      icon: "urgent",
      color: tiles.red,
      title: "Fill in the emergency card",
      text: "Blood group, allergies and who to call.",
      go: () => router.push({ pathname: "/medical", params: { memberId: first.id } }),
    },
    {
      done: false,
      icon: "eye",
      color: tiles.violet,
      title: "Set up a parent's phone",
      text: "Member Mode: large type, one big button per dose.",
      go: () => router.push("/settings"),
    },
  ];

  return (
    <View>
      <SectionHead title="Getting started" meta={`${steps.filter((s) => s.done).length} of ${steps.length}`} />
      {steps.map((s) => (
        <Row
          key={s.title}
          onPress={s.go}
          leading={s.done ? <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: t.greenTint, alignItems: "center", justifyContent: "center" }}><Icon name="check" size={20} color={t.green} strokeWidth={2.6} /></View> : <IconTile icon={s.icon} color={s.color} />}
          title={s.title}
          subtitle={s.text}
          accessibilityLabel={`${s.title}${s.done ? ", done" : ""}. ${s.text}`}
        />
      ))}
      <Button
        label="Hide this"
        variant="quiet"
        full={false}
        onPress={() => {
          setHidden(true);
          storage.setItem(KEY, "1").catch(() => {});
        }}
      />
      <T v="small" muted>You can find all of these later on each person's page.</T>
    </View>
  );
}
