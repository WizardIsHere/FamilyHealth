import { useEffect, useState } from "react";
import { View, Text, Platform, Share, ActivityIndicator } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { Sheet, T, Button, InlineError, Notice, Segmented } from "../ui";
import { ROLE_HELP } from "../lib/roles";

/** Share text: native share sheet, Web Share where present, clipboard otherwise. */
export async function shareText(message: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (Platform.OS !== "web") {
      await Share.share({ message });
      return "shared";
    }
    const nav = globalThis.navigator as Navigator | undefined;
    if (nav?.share) {
      await nav.share({ text: message });
      return "shared";
    }
    await nav?.clipboard?.writeText(message);
    return "copied";
  } catch {
    return "failed";
  }
}

const group = (code: string) => code.match(/.{1,4}/g)?.join(" ") ?? code;

/**
 * Creates a 7-day invite and shows the code. With memberId the invite lets that
 * person log in and see only their own profile; without, it adds a caregiver.
 */
export function InviteSheet({
  visible,
  onClose,
  familyId,
  memberId,
  memberName,
}: {
  visible: boolean;
  onClose: () => void;
  familyId: string;
  memberId?: string;
  memberName?: string;
}) {
  const { t, font } = useTheme();
  const [note, setNote] = useState("");
  const [role, setRole] = useState<"CAREGIVER" | "VIEWER">("CAREGIVER");
  const qc = useQueryClient();
  const invite = useMutation({
    mutationFn: () => api.post<{ code: string; expiresAt: string }>(`/families/${familyId}/invites`, memberId ? { memberId } : { role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["people", familyId] }),
  });

  useEffect(() => {
    // A login for one person is created at once; for everyone else the admin picks a role first.
    if (visible && memberId && !invite.data && !invite.isPending) invite.mutate();
    if (!visible) setNote("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const who = memberId ? `${memberName ?? "This person"} can log in` : role === "VIEWER" ? "A viewer can join" : "A caregiver can join";
  const scope = memberId
    ? `They will see only ${memberName ?? "their"} own medicines and reports, in large type.`
    : role === "VIEWER"
      ? "They will see everyone in this family and every change, but cannot change anything."
      : "They will see everyone in this family and can mark doses, add medicines and upload reports.";

  const message = invite.data
    ? `Join our family on FamilyHealth. Open the app, choose "I have an invite code" and enter: ${invite.data.code} (valid for 7 days).`
    : "";

  return (
    <Sheet visible={visible} onClose={onClose} title={memberId ? "Invite to log in" : "Invite someone"}>
      {!memberId && !invite.data ? (
        <>
          <Segmented options={[{ key: "CAREGIVER", label: "Caregiver" }, { key: "VIEWER", label: "Viewer" }]} value={role} onChange={setRole} />
          <T v="small" muted style={{ marginTop: space(2) }}>{ROLE_HELP[role]}</T>
          <Button label="Create invite code" icon="key" onPress={() => invite.mutate()} loading={invite.isPending} />
        </>
      ) : null}
      {memberId || invite.data ? <T v="strong" style={{ marginTop: space(4) }}>{who} with this code</T> : null}
      {memberId || invite.data ? <T v="small" muted style={{ marginTop: space(1) }}>{scope}</T> : null}

      <View style={{ display: memberId || invite.isPending || invite.data ? "flex" : "none", marginTop: space(5), paddingVertical: space(5), borderTopWidth: 2, borderBottomWidth: 2, borderColor: t.ink, alignItems: "center", minHeight: 96, justifyContent: "center" }}>
        {invite.isPending ? (
          <ActivityIndicator color={t.blue} />
        ) : invite.data ? (
          <Text selectable accessibilityLabel={`Invite code ${invite.data.code.split("").join(" ")}`} style={{ fontFamily: font.cBold, fontSize: 30, letterSpacing: 3, color: t.ink, textAlign: "center" }}>
            {group(invite.data.code)}
          </Text>
        ) : null}
      </View>
      {invite.data ? <T v="caption" muted center style={{ marginTop: space(2) }}>Valid for 7 days, works once</T> : null}

      {invite.isError ? (
        <InlineError text={invite.error instanceof ApiError ? invite.error.message : "Could not create an invite. Try again."} />
      ) : null}
      {invite.isError ? <Button label="Try again" variant="secondary" onPress={() => invite.mutate()} /> : null}

      {invite.data ? (
        <Button
          label="Share code"
          icon="link"
          onPress={async () => {
            const r = await shareText(message);
            setNote(r === "copied" ? "Copied. Paste it into a message." : r === "failed" ? "Could not open sharing. Read the code out instead." : "");
          }}
        />
      ) : null}
      {note ? <Notice text={note} /> : null}
    </Sheet>
  );
}
