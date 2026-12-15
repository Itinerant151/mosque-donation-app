const palettes = {
  dark: {
    background: '#0E0E0E',
    card: '#171717',
    gold: '#F2D27E',
    goldDark: '#6B5427',
    cream: '#E8D5A8', // main text
    placeholder: '#8F8266',
    overlay: 'rgba(14, 14, 14, 0.75)',
    startShade: 'transparent',
  },
  light: {
    background: '#FAF4E6',
    card: '#FFFDF7',
    gold: '#8A6214',
    goldDark: '#C9A961',
    cream: '#3D2E12', // main text
    placeholder: '#82734F',
    overlay: 'rgba(250, 244, 230, 0.85)',
    startShade: 'rgba(250, 244, 230, 0.85)',
  },
};

const makeShared = (c) => ({
  screen: { flex: 1, justifyContent: 'center', padding: 24 },
  heading: { fontFamily: 'serif', fontSize: 28, color: c.gold, textAlign: 'center', marginBottom: 20 },
  input: {
    borderWidth: 1, borderColor: c.goldDark, borderRadius: 10, padding: 13,
    marginBottom: 12, backgroundColor: c.card, color: c.cream,
  },
  message: { marginTop: 16, textAlign: 'center', color: c.cream },
});

export const colors = { ...palettes.dark };
export const shared = makeShared(colors);

// Updates the same objects, so every screen sees the new colours when it redraws
export function applyTheme(mode) {
  Object.assign(colors, palettes[mode]);
  Object.assign(shared, makeShared(colors));
}