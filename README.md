# بسبس (Bsbs) for Android

The cat puzzle as an Android app: a single activity hosting the game page from `app/src/main/assets/`.
Works offline and keeps progress on the phone. The only use of the internet is asking GitHub whether a
newer release exists; when one does, a button in the game opens the new APK in the browser.

Build: every push runs `.github/workflows/build.yml`, which uploads the signed APK as a run artifact
(and publishes a release when the branch is `main`). Locally: `gradle assembleRelease`.

To update the game, replace `app/src/main/assets/cats.js` and bump `appVersionName` in `app/build.gradle.kts`.
