$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$review = Join-Path $root 'release/ux-poc'
$source = Join-Path $review 'source'
[void](New-Item -ItemType Directory -Path $source -Force)
foreach ($folder in @('.github', 'android', 'backend/data', 'frontend/branding', 'frontend/public', 'frontend/src', 'scripts', 'tests')) {
    $destination = Join-Path $source $folder
    [void](New-Item -ItemType Directory -Path $destination -Force)
    Copy-Item -Path (Join-Path $root "$folder/*") -Destination $destination -Recurse -Force
}
foreach ($file in @('vercel.json', 'render.yaml', 'GTA-Automation-Relase.bat', 'CHANGELOG.md', 'RELEASE.md', 'README.md', '.gitignore', '.vercelignore', '.env.example', 'frontend/package.json', 'frontend/package-lock.json', 'frontend/vite.config.js', 'frontend/vercel.json', 'frontend/index.html', 'backend/pyproject.toml', 'backend/requirements.txt')) {
    Copy-Item -LiteralPath (Join-Path $root $file) -Destination (Join-Path $source $file)
}
Get-ChildItem -LiteralPath (Join-Path $root 'backend') -File -Filter '*.py' | Copy-Item -Destination (Join-Path $source 'backend')
$utf8 = [Text.UTF8Encoding]::new($false)
foreach ($file in @('android/MainActivity.java', 'android/AndroidManifest.xml')) {
    $path = Join-Path $source $file
    $content = [IO.File]::ReadAllText($path).Replace('app.gtaintel.mobile', 'app.gtaintel.review').Replace('android:label="GTA Intel"', 'android:label="GTA Intel POC"')
    [IO.File]::WriteAllText($path, $content, $utf8)
}
$activityPath = Join-Path $source 'android/MainActivity.java'
$activity = [IO.File]::ReadAllText($activityPath)
$activity = $activity.Replace('web.setWebChromeClient(new WebChromeClient());', 'web.setWebChromeClient(new WebChromeClient()); web.addJavascriptInterface(new ReviewBridge(), "GTAReview");')
$bridge = @'
    private String reviewJson;
    public final class ReviewBridge {
        @android.webkit.JavascriptInterface public void printReport() {
            runOnUiThread(() -> {
                android.print.PrintManager manager = (android.print.PrintManager) getSystemService(Context.PRINT_SERVICE);
                manager.print("GTA Intel sample report", web.createPrintDocumentAdapter("GTA Intel sample report"), new android.print.PrintAttributes.Builder().build());
            });
        }
        @android.webkit.JavascriptInterface public void saveReportJson(String content) {
            if (content == null || content.length() > 1000000) return;
            runOnUiThread(() -> {
                reviewJson = content;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, "GTA-Intel-sample-report.json");
                startActivityForResult(intent, 72);
            });
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != 72) return;
        String content = reviewJson;
        reviewJson = null;
        if (result != RESULT_OK || data == null || data.getData() == null || content == null) return;
        try (java.io.OutputStream output = getContentResolver().openOutputStream(data.getData())) {
            if (output == null) throw new IOException("No destination selected.");
            output.write(content.getBytes(StandardCharsets.UTF_8));
            Toast.makeText(this, "Sample JSON saved.", Toast.LENGTH_SHORT).show();
        } catch (IOException error) {
            Toast.makeText(this, "Could not save the report. Choose another destination.", Toast.LENGTH_LONG).show();
        }
    }
}
'@
$activity = $activity.Substring(0, $activity.LastIndexOf('}')) + $bridge
[IO.File]::WriteAllText($activityPath, $activity, $utf8)
$packagePath = Join-Path $source 'frontend/package.json'
$package = Get-Content -LiteralPath $packagePath -Raw | ConvertFrom-Json
$package.version = '3.2.0'
$package.scripts.build = 'vite build --mode ux-review'
[IO.File]::WriteAllText($packagePath, ($package | ConvertTo-Json -Depth 10), $utf8)
$lockPath = Join-Path $source 'frontend/package-lock.json'
& node.exe -e 'const fs = require("node:fs"); const path = process.argv[1]; const lock = JSON.parse(fs.readFileSync(path, "utf8")); lock.version = "3.2.0"; lock.packages[""].version = "3.2.0"; fs.writeFileSync(path, JSON.stringify(lock, null, 2));' $lockPath
if ($LASTEXITCODE -ne 0) { throw 'Could not update the isolated POC lockfile.' }
& (Join-Path $source 'scripts/release.ps1') -BuildOnly
Copy-Item -LiteralPath (Join-Path $source 'release/3.2.0/GTA-Intel-3.2.0.apk') -Destination (Join-Path $review 'GTA-Intel-UX-POC.apk') -Force
Copy-Item -LiteralPath (Join-Path $source 'release/3.2.0/GTA-Intel-Web-3.2.0.zip') -Destination (Join-Path $review 'GTA-Intel-UX-POC-Web.zip') -Force
Write-Host "POC artifacts ready in $review"
