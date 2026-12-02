# بسبس (Bsbs) for Android

The cat puzzle as an Android app: a single activity hosting the game page from `app/src/main/assets/`.
Works offline, keeps progress on the phone, no internet permission.

Build: every push runs `.github/workflows/build.yml`, which uploads the signed APK as a run artifact
(and publishes a release when the branch is `main`). Locally: `gradle assembleRelease`.

To update the game, replace `app/src/main/assets/cats.js` and bump `appVersionName` in `app/build.gradle.kts`.
