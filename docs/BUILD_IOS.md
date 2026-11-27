# Building the iOS App (EAS Build)

Build for the iOS simulator, TestFlight and the App Store with EAS.

## 1. Requirements

- An **Apple Developer account** ($99/yr) - needed for device builds, TestFlight and the App Store.
- EAS cloud builds work on Linux/Windows too (no macOS required).
- For local iOS builds you need macOS with Xcode 15+.

> From the repo root, run `python scripts/restore_assets.py` once after cloning to unpack the app icons (stored as base64 parts).

```bash
cd mobile
npm install -g eas-cli
eas login
npx eas init                  # fills extra.eas.projectId in app.json
```

## 2. Backend URL

```bash
eas secret:create --name EXPO_PUBLIC_API_URL --value "https://api.your-domain.com" --type string
```

(Or place it in `mobile/.env` - EAS bundles `.env` files into the build.)

The app.json already sets:

```
NSAppTransportSecurity.NSAllowsArbitraryLoads = true
```

so plain HTTP development servers work. For the App Store, point the app at an HTTPS API and remove the ATS exception.

## 3. Simulator build (free, fast)

```bash
eas build -p ios --profile development --simulator
```

Download the `.tar.gz`, extract the `.app`, and drag it into an open iOS simulator, or:

```bash
npx expo run:ios --variant release   # local alternative
```

## 4. TestFlight / App Store

```bash
eas build -p ios --profile production
eas submit -p ios --latest          # uploads to App Store Connect
```

First device build asks how to handle credentials - answer "Let EAS manage everything"
(EAS generates certs/provisioning profiles automatically with your Apple ID).

TestFlight checklist:
- Wait for processing in App Store Connect -> TestFlight (~15 min).
- Internal testers get builds immediately; external testers need a review (usually fast).
- The bundle id `com.kiksma.aivideostudio` is already configured in `app.json`.

## 5. App Store notes for KIKSMA

| Topic | Guidance |
| --- | --- |
| Media permissions | `NSPhotoLibraryUsageDescription` is already set (video picking). |
| Background audio | `UIBackgroundModes: [audio]` is configured for voice previews. |
| User data | Accounts + uploaded videos live on YOUR backend - publish a privacy policy and fill the App Privacy form. |
| Demo account | Provide a test login for App Review, and keep the backend reachable. |
| HTTP-only APIs | Rejected for production; use HTTPS and remove the ATS exception. |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "No compatible devices/credentials" | Run `eas credentials -p ios` and let EAS repair. |
| Build OK but app shows network errors | `EXPO_PUBLIC_API_URL` missing at build time; add the secret and rebuild. |
| Simulator build black screen | Open `expo-dev-client` logs; usually a JS error - run `npx expo start` to debug. |
| Submission fails | `eas submit` needs App Store Connect API key or your Apple ID login; follow the prompt. |
