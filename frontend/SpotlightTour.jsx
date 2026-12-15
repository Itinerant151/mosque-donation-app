import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

const PAD = 6; // space around the highlighted item
const DIM = 'rgba(0, 0, 0, 0.78)';

export default function SpotlightTour({ steps, onDone }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const containerRef = useRef(null);
  const styles = makeStyles();

  const step = steps[index];
  const last = index === steps.length - 1;

  // Find where the highlighted item is on the screen
  useEffect(() => {
    setRect(null);
    const timer = setTimeout(() => {
      containerRef.current?.measureInWindow((ox, oy, cw, ch) => {
        setSize({ w: cw, h: ch });
        if (step.rect) {
          setRect(step.rect(cw));
          return;
        }
        step.ref?.current?.measureInWindow((x, y, w, h) => {
          const inset = step.inset || 0;
          setRect({ x: x - ox, y: y - oy + inset, w, h: h - inset });
        });
      });
    }, 150);
    return () => clearTimeout(timer);
  }, [index]);

  let cardPosition = { top: size.h * 0.35 };
  let arrowStyle = null;
  if (rect) {
    const below = rect.y + rect.h / 2 < size.h / 2;
    const centerX = rect.x + rect.w / 2;
    const arrowLeft = Math.min(Math.max(centerX - 10, 36), size.w - 56);
    if (below) {
      const arrowTop = rect.y + rect.h + PAD + 4;
      arrowStyle = [styles.arrowUp, { top: arrowTop, left: arrowLeft }];
      cardPosition = { top: arrowTop + 12 };
    } else {
      const arrowTop = rect.y - PAD - 4 - 12;
      arrowStyle = [styles.arrowDown, { top: arrowTop, left: arrowLeft }];
      cardPosition = { bottom: size.h - arrowTop };
    }
  }

  const hole = rect && {
    x: rect.x - PAD, y: rect.y - PAD, w: rect.w + PAD * 2, h: rect.h + PAD * 2,
  };

  return (
    <View ref={containerRef} collapsable={false} style={StyleSheet.absoluteFill}>
      {hole ? (
        <>
          <View style={[styles.dim, { top: 0, left: 0, right: 0, height: Math.max(hole.y, 0) }]} />
          <View style={[styles.dim, { top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
          <View style={[styles.dim, { top: hole.y, left: 0, width: Math.max(hole.x, 0), height: hole.h }]} />
          <View style={[styles.dim, { top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }]} />
          {/* Stops taps reaching the real button underneath */}
          <Pressable style={{ position: 'absolute', top: hole.y, left: hole.x, width: hole.w, height: hole.h }} />
          <View pointerEvents="none"
            style={[styles.ring, { top: hole.y, left: hole.x, width: hole.w, height: hole.h }]} />
          <View pointerEvents="none" style={arrowStyle} />
        </>
      ) : (
        <View style={[styles.dim, StyleSheet.absoluteFill]} />
      )}

      <View style={[styles.card, cardPosition]}>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.text}>{step.text}</Text>
        <View style={styles.footer}>
          <Text style={styles.count}>{index + 1} of {steps.length}</Text>
          <View style={styles.actions}>
            {last ? null : (
              <Pressable onPress={onDone} hitSlop={10}>
                <Text style={styles.skip}>Skip</Text>
              </Pressable>
            )}
            <Pressable style={styles.next}
              onPress={() => (last ? onDone() : setIndex(index + 1))}>
              <Text style={styles.nextText}>{last ? 'Done' : 'Next'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const makeStyles = () => StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  ring: { position: 'absolute', borderWidth: 2, borderColor: '#F2D27E', borderRadius: 14 },
  arrowUp: {
    position: 'absolute', width: 0, height: 0,
    borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 12,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    borderBottomColor: colors.card,
  },
  arrowDown: {
    position: 'absolute', width: 0, height: 0,
    borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 12,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    borderTopColor: colors.card,
  },
  card: {
    position: 'absolute', left: 20, right: 20, padding: 18, borderRadius: 14,
    backgroundColor: colors.card,
  },
  title: { fontFamily: 'serif', fontSize: 20, color: colors.gold, marginBottom: 6 },
  text: { color: colors.cream, fontSize: 15, lineHeight: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  count: { color: colors.placeholder },
  actions: { flexDirection: 'row', alignItems: 'center' },
  skip: { color: colors.cream, marginRight: 18 },
  next: { backgroundColor: '#E4BE6A', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 20 },
  nextText: { color: '#111', fontWeight: 'bold' },
});