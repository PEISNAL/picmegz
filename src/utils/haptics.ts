/**
 * Subtle tactile haptic feedback for supported mobile / touch devices.
 * Safely no-ops on desktop browsers or devices without Vibration API.
 */
export function haptic(style: 'tick' | 'light' | 'medium' = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (style === 'tick') navigator.vibrate(6);
    else if (style === 'light') navigator.vibrate(10);
    else navigator.vibrate(16);
  } catch {
    // ignore unsupported environments
  }
}
