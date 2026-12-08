import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { PersonDto, PendingInviteDto, Role } from "@familyhealth/shared";
import { ApiError } from "../api/client";
import { usePeople, useRemovePerson, useRevokeInvite, useSetRole } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space, tiles } from "../theme/tokens";
import { ROLE_HELP, ROLE_NAME } from "../lib/roles";
import { InviteSheet } from "../components/InviteSheet";
import { Screen, TopBar, SectionHead, T, Row, Sheet, Button, Avatar, Chip, ChipRow, InlineError, IconTile, SkeletonRows, ErrorRetry } from "../ui";

const group = (code: string) => code.match(/.{1,4}/g)?.join(" ") ?? code;
const CHOOSABLE = ["ADMIN", "CAREGIVER", "VIEWER"] as const;

// Who can open this family, with what powers. Admins only.
export default function People() {
  const { familyId } = useLocalSearchParams<{ familyId: string }>();
  const { t } = useTheme();
  const people = usePeople(familyId);
  const [picked, setPicked] = useState<PersonDto | null>(null);
  const [inviting, setInviting] = useState(false);
  const revoke = useRevokeInvite(familyId);

  return (
    <Screen>
      <TopBar title="People with access" />
      <T v="small" muted style={{ marginTop: space(2) }}>Everyone who can open this family's pages, and what they can do.</T>

      {people.isPending ? (
        <SkeletonRows rows={4} />
      ) : people.isError ? (
        <ErrorRetry onRetry={() => people.refetch()} />
      ) : (
        <>
          <SectionHead title="Logins" meta={String(people.data.people.length)} />
          {people.data.people.map((p) => (
            <Row
              key={p.membershipId}
              onPress={() => setPicked(p)}
              leading={<Avatar name={p.name} size={44} />}
              title={`${p.name}${p.isMe ? " (you)" : ""}`}
              subtitle={p.memberName ? `${p.memberName}'s own page, ${p.email}` : p.email}
              trailing={<T v="strong" color={p.role === "ADMIN" ? t.blue : t.ink}>{ROLE_NAME[p.role]}</T>}
              accessibilityLabel={`${p.name}${p.isMe ? ", you" : ""}, ${ROLE_NAME[p.role]}. ${p.email}. Change access`}
            />
          ))}

          {people.data.invites.length ? (
            <>
              <SectionHead title="Waiting to join" meta={String(people.data.invites.length)} />
              {people.data.invites.map((i) => (
                <InviteRow key={i.code} i={i} busy={revoke.isPending && revoke.variables === i.code} onCancel={() => revoke.mutate(i.code)} />
              ))}
            </>
          ) : null}
        </>
      )}

      <Button label="Invite someone" icon="userPlus" variant="secondary" onPress={() => setInviting(true)} />
      <InlineError text={revoke.error instanceof ApiError ? revoke.error.message : undefined} />

      {picked ? <PersonSheet familyId={familyId} person={picked} onClose={() => setPicked(null)} /> : null}
      {inviting ? <InviteSheet visible onClose={() => setInviting(false)} familyId={familyId} /> : null}
    </Screen>
  );
}

function InviteRow({ i, busy, onCancel }: { i: PendingInviteDto; busy: boolean; onCancel: () => void }) {
  const days = Math.max(1, Math.ceil((new Date(i.expiresAt).getTime() - Date.now()) / 86_400_000));
  return (
    <Row
      leading={<IconTile icon="key" color={tiles.slate} />}
      title={group(i.code)}
      subtitle={`${i.memberName ? `${i.memberName}'s own page` : ROLE_NAME[i.role]}, expires in ${days} ${days === 1 ? "day" : "days"}`}
      trailing={<Button label="Cancel" variant="quiet" full={false} loading={busy} onPress={onCancel} accessibilityLabel={`Cancel invite ${group(i.code)}`} />}
    />
  );
}

function PersonSheet({ familyId, person, onClose }: { familyId: string; person: PersonDto; onClose: () => void }) {
  const setRole = useSetRole(familyId);
  const remove = useRemovePerson(familyId);
  const [confirm, setConfirm] = useState(false);
  const error = setRole.error ?? remove.error;
  const own = person.role === "MEMBER";
  const first = person.name.split(" ")[0];

  return (
    <Sheet visible onClose={onClose} title={person.name}>
      <T v="small" muted>{person.email}</T>
      {own ? (
        <T style={{ marginTop: space(3) }}>{`${first} signs in to ${person.memberName ?? "their"} own page only. To change that, remove this login and invite them again.`}</T>
      ) : (
        <>
          <T v="caption" muted style={{ marginTop: space(4) }}>Access</T>
          <ChipRow>
            {CHOOSABLE.map((r) => (
              <Chip
                key={r}
                label={ROLE_NAME[r]}
                selected={person.role === r}
                onPress={() => setRole.mutate({ membershipId: person.membershipId, role: r }, { onSuccess: onClose })}
              />
            ))}
          </ChipRow>
          <T v="small" muted style={{ marginTop: space(2) }}>{ROLE_HELP[person.role as Role]}</T>
        </>
      )}
      <InlineError text={error instanceof ApiError ? error.message : error ? "Could not save. Check your connection and try again." : undefined} />

      {person.isMe ? null : confirm ? (
        <View style={{ marginTop: space(4) }}>
          <T v="strong">{`Remove ${first}'s access?`}</T>
          <T v="small" muted style={{ marginTop: space(1) }}>They stop seeing this family straight away. Nothing they added is deleted.</T>
          <Button label="Yes, remove" icon="trash" variant="danger" loading={remove.isPending} onPress={() => remove.mutate(person.membershipId, { onSuccess: onClose })} />
          <Button label="Keep" variant="quiet" onPress={() => setConfirm(false)} />
        </View>
      ) : (
        <Button label="Remove access" icon="trash" variant="quiet" onPress={() => setConfirm(true)} />
      )}
    </Sheet>
  );
}
