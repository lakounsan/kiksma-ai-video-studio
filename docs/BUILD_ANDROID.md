# Building the Android App (EAS Build)

Build a shareable APK (preview) or a Play Store bundle (production) with Expo Application Services.

## 1. One-time setup

First, restore the binary assets the build needs (app icons — the repo stores them base64-packed):

```bash
python scripts/restore_assets.py    # from the repo root, once after cloning
```

Then set up EAS:

```bash
cd mobile
npm install -g eas-cli        # or: npx eas-cli
eas login                     # your Expo account (free)
npx eas init                  # links this project to your account; fills app.json projectId
```

`npx eas init` writes the real `extra.eas.projectId` into `mobile/app.json` - commit that change.

## 2. Bake the backend URL into the build

The app reads `EXPO_PUBLIC_API_URL` at build time. EAS supports `.env` files and secrets:

```bash
# option A: commit-free secret (recommended)
eas secret:create --name EXPO_PUBLIC_API_URL --value "https://api.your-domain.com" --type string

# option B: local .env (EAS bundles .env files automatically)
cp .env.example .env
# edit EXPO_PUBLIC_API_URL=https://api.your-domain.com
```

Users can still override the URL at runtime in **Settings**, so a baked value is a sensible default, not a constraint.

## 3. Build the APK (preview profile)

`eas.json` already defines the profiles:

| Profile | Output | Use |
| --- | --- | --- |
| `development` | dev client | daily development |
| `preview` | **APK** | share with testers, direct install |
| `production` | AAB | Google Play |

```bash
eas build -p android --profile preview
```

- First build takes ~10-20 minutes on EAS cloud servers (free tier available).
- When it finishes, the terminal prints a download URL for `app-release.apk`.
- Install: copy the APK to the phone, tap it, allow "install unknown apps".

Track builds any time:

```bash
eas build:list --platform android --limit 5 --non-interactive
```

## 4. Build locally (no cloud)

Requires Android SDK/JDK 17 on your machine:

```bash
npm install -g eas-cli
eas build -p android --profile preview --local
```

The APK lands in `mobile/build/`.

## 5. Google Play (production AAB)

```bash
eas build -p android --profile production     # produces an .aab
eas submit -p android --latest                # upload to Play Console (needs service account JSON)
```

Play Console checklist:
- App name: `KIKSMA AI Video Studio`
- Package: `com.kiksma.aivideostudio` (already set in `app.json`)
- Privacy policy URL (you host user accounts + media - publish one)
- Content rating, data safety form (JWT email/password, no third-party tracking)

## 6. Versioning

- Bump `version` in `mobile/app.json` for each release.
- `autoIncrement: true` in the `production` profile raises `versionCode` automatically.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `eas build` asks for projectId | Run `npx eas init`. |
| Build fails on fonts | Ensure `expo-font` + `@expo-google-fonts/*` are in `package.json` (they are). |
| App can't reach the backend after install | `EXPO_PUBLIC_API_URL` was empty/localhost; set the secret and rebuild, or change it in Settings. |
| APK rejected by Play | Play requires AAB (`production` profile), not APK. |
