import { useMemo, useState } from "react";
import { View, Text, RefreshControl, Pressable, ScrollView } from "react-native";
import { router } from "expo-router";
import { useQueries } from "@tanstack/react-query";
import type { LabReportDto, MemberProfileDto } from "@familyhealth/shared";
import { api } from "../../api/client";
import { useFamilies, keys } from "../../api/hooks";
import { useTheme } from "../../theme/useTheme";
import { space, minTouch, radius } from "../../theme/tokens";
import { Icon } from "../../components/Icon";
import { ReportRow } from "../../components/rows";
import { MemberAvatar } from "../../components/MemberAvatar";
import { Screen, PageTitle, T, Chip, Button, EmptyState, SkeletonRows, ErrorRetry, Sheet, Row } from "../../ui";

type Item = LabReportDto & { member: MemberProfileDto };

/** Filter chip for one person: their portrait and name. */
function PersonChip({ member, selected, onPress }: { member: MemberProfileDto; selected: boolean; onPress: () => void }) {
  const { t, font } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={member.name}
      style={({ pressed }) => ({
        minHeight: minTouch,
        paddingLeft: 4,
        paddingRight: space(4),
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: selected ? t.blue : t.rule,
        backgroundColor: selected ? t.blueTint : pressed ? t.paperSunk : t.paper,
        flexDirection: "row",
        alignItems: "center",
        gap: space(2),
      })}
    >
      <MemberAvatar member={member} size={34} />
      <Text style={{ color: selected ? t.blue : t.ink, fontFamily: font.semibold, fontSize: 15 }}>{member.name}</Text>
    </Pressable>
  );
}

export default function Reports() {
  const { t } = useTheme();
  const families = useFamilies();
  const members = useMemo(() => families.data?.flatMap((f) => f.members) ?? [], [families.data]);
  const [who, setWho] = useState<string | "all">("all");
  const [picker, setPicker] = useState(false);

  const queries = useQueries({
    queries: members.map((m) => ({
      queryKey: keys.reports(m.id),
      queryFn: () => api.get<LabReportDto[]>(`/members/${m.id}/reports`),
      refetchInterval: (q: { state: { data?: LabReportDto[] } }) =>
        q.state.data?.some((r) => r.status === "UPLOADED" || r.status === "PROCESSING") ? 3000 : (false as const),
    })),
  });

  const items: Item[] = useMemo(() => {
    const all = queries.flatMap((q, i) => (q.data ?? []).map((r) => ({ ...r, member: members[i] })));
    return all
      .filter((r) => who === "all" || r.member.id === who)
      .sort((a, b) => (b.reportDate ?? b.createdAt).localeCompare(a.reportDate ?? a.createdAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queries.map((q) => q.dataUpdatedAt).join(), members, who]);

  const loading = families.isPending || queries.some((q) => q.isPending);
  const failed = families.isError || queries.some((q) => q.isError);
  const upload = () => {
    if (who !== "all") return router.push({ pathname: "/upload-report", params: { memberId: who } });
    if (members.length === 1) return router.push({ pathname: "/upload-report", params: { memberId: members[0].id } });
    setPicker(true);
  };

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={queries.some((q) => q.isRefetching)} onRefresh={() => queries.forEach((q) => q.refetch())} tintColor={t.ink} />}
    >
      <PageTitle
        title="Reports"
        sub="Lab results, read in plain words"
        right={members.length ? (
          <Pressable onPress={upload} accessibilityRole="button" accessibilityLabel="Upload a report" hitSlop={8} style={({ pressed }) => ({ height: 40, paddingHorizontal: space(4), borderRadius: 20, backgroundColor: t.blue, flexDirection: "row", alignItems: "center", gap: 6, opacity: pressed ? 0.8 : 1 })}>
            <Icon name="plus" size={18} color={t.onBlue} strokeWidth={2.2} />
            <T v="strong" color={t.onBlue}>Upload</T>
          </Pressable>
        ) : undefined}
      />

      {members.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: space(3) }} contentContainerStyle={{ gap: space(2), paddingHorizontal: 20 }}>
          <Chip label="Everyone" selected={who === "all"} onPress={() => setWho("all")} />
          {members.map((m) => (
            <PersonChip key={m.id} member={m} selected={who === m.id} onPress={() => setWho(m.id)} />
          ))}
        </ScrollView>
      ) : null}

      {loading ? (
        <SkeletonRows rows={4} />
      ) : failed && items.length === 0 ? (
        <ErrorRetry onRetry={() => { families.refetch(); queries.forEach((q) => q.refetch()); }} />
      ) : members.length === 0 ? (
        <EmptyState art="house" title="Add someone first" text="Reports belong to a family member. Add a parent or child on the Family tab." action={<Button label="Open Family" variant="secondary" onPress={() => router.push("/family")} />} />
      ) : items.length === 0 ? (
        <EmptyState
          art="test_tube"
          title="No reports yet"
          text="Photograph a lab report and FamilyHealth reads the values, marks anything outside the normal range and explains it in plain words."
          action={<Button label="Upload a report" icon="camera" onPress={upload} />}
        />
      ) : (
        <View style={{ borderTopWidth: 1, borderColor: t.rule }}>
          {items.map((r) => (
            <ReportRow key={r.id} report={r} who={members.length > 1 ? r.member.name : undefined} memberId={members.length > 1 ? r.member.id : undefined} />
          ))}
        </View>
      )}

      <Sheet visible={picker} onClose={() => setPicker(false)} title="Whose report?">
        {members.map((m) => (
          <Row
            key={m.id}
            leading={<MemberAvatar member={m} size={44} />}
            title={m.name}
            subtitle={m.relation}
            onPress={() => {
              setPicker(false);
              router.push({ pathname: "/upload-report", params: { memberId: m.id } });
            }}
          />
        ))}
      </Sheet>
    </Screen>
  );
}
