import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { colors } from './theme';

let show = null;

// Asks before something is cancelled or removed; action runs only when the person says yes
export default function confirm(title, message, action) {
  show?.({ title, message, action });
}

// Draws the question in the app's own style. App.js places it once, above every page.
export function ConfirmHost() {
  const [ask, setAsk] = useState(null);

  useEffect(() => {
    show = setAsk;
    return () => { show = null; };
  }, []);

  if (!ask) return null;
  const close = () => setAsk(null);

  const button = (label, filled, onPress) => (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 8, borderWidth: 1,
        borderColor: colors.goldDark, backgroundColor: filled ? colors.gold : 'transparent' }}>
      <Text style={{ color: filled ? '#111' : colors.cream, fontWeight: 'bold' }}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24,
        backgroundColor: 'rgba(0,0,0,0.7)' }}>
        <View style={{ width: '100%', maxWidth: 340, padding: 20, borderRadius: 16, borderWidth: 1,
          borderColor: colors.gold, backgroundColor: colors.card }}>
          <Text style={{ fontFamily: 'serif', fontSize: 20, color: colors.gold, textAlign: 'center' }}>
            {ask.title}
          </Text>
          <Text style={{ color: colors.cream, textAlign: 'center', lineHeight: 22,
            marginVertical: 16 }}>
            {ask.message}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {button('No', false, close)}
            {button('Yes', true, () => { close(); ask.action(); })}
          </View>
        </View>
      </View>
    </Modal>
  );
}