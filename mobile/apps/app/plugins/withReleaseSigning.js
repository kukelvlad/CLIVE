const { withAppBuildGradle } = require('@expo/config-plugins');

// Reads the upload keystore from CLIVE_KEYS_DIR (outside the repo, default
// C:/Projects/clive/keys). If the properties file is missing, release falls
// back to the debug signing config so local builds still work.
function withReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    const keysDir = (process.env.CLIVE_KEYS_DIR || 'C:/Projects/clive/keys').replace(/\\/g, '/');

    const signingConfigsBlock = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            def cliveKeysDir = System.getenv("CLIVE_KEYS_DIR") ?: "${keysDir}"
            def clivePropsFile = new File(cliveKeysDir, "clive-upload.properties")
            if (clivePropsFile.exists()) {
                def cliveProps = new Properties()
                cliveProps.load(new FileInputStream(clivePropsFile))
                storeFile file(cliveProps['storeFile'])
                storePassword cliveProps['storePassword']
                keyAlias cliveProps['keyAlias']
                keyPassword cliveProps['keyPassword']
            } else {
                logger.warn("CLIVE: clive-upload.properties not found at " + clivePropsFile + " — signing release with the debug keystore.")
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }
    }`;

    const originalSigningConfigs = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`;

    if (config.modResults.contents.includes(originalSigningConfigs)) {
      config.modResults.contents = config.modResults.contents.replace(
        originalSigningConfigs,
        signingConfigsBlock
      );
    } else if (!config.modResults.contents.includes('cliveProps')) {
      throw new Error(
        'withReleaseSigning: expected default signingConfigs block not found in app/build.gradle — Expo template may have changed.'
      );
    }

    config.modResults.contents = config.modResults.contents.replace(
      /release\s*\{\n(\s*)\/\/ Caution!.*\n\s*\/\/ see https:\/\/reactnative\.dev\/docs\/signed-apk-android\.\n\s*signingConfig signingConfigs\.debug/,
      (match, indent) =>
        match.replace('signingConfig signingConfigs.debug', 'signingConfig signingConfigs.release')
    );

    return config;
  });
}

module.exports = withReleaseSigning;
