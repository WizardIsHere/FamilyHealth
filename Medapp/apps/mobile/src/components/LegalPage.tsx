import { Fragment } from "react";
import { router } from "expo-router";
import { space } from "../theme/tokens";
import { Screen, TopBar, T } from "../ui";

export type LegalSection = { title: string; body: string[] };

/** A plain reading page for policies; works signed out, so store listings can link to it. */
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  return (
    <Screen>
      <TopBar title={title} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <T v="small" muted style={{ marginTop: space(2) }}>{`Last updated ${updated}`}</T>
      <T style={{ marginTop: space(3) }}>{intro}</T>
      {sections.map((s) => (
        <Fragment key={s.title}>
          <T v="heading" style={{ marginTop: space(6) }}>{s.title}</T>
          {s.body.map((p) => (
            <T key={p} style={{ marginTop: space(2) }}>{p}</T>
          ))}
        </Fragment>
      ))}
    </Screen>
  );
}
