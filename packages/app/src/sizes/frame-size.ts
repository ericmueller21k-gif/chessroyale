import { acrossWidth } from "../tablet-across.ts";

/**
 * A key size's frame on the sizes page: its own size, or, for a touch screen the browser lays out at the laptop's width (a tablet on its
 * side: tablet-across.ts's own rule), that width and the height it scales to. `screen`: the `&screen=` the frame is told (device.ts), when
 * it isn't the frame's own size.
 */
export function frameSize(s: { width: number; height: number; mobile: boolean }): { width: number; height: number; screen: string | null } {
  const across = s.mobile ? acrossWidth({ touchNoHover: true, landscape: s.width > s.height, screenW: s.width, screenH: s.height }) : null;
  if (across === null) return { width: s.width, height: s.height, screen: null };
  return { width: across, height: Math.round((s.height * across) / s.width), screen: `${s.width}x${s.height}` };
}
