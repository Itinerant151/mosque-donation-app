import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { API_URL } from './config';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const LABELS = {
  ACTIVE: 'Active',
  COMPLETED: 'Target reached',
  CLOSED: 'Closed by the mosque',
};
const money = (n) => `₦${Number(n).toLocaleString()}`;

export default function MosqueCampaignsScreen({ token, onBack, registerBack }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('Loading...');
  const [notice, setNotice] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const [received, setReceived] = useState([]);
  const [receivedMessage, setReceivedMessage] = useState('');

  // The form for recording money received in person
  const [recordId, setRecordId] = useState(null);
  const [amount, setAmount] = useState('');
  const [donorName, setDonorName] = useState('');
  const [note, setNote] = useState('');
  const [formMessage, setFormMessage] = useState('');

  // The form for voiding a mistaken offline entry
  const [voidId, setVoidId] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidMessage, setVoidMessage] = useState('');

  // The form for posting a progress update, and the updates already posted
  const [postId, setPostId] = useState(null);
  const [postText, setPostText] = useState('');
  const [postMessage, setPostMessage] = useState('');
  const [updatesById, setUpdatesById] = useState({});
  const [shownUpdatesId, setShownUpdatesId] = useState(null);

  const [busy, setBusy] = useState(false);
  const styles = makeStyles();

  const headers = { Authorization: `Bearer ${token}` };
  const jsonHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  function load() {
    fetch(`${API_URL}/api/campaigns/mine`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setItems(data);
        setMessage(data.length ? '' : 'No campaigns yet.');
      })
      .catch(() => setMessage('Could not load your campaigns.'));
  }

  // Gifts made to this mosque's campaigns; anonymous donors arrive as "Anonymous"
  function loadReceived() {
    fetch(`${API_URL}/api/donations/received`, { headers })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setReceived(data);
        setReceivedMessage('');
      })
      .catch(() => setReceivedMessage('Could not load the donations received.'));
  }

  useEffect(() => {
    load();
    loadReceived();
  }, []);

  // Back closes an open form first, and only then leaves the page
  useEffect(() => {
    if (!registerBack) return undefined;
    registerBack(() => {
      if (confirmId !== null || recordId !== null || voidId !== null || postId !== null) {
        setConfirmId(null);
        setRecordId(null);
        setVoidId(null);
        setPostId(null);
        return true;
      }
      return false;
    });
    return () => registerBack(null);
  }, [confirmId, recordId, voidId, postId]);

  async function closeCampaign(id) {
    try {
      const response = await fetch(`${API_URL}/api/campaigns/${id}/close`, {
        method: 'POST',
        headers,
      });
      if (!response.ok) {
        setMessage('Could not close the campaign.');
        return;
      }
      setConfirmId(null);
      load();
    } catch {
      setMessage('Cannot reach the server.');
    }
  }

  function openRecord(id) {
    setConfirmId(null);
    setRecordId(id);
    setAmount('');
    setDonorName('');
    setNote('');
    setFormMessage('');
  }

  async function recordOffline(campaignId) {
    if (busy) return;
    const value = Number(amount.replace(/,/g, ''));
    if (!value || value <= 0) {
      setFormMessage('Enter the amount received.');
      return;
    }
    setBusy(true);
    setFormMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/donations/offline`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ campaignId, amount: value, donorName, note }),
      });
      if (response.status === 409) {
        setFormMessage('This campaign is closed or has reached its target.');
        return;
      }
      if (!response.ok) {
        setFormMessage('Could not record the donation. Please check the details.');
        return;
      }
      setRecordId(null);
      setNotice('Offline donation recorded.');
      load();
      loadReceived();
    } catch {
      setFormMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function openVoid(id) {
    setVoidId(id);
    setVoidReason('');
    setVoidMessage('');
  }

  async function voidGift(id) {
    if (busy) return;
    if (!voidReason.trim()) {
      setVoidMessage('Please give a reason.');
      return;
    }
    setBusy(true);
    setVoidMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/donations/${id}/void`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ reason: voidReason }),
      });
      if (!response.ok) {
        setVoidMessage('Could not void this entry.');
        return;
      }
      setVoidId(null);
      setNotice('Entry voided.');
      load();
      loadReceived();
    } catch {
      setVoidMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  async function loadUpdates(id) {
    try {
      const response = await fetch(`${API_URL}/api/campaigns/${id}/updates`);
      if (!response.ok) throw new Error();
      const data = await response.json();
      setUpdatesById((current) => ({ ...current, [id]: data }));
      return true;
    } catch {
      return false;
    }
  }

  async function toggleUpdates(id) {
    if (shownUpdatesId === id) {
      setShownUpdatesId(null);
      return;
    }
    if (!updatesById[id]) {
      const ok = await loadUpdates(id);
      if (!ok) {
        setNotice('Could not load the updates.');
        return;
      }
    }
    setShownUpdatesId(id);
  }

  function openPost(id) {
    setConfirmId(null);
    setRecordId(null);
    setPostId(id);
    setPostText('');
    setPostMessage('');
  }

  async function postUpdate(id) {
    if (busy) return;
    if (!postText.trim()) {
      setPostMessage('Write the update first.');
      return;
    }
    setBusy(true);
    setPostMessage('Please wait...');
    try {
      const response = await fetch(`${API_URL}/api/campaigns/${id}/updates`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ body: postText }),
      });
      if (!response.ok) {
        setPostMessage('Could not post the update. Please try again.');
        return;
      }
      setPostId(null);
      setNotice('Update posted. Donors can see it now.');
      await loadUpdates(id);
      setShownUpdatesId(id);
    } catch {
      setPostMessage('Cannot reach the server.');
    } finally {
      setBusy(false);
    }
  }

  function renderActions(item) {
    if (confirmId === item.id) {
      return (
        <View style={styles.confirm}>
          <Text style={styles.text}>
            Close this campaign? Donors will no longer see it. This cannot be undone.
          </Text>
          <GoldButton label="Yes, close it" onPress={() => closeCampaign(item.id)} />
          <Pressable onPress={() => setConfirmId(null)}>
            <Text style={shared.message}>Cancel</Text>
          </Pressable>
        </View>
      );
    }
    if (recordId === item.id) {
      return (
        <View style={styles.confirm}>
          <Text style={styles.text}>
            Record money the mosque received in person, for example cash at Jumu'ah. It counts
            toward this campaign, and donors can see how much was recorded by the mosque.
          </Text>
          <TextInput style={shared.input} placeholder="Amount (₦)"
            placeholderTextColor={colors.placeholder} value={amount}
            onChangeText={setAmount} keyboardType="numeric" />
          <TextInput style={shared.input} placeholder="Donor name (optional)"
            placeholderTextColor={colors.placeholder} value={donorName}
            onChangeText={setDonorName} maxLength={100} />
          <TextInput style={shared.input} placeholder="Note (optional)"
            placeholderTextColor={colors.placeholder} value={note}
            onChangeText={setNote} maxLength={255} />
          <GoldButton label="Save donation" onPress={() => recordOffline(item.id)} />
          {formMessage ? <Text style={[shared.message, styles.strong]}>{formMessage}</Text> : null}
          <Pressable onPress={() => setRecordId(null)}>
            <Text style={shared.message}>Cancel</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <>
        <GoldButton label="Record offline donation" onPress={() => openRecord(item.id)} />
        <GoldButton label="Close campaign" onPress={() => { setRecordId(null); setConfirmId(item.id); }} />
      </>
    );
  }

  // Posting and reading progress updates works on every campaign, even a finished one
  function renderPost(item) {
    const shown = shownUpdatesId === item.id;
    const posted = updatesById[item.id] || [];
    return (
      <>
        {postId === item.id ? (
          <View style={styles.confirm}>
            <Text style={styles.text}>
              Tell your donors what is new, for example "The roof work has started". Updates
              cannot be edited or deleted afterwards.
            </Text>
            <TextInput style={[shared.input, styles.multiline]} placeholder="What is new?"
              placeholderTextColor={colors.placeholder} value={postText}
              onChangeText={setPostText} multiline maxLength={1000} />
            <Text style={styles.small}>{postText.length}/1000</Text>
            <GoldButton label="Post update" onPress={() => postUpdate(item.id)} />
            {postMessage ? <Text style={[shared.message, styles.strong]}>{postMessage}</Text> : null}
            <Pressable onPress={() => setPostId(null)}>
              <Text style={shared.message}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => openPost(item.id)}>
            <Text style={styles.link}>Post an update</Text>
          </Pressable>
        )}
        <Pressable onPress={() => toggleUpdates(item.id)}>
          <Text style={styles.link}>{shown ? 'Hide posted updates' : 'See posted updates'}</Text>
        </Pressable>
        {shown && posted.length === 0 ? <Text style={styles.small}>No updates yet.</Text> : null}
        {shown ? posted.map((u) => (
          <View key={u.id} style={styles.update}>
            <Text style={styles.updateDate}>{new Date(u.date).toLocaleDateString()}</Text>
            <Text style={styles.text}>{u.body}</Text>
          </View>
        )) : null}
      </>
    );
  }

  function renderCard(item) {
    const percent = Math.min(100, (item.raised / item.targetAmount) * 100);
    return (
      <View key={item.id} style={styles.card}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.status}>{LABELS[item.status]}</Text>
        <View style={styles.track}>
          <View style={[styles.bar, { width: `${percent}%` }]} />
        </View>
        <Text style={styles.text}>{money(item.raised)} raised of {money(item.targetAmount)}</Text>
        {Number(item.offline) > 0 ? (
          <Text style={styles.small}>Includes {money(item.offline)} recorded offline</Text>
        ) : null}

        {item.status === 'ACTIVE' ? renderActions(item) : null}
        {renderPost(item)}
      </View>
    );
  }

  const active = items.filter((item) => item.status === 'ACTIVE');
  const finished = items.filter((item) => item.status !== 'ACTIVE');
  // Voided entries stay in the list but do not count toward the total
  const counted = received.filter((gift) => !gift.voided);
  const receivedTotal = counted.reduce((sum, gift) => sum + Number(gift.amount), 0);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>My campaigns</Text>
      {notice ? <Text style={[shared.message, styles.strong]}>{notice}</Text> : null}
      {message ? <Text style={shared.message}>{message}</Text> : null}

      {active.length ? <Text style={styles.section}>ACTIVE</Text> : null}
      {active.map(renderCard)}

      {finished.length ? <Text style={styles.section}>HISTORY</Text> : null}
      {finished.map(renderCard)}

      <Text style={styles.section}>DONATIONS RECEIVED</Text>
      {receivedMessage ? <Text style={shared.message}>{receivedMessage}</Text> : null}
      {!receivedMessage && received.length === 0 ? (
        <Text style={styles.empty}>No donations received yet.</Text>
      ) : null}
      {counted.length ? (
        <Text style={styles.receivedTotal}>
          {counted.length} {counted.length === 1 ? 'donation' : 'donations'} · {money(receivedTotal)}
        </Text>
      ) : null}
      {received.map((gift) => (
        <View key={gift.id} style={[styles.card, gift.voided && styles.voidedCard]}>
          <Text style={[styles.amount, gift.voided && styles.struck]}>{money(gift.amount)}</Text>
          <Text style={styles.text}>From {gift.donor}</Text>
          <Text style={styles.status}>{gift.campaign}</Text>
          <Text style={styles.status}>
            {new Date(gift.date).toLocaleDateString()}
            {gift.offline ? '  ·  Recorded offline' : ''}
          </Text>
          {gift.note ? <Text style={styles.status}>Note: {gift.note}</Text> : null}
          {gift.voided ? <Text style={styles.voidText}>Voided: {gift.voidReason}</Text> : null}

          {gift.offline && !gift.voided ? (
            voidId === gift.id ? (
              <View style={styles.confirm}>
                <Text style={styles.text}>
                  Void this entry? It stays in the list with your reason, and no longer counts
                  toward the campaign.
                </Text>
                <TextInput style={shared.input} placeholder="Reason (required)"
                  placeholderTextColor={colors.placeholder} value={voidReason}
                  onChangeText={setVoidReason} maxLength={255} />
                <GoldButton label="Void entry" onPress={() => voidGift(gift.id)} />
                {voidMessage ? <Text style={[shared.message, styles.strong]}>{voidMessage}</Text> : null}
                <Pressable onPress={() => setVoidId(null)}>
                  <Text style={shared.message}>Cancel</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => openVoid(gift.id)}>
                <Text style={styles.link}>Void this entry</Text>
              </Pressable>
            )
          ) : null}
        </View>
      ))}

      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const makeStyles = () => StyleSheet.create({
  content: { padding: 24, paddingTop: 90, paddingBottom: 60 },
  section: { color: colors.gold, fontWeight: 'bold', letterSpacing: 1.5, marginTop: 8, marginBottom: 10 },
  card: {
    borderWidth: 1, borderColor: colors.goldDark, borderRadius: 12,
    padding: 16, marginBottom: 12, backgroundColor: colors.card,
  },
  voidedCard: { opacity: 0.6 },
  title: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 2 },
  amount: { fontFamily: 'serif', fontSize: 22, color: colors.gold, marginBottom: 4 },
  struck: { textDecorationLine: 'line-through' },
  status: { color: colors.placeholder, marginBottom: 4 },
  text: { color: colors.cream, lineHeight: 22 },
  small: { color: colors.placeholder, fontSize: 13, marginTop: 2, marginBottom: 6 },
  strong: { color: colors.gold, fontWeight: 'bold' },
  voidText: { color: '#E39A8F', marginTop: 2 },
  link: { color: colors.gold, textDecorationLine: 'underline', marginTop: 8 },
  empty: { color: colors.placeholder, marginBottom: 12 },
  receivedTotal: { color: colors.cream, marginBottom: 12 },
  track: {
    height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.goldDark,
    overflow: 'hidden', marginTop: 10, marginBottom: 6,
  },
  bar: { height: '100%', backgroundColor: colors.gold },
  confirm: { marginTop: 12 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  update: {
    borderTopWidth: 1, borderTopColor: colors.goldDark, marginTop: 10, paddingTop: 8,
  },
  updateDate: { color: colors.placeholder, fontSize: 12, marginBottom: 2 },
});