import { useState, type ReactNode } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Modal,
  ActivityIndicator,
  Platform,
  Switch,
  KeyboardAvoidingView,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  type StyleProp,
  type RefreshControlProps,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "./theme/useTheme";
import { type, space, gutter, radius, minTouch, memberTouch, memberHues, type Hue } from "./theme/tokens";
import { Icon, type IconName } from "./components/Icon";
import { Art, type ArtName } from "./components/Art";

// ---------- text ----------

type Variant = "numeral" | "display" | "title" | "heading" | "body" | "strong" | "small" | "caption" | "entry" | "num";

export function T({
  v = "body",
  muted,
  color,
  style,
  children,
  numberOfLines,
  center,
}: {
  v?: Variant;
  muted?: boolean;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  center?: boolean;
}) {
  const { t, font, fontScale } = useTheme();
  const s = fontScale;
  const base: Record<Variant, TextStyle> = {
    numeral: { fontFamily: font.cBlack, fontSize: type.numeral, lineHeight: type.numeral * 0.86, letterSpacing: -2 },
    display: { fontFamily: font.cBold, fontSize: type.display * s, lineHeight: type.display * s * 1.05 },
    title: { fontFamily: font.bold, fontSize: type.title * s, lineHeight: type.title * s * 1.15, letterSpacing: -0.2 },
    heading: { fontFamily: font.cBold, fontSize: type.heading * s, letterSpacing: 2, textTransform: "uppercase" },
    body: { fontFamily: font.regular, fontSize: type.body * s, lineHeight: type.body * s * 1.4 },
    strong: { fontFamily: font.semibold, fontSize: type.body * s, lineHeight: type.body * s * 1.3 },
    small: { fontFamily: font.regular, fontSize: type.small * s, lineHeight: type.small * s * 1.35 },
    caption: { fontFamily: font.cSemibold, fontSize: type.caption * s, letterSpacing: 1.4, textTransform: "uppercase" },
    entry: { fontFamily: font.semibold, fontSize: type.body * s, lineHeight: type.body * s * 1.2, color: t.blue },
    num: { fontFamily: font.cSemibold, fontSize: type.body * s, fontVariant: ["tabular-nums"] },
  };
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        { color: muted ? t.inkMuted : t.ink, fontVariant: ["tabular-nums"] },
        base[v],
        color ? { color } : null,
        center ? { textAlign: "center" } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// ---------- layout ----------

export function Screen({
  children,
  scroll = true,
  refreshControl,
  footer,
  edges = ["top"],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  footer?: ReactNode;
  edges?: ("top" | "bottom")[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { t } = useTheme();
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[{ paddingHorizontal: gutter, paddingBottom: space(10) }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, paddingHorizontal: gutter }, contentStyle]}>{children}</View>
  );
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.paper }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View role="main" style={{ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" }}>
          {body}
          {footer && (
            <View style={{ paddingHorizontal: gutter, paddingTop: space(3), paddingBottom: space(3), borderTopWidth: 1, borderColor: t.rule, backgroundColor: t.paper }}>
              {footer}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Stack screen top bar: back, inline title, optional trailing action. */
export function TopBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52, gap: space(2), marginHorizontal: -space(2) }}>
      <Pressable
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/today")))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={8}
        style={({ pressed }) => ({ width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}
      >
        <Icon name="back" color={t.ink} />
      </Pressable>
      <View style={{ flex: 1 }}>
        {title ? (
          <T v="strong" numberOfLines={1}>
            {title}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Page title for top-level tabs and stack screens. */
export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  const { t } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", paddingTop: space(3), paddingBottom: space(3), borderBottomWidth: 2, borderColor: t.ink, marginBottom: space(2) }}>
      <View style={{ flex: 1 }}>
        <T v="title" style={{ fontSize: 32, lineHeight: 36 }}>
          {title}
        </T>
        {sub ? <T v="caption" muted style={{ marginTop: space(1) }}>{sub}</T> : null}
      </View>
      {right}
    </View>
  );
}

/** Tracked condensed caps heading over an ink rule, the calendar's section head. */
export function SectionHead({ title, meta, count, action }: { title: string; meta?: string; count?: number; action?: ReactNode }) {
  const { t, font } = useTheme();
  return (
    <View
      accessibilityRole="header"
      style={{ flexDirection: "row", alignItems: "center", gap: space(2), paddingBottom: space(1.5), borderBottomWidth: 1, borderColor: t.ink, marginTop: space(6) }}
    >
      <T v="heading">{title}</T>
      {count !== undefined && count > 0 ? (
        <View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: t.red, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: t.onRed, fontFamily: font.cBold, fontSize: 13 }}>{count}</Text>
        </View>
      ) : null}
      <View style={{ flex: 1 }} />
      {meta ? <T v="small" muted>{meta}</T> : null}
      {action}
    </View>
  );
}

export function Rule({ strong, style }: { strong?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t } = useTheme();
  return <View style={[{ height: strong ? 2 : 1, backgroundColor: strong ? t.ink : t.rule }, style]} />;
}

/** A ruled list row. Pressable when onPress is given. */
export function Row({
  leading,
  title,
  subtitle,
  trailing,
  onPress,
  chevron = !!onPress,
  accessibilityLabel,
  minHeight = 60,
}: {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  accessibilityLabel?: string;
  minHeight?: number;
}) {
  const { t } = useTheme();
  const content = (pressed: boolean) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), minHeight, paddingVertical: space(2.5), borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 }}>
      {leading}
      <View style={{ flex: 1 }}>
        {typeof title === "string" ? <T v="strong">{title}</T> : title}
        {subtitle ? typeof subtitle === "string" ? <T v="small" muted style={{ marginTop: 2 }}>{subtitle}</T> : subtitle : null}
      </View>
      {trailing}
      {chevron ? <Icon name="chevronRight" size={18} color={t.inkMuted} /> : null}
    </View>
  );
  if (!onPress) return content(false);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {({ pressed }) => content(pressed)}
    </Pressable>
  );
}

/** A coloured rounded tile holding a white line icon: leading mark for settings and action rows. */
export function IconTile({ icon, color, size = 34 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} size={size * 0.56} color="#FFFFFF" strokeWidth={2} />
    </View>
  );
}

/** A tinted disc holding a 3D illustration: leading mark for content rows. */
export function ArtDisc({ name, tint, size = 40 }: { name: ArtName; tint: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
      <Art name={name} size={size * 0.62} />
    </View>
  );
}

// ---------- actions ----------

type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  loading,
  disabled,
  big,
  full = true,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  big?: boolean;
  full?: boolean;
  accessibilityLabel?: string;
}) {
  const { t, font, fontScale, isMember } = useTheme();
  const height = big || isMember ? memberTouch : 50;
  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: { bg: t.blue, fg: t.onBlue, border: t.blue },
    secondary: { bg: "transparent", fg: t.ink, border: t.ink },
    quiet: { bg: "transparent", fg: t.blue, border: "transparent" },
    danger: { bg: "transparent", fg: t.red, border: t.red },
  };
  const c = palette[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => ({
        height,
        alignSelf: full ? "stretch" : "flex-start",
        paddingHorizontal: space(5),
        borderRadius: radius.pill,
        backgroundColor: c.bg,
        borderWidth: variant === "quiet" ? 0 : 1.5,
        borderColor: c.border,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space(2),
        opacity: disabled ? 0.4 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
        marginTop: space(2),
      })}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={20 * Math.min(fontScale, 1.2)} color={c.fg} strokeWidth={2} /> : null}
          <Text style={{ color: c.fg, fontFamily: font.semibold, fontSize: (big || isMember ? 19 : 16) * Math.min(fontScale, 1.25) }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Small round icon button (44pt target) for toolbars. */
export function IconButton({ icon, label, onPress, tone }: { icon: IconName; label: string; onPress: () => void; tone?: "blue" | "ink" }) {
  const { t } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({ width: minTouch, height: minTouch, borderRadius: minTouch / 2, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? t.paperSunk : "transparent" })}
    >
      <Icon name={icon} color={tone === "blue" ? t.blue : t.ink} />
    </Pressable>
  );
}

/** The blue "Take" pill used in dose rows. */
export function TakeButton({ onPress, loading, label = "Take" }: { onPress: () => void; loading?: boolean; label?: string }) {
  const { t, font, isMember } = useTheme();
  const h = isMember ? memberTouch : 36;
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({ height: h, minWidth: isMember ? 112 : 76, paddingHorizontal: space(isMember ? 5 : 3), borderRadius: h / 2, backgroundColor: t.blue, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, transform: [{ scale: pressed ? 0.96 : 1 }] })}
    >
      {loading ? <ActivityIndicator size="small" color={t.onBlue} /> : (
        <>
          <Icon name="check" size={isMember ? 22 : 16} color={t.onBlue} strokeWidth={2.2} />
          <Text style={{ color: t.onBlue, fontFamily: font.semibold, fontSize: isMember ? 20 : 15 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

// ---------- status ----------

export type DoseState = "PENDING" | "TAKEN" | "MISSED" | "SKIPPED" | "UPCOMING" | "PLANNED";

/** Status as a tinted pill: drawn glyph plus a word, never colour alone. `bare` drops the pill (inside the pen ring). */
export function StatusWord({ state, bare }: { state: DoseState; bare?: boolean }) {
  const { t, font, fontScale } = useTheme();
  const map: Record<DoseState, { label: string; icon: IconName; color: string; bg: string }> = {
    TAKEN: { label: "Taken", icon: "check", color: t.green, bg: t.greenTint },
    MISSED: { label: "Missed", icon: "close", color: t.red, bg: t.redTint },
    SKIPPED: { label: "Skipped", icon: "skip", color: t.inkMuted, bg: t.paperSunk },
    PENDING: { label: "Due", icon: "clock", color: t.ink, bg: t.saffronTint },
    UPCOMING: { label: "Later", icon: "clock", color: t.inkMuted, bg: t.paperSunk },
    PLANNED: { label: "Planned", icon: "clock", color: t.inkMuted, bg: t.paperSunk },
  };
  const m = map[state];
  return (
    <View
      style={[{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4 }, bare ? null : { backgroundColor: m.bg, borderRadius: radius.pill, paddingHorizontal: 10, minHeight: 28 * Math.min(fontScale, 1.3) }]}
      accessibilityLabel={m.label}
    >
      <Icon name={m.icon} size={15 * fontScale} color={m.color} strokeWidth={2.4} />
      <Text style={{ color: m.color, fontFamily: font.cBold, fontSize: 14 * fontScale, letterSpacing: 1, textTransform: "uppercase" }}>{m.label}</Text>
    </View>
  );
}

/** Hand-drawn red pen ring around its child: the calendar's "don't forget" mark. */
export function PenRing({ children, color }: { children: ReactNode; color?: string }) {
  const { t } = useTheme();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 6, marginRight: 4 }}>
      <View style={{ position: "absolute", left: -4, right: -4, top: -4, bottom: -4, pointerEvents: "none" }}>
        <Svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
          <Path
            d="M86 7C66 0 22 1 8 12C-3 22 18 38 52 37C84 36 100 25 96 14C93 6 77 2 58 4"
            fill="none"
            stroke={color ?? t.red}
            strokeWidth={1.7}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

// ---------- people ----------

export function hueFor(seed: string, dark: boolean): Hue {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const set = memberHues[dark ? "dark" : "light"];
  return set[h % set.length];
}

/** Two letters, so family names that share an initial (Amma, Appa, Aarav) stay distinct. */
export function monogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const w = words[0] ?? "?";
  return w.charAt(0).toUpperCase() + w.charAt(1).toLowerCase();
}

/** Marker-tint disc with a monogram, for people without a 3D portrait (the signed-in caregiver). */
export function Avatar({ name, size = 32, seed }: { name: string; size?: number; seed?: string }) {
  const { font, dark } = useTheme();
  const hue = hueFor(seed ?? name, dark);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: hue.tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: hue.ink, fontFamily: font.cBold, fontSize: size * 0.42, letterSpacing: 0.3 }}>{monogram(name)}</Text>
    </View>
  );
}

// ---------- forms ----------

export function Field({ label, error, hint, ...props }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const { t, font, fontScale } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginTop: space(5) }}>
      <T v="caption" muted>{label}</T>
      <TextInput
        placeholderTextColor={t.placeholder}
        selectionColor={t.blue}
        cursorColor={t.blue}
        accessibilityLabel={label}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          {
            minHeight: 48,
            borderBottomWidth: focused ? 2 : 1,
            borderColor: error ? t.red : focused ? t.blue : t.ink,
            color: t.ink,
            fontFamily: font.medium,
            fontSize: 18 * fontScale,
            paddingVertical: space(2),
            paddingHorizontal: 0,
          },
          Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null,
        ]}
      />
      {error ? <InlineError text={error} /> : hint ? <T v="small" muted style={{ marginTop: space(1.5) }}>{hint}</T> : null}
    </View>
  );
}

/** A form value chosen from a picker: looks like a field, opens a sheet. */
export function PickerField({ label, value, placeholder, onPress, icon = "chevronDown", error }: { label: string; value?: string; placeholder: string; onPress: () => void; icon?: IconName; error?: string }) {
  const { t, font, fontScale } = useTheme();
  return (
    <View style={{ marginTop: space(5) }}>
      <T v="caption" muted>{label}</T>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? placeholder}`}
        style={({ pressed }) => ({ minHeight: 48, borderBottomWidth: 1, borderColor: error ? t.red : t.ink, flexDirection: "row", alignItems: "center", opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={{ flex: 1, color: value ? t.ink : t.placeholder, fontFamily: font.medium, fontSize: 18 * fontScale }}>{value ?? placeholder}</Text>
        <Icon name={icon} size={20} color={t.inkMuted} />
      </Pressable>
      {error ? <InlineError text={error} /> : null}
    </View>
  );
}

export function InlineError({ text }: { text?: string }) {
  const { t } = useTheme();
  if (!text) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), marginTop: space(2) }} accessibilityLiveRegion="polite">
      <Icon name="urgent" size={16} color={t.red} />
      <T v="small" color={t.red} style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

/** Selectable chip. Selected chips are circled in ballpoint blue with a check. */
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  const { t, font, fontScale } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        minHeight: minTouch,
        paddingHorizontal: space(4),
        borderRadius: radius.pill,
        borderWidth: 1.5,
        borderColor: selected ? t.blue : t.rule,
        backgroundColor: selected ? t.blueTint : pressed ? t.paperSunk : t.paper,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      })}
    >
      {selected ? <Icon name="check" size={16} color={t.blue} strokeWidth={2.4} /> : icon ? <Icon name={icon} size={16} color={t.ink} /> : null}
      <Text style={{ color: selected ? t.blue : t.ink, fontFamily: font.semibold, fontSize: 15 * Math.min(fontScale, 1.2) }}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(2), marginTop: space(2) }}>{children}</View>;
}

/** − value + for counts, no typing. */
export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, unit }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string; unit?: string }) {
  const { t, font } = useTheme();
  const btn = (icon: IconName, delta: number, a11y: string) => {
    const disabled = delta < 0 ? value <= min : value >= max;
    return (
      <Pressable
        onPress={() => onChange(Math.min(max, Math.max(min, value + delta)))}
        onLongPress={() => onChange(Math.min(max, Math.max(min, value + delta * 10)))}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: t.blueTint, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : pressed ? 0.6 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}
      >
        <Icon name={icon} size={20} color={t.blue} strokeWidth={2.2} />
      </Pressable>
    );
  };
  return (
    <View style={{ marginTop: space(5) }}>
      <T v="caption" muted>{label}</T>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(4), marginTop: space(2) }} accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ""}`}>
        {btn("minus", -step, `Decrease ${label}`)}
        <View style={{ minWidth: 72, alignItems: "center" }}>
          <Text style={{ fontFamily: font.cBold, fontSize: 34, color: t.ink, fontVariant: ["tabular-nums"] }}>{value}</Text>
          {unit ? <T v="caption" muted>{unit}</T> : null}
        </View>
        {btn("plus", step, `Increase ${label}`)}
      </View>
    </View>
  );
}

export function Toggle({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { t } = useTheme();
  return (
    <Row
      title={label}
      subtitle={detail}
      trailing={<Switch value={value} onValueChange={onChange} trackColor={{ true: t.blue, false: t.rule }} thumbColor="#FFFFFF" {...(Platform.OS === "web" ? ({ activeThumbColor: "#FFFFFF" } as object) : {})} accessibilityLabel={label} />}
    />
  );
}

/** Ruled segmented control for switching views within a screen. */
export function Segmented<K extends string>({ options, value, onChange, big }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; big?: boolean }) {
  const { t, font, fontScale } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: t.paperSunk, borderRadius: radius.pill, padding: 4, marginTop: space(4) }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, minHeight: big ? memberTouch : 40, borderRadius: radius.pill, backgroundColor: on ? t.blue : "transparent", alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: on ? t.onBlue : t.ink, fontFamily: font.semibold, fontSize: (big ? 20 : 15) * Math.min(fontScale, 1.2) }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- feedback ----------

export function Notice({ tone = "info", title, text, action, art }: { tone?: "info" | "urgent" | "attention" | "success"; title?: string; text: string; action?: ReactNode; art?: ArtName }) {
  const { t } = useTheme();
  const bg = tone === "urgent" ? t.redTint : tone === "attention" ? t.saffronTint : tone === "success" ? t.greenTint : t.blueTint;
  const icon: IconName = tone === "urgent" ? "urgent" : tone === "attention" ? "attention" : tone === "success" ? "check" : "info";
  const iconColor = tone === "urgent" ? t.red : tone === "attention" ? t.saffron : tone === "success" ? t.green : t.blue;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.card, padding: space(4), marginTop: space(4), flexDirection: "row", alignItems: art ? "center" : "flex-start", gap: space(3) }}>
      {art ? <Art name={art} size={40} /> : <Icon name={icon} size={22} color={iconColor} />}
      <View style={{ flex: 1 }}>
        {title ? <T v="strong">{title}</T> : null}
        <T v="small" style={{ marginTop: title ? 2 : 0 }}>{text}</T>
        {action}
      </View>
    </View>
  );
}

export function EmptyState({ title, text, action, art }: { title: string; text: string; action?: ReactNode; art?: ArtName }) {
  const { t } = useTheme();
  return (
    <View style={{ paddingVertical: space(8), paddingHorizontal: space(2), borderBottomWidth: 1, borderColor: t.rule, alignItems: "flex-start" }}>
      {art ? <Art name={art} size={56} style={{ marginBottom: space(3) }} /> : null}
      <T v="strong">{title}</T>
      <T v="small" muted style={{ marginTop: space(1), maxWidth: 420 }}>{text}</T>
      {action ? <View style={{ alignSelf: "stretch" }}>{action}</View> : null}
    </View>
  );
}

/** Loading placeholders shaped like ruled rows. */
export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  const { t } = useTheme();
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: space(3), height: 60, borderBottomWidth: 1, borderColor: t.rule }}>
          <View style={{ width: 48, height: 14, borderRadius: 4, backgroundColor: t.paperSunk }} />
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.paperSunk }} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ width: "60%", height: 12, borderRadius: 4, backgroundColor: t.paperSunk }} />
            <View style={{ width: "30%", height: 10, borderRadius: 4, backgroundColor: t.paperSunk }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ErrorRetry({ text = "Could not load this. Check your connection.", onRetry }: { text?: string; onRetry: () => void }) {
  return <Notice tone="urgent" text={text} action={<Button label="Try again" variant="secondary" onPress={onRetry} full={false} />} />;
}

// ---------- sheet ----------

export function Sheet({
  visible,
  onClose,
  title,
  children,
  onDone,
  doneLabel = "Done",
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  onDone?: () => void;
  doneLabel?: string;
}) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: t.scrim }} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
      <View
        style={{
          backgroundColor: t.paper,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingHorizontal: gutter,
          paddingBottom: Math.max(insets.bottom, space(5)),
          maxHeight: "88%",
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
        }}
      >
        <View style={{ alignItems: "center", paddingTop: space(2) }}>
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: t.rule }} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52, borderBottomWidth: 2, borderColor: t.ink }}>
          {onDone ? (
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={8} style={{ minHeight: minTouch, justifyContent: "center", minWidth: 64 }}>
              <T v="strong" muted>Cancel</T>
            </Pressable>
          ) : (
            <View style={{ minWidth: 64 }} />
          )}
          <T v="strong" center style={{ flex: 1 }}>{title}</T>
          <Pressable onPress={onDone ?? onClose} accessibilityRole="button" hitSlop={8} style={{ minHeight: minTouch, justifyContent: "center", alignItems: "flex-end", minWidth: 64 }}>
            <T v="strong" color={t.blue}>{onDone ? doneLabel : "Close"}</T>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: space(4) }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}
