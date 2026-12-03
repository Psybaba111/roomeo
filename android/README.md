# Roomeo Android (Trusted Web Activity)

Thin TWA wrapper around https://roomeo-eosin.vercel.app. Package `com.athiti.roomeo`, v1.0.0 (code 1).

Build (JDK 17 + Android SDK platform 34 / build-tools 34.0.0 + Gradle 8.7):

    echo "sdk.dir=$ANDROID_HOME" > local.properties
    gradle assembleRelease -PROOMEO_KEYSTORE_PROPS=/path/to/keystore.properties

`keystore.properties` (never commit) holds storeFile, storePassword, keyAlias, keyPassword.
The SHA-256 of the signing cert must match `public/.well-known/assetlinks.json`; until that file is
live on production, Chrome shows a URL bar inside the app.
Changing the domain requires editing AndroidManifest.xml (DEFAULT_URL, intent filter) and strings.xml.
