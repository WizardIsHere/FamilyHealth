import { useState } from "react";
import { View, Pressable, RefreshControl } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FamilyDto, MemberSummaryDto } from "@familyhealth/shared";
import { api, ApiError } from "../../api/client";
import { useFamilies, useOverview } from "../../api/hooks";
import { useTheme } from "../../theme/useTheme";
import { space } from "../../theme/tokens";
import { todayDay, ageLabel } from "../../lib/dates";
import { Avatar3D } from "../../components/Avatar3D";
import { Icon } from "../../components/Icon";
import { SeverityLine } from "../../components/rows";
import { InviteSheet } from "../../components/InviteSheet";
import { Screen, PageTitle, SectionHead, T, Row, Button, Field, InlineError, SkeletonRows, ErrorRetry } from "../../ui";

const ROLE_LABEL = { ADMIN: "You manage this family", CAREGIVER: "You are a caregiver", MEMBER: "Your own profile" } as const;

export default function Family() {
  const { t } = useTheme();
  const families = useFamilies();
  const overview = useOverview(todayDay());
  const [invite, setInvite] = useState<FamilyDto | null>(null);
  const summaries = new Map<string, MemberSummaryDto>((overview.data?.members ?? []).map((m) => [m.id, m]));

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={families.isRefetching} onRefresh={() => { families.refetch(); overview.refetch(); }} tintColor={t.ink} />
      }
    >
      <PageTitle title="Family" sub={families.data?.length ? `${families.data.reduce((n, f) => n + f.members.length, 0)} people you look after` : undefined} />

      {families.isPending ? (
        <SkeletonRows rows={4} />
      ) : families.isError ? (
        <ErrorRetry onRetry={() => families.refetch()} />
      ) : families.data.length === 0 ? (
        <CreateFamily />
      ) : (
        families.data.map((f) => {
          const canEdit = f.role !== "MEMBER";
          return (
            <View key={f.id}>
              <SectionHead title={f.name} meta={ROLE_LABEL[f.role]} />
              {f.members.length === 0 ? (
                <T muted style={{ paddingVertical: space(4) }}>No one added yet. Start with the person whose medicines you look after most.</T>
              ) : null}
              {f.members.map((m) => {
                const s = summaries.get(m.id);
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => router.push({ pathname: "/member/[memberId]", params: { memberId: m.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`${m.name}, ${m.relation}`}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space(4), paddingVertical: space(3), borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 })}
                  >
                    <Avatar3D member={m} size={60} />
                    <View style={{ flex: 1 }}>
                      <T v="title" style={{ fontSize: 21, lineHeight: 25 }}>{m.name}</T>
                      <T v="small" muted>{`${m.relation}, ${ageLabel(m.dob.slice(0, 10))}`}</T>
                      {s ? <SeverityLine status={s.status} taken={s.dosesToday.taken} total={s.dosesToday.total} /> : null}
                    </View>
                    <Icon name="chevronRight" size={18} color={t.inkMuted} />
                  </Pressable>
                );
              })}
              {canEdit ? (
                <Row
                  onPress={() => router.push({ pathname: "/add-member", params: { familyId: f.id } })}
                  leading={<Icon name="userPlus" color={t.blue} />}
                  title={<T v="strong" color={t.blue}>Add a family member</T>}
                  chevron={false}
                />
              ) : null}
              {f.role === "ADMIN" ? (
                <Row
                  onPress={() => setInvite(f)}
                  leading={<Icon name="link" color={t.blue} />}
                  title={<T v="strong" color={t.blue}>Invite a caregiver</T>}
                  subtitle="A sibling or helper who shares the work"
                  chevron={false}
                />
              ) : null}
            </View>
          );
        })
      )}

      {families.data && families.data.length > 0 ? (
        <View>
          <SectionHead title="Another family" />
          <Row
            onPress={() => router.push("/join")}
            leading={<Icon name="key" color={t.ink} />}
            title="Join with an invite code"
            subtitle="Someone shared a code with you"
          />
        </View>
      ) : null}

      {invite ? <InviteSheet visible onClose={() => setInvite(null)} familyId={invite.id} /> : null}
    </Screen>
  );
}

function CreateFamily() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const create = useMutation({
    mutationFn: () => api.post<FamilyDto>("/families", { name: name.trim() }),
    onSuccess: (f) => {
      qc.invalidateQueries({ queryKey: ["families"] });
      qc.invalidateQueries({ queryKey: ["overview"] });
      router.push({ pathname: "/add-member", params: { familyId: f.id } });
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not reach the server. Try again."),
  });
  return (
    <View>
      <T v="title" style={{ marginTop: space(4) }}>Name your family</T>
      <T muted style={{ marginTop: space(2) }}>It is the heading on your shared calendar. You can add parents, children and other caregivers next.</T>
      <Field label="Family name" value={name} onChangeText={setName} placeholder="The Iyer family" returnKeyType="done" onSubmitEditing={() => name.trim() && create.mutate()} />
      <InlineError text={error} />
      <Button label="Create family" onPress={() => (name.trim() ? create.mutate() : setError("Give your family a name first."))} loading={create.isPending} />
      <Button label="I have an invite code" variant="secondary" icon="key" onPress={() => router.push("/join")} />
    </View>
  );
}
