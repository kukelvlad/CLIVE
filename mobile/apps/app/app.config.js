const { expo: baseExpoConfig } = require('./app.json');

/**
 * Test builds use a `.preview` suffix on the Android package so they never collide with the
 * production listing (`app.clive.android`) while QA installs debug/preview APKs side by side
 * with a possible future production build. No EAS build profiles involved — just set
 * APP_VARIANT=preview before running a local Gradle/Expo build command.
 */
const IS_PREVIEW = process.env.APP_VARIANT === 'preview';

module.exports = () => {
  const expo = { ...baseExpoConfig };

  if (IS_PREVIEW) {
    expo.name = `${baseExpoConfig.name} (Preview)`;
    expo.android = {
      ...baseExpoConfig.android,
      package: `${baseExpoConfig.android.package}.preview`,
    };
    // ios.bundleIdentifier intentionally left untouched — iOS comes later.
  }

  return expo;
};
