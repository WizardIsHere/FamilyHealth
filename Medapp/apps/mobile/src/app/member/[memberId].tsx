import { useState } from "react";
import { View, RefreshControl } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMember, useMemberDoses, useMedications, useReports, useTrends, useVaccinations, useOverview } from "../../api/hooks";
import { useSession } from "../../stores/session";
import { useTheme } from "../../theme/useTheme";
import { space } from "../../theme/tokens";
import { todayDay, ageLabel, relativeDay } from "../../lib/dates";
import { Avatar3D } from "../../components/Avatar3D";
import { Icon } from "../../components/Icon";
import { DateStrip } from "../../components/calendar";
import { DoseRow, SeverityLine, ReportRow, scheduleLine } from "../../components/rows";
import { TrendChart } from "../../components/TrendChart";
import { InviteSheet } from "../../components/InviteSheet";
import { Screen, TopBar, SectionHead, T, Row, EmptyState, SkeletonRows, ErrorRetry, Button } from "../../ui";

const SEX = { MALE: "Male", FEMALE: "Female", OTHER: "" } as const;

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
  const summary = useOverview(todayDay()).data?.members.find((m) => m.id === memberId);
  const [invite, setInvite] = useState(false);

  if (isPending) return <Screen><TopBar /><SkeletonRows rows={6} /></Screen>;
  if (isError || !member || !family)
    return (
      <Screen>
        <TopBar />
        {isError ? <ErrorRetry onRetry={() => refetch()} /> : <EmptyState title="Not found" text="This person is no longer in your family, or you do not have access." />}
      </Screen>
    );

  const canEdit = family.role !== "MEMBER";
  const activeMeds = (meds.data ?? []).filter((m) => m.active);
  const vaxDue = (vax.data ?? []).filter((v) => v.status === "UPCOMING");
  const vaxOverdue = vaxDue.filter((v) => v.overdue).length;
  const first = member.name.split(" ")[0];

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={doses.isRefetching || meds.isRefetching}
          onRefresh={() => { doses.refetch(); meds.refetch(); reports.refetch(); trends.refetch(); vax.refetch(); }}
          tintColor={t.ink}
        />
      }
    >
      <TopBar />
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(4), paddingBottom: space(4), borderBottomWidth: 2, borderColor: t.ink }}>
        <Avatar3D member={member} size={104} />
        <View style={{ flex: 1 }}>
          <T v="display" style={{ fontSize: 40, lineHeight: 42 }} numberOfLines={2}>{member.name}</T>
          <T v="caption" muted style={{ marginTop: space(1) }}>
            {[member.relation, ageLabel(member.dob.slice(0, 10)), SEX[member.sex]].filter(Boolean).join("  /  ")}
          </T>
          {summary ? <SeverityLine status={summary.status} /> : null}
        </View>
      </View>

      <SectionHead title={relativeDay(day)} meta={doses.data?.length ? `${doses.data.filter((d) => d.status === "TAKEN").length} of ${doses.data.length} taken` : undefined} />
      <View style={{ marginTop: space(2) }}>
        <DateStrip value={day} onChange={setDay} />
      </View>
      {doses.isPending ? (
        <SkeletonRows rows={2} />
      ) : doses.isError ? (
        <ErrorRetry onRetry={() => doses.refetch()} />
      ) : doses.data.length === 0 ? (
        <T muted style={{ paddingVertical: space(4), borderBottomWidth: 1, borderColor: t.rule }}>{`Nothing scheduled for ${first} on this day.`}</T>
      ) : (
        doses.data.map((d) => <DoseRow key={d.id} dose={d} />)
      )}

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
              leading={<Icon name="pill" size={22} color={t.blue} />}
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
          leading={<Icon name="plus" color={t.blue} />}
          title={<T v="strong" color={t.blue}>Add a medicine</T>}
          chevron={false}
        />
      ) : null}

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
          leading={<Icon name="camera" color={t.blue} />}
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
            leading={<Icon name="syringe" color={t.ink} />}
            title={vaxDue.length ? `${vaxDue.length} still to give` : "All given"}
            subtitle={vaxOverdue ? `${vaxOverdue} overdue` : `${vax.data.length - vaxDue.length} of ${vax.data.length} done`}
          />
        </View>
      ) : null}

      <SectionHead title="On their phone" />
      <Row
        onPress={() => {
          setMemberMode(true, member.id);
          router.replace({ pathname: "/member-mode", params: { memberId: member.id } });
        }}
        leading={<Icon name="eye" color={t.ink} />}
        title={`Open Member Mode for ${first}`}
        subtitle="Large type, today only, one big button per dose"
      />
      {family.role === "ADMIN" && member.isManaged ? (
        <Row
          onPress={() => setInvite(true)}
          leading={<Icon name="key" color={t.ink} />}
          title={`Let ${first} log in`}
          subtitle="On their own phone, seeing only their own health"
        />
      ) : null}

      {invite ? <InviteSheet visible onClose={() => setInvite(false)} familyId={family.id} memberId={member.id} memberName={first} /> : null}
      {canEdit && activeMeds.length === 0 && !meds.isPending ? (
        <Button label={`Add ${first}'s first medicine`} icon="plus" onPress={() => router.push({ pathname: "/medication", params: { memberId } })} />
      ) : null}
    </Screen>
  );
}
