import { useState } from "react";
import { View, Pressable, RefreshControl } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMember, useMemberDoses, useMedications, useReports, useTrends, useVaccinations, useOverview, useAppointments, useSetMemberLanguage } from "../../api/hooks";
import { useSession } from "../../stores/session";
import { useTheme } from "../../theme/useTheme";
import { space, tiles } from "../../theme/tokens";
import { todayDay, ageLabel, relativeDay } from "../../lib/dates";
import { Icon } from "../../components/Icon";
import { MemberAvatar, useHue } from "../../components/MemberAvatar";
import { formArt } from "../../components/Art";
import { DateStrip } from "../../components/calendar";
import { DoseRow, SeverityLine, ReportRow, scheduleLine } from "../../components/rows";
import { TrendChart } from "../../components/TrendChart";
import { InviteSheet } from "../../components/InviteSheet";
import { canChange } from "../../lib/roles";
import { AdherenceMonth } from "../../components/AdherenceMonth";
import type { MedicalInfoDto } from "@familyhealth/shared";
import { missingEmergencyInfo } from "../../lib/emergency";
import { AppointmentsSection } from "../../components/appointments";
import { ReadingsSummary } from "../../components/readings";
import { Screen, TopBar, SectionHead, T, Row, EmptyState, SkeletonRows, ErrorRetry, Button, IconTile, ArtDisc, Segmented } from "../../ui";
import { LANGS } from "../../lib/i18n";

const SEX = { MALE: "Male", FEMALE: "Female", OTHER: "" } as const;

/** "Blood group O+, allergies: none known, 2 to call", or what's still missing. */
function emergencyLine(medical: MedicalInfoDto | undefined) {
  const missing = missingEmergencyInfo(medical);
  if (missing.length === 3) return "Blood group, allergies, medicines and who to call";
  if (missing.length) return `Still to add: ${missing.join(", ")}`;
  const n = medical!.contacts.length;
  return `Blood group ${medical!.bloodGroup}, allergies: ${medical!.allergies!.toLowerCase()}, ${n} to call`;
}

export default function MemberScreen() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { t } = useTheme();
  const setMemberMode = useSession((s) => s.setMemberMode);
  const { member, family, isPending, isError, refetch } = useMember(memberId);
  const [day, setDay] = useState(todayDay());
  const doses = useMemberDoses(memberId, day);
  const meds = useMedications(memberId);
  const reports = useReports(memberId);
  const trends = useTrends(memberId);
  const vax = useVaccinations(memberId);
  const appts = useAppointments(memberId);
  const summary = useOverview(todayDay()).data?.members.find((m) => m.id === memberId);
  const [invite, setInvite] = useState(false);
  const hue = useHue(memberId);
  const setLanguage = useSetMemberLanguage(memberId);

  if (isPending) return <Screen><TopBar /><SkeletonRows rows={6} /></Screen>;
  if (isError || !member || !family)
    return (
      <Screen>
        <TopBar />
        {isError ? <ErrorRetry onRetry={() => refetch()} /> : <EmptyState title="Not found" text="This person is no longer in your family, or you do not have access." />}
      </Screen>
    );

  const canEdit = canChange(family.role);
  const activeMeds = (meds.data ?? []).filter((m) => m.active);
  const vaxDue = (vax.data ?? []).filter((v) => v.status === "UPCOMING");
  const vaxOverdue = vaxDue.filter((v) => v.overdue).length;
  const first = member.name.split(" ")[0];
  const isAdmin = family.role === "ADMIN";
  const edit = () => router.push({ pathname: "/add-member", params: { memberId: member.id } });

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={doses.isRefetching || meds.isRefetching}
          onRefresh={() => { doses.refetch(); meds.refetch(); reports.refetch(); trends.refetch(); vax.refetch(); appts.refetch(); }}
          tintColor={t.ink}
        />
      }
    >
      <TopBar />
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(4), padding: space(4), borderRadius: 24, backgroundColor: hue.tint }}>
        <Pressable
          onPress={isAdmin ? edit : undefined}
          disabled={!isAdmin}
          accessibilityRole={isAdmin ? "button" : undefined}
          accessibilityLabel={isAdmin ? `Change ${first}'s picture and details` : undefined}
          style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}
        >
          <View style={{ padding: 4, borderRadius: 60, backgroundColor: t.paper }}>
            <MemberAvatar member={member} size={100} />
          </View>
          {isAdmin ? (
            <View style={{ position: "absolute", right: 0, bottom: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: t.blue, borderWidth: 3, borderColor: hue.tint, alignItems: "center", justifyContent: "center" }}>
              <Icon name="edit" size={15} color={t.onBlue} strokeWidth={2.2} />
            </View>
          ) : null}
        </Pressable>
        <View style={{ flex: 1 }}>
          <T v="display" style={{ fontSize: 38, lineHeight: 40 }} numberOfLines={2}>{member.name}</T>
          <T v="caption" color={hue.ink} style={{ marginTop: space(1) }}>
            {[member.relation, ageLabel(member.dob.slice(0, 10)), SEX[member.sex]].filter(Boolean).join("  /  ")}
          </T>
          {summary ? (
            <View style={{ alignSelf: "flex-start", marginTop: space(2), paddingHorizontal: space(2.5), paddingBottom: 4, borderRadius: 999, backgroundColor: t.paper }}>
              <SeverityLine status={summary.status} />
            </View>
          ) : null}
        </View>
      </View>

      <SectionHead title={relativeDay(day)} meta={doses.data?.length ? `${doses.data.filter((d) => d.status === "TAKEN").length} of ${doses.data.length} taken` : undefined} />
      <View style={{ marginTop: space(2) }}>
        <DateStrip value={day} onChange={setDay} appointments={appts.data?.map((a) => a.date)} />
      </View>
      {doses.isPending ? (
        <SkeletonRows rows={2} />
      ) : doses.isError ? (
        <ErrorRetry onRetry={() => doses.refetch()} />
      ) : doses.data.length === 0 ? (
        <T muted style={{ paddingVertical: space(4), borderBottomWidth: 1, borderColor: t.rule }}>{`Nothing scheduled for ${first} on this day.`}</T>
      ) : (
        doses.data.map((d) => <DoseRow key={d.id} dose={d} memberId={memberId} />)
      )}

      {activeMeds.length > 0 ? <AdherenceMonth memberId={member.id} selected={day} onSelect={setDay} /> : null}

      <SectionHead
        title="Medicines"
        meta={activeMeds.length ? `${activeMeds.length} active` : undefined}
      />
      {meds.isPending ? (
        <SkeletonRows rows={2} />
      ) : activeMeds.length === 0 ? (
        <T muted style={{ paddingVertical: space(4) }}>{`No medicines yet. Add what ${first} takes and each dose shows up on the calendar.`}</T>
      ) : (
        activeMeds.map((m) => {
          const left = m.refill?.pillsRemaining;
          const perDay = m.timesOfDay.length * m.quantity;
          const days = left != null && perDay ? Math.floor(left / perDay) : null;
          const low = days != null && days <= 5;
          return (
            <Row
              key={m.id}
              onPress={canEdit ? () => router.push({ pathname: "/medication", params: { memberId, medicationId: m.id } }) : undefined}
              leading={<ArtDisc name={formArt(m.form)} tint={low ? t.saffronTint : hue.tint} size={44} />}
              title={<T v="entry">{`${m.name}${m.strength ? ` ${m.strength}` : ""}`}</T>}
              subtitle={[scheduleLine(m), m.instructions, left != null ? `${left} left at home` : null].filter(Boolean).join(". ")}
              trailing={
                days != null ? (
                  <View style={{ alignItems: "flex-end" }}>
                    <T v="num" style={{ fontSize: 22 }} color={low ? t.red : t.ink}>{String(days)}</T>
                    <T v="caption" color={low ? t.red : t.inkMuted}>{days === 1 ? "day left" : "days left"}</T>
                  </View>
                ) : undefined
              }
            />
          );
        })
      )}
      {canEdit ? (
        <Row
          onPress={() => router.push({ pathname: "/medication", params: { memberId } })}
          leading={<IconTile icon="plus" color={tiles.blue} />}
          title={<T v="strong" color={t.blue}>Add a medicine</T>}
          chevron={false}
        />
      ) : null}

      <AppointmentsSection memberId={member.id} first={first} canEdit={canEdit} />

      <SectionHead title="Readings" meta="from a home monitor" />
      <ReadingsSummary memberId={member.id} first={first} />

      <SectionHead title="Lab reports" meta={reports.data?.length ? `${reports.data.length}` : undefined} />
      {reports.isPending ? (
        <SkeletonRows rows={1} />
      ) : (
        [...(reports.data ?? [])]
          .sort((a, b) => (b.reportDate ?? b.createdAt).localeCompare(a.reportDate ?? a.createdAt))
          .slice(0, 4)
          .map((r) => <ReportRow key={r.id} report={r} />)
      )}
      {canEdit ? (
        <Row
          onPress={() => router.push({ pathname: "/upload-report", params: { memberId } })}
          leading={<IconTile icon="camera" color={tiles.violet} />}
          title={<T v="strong" color={t.blue}>Upload a report</T>}
          chevron={false}
        />
      ) : null}

      {trends.data && trends.data.some((s) => s.points.length > 1) ? (
        <View>
          <SectionHead title="Trends" meta="from uploaded reports" />
          {trends.data.filter((s) => s.points.length > 1).map((s) => (
            <TrendChart key={s.testName} series={s} />
          ))}
        </View>
      ) : null}

      {vax.data && vax.data.length > 0 ? (
        <View>
          <SectionHead title="Vaccines" count={vaxOverdue} />
          <Row
            onPress={() => router.push({ pathname: "/vaccinations", params: { memberId } })}
            leading={<ArtDisc name="syringe" tint={vaxOverdue ? t.redTint : t.blueTint} size={44} />}
            title={vaxDue.length ? `${vaxDue.length} still to give` : "All given"}
            subtitle={vaxOverdue ? `${vaxOverdue} overdue` : `${vax.data.length - vaxDue.length} of ${vax.data.length} done`}
          />
        </View>
      ) : null}

      <SectionHead title="Emergencies and doctors" />
      <Row
        onPress={() => router.push({ pathname: "/emergency", params: { memberId } })}
        leading={<IconTile icon="urgent" color={tiles.red} />}
        title="Emergency card"
        subtitle={emergencyLine(member.medical)}
      />
      <Row
        onPress={() => router.push({ pathname: "/visit-summary", params: { memberId } })}
        leading={<IconTile icon="document" color={tiles.blue} />}
        title="Summary for the doctor"
        subtitle="Medicines, doses, readings and reports on one page to print or share"
      />

      <SectionHead title="On their phone" />
      <Row
        onPress={() => {
          setMemberMode(true, member.id);
          router.replace({ pathname: "/member-mode", params: { memberId: member.id } });
        }}
        leading={<IconTile icon="eye" color={tiles.violet} />}
        title={`Open Member Mode for ${first}`}
        subtitle="Large type, today only, one big button per dose"
      />
      {canEdit || family.role === "MEMBER" ? (
        <View style={{ marginTop: space(4) }}>
          <T v="strong">Language</T>
          <T v="small" muted>{`What Member Mode and read-aloud speak to ${first}`}</T>
          <Segmented options={LANGS.map((l) => ({ key: l.key, label: l.native }))} value={member.language} onChange={(l) => l !== member.language && setLanguage.mutate(l)} />
        </View>
      ) : null}
      {family.role === "ADMIN" && member.isManaged ? (
        <Row
          onPress={() => setInvite(true)}
          leading={<IconTile icon="key" color={tiles.marigold} />}
          title={`Let ${first} log in`}
          subtitle="On their own phone, seeing only their own health"
        />
      ) : null}

      {isAdmin ? (
        <Row onPress={edit} leading={<IconTile icon="edit" color={tiles.slate} />} title="Edit details and picture" subtitle="Name, relation, date of birth, look" />
      ) : null}

      {invite ? <InviteSheet visible onClose={() => setInvite(false)} familyId={family.id} memberId={member.id} memberName={first} /> : null}
      {canEdit && activeMeds.length === 0 && !meds.isPending ? (
        <Button label={`Add ${first}'s first medicine`} icon="plus" onPress={() => router.push({ pathname: "/medication", params: { memberId } })} />
      ) : null}
    </Screen>
  );
}
