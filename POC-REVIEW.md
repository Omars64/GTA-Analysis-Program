# GTA Intel usability POC

Prepared for review on 3 December 2026. Approval or a change request is the next decision.

## Open the review

The browser preview runs at http://127.0.0.1:5182/. The separate Android review package is `release/ux-poc/GTA-Intel-UX-POC.apk`, labelled **GTA Intel POC**, version 3.2.0. Its application ID is `app.gtaintel.review`.

The sign-in screen accepts any nonempty password for this isolated design review. The production app retains its existing authentication.

## Review journey

1. Open the landing page, then sign in to the overview.
2. Start a weekly scan. Navigate elsewhere during progress and use the active-run link to return. Preview completion, source failure, cancellation, and retry.
3. Open Reports. Filter by week or outcome, use the page controls, and inspect a failed run.
4. Open a completed report. Check its week, run ID, and revision. Use the screen's information button, source dialog, category selectors, and category search.
5. Compare a current-period report with an archived-period report. They show distinct sample entries.
6. Review the conflicting vehicle claim, save a correction note, download sample JSON, and use the print dialog to save the full sample report as PDF.
7. Preview email delivery. The preview confirms the selected report and revision.
8. Search a vehicle or choose a manufacturer, open details, and save it to My plan. Complete a checklist item.
   Open **My garages** from the vehicle directory. Select a manufacturer, model family, and dependent submodel, then type a garage name. Add multiple vehicles and select the garage name from the list to open its paginated vehicle popup. Model changes clear the prior submodel selection. Matching garage names share one garage, with whitespace and letter case normalized.
9. Review grouped appearance, scan source, delivery, and accessibility settings. The five primary destinations remain available on the mobile bottom bar and desktop sidebar.

Pagination uses five runs, four category entries, six vehicles, or five plan items per page. Each page has an explicit ending.

## Data and image boundaries

Weekly offers, scan execution, source conflicts, report corrections, and email delivery are illustrative interactions. Corrections save a note against the selected sample report. Completed sample runs, correction notes, the plan, garage assignments, and theme persist in browser session storage across reloads. Active scan progress is simulated while the page remains open. Production extraction and email delivery require a follow-up implementation after design approval.

The vehicle catalog uses the project's existing GTA reference data. The two supplied activity images are used for Hunting Pack (Remix) and Community Combat Series. Other bundled weekly images come from the existing GTABase and Cfx references. The Miami background is retained as requested. Extended vehicle specifications are shown where the existing sourced snapshot is available. Missing ratings are stated explicitly.

The linked GRAVESIGHT briefing covers 12 November–2 December 2026 and is labelled previous coverage. A current-period video for 3–9 December could not be independently verified, so the POC shows a pending state and the creator's latest uploads link.

## Android review

The APK bundles the same review interface and supplied imagery. A dedicated POC bridge opens Android's document picker for JSON and the native print service for PDF. The APK is compiled, signed, and signature verified. Physical-device navigation, document saving, and printing still need your device review.

## Build and preview

Run `./scripts/build-ux-poc.ps1` in PowerShell to build the isolated review artifacts. It runs the existing regressions and builds with `ux-review` mode. The build stays local.

To serve the compiled review on this computer, run the following command from the repository root.

```powershell
python -m http.server 5182 --bind 127.0.0.1 --directory release/ux-poc/web
```

Share approval or the screen name, issue, and requested change. The Settings review section can download a text change request.
