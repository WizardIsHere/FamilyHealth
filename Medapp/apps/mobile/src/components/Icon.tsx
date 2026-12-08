import Svg, { Circle, G, Path, Rect } from "react-native-svg";

// One authored line set: 24-unit grid, round caps and joins, one stroke weight.
// Two glyphs are filled by design: "urgent" (red disc) and "attention" (saffron triangle),
// the calendar's printed marks for what cannot wait.

export type IconName =
  | "today" | "family" | "reports" | "settings" | "check" | "close" | "clock" | "chevronRight"
  | "chevronLeft" | "chevronDown" | "plus" | "minus" | "camera" | "image" | "pill" | "syringe"
  | "trash" | "edit" | "download" | "logout" | "key" | "userPlus" | "eye" | "bell" | "back"
  | "skip" | "shield" | "document" | "link" | "moon" | "trend" | "info" | "urgent" | "attention"
  | "speaker" | "stop" | "undo" | "share" | "note" | "phone";

type Props = { name: IconName; size?: number; color: string; strokeWidth?: number; accent?: string };

export function Icon({ name, size = 24, color, strokeWidth = 1.7, accent }: Props) {
  const p = { stroke: color, strokeWidth, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const body = (() => {
    switch (name) {
      case "today":
        return (<><Rect x={3.5} y={5} width={17} height={15.5} rx={1.5} {...p} /><Path d="M3.5 9.5h17M8 3v4M16 3v4M10 14.5h4" {...p} /></>);
      case "family":
        return (<><Circle cx={9} cy={8} r={3.2} {...p} /><Path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6" {...p} /><Circle cx={16.8} cy={9} r={2.5} {...p} /><Path d="M16 14.1c2.9.2 5 2.4 5 5.9" {...p} /></>);
      case "reports":
      case "document":
        return (<><Path d="M6 3h8l4 4v14H6z" {...p} /><Path d="M14 3v4h4M9 12h6M9 16h6" {...p} /></>);
      case "settings":
        return (<><Path d="M4 7h10M18 7h2M4 17h4M12 17h8" {...p} /><Circle cx={16} cy={7} r={2} {...p} /><Circle cx={10} cy={17} r={2} {...p} /></>);
      case "check":
        return <Path d="M4.5 12.5l4.8 4.6L19.5 6.8" {...p} />;
      case "close":
        return <Path d="M6 6l12 12M18 6L6 18" {...p} />;
      case "skip":
        return (<><Circle cx={12} cy={12} r={8.5} {...p} /><Path d="M8 12h8" {...p} /></>);
      case "clock":
        return (<><Circle cx={12} cy={12} r={8.5} {...p} /><Path d="M12 7.5V12l3 2.2" {...p} /></>);
      case "chevronRight":
        return <Path d="M9.5 5.5l6.5 6.5-6.5 6.5" {...p} />;
      case "chevronLeft":
        return <Path d="M14.5 5.5L8 12l6.5 6.5" {...p} />;
      case "chevronDown":
        return <Path d="M5.5 9.5L12 16l6.5-6.5" {...p} />;
      case "back":
        return <Path d="M19 12H5M11 6l-6 6 6 6" {...p} />;
      case "plus":
        return <Path d="M12 5v14M5 12h14" {...p} />;
      case "minus":
        return <Path d="M5 12h14" {...p} />;
      case "camera":
        return (<><Path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z" {...p} /><Circle cx={12} cy={13.3} r={3.4} {...p} /></>);
      case "image":
        return (<><Rect x={3.5} y={4.5} width={17} height={15} rx={1.5} {...p} /><Circle cx={9} cy={9.5} r={1.6} {...p} /><Path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" {...p} /></>);
      case "pill":
        return (
          <G transform="rotate(-45 12 12)">
            <Path d="M12 7H7.5a5 5 0 0 0 0 10H12z" fill={color} />
            <Rect x={2.5} y={7} width={19} height={10} rx={5} {...p} />
          </G>
        );
      case "syringe":
        return <Path d="M15 3.5l5.5 5.5M17.8 6.2L8.6 15.4l-3.3.3.3-3.3 9.2-9.2M11 10l3 3M5.6 18.4L3.5 20.5M9 9l1.6 1.6" {...p} />;
      case "trash":
        return <Path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" {...p} />;
      case "edit":
        return <Path d="M4 20l1-4.2L15.6 5.2a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19zM13.8 7l3.2 3.2" {...p} />;
      case "download":
        return <Path d="M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15" {...p} />;
      case "logout":
        return <Path d="M14 4.5H5v15h9M10 12h10M16.5 8.5L20 12l-3.5 3.5" {...p} />;
      case "key":
        return (<><Circle cx={8} cy={14} r={4} {...p} /><Path d="M11 11.2L19.5 3M16.5 6l2.5 2.5M14 8.5l2 2" {...p} /></>);
      case "userPlus":
        return (<><Circle cx={10} cy={8} r={3.4} {...p} /><Path d="M3.5 20c0-3.6 2.9-6.2 6.5-6.2 1.6 0 3 .5 4.1 1.3M18 13.5v6M15 16.5h6" {...p} /></>);
      case "eye":
        return (<><Path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" {...p} /><Circle cx={12} cy={12} r={3} {...p} /></>);
      case "speaker":
        return <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" {...p} />;
      case "stop":
        return <Rect x={6.5} y={6.5} width={11} height={11} rx={1.5} {...p} />;
      case "undo":
        return <Path d="M9 5.5L4.5 10 9 14.5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3" {...p} />;
      case "share":
        return (<><Path d="M12 3.5v11M8 7.5l4-4 4 4" {...p} /><Path d="M7.5 10.5H5.5v10h13v-10h-2" {...p} /></>);
      case "phone":
        return <Path d="M6.6 3.5h3l1.5 4-2 1.3a10.5 10.5 0 0 0 5.1 5.1l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z" {...p} />;
      case "note":
        return (<><Path d="M4.5 5h15v10.5h-8.5L6.5 19.5v-4h-2z" {...p} /><Path d="M8.5 9h7M8.5 12h4.5" {...p} /></>);
      case "bell":
        return <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 1.8H4.2zM10 20.5a2 2 0 0 0 4 0" {...p} />;
      case "shield":
        return <Path d="M12 3.5l7 2.6v5.4c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6.1zM9 12l2.2 2.2L15.5 10" {...p} />;
      case "link":
        return <Path d="M10 14l4-4M8.5 11.5L6 14a3.5 3.5 0 0 0 5 5l2.5-2.5M15.5 12.5L18 10a3.5 3.5 0 0 0-5-5l-2.5 2.5" {...p} />;
      case "moon":
        return <Path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" {...p} />;
      case "trend":
        return <Path d="M3.5 17l5.5-5.5 3.5 3.5 7.5-7.5M15 7.5h5v5" {...p} />;
      case "info":
        return (<><Circle cx={12} cy={12} r={8.5} {...p} /><Path d="M12 11v5.5M12 7.8v.2" {...p} /></>);
      case "urgent":
        return (<><Circle cx={12} cy={12} r={10.5} fill={accent ?? color} /><Path d="M12 6.8v7" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" /><Circle cx={12} cy={17.4} r={1.4} fill="#FFFFFF" /></>);
      case "attention":
        return (<><Path d="M12 2.2L22.8 21H1.2z" fill={accent ?? color} stroke={accent ?? color} strokeLinejoin="round" /><Path d="M12 9v5.4" stroke="#161616" strokeWidth={2.2} strokeLinecap="round" /><Circle cx={12} cy={17.6} r={1.3} fill="#161616" /></>);
    }
  })();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}
