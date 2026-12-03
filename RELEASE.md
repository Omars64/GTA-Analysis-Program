# GTA Intel release

The release version is the SemVer value in `frontend/package.json`. The web Settings page and Android package show that value. The Android version code is `major × 1,000,000 + minor × 1,000 + patch`. Flask API data keeps its independent schema version.

## Build on Windows

Install Python dependencies from `backend/requirements.txt`, Node.js 22 or newer, a JDK, Android SDK Platform 35 and Android Build Tools 35.0.1. Set `ANDROID_HOME` or pass `-AndroidSdk` if the SDK resides outside the default Windows SDK path.

```bat
GTA-Automation-Relase.bat
GTA-Automation-Relase.bat -BuildOnly
GTA-Automation-Relase.bat -Bump patch
GTA-Automation-Relase.bat -ApiOrigin https://gta-analysis-program.vercel.app
```

Use `-Bump patch` for compatible fixes, `-Bump minor` for compatible features, and `-Bump major` for breaking changes. Omit the flag to rebuild the current version. Bumping updates the npm package and lockfile.

The default build installs frontend dependencies in a temporary release folder, so you can leave the local preview running. Use `-UseInstalledFrontendDeps` to build with an existing, complete `frontend/node_modules` installation.

The command runs the Python regressions, builds the site, compiles the Android launcher, signs and verifies the APK, and writes the APK, compiled web bundle, deployable source archive and SHA-256 checksums to `release/<version>/`.

The default command builds that source archive on the linked Vercel project. It checks the staged workspace route and database-backed health endpoint before promotion, then checks the public domain. The batch returns a failing exit code if any step fails. `-BuildOnly` creates the same local artifacts without contacting Vercel. `-ApiOrigin` selects the Android app's API origin.

For the first deployment on a machine, authenticate with `npx vercel@59.25.4 login` and link the repository root to the existing `fred-tactical-corporation-ftc/gta-analysis-program` project. The pipeline uses the project's Vercel environment variables. Git pushes continue to use the separate GitHub integration.

## Android and desktop

The signed APK installs on Android 8 or later. It bundles the site and connects to the configured HTTPS origin for the existing password, scans, report history, export downloads and delivery settings. Network access is required for API requests and remote images. The newer backend is required for exact image matches discovered during fresh scans. The bundled vehicle and activity reference indexes also work with previously saved reports and the existing API.

The release command keeps a package-signing key under the current Windows account’s local app data in `GTAIntel/Signing`. Its password is protected by Windows DPAPI. Keep the same signing identity to install future releases over an existing copy. Supplying `-SigningDirectory` selects another location for that identity.

On desktop, open the hosted or locally served web app in Edge or Chrome and choose **Install GTA Intel**. The web manifest supplies the standalone window and logo. The compiled web bundle expects the app’s same-origin `/api` routes.

## Image sources

Weekly report thumbnails use matched game imagery from the weekly sources, the Cfx and MericcaN41 vehicle references, Rockstar Newswire, and the GTABase GTA Online property types and missions catalogs. In the detail dialog, a photo links to its source. When no confirmed image loads, the app shows an unavailable state. The original generated Miami background is confined to the presentation layer and never substitutes for game imagery in a weekly entry.

## Passkeys and garage storage

Sign in with the existing password, then open **Settings → Security & passkeys** within five minutes of signing in. Name the device and choose **Add a passkey**. Complete the Windows Hello, fingerprint, face, or screen-lock prompt your device presents. Later choose **Sign in with a passkey** at the sign-in screen. The server stores public keys and requires verified WebAuthn signatures and user verification. Biometric data stays with the device. Adding and removing passkeys requires a recent sign-in.

The canonical production origin is `https://gta-analysis-program.vercel.app`. Set `GTA_PUBLIC_ORIGIN` to the exact HTTPS origin before using a custom domain. Passkeys belong to that origin's hostname; localhost, previews and a different domain do not share registrations. The password remains available if a passkey is unavailable.

The Android app opens its system browser for the device passkey prompt. After signing in, check that the displayed six-digit code matches the app and approve that sign-in. Return to GTA Intel. The app claims its authenticated session with a separate secret that never enters the browser URL. Requests expire after five minutes and can be claimed once. In-app passkey settings open the same protected browser settings. Actual enrollment and biometric prompts require the device owner and cannot be automated by the release pipeline.

Garages, vehicle assignments, saved tasks and passkey public keys use the existing database-backed store in production. Adding another vehicle with a new request ID creates another owned instance; retrying a failed request keeps the same ID and does not duplicate it. Browser theme and accessibility choices are saved on the current device. Existing garage text is preserved as unassigned vehicles on first use of the new garage screen.
