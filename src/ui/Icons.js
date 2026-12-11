// The web game's line icons, drawn with react-native-svg.
import Svg, { Path, Circle } from 'react-native-svg';
import { C } from './theme';

function Line({ size = 22, color = C.cream, width = 2.2, children }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export const PauseIcon = (p) => <Line {...p}><Path d="M8 5v14M16 5v14" /></Line>;
export const SettingsIcon = (p) => (
  <Line {...p}>
    <Path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
    <Circle cx="15" cy="7" r="2" fill={C.navyDeep} />
    <Circle cx="9" cy="12" r="2" fill={C.navyDeep} />
    <Circle cx="17" cy="17" r="2" fill={C.navyDeep} />
  </Line>
);
export const CloseIcon = (p) => <Line {...p}><Path d="M6 6l12 12M18 6L6 18" /></Line>;
export const LeftIcon = (p) => <Line {...p}><Path d="M15 5l-7 7 7 7" /></Line>;
export const RightIcon = (p) => <Line {...p}><Path d="M9 5l7 7-7 7" /></Line>;
export const DownIcon = (p) => <Line {...p}><Path d="M5 9l7 7 7-7" /></Line>;
export const RotateIcon = (p) => <Line {...p}><Path d="M19 12a7 7 0 1 1-2.5-5.36" /><Path d="M19 4v5h-5" /></Line>;
export const DropIcon = (p) => <Line {...p}><Path d="M12 3v12M6 10l6 6 6-6M5 20h14" /></Line>;
