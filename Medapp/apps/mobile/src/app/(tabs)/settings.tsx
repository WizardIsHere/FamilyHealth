import { useState } from "react";
import { View, Platform, Share } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { api, ApiError } from "../../api/client";
import { useFamilies } from "../../api/hooks";
import { useSession } from "../../stores/session";
import { useTheme } from "../../theme/useTheme";
import { space, tiles } from "../../theme/tokens";
import { MemberAvatar } from "../../components/MemberAvatar";
import { Screen, PageTitle, SectionHead, T, Row, Sheet, Button, Avatar, InlineError, Notice, IconTile, Segmented } from "../../ui";
import { LANGS } from "../../lib/i18n";
import { useLang } from "../../stores/lang";

export default function Settings() {
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.set);
  const { t } = useTheme();
  const qc = useQueryClient();
  const { user, signOut, setMemberMode } = useSession();
  const families = useFamilies();
  const members = families.data?.flatMap((f) => f.members) ?? [];
  const [chooser, setChooser] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  const exportData = useMutation({
    mutationFn: () => api.get<object>("/me/export"),
    onSuccess: (data) => {
      const json = JSON.stringify(data, null, 2);
      if (Platform.OS === "web") {
        const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "familyhealth-export.json";
        a.click();
        URL.revokeObjectURL(url);
      } else {
        Share.share({ message: json, title: "FamilyHealth data export" });
      }
    },
    onError: () => setError("Could not export your data. Try again."),
  });

  const deleteAccount = useMutation({
    mutationFn: () => api.del("/me"),
    onSuccess: async () => {
      qc.clear();
      await signOut();
      router.replace("/login");
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not delete your account. Try again."),
  });

  const enterMemberMode = (memberId: string) => {
    setChooser(false);
    setMemberMode(true, memberId);
    router.replace({ pathname: "/member-mode", params: { memberId } });
  };

  return (
    <Screen>
      <PageTitle title="Settings" />

      <View style={{ flexDirection: "row", alignItems: "center", gap: space(4), paddingVertical: space(4), borderBottomWidth: 1, borderColor: t.rule }}>
        <Avatar name={user?.name ?? "?"} size={52} />
        <View style={{ flex: 1 }}>
          <T v="title" style={{ fontSize: 21 }}>{user?.name ?? ""}</T>
          <T v="small" muted>{user?.email ?? ""}</T>
        </View>
      </View>

      <SectionHead title="For a parent's phone" />
      <Row
        onPress={() => (members.length === 1 ? enterMemberMode(members[0].id) : setChooser(true))}
        leading={<IconTile icon="eye" color={tiles.violet} />}
        title="Member Mode"
        subtitle="Large type and one big button per medicine. Set this phone up for one person."
        accessibilityLabel="Turn on Member Mode"
      />

      <SectionHead title="Language" meta="Member Mode and read-aloud" />
      <View style={{ marginTop: space(3) }}>
        <Segmented options={LANGS.map((l) => ({ key: l.key, label: l.native }))} value={lang} onChange={setLang} />
      </View>

      <SectionHead title="Your data" />
      <Row
        onPress={() => exportData.mutate()}
        leading={<IconTile icon="download" color={tiles.blue} />}
        title={exportData.isPending ? "Preparing your export" : "Export everything"}
        subtitle="Medicines, doses, reports and vaccines as one file"
      />
      <Row
        onPress={() => setConfirmDelete(true)}
        leading={<IconTile icon="trash" color={tiles.red} />}
        title={<T v="strong" color={t.red}>Delete my account</T>}
        subtitle="Removes your login. Family records stay while other caregivers remain."
      />
      <Row onPress={() => router.push("/privacy")} leading={<IconTile icon="shield" color={tiles.slate} />} title="Privacy policy" subtitle="What we keep, why, and how to take it back" />
      <InlineError text={error} />

      <SectionHead title="Session" />
      <Row
        onPress={async () => {
          qc.clear();
          await signOut();
          router.replace("/login");
        }}
        leading={<IconTile icon="logout" color={tiles.slate} />}
        title="Sign out"
        chevron={false}
      />

      <Notice
        text="FamilyHealth helps your family keep track. It does not diagnose or give medical advice. Talk to a doctor about any result or change in medicine."
      />
      <T v="caption" muted style={{ marginTop: space(4) }}>{`FamilyHealth ${Constants.expoConfig?.version ?? ""}`}</T>

      <Sheet visible={chooser} onClose={() => setChooser(false)} title="Who uses this phone?">
        <T v="small" muted style={{ marginTop: space(3) }}>
          The phone shows only their medicines, in large type. To leave Member Mode, press and hold Exit at the bottom of their screen.
        </T>
        {members.length === 0 ? (
          <T muted style={{ marginTop: space(4) }}>Add a family member first.</T>
        ) : (
          members.map((m) => (
            <Row key={m.id} leading={<MemberAvatar member={m} size={44} />} title={m.name} subtitle={m.relation} onPress={() => enterMemberMode(m.id)} />
          ))
        )}
      </Sheet>

      <Sheet visible={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete account">
        <T v="strong" style={{ marginTop: space(4) }}>Delete your FamilyHealth account?</T>
        <T muted style={{ marginTop: space(2) }}>
          This removes your login straight away and cannot be undone. Export your data first if you want a copy.
        </T>
        <Button label="Delete my account" variant="danger" icon="trash" loading={deleteAccount.isPending} onPress={() => deleteAccount.mutate()} />
        <Button label="Keep my account" variant="secondary" onPress={() => setConfirmDelete(false)} />
      </Sheet>
    </Screen>
  );
}
