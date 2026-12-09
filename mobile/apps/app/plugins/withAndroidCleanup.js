const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Store hygiene for the Play release (CLI-16). CLIVE only uses LOCAL notifications
 * (expo-notifications schedules daily reminders on the device) and never push/FCM,
 * so the permissions and components that firebase-messaging, the badge library and
 * the Expo template pull in are removed with tools:node="remove". This lives in a
 * config plugin so `expo prebuild` keeps it.
 *
 * Kept on purpose: INTERNET, ACCESS_NETWORK_STATE, POST_NOTIFICATIONS (reminders),
 * RECEIVE_BOOT_COMPLETED (expo-notifications re-schedules reminders after a reboot),
 * VIBRATE, WAKE_LOCK (notification delivery), and the androidx
 * DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION (app-internal, signature level).
 */
const REMOVED_PERMISSIONS = [
  // Expo template defaults the app does not need
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.SYSTEM_ALERT_WINDOW',
  // expo-secure-store (biometric unlock is not used)
  'android.permission.USE_BIOMETRIC',
  'android.permission.USE_FINGERPRINT',
  // firebase-messaging (push is not used)
  'com.google.android.c2dm.permission.RECEIVE',
  'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
  'com.google.android.gms.permission.AD_ID',
  // launcher badge counters (me.leolin ShortcutBadger)
  'com.sec.android.provider.badge.permission.READ',
  'com.sec.android.provider.badge.permission.WRITE',
  'com.htc.launcher.permission.READ_SETTINGS',
  'com.htc.launcher.permission.UPDATE_SHORTCUT',
  'com.sonyericsson.home.permission.BROADCAST_BADGE',
  'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
  'com.anddoes.launcher.permission.UPDATE_COUNT',
  'com.majeur.launcher.permission.UPDATE_BADGE',
  'com.huawei.android.launcher.permission.CHANGE_BADGE',
  'com.huawei.android.launcher.permission.READ_SETTINGS',
  'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'android.permission.READ_APP_BADGE',
  'com.oppo.launcher.permission.READ_SETTINGS',
  'com.oppo.launcher.permission.WRITE_SETTINGS',
  'me.everything.badger.permission.BADGE_COUNT_READ',
  'me.everything.badger.permission.BADGE_COUNT_WRITE',
  // never wanted
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
];

/** FCM push plumbing — not used (no google-services.json, no push token is ever requested). */
const REMOVED_COMPONENTS = {
  service: [
    'expo.modules.notifications.service.ExpoFirebaseMessagingService',
    'com.google.firebase.messaging.FirebaseMessagingService',
  ],
  receiver: ['com.google.firebase.iid.FirebaseInstanceIdReceiver'],
  provider: ['com.google.firebase.provider.FirebaseInitProvider'],
};

function withAndroidCleanup(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';

    const perms = (manifest['uses-permission'] || []).filter(
      (p) => !REMOVED_PERMISSIONS.includes(p.$['android:name'])
    );
    for (const name of REMOVED_PERMISSIONS) {
      perms.push({ $: { 'android:name': name, 'tools:node': 'remove' } });
    }
    manifest['uses-permission'] = perms;

    const app = manifest.application && manifest.application[0];
    if (app) {
      for (const [tag, names] of Object.entries(REMOVED_COMPONENTS)) {
        const list = (app[tag] || []).filter((c) => !names.includes(c.$['android:name']));
        for (const name of names) {
          const entry = { $: { 'android:name': name, 'tools:node': 'remove' } };
          list.push(entry);
        }
        app[tag] = list;
      }
    }
    return config;
  });
}

module.exports = withAndroidCleanup;
