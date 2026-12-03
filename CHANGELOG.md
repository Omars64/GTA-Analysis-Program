# Changelog

## 3.2.2 · 2026-12-03

- Keep salvage-yard robbery vehicles and prize-ride challenges in their correct sections.
- Explicitly flag conflicting podium or prize-ride claims across sources.
- Resume the current active scan before restoring an older completed run on the same device.

## 3.2.1 · 2026-12-03

- Fix repeated report controls after asynchronous report and capability updates by giving sibling report components distinct keys.
- Restrict weekly extraction to publisher article bodies and exclude embedded author, related-story, navigation and sidebar widgets.
- Label reports created by the earlier extractor and keep the Python package version aligned with release version bumps.

## 3.2.0 · 2026-12-03

- Approved responsive workspace with persistent navigation, screen-purpose help, and bounded pages for reports, vehicles, news, saved tasks, and garage lists.
- Separate scan controls and saved reports with explicit week, run, revision, source conflicts, and a date-matched weekly video or an honest unavailable state.
- Durable garages with manufacturer, model and dependent variant selection, retry-safe saves, and a paginated vehicle popup. Legacy garage entries are preserved.
- Durable saved plans, device accessibility preferences, and the footer “GTA Intel · by Omar Solanki”.
- Verified WebAuthn passkey registration, login, revocation, expiring single-use challenges, and required device user verification. Password recovery remains available.
- Android system-browser passkey sign-in with an expiring, single-use, matching-code handoff back to the app.
- User-supplied GTA activity images and consistent shared browser/Android branding.

## 3.1.0 · 2026-11-23

- GTA VI-inspired Vice City theme with a locally saved GTA V theme option.
- Animated original Miami landing scene, reduced-motion support, and shared GTA Intel branding.
- Grounded vehicle cards and a bundled model-keyed vehicle catalog.
- GTA V and GTA Online reference photos for matching report vehicles, properties, businesses and missions.
- Grouped settings, desktop install manifest, and signed Android sideload package.
- Windows release command builds, tests, signs, verifies and packages each artifact.
