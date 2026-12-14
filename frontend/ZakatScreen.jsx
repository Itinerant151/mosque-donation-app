import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';
import GoldButton from './GoldButton';
import { colors, shared } from './theme';

const NISAB_GRAMS = 85; // gold
const FIELDS = [
  ['goldPrice', 'Price of 1g of gold today (₦)'],
  ['cash', 'Cash and bank savings (₦)'],
  ['gold', 'Value of your gold and silver (₦)'],
  ['goods', 'Value of goods for sale (₦)'],
  ['owed', 'Money owed to you that you expect back (₦)'],
  ['debts', 'Debts you must pay now (₦)'],
];

const money = (n) => `₦${Math.round(n).toLocaleString()}`;

export default function ZakatScreen({ onBack }) {
  const [form, setForm] = useState({});
  const [result, setResult] = useState('');

  function calculate() {
    const value = (key) => Number((form[key] || '0').replace(/,/g, ''));
    if (FIELDS.some(([key]) => !(value(key) >= 0)) || value('goldPrice') === 0) {
      setResult('Enter numbers only, including the gold price.');
      return;
    }
    const nisab = value('goldPrice') * NISAB_GRAMS;
    const wealth = value('cash') + value('gold') + value('goods') + value('owed') - value('debts');
    if (wealth < nisab) {
      setResult(`Your wealth is below the nisab of ${money(nisab)}, so no Zakat is due.`);
      return;
    }
    setResult(`Zakat due: ${money(wealth * 0.025)}\n(2.5% of ${money(wealth)}, nisab ${money(nisab)})`);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 24, paddingTop: 60, paddingBottom: 80 }}
      keyboardShouldPersistTaps="handled">
      <Text style={shared.heading}>Zakat calculator</Text>
      {FIELDS.map(([key, label]) => (
        <TextInput key={key} style={shared.input} placeholder={label}
          placeholderTextColor={colors.placeholder} keyboardType="numeric"
          value={form[key] || ''}
          onChangeText={(text) => {
            setForm({ ...form, [key]: text });
            setResult('');
          }} />
      ))}
      <GoldButton label="Calculate" onPress={calculate} />
      <Text style={[shared.message, { fontSize: 18, color: colors.gold }]}>{result}</Text>
      <Text style={shared.message}>
        Zakat applies once your wealth has stayed at or above the nisab for a lunar year.
        This is a guide; ask a knowledgeable scholar about your own case.
      </Text>
      <Pressable onPress={onBack}>
        <Text style={shared.message}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}