import { useState } from "react";
import { View, Pressable, RefreshControl } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { FamilyDto, MemberSummaryDto } from "@familyhealth/shared";
import { api, ApiError } from "../../api/client";
import { useFamilies, useOverview } from "../../api/hooks";
import { useTheme } from "../../theme/useTheme";
import { space, tiles } from "../../theme/tokens";
import { todayDay, ageLabel } from "../../lib/dates";
import { Icon } from "../../components/Icon";
import { MemberAvatar, useHue } from "../../components/MemberAvatar";
import { SeverityLine } from "../../components/rows";
import { InviteSheet } from "../../components/InviteSheet";
import { Screen, PageTitle, SectionHead, T, Row, Button, Field, InlineError, SkeletonRows, ErrorRetry, IconTile } from "../../ui";
import { Art } from "../../components/Art";

const ROLE_LABEL = { ADMIN: "You manage this family", CAREGIVER: "You are a caregiver", MEMBER: "Your own profile", VIEWER: "You can look, not change" } as const;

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
          const canEdit = f.role === "ADMIN";
          return (
            <View key={f.id}>
              <SectionHead title={f.name} meta={ROLE_LABEL[f.role]} />
              {f.members.length === 0 ? (
                <T muted style={{ paddingVertical: space(4) }}>No one added yet. Start with the person whose medicines you look after most.</T>
              ) : null}
              {f.members.map((m) => (
                <MemberRow key={m.id} m={m} s={summaries.get(m.id)} />
              ))}
              {canEdit ? (
                <Row
                  onPress={() => router.push({ pathname: "/add-member", params: { familyId: f.id } })}
                  leading={<IconTile icon="userPlus" color={tiles.blue} />}
                  title={<T v="strong" color={t.blue}>Add a family member</T>}
                  chevron={false}
                />
              ) : null}
              {f.role === "ADMIN" ? (
                <Row
                  onPress={() => router.push({ pathname: "/people", params: { familyId: f.id } })}
                  leading={<IconTile icon="eye" color={tiles.violet} />}
                  title="People with access"
                  subtitle="Who can see and change this family, and invites waiting"
                />
              ) : null}
              {f.role === "ADMIN" ? (
                <Row
                  onPress={() => setInvite(f)}
                  leading={<IconTile icon="link" color={tiles.teal} />}
                  title={<T v="strong" color={t.blue}>Invite someone</T>}
                  subtitle="A spouse, sibling or helper: to help, or just to look"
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
            leading={<IconTile icon="key" color={tiles.marigold} />}
            title="Join with an invite code"
            subtitle="Someone shared a code with you"
          />
        </View>
      ) : null}

      {invite ? <InviteSheet visible onClose={() => setInvite(null)} familyId={invite.id} /> : null}
    </Screen>
  );
}

/** A person in the family: portrait on their marker colour, name, age, and how today is going. */
function MemberRow({ m, s }: { m: FamilyDto["members"][number]; s?: MemberSummaryDto }) {
  const { t } = useTheme();
  const hue = useHue(m.id);
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/member/[memberId]", params: { memberId: m.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${m.name}, ${m.relation}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space(4), paddingVertical: space(3), borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 })}
    >
      <MemberAvatar member={m} size={68} />
      <View style={{ flex: 1 }}>
        <T v="title" style={{ fontSize: 22, lineHeight: 26 }} color={hue.ink}>{m.name}</T>
        <T v="small" muted>{`${m.relation}, ${ageLabel(m.dob.slice(0, 10))}`}</T>
        {s ? <SeverityLine status={s.status} taken={s.dosesToday.taken} total={s.dosesToday.total} /> : null}
      </View>
      <Icon name="chevronRight" size={18} color={t.inkMuted} />
    </Pressable>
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
      <Art name="house" size={72} style={{ marginTop: space(4) }} />
      <T v="title" style={{ marginTop: space(3) }}>Name your family</T>
      <T muted style={{ marginTop: space(2) }}>It is the heading on your shared calendar. You can add parents, children and other caregivers next.</T>
      <Field label="Family name" value={name} onChangeText={setName} placeholder="The Iyer family" returnKeyType="done" onSubmitEditing={() => name.trim() && create.mutate()} />
      <InlineError text={error} />
      <Button label="Create family" onPress={() => (name.trim() ? create.mutate() : setError("Give your family a name first."))} loading={create.isPending} />
      <Button label="I have an invite code" variant="secondary" icon="key" onPress={() => router.push("/join")} />
    </View>
  );
}
