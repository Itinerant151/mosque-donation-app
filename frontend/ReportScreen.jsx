import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { Status } from './Loading';
import { colors, shared } from './theme';

const money = (n) => `₦${Number(n).toLocaleString()}`;

const monthName = (year, month) => new Date(year, month - 1, 1)
  .toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PAID_NOTE = 'Online gifts are paid by Paystack into the mosque’s bank account, less its fee. '
  + 'The amounts here are what donors gave.';

// The figures shown on screen, in the PDF and in the shared text
const giftLines = (g) => [
  ['Sadaqah (campaign gifts)', money(g.sadaqah)],
  ['Zakat', money(g.zakat)],
  ['Paid online', money(g.online)],
  ['Recorded offline (cash)', money(g.offline)],
];
const zakatLines = (z) => [
  ['Received', String(z.received)],
  ['Approved', String(z.approved)],
  ['Declined', String(z.declined)],
  ['Waiting for an answer', String(z.waiting)],
];

// The report as a printable page, for the PDF
function reportHtml(report, label) {
  const g = report.gifts;
  const rows = (items) => items
    .map(([name, value]) => `<tr><td>${escapeHtml(name)}</td><td class="n">${escapeHtml(value)}</td></tr>`)
    .join('');
  const campaigns = report.campaigns.length
    ? report.campaigns.map((c) => `<tr><td>${escapeHtml(c.name)}</td><td class="n">${c.gifts}</td>`
      + `<td class="n">${money(c.online)}</td><td class="n">${money(c.offline)}</td>`
      + `<td class="n">${money(c.total)}</td></tr>`).join('')
    : '<tr><td colspan="5">No gifts this month.</td></tr>';
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>
body{font-family:sans-serif;color:#2b2208;padding:28px}
h1{margin:0;font-size:24px}h2{font-size:15px;margin:24px 0 6px;border-bottom:2px solid #c9a961;padding-bottom:4px}
p{margin:2px 0;color:#6b5a2e}table{width:100%;border-collapse:collapse}
td,th{padding:6px 4px;border-bottom:1px solid #e6dcc0;text-align:left;font-size:13px}
th{color:#6b5a2e}.n{text-align:right}
</style></head><body>
<h1>SadaqahHub</h1><p>Monthly financial report</p>
<p><b>${escapeHtml(report.mosque)}</b> · ${escapeHtml(label)}</p>
<h2>Gifts received</h2>
<table>${rows([['Total received', money(g.total)], ...giftLines(g),
    ['Number of gifts', String(g.count)], ['Online donors', String(g.donors)]])}</table>
<p>${PAID_NOTE}</p>
<h2>Zakat requests</h2>
<table>${rows(zakatLines(report.zakatRequests))}</table>
<h2>By campaign</h2>
<table><tr><th>Campaign</th><th class="n">Gifts</th><th class="n">Online</th><th class="n">Offline</th><th class="n">Total</th></tr>${campaigns}</table>
<h2>Voided entries</h2>
<p>${report.voided.count} offline entries voided, ${money(report.voided.amount)} (not counted above).</p>
</body></html>`;
}

// The report as plain text, for sharing by message
function reportText(report, label) {
  const g = report.gifts;
  const z = report.zakatRequests;
  return [
    `SadaqahHub monthly report: ${report.mosque}`,
    label,
    '',
    `Total received: ${money(g.total)}`,
    ...giftLines(g).map(([name, value]) => `  ${name}: ${value}`),
    `Gifts: ${g.count} from ${g.donors} online donors`,
    '',
    `Zakat requests: ${z.received} received, ${z.approved} approved, ${z.declined} declined, ${z.waiting} waiting`,
  ].join('\n');
}

// For a mosque account: what the mosque received in one month, with a PDF to keep or send on
export default function ReportScreen({ token, onBack }) {
  const now = new Date();
  const [period, setPeriod] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 });
  const [report, setReport] = useState(null);
  const [message, setMessage] = useState('Loading...');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const label = monthName(period.year, period.month);
  const isCurrent = period.year === now.getFullYear() && period.month === now.getMonth() + 1;

  useEffect(() => {
    let current = true;
    setReport(null);
    setStatus('');
    setMessage('Loading...');
    fetch(`${API_URL}/api/reports/monthly?year=${period.year}&month=${period.month}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        if (!current) return;
        setReport(data);
        setMessage('');
      })
      .catch(() => { if (current) setMessage('Could not load the report.'); });
    return () => { current = false; };
  }, [period]);

  function move(step) {
    const date = new Date(period.year, period.month - 1 + step, 1);
    setPeriod({ year: date.getFullYear(), month: date.getMonth() + 1 });
  }

  async function sharePdf() {
    if (busy || !report) return;
    setBusy(true);
    setStatus('');
    try {
      const { uri } = await Print.printToFileAsync({ html: reportHtml(report, label) });
      if (!(await Sharing.isAvailableAsync())) {
        setStatus('Sharing a file is not available here.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'Share the monthly report',
      });
    } catch {
      setStatus('Could not make the PDF. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function shareText() {
    setStatus('');
    try {
      await Share.share({ message: reportText(report, label) });
    } catch {
      setStatus('Sharing is not available here.');
    }
  }

  const g = report?.gifts;
  const lines = (items) => items.map(([name, value]) => (
    <View key={name} style={styles.line}>
      <Text style={styles.text}>{name}</Text>
      <Text style={styles.text}>{value}</Text>
    </View>
  ));

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={shared.heading}>Monthly report</Text>

      <View style={styles.nav}>
        <Pressable accessibilityLabel="Previous month" onPress={() => move(-1)} style={styles.arrow}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.gold} />
        </Pressable>
        <Text style={styles.month}>{label}</Text>
        <Pressable accessibilityLabel="Next month" onPress={() => move(1)} disabled={isCurrent}
          style={[styles.arrow, isCurrent && styles.off]}>
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.gold} />
        </Pressable>
      </View>

      <Status text={message} />

      {report ? (
        <>
          <View style={styles.card}>
            <Text style={styles.small}>Total received</Text>
            <Text style={styles.big}>{money(g.total)}</Text>
            {lines(giftLines(g))}
            <Text style={styles.small}>
              {g.count} {g.count === 1 ? 'gift' : 'gifts'} from {g.donors} online{' '}
              {g.donors === 1 ? 'donor' : 'donors'}
            </Text>
            <Text style={styles.small}>{PAID_NOTE}</Text>
          </View>

          <Text style={styles.section}>ZAKAT REQUESTS</Text>
          <View style={styles.card}>{lines(zakatLines(report.zakatRequests))}</View>

          <Text style={styles.section}>BY CAMPAIGN</Text>
          {report.campaigns.length === 0 ? (
            <Text style={styles.small}>No gifts this month.</Text>
          ) : null}
          {report.campaigns.map((c) => (
            <View key={c.name} style={styles.card}>
              <View style={styles.line}>
                <Text style={styles.title}>{c.name}</Text>
                <Text style={styles.title}>{money(c.total)}</Text>
              </View>
              <Text style={styles.small}>
                {c.gifts} {c.gifts === 1 ? 'gift' : 'gifts'} · online {money(c.online)} · offline {money(c.offline)}
              </Text>
            </View>
          ))}

          {report.voided.count > 0 ? (
            <Text style={styles.small}>
              {report.voided.count} offline {report.voided.count === 1 ? 'entry was' : 'entries were'}{' '}
              voided ({money(report.voided.amount)}). They are not counted above.
            </Text>
          ) : null}

          <GoldButton label="Share as PDF" onPress={sharePdf} />
          <GoldButton label="Share as text" onPress={shareText} />
          {status ? <Text style={shared.message}>{status}</Text> : null}
        </>
      ) : null}

      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  nav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12,
  },
  arrow: { padding: 6 },
  off: { opacity: 0.25 },
  month: { fontFamily: 'serif', fontSize: 20, color: colors.cream },
  section: {
    color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 8, marginBottom: 10,
  },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  big: { fontFamily: 'serif', fontSize: 32, color: colors.gold, marginVertical: 4 },
  line: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 3 },
  title: { fontFamily: 'serif', fontSize: 17, color: colors.gold },
  text: { color: colors.cream },
  small: { color: colors.placeholder, fontSize: 13, marginTop: 6, marginBottom: 6 },
});