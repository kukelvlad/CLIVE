import {
  Card,
  Icon,
  PrimaryBtn,
  Screen,
  SecondaryBtn,
  bodyFontSize,
  colors,
  fonts,
  minFontSize,
  radius,
  spacing,
  touchTarget,
  useReduceMotion,
  useTextScale,
  useTextSizeId,
  setReduceMotionPref,
  setTextSizeId,
  type TextSizeId,
} from '@clive/design-system';
import { deleteAccount, signOut, supabase, trackEvent } from '@clive/supabase-client';
import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import { Redirect, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { SUPPORT_EMAIL } from '../lib/config';
import { usePlayer } from '../lib/PlayerContext';
import { formatTime, getPermissionState, refreshReminders, setReminderTime, setRemindersEnabled, useReminderPrefs, type PermissionState } from '../lib/reminders';

const TEXT_SIZES: { id: TextSizeId; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Large' },
  { id: 'xlarge', label: 'Extra large' },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { authReady, authUser, player } = usePlayer();
  const scale = useTextScale();
  const textSizeId = useTextSizeId();
  const reduceMotion = useReduceMotion();
  const styles = useMemo(() => makeStyles(scale), [scale]);

  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const reminder = useReminderPrefs();
  const [perm, setPerm] = useState<PermissionState>('undetermined');
  const [reminderBusy, setReminderBusy] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [draftH, setDraftH] = useState(10);
  const [draftM, setDraftM] = useState(0);

  useEffect(() => {
    const check = () => {
      getPermissionState().then((s) => {
        setPerm(s);
        // Came back from phone settings with notifications allowed: re-plan.
        if (s === 'granted') refreshReminders().catch(() => undefined);
      });
    };
    check();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') check();
    });
    return () => sub.remove();
  }, []);

  async function toggleReminder() {
    if (!reminder || reminderBusy) return;
    setReminderBusy(true);
    try {
      await setRemindersEnabled(!reminder.enabled, 'settings');
      setPerm(await getPermissionState());
    } finally {
      setReminderBusy(false);
    }
  }

  function openTime() {
    if (!reminder) return;
    setDraftH(reminder.hour);
    setDraftM(reminder.minute);
    setTimeOpen(true);
  }

  async function saveTime() {
    setTimeOpen(false);
    await setReminderTime(draftH, draftM);
  }

  const goBack = () => router.back();

  if (!authReady) return null;
  if (!authUser) return <Redirect href="/register" />;
  if (!player) return <Redirect href="/onboarding" />;

  async function handleLogout() {
    trackEvent('account_logout');
    await signOut();
    router.replace('/register');
  }

  async function handleExport() {
    if (!authUser || exporting) return;
    setExporting(true);
    setExportMsg(null);
    try {
      const [{ data: sessions, error: e1 }, { data: cog, error: e2 }, { data: profile, error: e3 }] = await Promise.all([
        supabase.from('sessions').select('exercise_id,level,score,total,duration_ms,played_at').eq('user_id', authUser.id).order('played_at', { ascending: true }),
        supabase.from('cognitive_age_tests').select('cognitive_age,domain_scores,taken_at').eq('user_id', authUser.id).order('taken_at', { ascending: true }),
        supabase.from('profiles').select('name,gender,age,age_group,created_at').eq('id', authUser.id).maybeSingle(),
      ]);
      const qErr = e1 || e2 || e3;
      if (qErr) throw qErr;
      const payload = { exported_at: new Date().toISOString(), profile: profile || null, sessions: sessions || [], cognitive_age_tests: cog || [] };
      const file = new File(Paths.cache, 'clive-my-data.json');
      file.create({ overwrite: true });
      file.write(JSON.stringify(payload, null, 2));
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Sharing is not available on this device');
      }
      // Opens the system share sheet (save to Files, Drive, email…). It resolves when the sheet closes.
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export my CLIVE data' });
      trackEvent('data_exported');
      setExportMsg({ ok: true, text: 'Your data file (clive-my-data.json) was prepared. Choose an app in the share window to save or send it.' });
    } catch (e) {
      console.warn('[CLIVE] export failed', e);
      setExportMsg({ ok: false, text: "We couldn't prepare your data file. Please check your internet connection and try again." });
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteConfirmed() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteAccount();
      router.replace('/register');
    } catch {
      setDeleting(false);
      setDeleteError(`Something went wrong and your account wasn't deleted. Please try again, or email ${SUPPORT_EMAIL}.`);
    }
  }

  return (
    <Screen player={player} title="Settings" onBack={goBack} backLabel="Profile" headerColor={colors.navy}>
      <Card style={{ marginBottom: 20 }}>
        <View style={styles.accountRow}>
          <View style={styles.accountAvatar}>
            <Icon name="person" size={24} color={colors.teal} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.accountName}>{player.name}</Text>
            <Text style={styles.accountEmail}>{authUser.email || 'Signed in'}</Text>
          </View>
        </View>
      </Card>

      <Text style={styles.groupLabel}>Accessibility</Text>
      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <View style={styles.textSizeRow}>
            <Text style={styles.rowLabel}>Text size</Text>
            <Text style={styles.rowDesc}>Applies across the whole app</Text>
            <View style={styles.textSizeBtns}>
              {TEXT_SIZES.map((sz) => (
                <Pressable
                  key={sz.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: textSizeId === sz.id }}
                  onPress={() => setTextSizeId(sz.id)}
                  style={[styles.textSizeBtn, { backgroundColor: textSizeId === sz.id ? colors.navy : colors.bg }]}
                >
                  <Text style={[styles.textSizeBtnLabel, { color: textSizeId === sz.id ? '#fff' : colors.textM }]}>{sz.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.motionRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Reduce motion</Text>
              <Text style={styles.rowDesc}>Turns off button press animations</Text>
            </View>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: reduceMotion }}
              onPress={() => setReduceMotionPref(!reduceMotion)}
              hitSlop={{ top: 13, bottom: 13, left: 18, right: 18 }}
              style={[styles.switchTrack, { backgroundColor: reduceMotion ? colors.teal : colors.border, justifyContent: reduceMotion ? 'flex-end' : 'flex-start' }]}
            >
              <View style={styles.switchKnob} />
            </Pressable>
          </View>
        </View>
      </Card>

      <Text style={styles.groupLabel}>Reminders</Text>
      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <View style={[styles.motionRow, reminder?.enabled ? styles.rowBorder : null]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Daily reminder</Text>
              <Text style={styles.rowDesc}>A gentle nudge to practise. Skipped on days you have already trained.</Text>
            </View>
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel="Daily reminder"
              accessibilityState={{ checked: !!reminder?.enabled, disabled: reminderBusy }}
              onPress={toggleReminder}
              hitSlop={{ top: 13, bottom: 13, left: 18, right: 18 }}
              style={[styles.switchTrack, { backgroundColor: reminder?.enabled ? colors.teal : colors.border, justifyContent: reminder?.enabled ? 'flex-end' : 'flex-start' }]}
            >
              <View style={styles.switchKnob} />
            </Pressable>
          </View>
          {reminder?.enabled ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Reminder time ${formatTime(reminder.hour, reminder.minute)}. Change`} onPress={openTime} style={styles.row}>
              <View style={[styles.rowIconWrap, { backgroundColor: colors.tealL }]}>
                <Ionicons name="time-outline" size={18} color={colors.tealText} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.rowLabel}>Time</Text>
                <Text style={styles.rowDesc}>{formatTime(reminder.hour, reminder.minute)} every day</Text>
              </View>
              <Text style={styles.changeLink}>Change</Text>
            </Pressable>
          ) : null}
          {perm === 'denied' ? (
            <View style={styles.permBox}>
              <Text style={styles.permText}>Notifications are turned off for CLIVE in your phone settings, so reminders can't appear.</Text>
              <SecondaryBtn onPress={() => Linking.openSettings()}>Open phone settings</SecondaryBtn>
            </View>
          ) : null}
        </View>
      </Card>

      <Text style={styles.groupLabel}>Privacy & data</Text>
      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Pressable accessibilityRole="button" onPress={handleExport} style={[styles.row, styles.rowBorder]}>
            <View style={[styles.rowIconWrap, { backgroundColor: colors.bg }]}>
              <Ionicons name="download-outline" size={18} color={colors.navy} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.rowLabel}>Export my data</Text>
              <Text style={styles.rowDesc}>Download your sessions and results as a file</Text>
            </View>
            {exporting ? <Text style={styles.rowStatus}>Preparing…</Text> : null}
          </Pressable>
          {exportMsg ? (
            <Text accessibilityRole="alert" style={[styles.exportMsg, { color: exportMsg.ok ? colors.tealText : colors.errorText }]}>
              {exportMsg.text}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              trackEvent('account_delete_started');
              setDeleteError('');
              setConfirmDelete(true);
            }}
            style={styles.row}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: colors.errorL }]}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.rowLabel, { color: colors.errorText }]}>Delete my account</Text>
              <Text style={styles.rowDesc}>Permanently delete your account and all training data</Text>
            </View>
          </Pressable>
        </View>
      </Card>

      <Card style={{ marginBottom: 20 }}>
        <View style={styles.cardPad}>
          <Pressable accessibilityRole="button" onPress={handleLogout} style={styles.row}>
            <View style={[styles.rowIconWrap, { backgroundColor: colors.bg }]}>
              <Ionicons name="log-out-outline" size={18} color={colors.navy} />
            </View>
            <Text style={styles.rowLabel}>Sign out</Text>
          </Pressable>
        </View>
      </Card>

      <Text style={styles.groupLabel}>About</Text>
      <Card>
        <View style={styles.cardPad}>
          <Text style={styles.aboutText}>CLIVE is a calm, ad-free app of short daily exercises for memory, attention and focus, built for adults 55+. It is for practice and enjoyment, not a medical product.</Text>
          <Text style={styles.versionText}>Version 1.0</Text>
        </View>
      </Card>

      <Modal visible={timeOpen} transparent animationType="fade" onRequestClose={() => setTimeOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reminder time</Text>
            <Text style={styles.timeBig} accessibilityLiveRegion="polite">
              {formatTime(draftH, draftM)}
            </Text>
            {[
              { label: 'Hour', dec: () => setDraftH((h) => (h + 23) % 24), inc: () => setDraftH((h) => (h + 1) % 24) },
              { label: 'Minutes', dec: () => setDraftM((m) => (m + 55) % 60), inc: () => setDraftM((m) => (m + 5) % 60) },
            ].map((r) => (
              <View key={r.label} style={styles.stepRow}>
                <Text style={styles.stepLabel}>{r.label}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`${r.label} earlier`} onPress={r.dec} style={styles.stepBtn}>
                  <Ionicons name="remove" size={26} color={colors.navy} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`${r.label} later`} onPress={r.inc} style={styles.stepBtn}>
                  <Ionicons name="add" size={26} color={colors.navy} />
                </Pressable>
              </View>
            ))}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.lg }}>
              <SecondaryBtn style={{ flex: 1 }} onPress={() => setTimeOpen(false)}>
                Cancel
              </SecondaryBtn>
              <PrimaryBtn style={{ flex: 1 }} color={colors.navy} onPress={saveTime}>
                Save
              </PrimaryBtn>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete your account?</Text>
            <Text style={styles.modalBody}>This permanently deletes your account and all training data right now. This can't be undone.</Text>
            {deleteError ? (
              <Text accessibilityRole="alert" style={styles.modalError}>
                {deleteError}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SecondaryBtn style={{ flex: 1 }} disabled={deleting} onPress={() => setConfirmDelete(false)}>
                Cancel
              </SecondaryBtn>
              <PrimaryBtn style={{ flex: 1 }} color={colors.errorText} disabled={deleting} onPress={handleDeleteConfirmed}>
                {deleting ? 'Deleting…' : 'Delete permanently'}
              </PrimaryBtn>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function makeStyles(scale: number) {
  return StyleSheet.create({
    accountRow: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: spacing.lg },
    accountAvatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tealL, alignItems: 'center', justifyContent: 'center' },
    accountName: { fontWeight: '700', color: colors.navy, fontSize: (bodyFontSize + 1) * scale, fontFamily: fonts.body },
    accountEmail: { fontSize: minFontSize * scale, color: colors.textM, fontFamily: fonts.body },
    groupLabel: { fontSize: minFontSize * scale, fontWeight: '700', color: colors.textM, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8, marginTop: 4, fontFamily: fonts.body },
    cardPad: { padding: spacing.lg },
    textSizeRow: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    textSizeBtns: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
    textSizeBtn: { minHeight: touchTarget, paddingHorizontal: 16, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
    textSizeBtnLabel: { fontSize: (minFontSize + 1) * scale, fontWeight: '700', fontFamily: fonts.body },
    motionRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
    switchTrack: { width: 52, height: 30, borderRadius: 100, padding: 3, flexDirection: 'row' },
    switchKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
    row: { width: '100%', minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
    rowIconWrap: { width: 38, height: 38, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    rowLabel: { fontSize: bodyFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body },
    rowDesc: { fontSize: minFontSize * scale, color: colors.textM, marginTop: 1, fontFamily: fonts.body },
    exportMsg: { fontSize: (minFontSize + 1) * scale, lineHeight: 21 * scale, fontFamily: fonts.body, paddingHorizontal: 8, paddingBottom: 12 },
    rowStatus: { fontSize: minFontSize * scale, color: colors.textM, fontWeight: '600', fontFamily: fonts.body },
    aboutText: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 24 * scale, marginBottom: 12, fontFamily: fonts.body },
    versionText: { fontSize: minFontSize * scale, color: colors.textM, fontFamily: fonts.body },
    changeLink: { fontSize: bodyFontSize * scale, color: colors.tealText, fontWeight: '700', fontFamily: fonts.body },
    permBox: { backgroundColor: colors.mintL, borderRadius: radius.md, padding: spacing.md, gap: 10, marginTop: 6 },
    permText: { fontSize: (minFontSize + 1) * scale, color: colors.text, lineHeight: 21 * scale, fontFamily: fonts.body },
    timeBig: { fontFamily: fonts.display, fontWeight: '700', fontSize: 40 * scale, color: colors.navy, textAlign: 'center', marginBottom: spacing.md },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
    stepLabel: { flex: 1, fontSize: bodyFontSize * scale, fontWeight: '700', color: colors.navy, fontFamily: fonts.body },
    stepBtn: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(31,42,50,0.5)', alignItems: 'center', justifyContent: 'center', padding: 20 },
    modalCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 24, maxWidth: 420, width: '100%' },
    modalTitle: { fontFamily: fonts.display, fontWeight: '700', fontSize: 22 * scale, color: colors.navy, marginBottom: 10 },
    modalBody: { fontSize: bodyFontSize * scale, color: colors.textM, lineHeight: 24 * scale, marginBottom: spacing.lg, fontFamily: fonts.body },
    modalError: { fontSize: (minFontSize + 1) * scale, color: colors.errorText, lineHeight: 22 * scale, marginBottom: spacing.md, fontFamily: fonts.body },
  });
}
