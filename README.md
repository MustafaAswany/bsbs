# بسبس (Bsbs) for Android

The cat puzzle as an Android app: a single activity hosting the game page from `app/src/main/assets/`.
Works offline and keeps progress on the phone. The only use of the internet is asking GitHub whether a
newer release exists; when one does, a button in the game opens the new APK in the browser.

Build: every push to `main` runs `.github/workflows/build.yml`. When the version in `app/build.gradle.kts`
has no release yet, it publishes one with the signed APK, and installed copies then offer the update. Locally: `gradle assembleRelease`.

To update the game, replace `app/src/main/assets/cats.js` and bump `appVersionName` in `app/build.gradle.kts`.

## iPhone (web app)

`web/` holds a small shell around the same game files. Every push to `main` assembles it (`web/build.sh`) and
publishes it to the `gh-pages` branch, which GitHub Pages serves at https://mustafaaswany.github.io/bsbs/.
On an iPhone: open the link in Safari, Share, then "Add to Home Screen". It works offline afterwards and picks
up new versions by itself when opened with internet.
