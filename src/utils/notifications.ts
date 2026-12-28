const NOTIF_PREF_KEY = 'team_elite_notif_v1';

export function isNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationsSupported()) return 'unsupported';
  return Notification.permission;
}

export function isNotificationsEnabled(): boolean {
  if (!isNotificationsSupported()) return false;
  return (
    Notification.permission === 'granted' &&
    localStorage.getItem(NOTIF_PREF_KEY) !== 'off'
  );
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNotificationsSupported()) return false;
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      localStorage.setItem(NOTIF_PREF_KEY, 'on');
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function setNotificationsMuted(muted: boolean): void {
  localStorage.setItem(NOTIF_PREF_KEY, muted ? 'off' : 'on');
}

export function sendLocalNotification(title: string, body: string): void {
  if (!isNotificationsEnabled()) return;
  try {
    // Prefer service worker notification when available (works cleanly on Android PWA!)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) =>
          reg.showNotification(title, {
            body,
            icon: '/icon-192.jpeg',
            badge: '/icon-192.jpeg',
            tag: `team-elite-${Date.now()}`,
          })
        )
        .catch(() => {
          new Notification(title, { body, icon: '/icon-192.jpeg' });
        });
    } else {
      new Notification(title, { body, icon: '/icon-192.jpeg' });
    }
  } catch {
    // Ignore blocked notification errors
  }
}
