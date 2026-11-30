import Svg, { Path, Circle, Rect } from "react-native-svg";
import { useTheme } from "../theme/useTheme";

// Hand-drawn (not stock-art) brand mark: a house silhouette cradling a heart, in the
// app's warm terracotta/green pair. Used on auth screens and the dashboard header.
export function FamilyEmblem({ size = 64 }: { size?: number }) {
  const { t } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Circle cx={32} cy={32} r={32} fill={t.accent} opacity={0.12} />
      <Path d="M32 14L14 28V48C14 49.1 14.9 50 16 50H48C49.1 50 50 49.1 50 48V28L32 14Z" fill={t.accent} opacity={0.9} />
      <Path
        d="M32 42C32 42 23 36.6 23 30.6C23 27.5 25.4 25 28.5 25C30 25 31.3 25.7 32 26.8C32.7 25.7 34 25 35.5 25C38.6 25 41 27.5 41 30.6C41 36.6 32 42 32 42Z"
        fill={t.secondary}
      />
    </Svg>
  );
}

// Friendly "nothing here yet" illustration for empty lists — a tray with a plus,
// never a bare line of gray text.
export function EmptyTrayIllustration({ size = 96 }: { size?: number }) {
  const { t } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Circle cx={48} cy={48} r={48} fill={t.accent} opacity={0.08} />
      <Rect x={22} y={40} width={52} height={32} rx={8} fill={t.surface} stroke={t.border} strokeWidth={2} />
      <Path d="M22 48H34C35.1 48 36 48.6 36.6 49.5L39 53H57L59.4 49.5C60 48.6 60.9 48 62 48H74" stroke={t.border} strokeWidth={2} />
      <Circle cx={48} cy={30} r={13} fill={t.accent} opacity={0.9} />
      <Path d="M48 24V36M42 30H54" stroke={t.accentText} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

// Shield-with-check illustration for the vaccinations empty state.
export function ShieldIllustration({ size = 96 }: { size?: number }) {
  const { t } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Circle cx={48} cy={48} r={48} fill={t.secondary} opacity={0.1} />
      <Path
        d="M48 20L72 29V46C72 61 62 71 48 76C34 71 24 61 24 46V29L48 20Z"
        fill={t.secondary}
        opacity={0.9}
      />
      <Path d="M38 48L45 55L59 40" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
