/**
 * BetonIQ concrete-trade icons for mobile (react-native-svg), matching the web
 * set in apps/admin/src/components/icons.tsx: outline plus a soft duotone fill.
 */
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number; color?: string };

function Frame({ size = 22, color = '#ECD09C', children }: IconProps & { children: (c: string) => React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {children(color)}
    </Svg>
  );
}

const soft = (c: string) => ({ fill: c, fillOpacity: 0.2, stroke: 'none' as const });

export const Icons = {
  sample: (p: IconProps) => (
    <Frame {...p}>
      {(c) => (
        <>
          <Path d="M4 6.5c0-1.1 1.8-2 4-2s4 .9 4 2V18c0 1.1-1.8 2-4 2s-4-.9-4-2Z" {...soft(c)} />
          <Ellipse cx="8" cy="6.5" rx="4" ry="2" />
          <Path d="M4 6.5V18c0 1.1 1.8 2 4 2s4-.9 4-2V6.5" />
          <Rect x="14.5" y="13" width="6" height="7" rx="0.8" />
        </>
      )}
    </Frame>
  ),
  lab: (p: IconProps) => (
    <Frame {...p}>
      {(c) => (
        <>
          <Path d="M9.5 11.5h5v5h-5Z" {...soft(c)} />
          <Path d="M4 21V5M20 21V5M3 4h18M3 21h18M8 8h8M12 4v4M8 18.5h8" />
          <Rect x="9.5" y="11.5" width="5" height="5" rx="0.5" />
        </>
      )}
    </Frame>
  ),
  field: (p: IconProps) => (
    <Frame {...p}>
      {(c) => (
        <>
          <Path d="M8.5 6h5l3 13h-11Z" {...soft(c)} />
          <Path d="M8.5 6h5l3 13h-11Z" />
          <Path d="M3.5 19h17M7.5 3.5h7M20 4v11M18.5 7h1.5M18.5 10h1.5M18.5 13h1.5" />
        </>
      )}
    </Frame>
  ),
  quality: (p: IconProps) => (
    <Frame {...p}>
      {(c) => (
        <>
          <Path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6Z" {...soft(c)} />
          <Path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6l-8-3Z" />
          <Path d="m9 12 2 2 4-4" />
        </>
      )}
    </Frame>
  ),
  check: (p: IconProps) => <Frame {...p}>{() => <Path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth={3} />}</Frame>,
  arrowRight: (p: IconProps) => <Frame {...p}>{() => <Path d="M5 12h14M13 6l6 6-6 6" />}</Frame>,
};

const NAVY = '#172126';
const NAVY_SOFT = '#1B3A5C';
const CYAN = '#ECD09C';
const LIME = '#E6D787';
const ICE = '#DBE5EC';

/** Ready-mix truck with a striped drum (empty states). */
export function MixerArt({ width = 160 }: { width?: number }) {
  return (
    <Svg width={width} height={(width * 120) / 200} viewBox="0 0 200 120">
      <Ellipse cx="100" cy="106" rx="86" ry="6" fill={ICE} />
      <Path d="M22 84h120v10H22z" fill={NAVY_SOFT} />
      <Ellipse cx="82" cy="58" rx="46" ry="26" fill={NAVY} transform="rotate(-12 82 58)" />
      <Path
        d="M52 40c10 12 10 28 0 38M70 34c10 14 10 34 0 48M88 33c10 14 10 36 0 50M106 36c8 12 8 30 0 44"
        stroke={CYAN}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
        transform="rotate(-12 82 58)"
      />
      <Path d="M142 56h22l14 18v20h-36z" fill={NAVY} />
      <Path d="M148 61h14l9 12h-23z" fill={CYAN} opacity={0.85} />
      {[48, 80, 160].map((x) => (
        <Circle key={x} cx={x} cy="96" r="10" fill={NAVY} />
      ))}
      {[48, 80, 160].map((x) => (
        <Circle key={`h${x}`} cx={x} cy="96" r="4" fill={ICE} />
      ))}
      <Path d="M128 34l14-8" stroke={LIME} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}
