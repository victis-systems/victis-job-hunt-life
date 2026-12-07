# Building Job Hunt Life for Android

The Android app lives in `android-app/`. It wraps the web app (`index.html`, `docs.js`, `help.js` in the repo root)
with [Capacitor](https://capacitorjs.com) 8. Each build copies the web app into the Android project unchanged.

| | |
| --- | --- |
| App ID (package name) | `systems.victis.jobhuntlife` (permanent once published) |
| Target and compile SDK | Android 16 (API 36) |
| Minimum Android version | 7.0 (API 24) |
| Permissions | Internet only, used only by the optional writing helper (AI blocks) and Report a bug (only when the person taps Send). Everything else works offline. |

## What you need

- Node.js 22 or newer
- JDK 21
- Android Studio, or the Android SDK command-line tools with API 36 installed

## Build a debug APK

```
cd android-app
npm ci
npm run sync
cd android
./gradlew assembleDebug
```

On Windows, type `gradlew.bat` instead of `./gradlew`. The APK is at
`android-app/android/app/build/outputs/apk/debug/app-debug.apk`. Run `npm run sync` again whenever the web files change.

GitHub checks every pull request ("Android debug build"): it builds a debug APK and an unsigned release bundle, checks
the APK asks only for the permissions in `android-app/allowed-permissions.txt`, then opens it on an emulator (silent,
no audio) to check the page loads and that Back sends the app to the background.

## Tests

```
npm ci
npx playwright install chromium
npx playwright test
```

The browser tests run the real app at phone width with every outside request blocked, so they prove it works offline.
The writing helper tests answer the brain's calls themselves and check what would be sent.

## Icons

`node scripts/make-icons.mjs` draws the briefcase icon (web icons, F-Droid icon and feature graphic, Android launcher
PNGs) with no image libraries. The adaptive icon's vector is in
`android-app/android/app/src/main/res/drawable/ic_launcher_foreground.xml`; keep the two the same.

## F-Droid listing

F-Droid reads the listing from `fastlane/metadata/android/en-US/`. Each release needs a `changelogs/<versionCode>.txt`
and a git tag such as `v1.0.1`, because F-Droid builds from the tag. F-Droid's metadata for this app needs
`AntiFeatures: NonFreeNet` (the writing helper uses the Victis brain). The F-Droid check (`.github/fdroid/`) runs on
every pull request. Nothing in `fastlane/` ships in the app.

## How the Android app differs from the website

- **Saving files.** Resumes, letters and backups open Android's "Save to" screen. Restoring a backup uses Android's file picker.
- **Links** (videos, the donation page, call, text and email) open in the phone's own apps.
- **Back button** closes a pop-up, then goes back a screen, then sends the app to the background.
- **Data** stays in the app's private storage. Google cloud backup is off for the app.
- The website's service worker (`sw.js`) is not used in the app.

## Don't change these later

- The app ID.
- `server.hostname` (`localhost`) and `server.androidScheme` (`https`) in `android-app/capacitor.config.json`. Saved
  data belongs to that address, and the brain allows that origin.

## Release signing

Signing is yours to do. Never commit a keystore or its passwords (`*.jks`, `*.keystore`, `keystore.properties` are
ignored). Raise `versionCode` and `versionName` in `android-app/android/app/build.gradle` before each release.
