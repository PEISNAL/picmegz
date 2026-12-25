import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export type HapticStyle = 'tick' | 'light' | 'medium' | 'heavy' | 'success';

/**
 * Native linear-motor haptic feedback via @capacitor/haptics on Android/iOS APK,
 * with graceful Web Vibration API fallback on mobile browsers.
 */
export function haptic(style: HapticStyle = 'light'): void {
  try {
    if (Capacitor.isNativePlatform()) {
      switch (style) {
        case 'tick':
          void Haptics.selectionChanged();
          return;
        case 'light':
          void Haptics.impact({ style: ImpactStyle.Light });
          return;
        case 'medium':
          void Haptics.impact({ style: ImpactStyle.Medium });
          return;
        case 'heavy':
          void Haptics.impact({ style: ImpactStyle.Heavy });
          return;
        case 'success':
          void Haptics.notification({ type: NotificationType.Success });
          return;
      }
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (style === 'tick') navigator.vibrate(6);
      else if (style === 'light') navigator.vibrate(10);
      else if (style === 'medium') navigator.vibrate(16);
      else if (style === 'heavy') navigator.vibrate(24);
      else navigator.vibrate([10, 30, 14]);
    }
  } catch {
    // safely ignore on unsupported platforms
  }
}
