import { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./theme/useTheme";
import { radius, space, minTouch, shadow } from "./theme/tokens";

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const style = {
    flexGrow: 1,
    backgroundColor: t.bg,
    paddingTop: insets.top + space(4),
    paddingBottom: insets.bottom + space(4),
    paddingHorizontal: space(5),
  };
  if (!scroll) return <View style={[style, { flex: 1 }]}>{children}</View>;
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={style} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const { t, fontScale, font } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={{ color: t.text, fontFamily: font.heading, fontSize: 28 * fontScale, marginBottom: space(4), letterSpacing: -0.3 }}
    >
      {children}
    </Text>
  );
}

// A small icon-badged section header, used to break long screens into readable chunks.
export function SectionHeading({ icon, children }: { icon: keyof typeof Ionicons.glyphMap; children: ReactNode }) {
  const { t, fontScale, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), marginTop: space(5), marginBottom: space(3) }}>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 10,
          backgroundColor: t.accent + "1A",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={16 * fontScale} color={t.accent} />
      </View>
      <Text style={{ color: t.text, fontFamily: font.headingSemibold, fontSize: 19 * fontScale }}>{children}</Text>
    </View>
  );
}

export function Body({
  children,
  muted = false,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  style?: TextStyle;
}) {
  const { t, fontScale, font } = useTheme();
  return (
    <Text
      style={[
        {
          color: muted ? t.textMuted : t.text,
          fontFamily: font.regular,
          fontSize: 16 * fontScale,
          lineHeight: 22 * fontScale,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  big = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  big?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { t, fontScale, font } = useTheme();
  const primary = variant === "primary";
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      hitSlop={8}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          gap: space(2),
          backgroundColor: primary ? t.accent : t.surface,
          borderWidth: primary ? 0 : 1,
          borderColor: t.border,
          borderRadius: radius.pill,
          minHeight: big ? 64 : minTouch + 4,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: space(6),
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
          marginTop: space(3),
        },
        primary && !isDisabled && shadow.card,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? t.accentText : t.text} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={(big ? 22 : 18) * fontScale} color={primary ? t.accentText : t.text} />}
          <Text
            style={{
              color: primary ? t.accentText : t.text,
              fontFamily: font.semibold,
              fontSize: (big ? 20 : 16) * fontScale,
            }}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string; error?: string }) {
  const { t, fontScale, font } = useTheme();
  const { label, error, ...inputProps } = props;
  return (
    <View style={{ marginBottom: space(3) }}>
      <Text style={{ color: t.textMuted, fontFamily: font.medium, fontSize: 14 * fontScale, marginBottom: space(1) }}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={t.textMuted}
        accessibilityLabel={label}
        {...inputProps}
        style={{
          borderWidth: 1,
          borderColor: error ? t.danger : t.border,
          borderRadius: radius.card,
          backgroundColor: t.surface,
          color: t.text,
          fontFamily: font.regular,
          paddingHorizontal: space(3),
          minHeight: minTouch + 4,
          fontSize: 16 * fontScale,
        }}
      />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  const { t, fontScale, font } = useTheme();
  if (!children) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={{ color: t.danger, fontFamily: font.medium, fontSize: 14 * fontScale, marginTop: space(2) }}
    >
      {children}
    </Text>
  );
}

export function Card({ children }: { children: ReactNode }) {
  const { t } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.surface,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: t.border,
          padding: space(4),
          marginBottom: space(3),
        },
        shadow.card,
      ]}
    >
      {children}
    </View>
  );
}

const STATUS = {
  red: { icon: "alert-circle" as const, label: "Needs attention" },
  amber: { icon: "time" as const, label: "Due soon" },
  green: { icon: "checkmark-circle" as const, label: "On track" },
};

// Color is never the only signal: icon + label always accompany the status color.
// Rendered as a soft-tinted pill rather than bare text, so status reads at a glance.
export function StatusBadge({ status, label: labelOverride }: { status: "red" | "amber" | "green"; label?: string }) {
  const { t, fontScale, font } = useTheme();
  const c = status === "red" ? t.danger : status === "amber" ? t.warning : t.success;
  const { icon, label: defaultLabel } = STATUS[status];
  const label = labelOverride ?? defaultLabel;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space(1),
        backgroundColor: c + "17",
        paddingVertical: space(1),
        paddingHorizontal: space(2),
        borderRadius: radius.pill,
      }}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={14 * fontScale} color={c} />
      <Text style={{ color: c, fontFamily: font.semibold, fontSize: 12.5 * fontScale }}>{label}</Text>
    </View>
  );
}

// Deterministic warm accent + initial, so member cards feel personal rather than generic.
const AVATAR_PALETTE = ["#C2410C", "#059669", "#B45309", "#0E7490", "#9D174D", "#4D7C0F"];

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const { font } = useTheme();
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const bg = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#FFFFFF", fontFamily: font.headingSemibold, fontSize: size * 0.42 }}>{initial}</Text>
    </View>
  );
}

export function Checkbox({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  const { t, font, fontScale } = useTheme();
  return (
    <Pressable
      onPress={onToggle}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={{ flexDirection: "row", alignItems: "center", gap: space(2), minHeight: minTouch }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? t.accent : t.border,
          backgroundColor: checked ? t.accent : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {checked && <Ionicons name="checkmark" size={16} color={t.accentText} />}
      </View>
      <Text style={{ color: t.text, fontFamily: font.regular, fontSize: 16 * fontScale, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}
