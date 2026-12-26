export type MobilePlatform = 'ios' | 'android';

export function getMobilePlatform(): MobilePlatform | null {
  const { userAgent, maxTouchPoints } = navigator;
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  // iPadOS reports itself as a Mac.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  return null;
}

export function isInstalledApp(): boolean {
  // Older iOS versions only expose navigator.standalone.
  if ((navigator as { standalone?: boolean }).standalone) return true;
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  );
}

/** The platform to show install steps for, or null when there is no need to. */
export const getInstallPlatform = (): MobilePlatform | null =>
  isInstalledApp() ? null : getMobilePlatform();
