import {
  Card,
  Icon,
  PrimaryBtn,
  Screen,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  touchTarget,
  useTextScale,
} from '@clive/design-system';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SUPPORT_EMAIL } from '../lib/config';
import { usePlayer } from '../lib/PlayerContext';

interface Faq {
  cat: string;
  q: string;
  a: string;
}

const FAQS: Faq[] = [
  { cat: 'Getting Started', q: 'How does CLIVE work?', a: 'Each day, CLIVE suggests one short exercise from a rotating set of six games, each targeting a different cognitive skill. Sessions take a few minutes.' },
  { cat: 'Getting Started', q: 'Do I need to play every exercise every day?', a: 'No — the dashboard highlights one suggested session, but you can play any exercise, any time, from the Exercises list.' },
  { cat: 'Using CLIVE', q: 'How is my score calculated?', a: 'Each session compares how many items or questions you answered correctly out of the total for that round. Your accuracy is the percentage correct.' },
  { cat: 'Using CLIVE', q: 'What is the Cognitive Age Test?', a: 'It is a short, informal check-in combining a working-memory task, an attention task, and a recall task. It compares your combined performance to typical scores for your age group. It is not a medical or diagnostic test.' },
  { cat: 'Using CLIVE', q: 'Why do the exercises get harder over time?', a: 'Each game has levels. After two strong sessions in a row (90% or more) the next level unlocks; after two difficult ones (below 50%) it steps back down, so the challenge stays comfortable.' },
  { cat: 'Progress', q: 'Where can I see my progress?', a: 'Open Insights from the dashboard header to see your accuracy trend, a breakdown by exercise, and your current day streak.' },
  { cat: 'Progress', q: 'What counts toward my day streak?', a: 'Any day with at least one completed session. The streak continues until a full day passes with no session.' },
  { cat: 'Account & Settings', q: 'Do I need to create an account?', a: 'Yes — CLIVE asks you to sign in with Google or your email before your first session, so your progress is always saved to your account.' },
  { cat: 'Account & Settings', q: 'How do I change my name, gender, or age group?', a: 'Go to Profile and tap Edit profile.' },
  { cat: 'Account & Settings', q: 'Can I make the text bigger?', a: 'Yes — go to Settings → Accessibility → Text size.' },
  { cat: 'Privacy & Security', q: 'Is my data shared with anyone?', a: 'No. CLIVE does not sell or share your personal training data. It is stored securely and used only to show you your own progress.' },
  { cat: 'Privacy & Security', q: 'Can I download my data?', a: 'Yes — go to Settings → Privacy & data → Export my data.' },
  { cat: 'Privacy & Security', q: 'Can I delete my data?', a: "Yes — go to Settings → Privacy & data → Delete my account. This permanently deletes your account and all training data immediately; it can't be undone." },
];

const HELP_TOPICS: { cat: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { cat: 'Getting Started', icon: 'person-outline' },
  { cat: 'Using CLIVE', icon: 'stats-chart-outline' },
  { cat: 'Account & Settings', icon: 'settings-outline' },
  { cat: 'Privacy & Security', icon: 'download-outline' },
];

export default function HelpCenterScreen() {
  const router = useRouter();
  const { player } = usePlayer();
  const scale = useTextScale();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  const filtered = FAQS.filter((f) => {
    if (cat && f.cat !== cat) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q);
  });

  return (
    <Screen player={{ name: player?.name }} title="Help Center" onBack={() => router.back()} backLabel="Profile" headerColor={colors.teal}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search for help articles…"
        placeholderTextColor={colors.textM}
        accessibilityLabel="Search help articles"
        style={styles.searchInput}
      />

      <View style={styles.topicsGrid}>
        {HELP_TOPICS.map((t) => (
          <Pressable
            key={t.cat}
            accessibilityRole="button"
            accessibilityState={{ selected: cat === t.cat }}
            onPress={() => setCat(cat === t.cat ? null : t.cat)}
            style={[styles.topicBtn, { borderColor: cat === t.cat ? colors.teal : colors.borderLight, backgroundColor: cat === t.cat ? colors.tealL : colors.surface }]}
          >
            <Ionicons name={t.icon} size={20} color={colors.teal} />
            <Text style={styles.topicLabel}>{t.cat}</Text>
          </Pressable>
        ))}
      </View>

      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Text style={styles.faqHeading}>{cat || 'Frequently asked questions'}</Text>
          {filtered.length === 0 ? <Text style={styles.noMatch}>No articles match your search.</Text> : null}
          {filtered.map((f, i) => (
            <View key={`${f.cat}-${i}`} style={i > 0 ? styles.faqItemBorder : undefined}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: openIdx === i }} onPress={() => setOpenIdx(openIdx === i ? null : i)} style={styles.faqRow}>
                <Text style={styles.faqQ}>{f.q}</Text>
                <Ionicons name={openIdx === i ? 'chevron-down' : 'chevron-forward'} size={18} color={colors.textM} />
              </Pressable>
              {openIdx === i ? <Text style={styles.faqA}>{f.a}</Text> : null}
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <View style={[styles.cardPad, { alignItems: 'center' }]}>
          <Text style={styles.contactTitle}>Still need help?</Text>
          <Text style={styles.contactBody}>Our support team is ready to assist you.</Text>
          <PrimaryBtn color={colors.navy} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
            Contact support
          </PrimaryBtn>
        </View>
      </Card>
    </Screen>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
    searchInput: {
      minHeight: touchTarget,
      borderWidth: 2,
      borderColor: colors.border,
      borderRadius: radius.full,
      paddingHorizontal: 18,
      fontSize: bodyFontSize * scale,
      color: colors.text,
      backgroundColor: '#fff',
      marginBottom: spacing.lg,
      fontFamily: fonts.body,
    },
    topicsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.lg },
    topicBtn: { width: '47%', flexGrow: 1, minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 2 },
    topicLabel: { fontSize: (minFontSize + 1) * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body, flexShrink: 1 },
    cardPad: { padding: spacing.lg },
    faqHeading: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, paddingVertical: 8, fontFamily: fonts.display },
    noMatch: { color: colors.textM, fontSize: bodyFontSize * scale, paddingVertical: 12, fontFamily: fonts.body },
    faqItemBorder: { borderTopWidth: 1, borderTopColor: colors.borderLight },
    faqRow: { minHeight: touchTarget, width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 12 },
    faqQ: { fontSize: bodyFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body, flex: 1 },
    faqA: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 24 * scale, paddingBottom: 14, fontFamily: fonts.body },
    contactTitle: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 2) * scale, marginBottom: 6, fontFamily: fonts.display },
    contactBody: { fontSize: bodyFontSize * scale, color: colors.textM, marginBottom: spacing.lg, fontFamily: fonts.body, textAlign: 'center' },
  });
}
