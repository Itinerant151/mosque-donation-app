import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export const DEFAULTS = { jumuah: false, jumuahTime: '10:00', eid: false, eidShift: 0, gifts: [] };
const { WEEKLY, MONTHLY, DATE } = Notifications.SchedulableTriggerInputTypes;

const keyFor = (user) => `reminders_${String(user.id ?? user.email).replace(/[^A-Za-z0-9._-]/g, '_')}`;

export async function loadReminders(user) {
  try {
    const saved = await SecureStore.getItemAsync(keyFor(user));
    return { ...DEFAULTS, ...JSON.parse(saved || '{}') };
  } catch {
    return DEFAULTS;
  }
}

async function allowed() {
  if (Platform.OS === 'web') return false;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Reminders', importance: Notifications.AndroidImportance.HIGH,
    });
  } catch {
    // some versions of Expo Go cannot create a channel; the default one is used
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

const add = (title, body, trigger) => Notifications.scheduleNotificationAsync({
  content: { title, body, data: { page: 'reminders' } },
  trigger: { channelId: 'default', ...trigger },
});

const api = async (path) => (await (await fetch(`https://api.aladhan.com/v1/${path}`)).json()).data;

// The next Eid days, converted from the Islamic calendar. The shift follows local moon sighting.
async function eidDays(shift) {
  const t = new Date();
  const today = await api(`gToH/${t.getDate()}-${t.getMonth() + 1}-${t.getFullYear()}`);
  const year = Number(today.hijri.year);
  const days = [];
  for (const y of [year, year + 1]) {
    for (const [name, day] of [['Eid al-Fitr', '01-10'], ['Eid al-Adha', '10-12']]) {
      const [d, m, gy] = (await api(`hToG/${day}-${y}`)).gregorian.date.split('-').map(Number);
      // 7 in the morning on the phone's own clock, so it follows the user's time zone
      const date = new Date(gy, m - 1, d + shift, 7, 0);
      if (date > t) days.push({ name, date });
    }
  }
  return days;
}

// Removes what was scheduled before and schedules the user's choices again.
// With no user (logged out) it only removes. Returns a message when something is wrong.
export async function applyReminders(user, settings) {
  if (Platform.OS === 'web') return 'Reminders work on a phone only.';
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!user) return '';
  const s = settings || await loadReminders(user);
  if (!s.jumuah && !s.eid && !s.gifts.length) return '';
  if (!(await allowed())) return 'Allow notifications in your phone settings.';

  // weekday: 1 is Sunday, so 6 is Friday
  if (s.jumuah) {
    const [hour, minute] = s.jumuahTime.split(':').map(Number);
    await add('Jumu\'ah Mubarak', 'Prepare for the Friday prayer.',
      { type: WEEKLY, weekday: 6, hour, minute });
  }
  for (const g of s.gifts) {
    await add('Time to give', `₦${g.amount.toLocaleString()} for ${g.title}. Tap to pay.`,
      g.every === 'week'
        ? { type: WEEKLY, weekday: 6, hour: 9, minute: 0 }
        : { type: MONTHLY, day: g.day, hour: 9, minute: 0 });
  }
  if (s.eid) {
    try {
      for (const eid of await eidDays(s.eidShift)) {
        await add(`${eid.name} Mubarak`, 'Taqabbalallahu minna wa minkum.',
          { type: DATE, date: eid.date });
      }
    } catch {
      return 'Eid dates could not be loaded. Check your internet and save again.';
    }
  }
  return '';
}

export async function saveReminders(user, settings) {
  await SecureStore.setItemAsync(keyFor(user), JSON.stringify(settings));
  return applyReminders(user, settings);
}

// Calls open() when the user taps one of our notifications
export function onReminderTap(open) {
  if (Platform.OS === 'web') return () => {};
  const subscription = Notifications.addNotificationResponseReceivedListener(open);
  return () => subscription.remove();
}