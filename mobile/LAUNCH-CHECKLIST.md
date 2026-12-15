# Launch checklist: what is left for the owner

Everything below needs your accounts, your money or your keys, so nobody else can do it. The details behind each step are in `README.md` (how) and `STORE-LISTING.md` (what to type into the store forms). Tick them off in order.

## 1. Before either store

- [ ] **Ship the website first.** The app is the website in a frame, so the routes it relies on (`/api/push/native`, the Google sign-in hand-off, the download pass, `/.well-known/*`) must be live, and `prisma migrate deploy` must have run.
- [ ] **Reviewer login.** On the server, run `node --env-file=.env scripts/create-review-account.mjs appreview@repairshelper.com '<long password>' "Northside Phone Repair"`. Use an email inbox you can read. You paste this login into both stores.
- [ ] **Check the public pages open:** https://repairshelper.com/privacy, /terms, /delete-account, /contact.

## 2. Google Play (Android)

- [ ] **Play Console account** ($25 once) at play.google.com/console. Create the app: name "Repairs helper", package `com.repairshelper.app`, free, app (not game).
- [ ] **Upload key.** On your computer run `keytool -genkeypair -v -keystore repairshelper-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`. Save the file and both passwords in your password manager. Put the file and a `keystore.properties` in `mobile/android/` (README → Signing). Never send them to anyone or commit them.
- [ ] **Build:** `cd mobile/android && ./gradlew bundleRelease` (needs JDK 21). Upload `app/build/outputs/bundle/release/app-release.aab` to **Internal testing** and accept **Play App Signing**.
- [ ] **App Links:** Play Console → Setup → App signing → copy the **SHA-256** of the app signing key into `ANDROID_CERT_SHA256` in `lib/native-app.ts`, deploy the site, and check https://repairshelper.com/.well-known/assetlinks.json shows it.
- [ ] **Push (optional for launch, see section 4).**
- [ ] **Store forms**, copying from `STORE-LISTING.md` → Google Play: store listing text, App content (privacy policy, ads = no, app access = the reviewer login, content rating, target audience 18+, data safety, account deletion URL).
- [ ] **Graphics:** icon `mobile/store/play-icon-512.png`, feature graphic `mobile/store/feature-graphic-1024x500.png`, screenshots from `D:\Website\repaircrm-design-refs\mobile\play-*` (phone, 7" and 10" tablet).
- [ ] Test the internal build on a real phone: sign in, take a ticket photo, print an invoice, get a notification. Then promote to Production.
- [ ] New personal Play accounts must run a **closed test with at least 12 testers for 14 days** before Production is unlocked. Plan for it (an organisation account with a D-U-N-S number skips this).

## 3. Apple App Store (iPhone and iPad)

This needs a Mac with Xcode. Nothing iOS can be built on the Windows PC.

- [ ] **Apple Developer Program** ($99 a year) at developer.apple.com, ideally as the organisation (needs a D-U-N-S number). Note the **Team ID**.
- [ ] Put the Team ID in `APPLE_TEAM_ID` in `lib/native-app.ts`, deploy, and check https://repairshelper.com/.well-known/apple-app-site-association.
- [ ] On the Mac: `cd mobile && npm ci && npx cap sync ios && npx cap open ios`. In Xcode, target App → Signing & Capabilities → pick your team (automatic signing). Set the version (1.0.0) and build number (1, then +1 for every upload).
- [ ] **App Store Connect:** new app, bundle id `com.repairshelper.app`, SKU `repairshelper-ios`, primary category Business.
- [ ] Product → Archive → Distribute → App Store Connect. Test it in **TestFlight** first.
- [ ] **App Privacy** questions: answer exactly as `STORE-LISTING.md` → App Privacy (it matches the privacy manifest in the app).
- [ ] **Screenshots:** take them in the iOS Simulator (iPhone 16 Pro Max for 6.9", iPad Pro 13") signed in as the reviewer. The Android drafts in `D:\Website\repaircrm-design-refs\mobile\ios-*-draft` show which screens to take.
- [ ] Review notes and the reviewer login from `STORE-LISTING.md` → App Review information. Submit.

## 4. Push notifications (both stores; the app works without them)

Until these are set, the app runs normally but sends no notifications.

- [ ] **Android (Firebase Cloud Messaging):** at console.firebase.google.com create a project, add an Android app with package `com.repairshelper.app`, download **`google-services.json`** into `mobile/android/app/` (it stays out of git). In `mobile/capacitor.config.json` remove ` push-off` from `android.appendUserAgent`, run `npx cap sync android`, and build a new release. Then Project settings → Service accounts → **Generate new private key**, and put that whole JSON (one line) in the server env as **`FCM_SERVICE_ACCOUNT_JSON`**.
- [ ] **iOS (APNs):** developer.apple.com → Certificates, IDs & Profiles → Keys → "+" → tick **Apple Push Notifications service**. Download the `.p8` (only once!) and note its **Key ID**. Server env: **`APNS_KEY_ID`**, **`APNS_TEAM_ID`**, **`APNS_KEY_P8`** (the file's text; `\n` escapes are fine), **`APNS_ENV=production`**. `APNS_BUNDLE_ID` defaults to `com.repairshelper.app`.
- [ ] Redeploy the site, sign in on a phone, allow notifications, set a ticket to "Ready for Pickup" and run the jobs (`/api/cron`). A "things need attention" alert should arrive.

## 5. Every later release

- [ ] Website-only changes: just deploy the site; the apps pick them up.
- [ ] Native changes (plugins, permissions, icons, `capacitor.config.json`, `MainActivity.java`): raise `version` in `mobile/package.json` (Android code follows), raise the iOS version/build in Xcode, rebuild, upload, and recheck the privacy answers if anything new is collected.
