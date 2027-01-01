export type IntroTiming = {
  intro_start_seconds: number | null;
  intro_end_seconds: number | null;
};

// An absent pair is different from invalid or partial timing.
export function parseIntroTiming(startText: string, endText: string, duration: number | null): IntroTiming | null {
  const start = startText.trim(), end = endText.trim();
  if (!start && !end) return {intro_start_seconds: null, intro_end_seconds: null};
  if (!start || !end) return null;
  const a = Number(start), b = Number(end);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || a >= b || b >= 86400 ||
      (duration !== null && duration > 0 && b >= duration)) return null;
  return {intro_start_seconds: a, intro_end_seconds: b};
}

// Never skip beyond the actual loaded video's duration or outside the marked intro.
export function getIntroSkipTarget(
  timing: Partial<IntroTiming> | undefined, position: number, duration: number
): number | null {
  const a = timing?.intro_start_seconds, b = timing?.intro_end_seconds;
  if (typeof a !== 'number' || typeof b !== 'number' || !Number.isInteger(a) || !Number.isInteger(b) ||
      a < 0 || b <= a || b >= 86400 || !Number.isFinite(duration) || b >= duration ||
      !Number.isFinite(position) || position < a || position >= b) return null;
  return b;
}

// Auto-skip only during active playback, once per session; manual rewinds remain possible.
export function getAutomaticIntroTarget(
  timing: Partial<IntroTiming> | undefined, position: number, duration: number,
  options: {enabled: boolean; alreadySkipped: boolean; ready: boolean; playing: boolean; seeking: boolean}
): number | null {
  if (!options.enabled || options.alreadySkipped || !options.ready || !options.playing || options.seeking) return null;
  return getIntroSkipTarget(timing, position, duration);
}
