import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { encode } from "uqr";

/**
 * A QR code as one SVG path. Always black on white with a quiet zone, whatever the
 * theme, because that is what phone cameras read most reliably.
 */
export function QrCode({ value, size = 200, label }: { value: string; size?: number; label: string }) {
  const { path, n } = useMemo(() => {
    const qr = encode(value, { ecc: "M", border: 2 });
    // One rectangle per run of dark modules in a row: fewer edges to blur.
    let d = "";
    qr.data.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue;
        let end = x;
        while (end + 1 < row.length && row[end + 1]) end++;
        d += `M${x} ${y}h${end - x + 1}v1h-${end - x + 1}z`;
        x = end;
      }
    });
    return { path: d, n: qr.size };
  }, [value]);
  // A whole number of pixels per module, so module edges land on pixel edges.
  const px = Math.max(1, Math.floor(size / n)) * n;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: px, height: px }}>
      <Svg width={px} height={px} viewBox={`0 0 ${n} ${n}`}>
        <Rect x={0} y={0} width={n} height={n} fill="#FFFFFF" />
        <Path d={path} fill="#000000" />
      </Svg>
    </View>
  );
}
