import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CampaignCard } from './CampaignsScreen';
import { API_URL } from './config';
import confirm from './confirm';
import { DEFAULTS, loadReminders, saveReminders } from './reminders';
import { colors, shared } from './theme';

// Everything this person has scheduled, to look at, pay or cancel. Setting up is done on the
// Schedule page.
export default function MySchedulesScreen({ token, user, onOpenChat }) {
  const [saved, setSaved] = useState(DEFAULTS);
  const [campaigns, setCampaigns] = useState([]);
  const [paying, setPaying] = useState(null);
  const [message, setMessage] = useState('');
  const donor = user?.role === 'DONOR';

  useEffect(() => {
    loadReminders(user).then(setSaved);
    fetch(`${API_URL}/api/campaigns`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setCampaigns)
      .catch(() => {});
  }, []);

  async function save(changes) {
    const next = { ...saved, ...changes };
    try {
      const problem = await saveReminders(user, next);
      setSaved(next);
      setMessage(problem || 'Cancelled.');
    } catch {
      setMessage('Could not cancel. Please try again.');
    }
  }

  function pay(gift) {
    if (campaigns.some((c) => c.id === gift.campaignId)) setPaying(gift);
    else setMessage('That campaign is no longer open. You can cancel this schedule.');
  }

  const link = { color: colors.gold, textDecorationLine: 'underline', marginRight: 24, marginTop: 8 };
  const empty = { color: colors.placeholder, marginBottom: 12 };
  const section = { color: colors.gold, fontWeight: 'bold', marginTop: 8, marginBottom: 8 };

  const card = (key, text, actions) => (
    <View key={key} style={{ borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
      padding: 12, marginBottom: 8, backgroundColor: colors.card }}>
      <Text style={{ color: colors.cream }}>{text}</Text>
      <View style={{ flexDirection: 'row' }}>
        {actions.map(([label, press]) => (
          <Pressable key={label} onPress={press}><Text style={link}>{label}</Text></Pressable>
        ))}
      </View>
    </View>
  );

  const reminders = [
    ['jumuah', 'Jumu\'ah', `every Friday at ${saved.jumuahTime}`],
    ['eid', 'Eid', 'on each Eid day at 7:00'],
  ].filter(([key]) => saved[key]);

  return (
    <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 90, paddingBottom: 40 }}>
      <Text style={shared.heading}>My schedules and reminders</Text>

      <Text style={section}>Reminders</Text>
      {reminders.length === 0 ? <Text style={empty}>No reminders set.</Text> : null}
      {reminders.map(([key, name, when]) => card(key, `${name}: ${when}`, [
        ['Cancel', () => confirm('Cancel reminder', `Cancel the ${name} reminder?`,
          () => save({ [key]: false }))],
      ]))}

      {donor ? (
        <>
          <Text style={section}>Donations</Text>
          {saved.gifts.length === 0 ? <Text style={empty}>No donation schedules yet.</Text> : null}
          {saved.gifts.map((g) => card(g.id,
            `₦${g.amount.toLocaleString()} to ${g.title}, `
              + (g.every === 'week' ? 'every Friday' : `day ${g.day} of each month`),
            [
              ['Pay now', () => pay(g)],
              ['Cancel', () => confirm('Cancel schedule',
                `Cancel your scheduled donation to ${g.title}?`, () => {
                  if (paying?.id === g.id) setPaying(null);
                  save({ gifts: saved.gifts.filter((x) => x.id !== g.id) });
                })],
            ]))}
          {paying ? campaigns.filter((c) => c.id === paying.campaignId).map((c) => (
            <CampaignCard key={paying.id} item={c} token={token} user={user}
              initialAmount={String(paying.amount)} onOpenChat={onOpenChat}
              onPaid={(text) => { setMessage(text); setPaying(null); }} />
          )) : null}
        </>
      ) : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}
    </ScrollView>
  );
}