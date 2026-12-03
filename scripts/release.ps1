param(
    [ValidateSet('major','minor','patch')][string]$Bump,
    [string]$ApiOrigin = 'https://gta-analysis-program.vercel.app',
    [string]$AndroidSdk = $env:ANDROID_HOME,
    [string]$SigningDirectory = $env:GTA_INTEL_SIGN_HOME,
    [switch]$UseInstalledFrontendDeps,
    [switch]$BuildOnly
)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Frontend = Join-Path $Root 'frontend'
$productionOrigin = 'https://gta-analysis-program.vercel.app'
$vercelScope = 'fred-tactical-corporation-ftc'
$vercelProjectId = 'prj_tQPAdwkz5I3oCfXcUPbUFMzvWDlZ'
if (-not $AndroidSdk) { $AndroidSdk = $env:ANDROID_SDK_ROOT }
if (-not $AndroidSdk) { $AndroidSdk = Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
if (-not $SigningDirectory) { $SigningDirectory = Join-Path $env:LOCALAPPDATA 'GTAIntel/Signing' }
$origin = [Uri]$ApiOrigin
if (-not $origin.IsAbsoluteUri -or $origin.Scheme -ne 'https' -or $origin.UserInfo -or
    $origin.AbsolutePath -ne '/' -or $origin.Query -or $origin.Fragment) {
    throw 'ApiOrigin must be an HTTPS origin.'
}
if ($env:VITE_API_BASE_URL -and $env:VITE_API_BASE_URL -ne '/api') {
    throw 'Release assets use same-origin /api. Clear VITE_API_BASE_URL before building.'
}

function Invoke-Native([string]$Executable, [string[]]$Arguments) {
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable failed (exit $LASTEXITCODE)." }
}

function Invoke-Vercel([string[]]$Arguments) {
    & npx.cmd --yes --prefer-offline vercel@59.25.4 --scope $vercelScope --non-interactive @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Vercel $($Arguments[0]) failed (exit $LASTEXITCODE). See the CLI output above."
    }
}

function Get-StagedResponse([string]$DeploymentUrl, [string]$Path) {
    # The curl subcommand passes extra arguments to curl.exe, including global flags.
    $body = & npx.cmd --yes --prefer-offline vercel@59.25.4 curl "$DeploymentUrl$Path" -- --fail --silent --show-error --max-time 40
    if ($LASTEXITCODE -ne 0) {
        throw "Staged check for $Path failed (curl exit $LASTEXITCODE)."
    }
    return $body -join "`n"
}

function Get-ReleaseAsset([string]$Page, [string]$ExpectedVersion) {
    $versionTag = '<meta\b[^>]*name="gta-intel-version"[^>]*content="' + [regex]::Escape($ExpectedVersion) + '"'
    if ($Page -notmatch $versionTag) { throw "Expected GTA Intel version $ExpectedVersion in the page." }
    $asset = [regex]::Match($Page, '<script\b[^>]*src="(/assets/[^"]+\.js)"')
    if (!$asset.Success) { throw 'The page is missing its compiled JavaScript entry point.' }
    return $asset.Groups[1].Value
}

function Publish-Release([string]$SourceArchive, [string]$ExpectedVersion, $Project) {
    # Deploy a clean copy of the packaged source outside the Git checkout.
    $tempRoot = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path
    $deploymentRoot = Join-Path $tempRoot ('gta-intel-deploy-' + [Guid]::NewGuid().ToString('N'))
    [void](New-Item -ItemType Directory -Path $deploymentRoot)
    try {
        [IO.Compression.ZipFile]::ExtractToDirectory($SourceArchive, $deploymentRoot)
        $linkDir = Join-Path $deploymentRoot '.vercel'
        [void](New-Item -ItemType Directory -Path $linkDir)
        $Project | Select-Object projectId, orgId, projectName | ConvertTo-Json -Compress |
            Set-Content -Encoding ascii -LiteralPath (Join-Path $linkDir 'project.json')
        Push-Location $Root
        try {
            Write-Host 'Building the Vercel production deployment without assigning the public domain...'
            $output = (Invoke-Vercel @('deploy', '--cwd', $deploymentRoot, '--prod', '--skip-domain', '--yes', '--format', 'json')) -join "`n"
            $deployment = ($output | ConvertFrom-Json).deployment
            $deploymentUrl = [string]$deployment.url
            if ($deployment.readyState -ne 'READY' -or $deployment.target -ne 'production' -or
                $deploymentUrl -notmatch '^https://[a-z0-9-]+\.vercel\.app$') {
                throw 'Vercel did not return a ready production deployment. Check the project dashboard.'
            }
            Write-Host "Checking staged deployment $deploymentUrl"
            $page = Get-StagedResponse $deploymentUrl '/workspace'
            $asset = Get-ReleaseAsset $page $ExpectedVersion
            foreach ($route in @('/sign-in', '/history', '/scan', '/vehicles', '/garages', '/hub', '/settings', '/device-sign-in')) {
                if ((Get-ReleaseAsset (Get-StagedResponse $deploymentUrl $route) $ExpectedVersion) -ne $asset) {
                    throw "The staged $route route serves a different frontend build."
                }
            }
            $health = (Get-StagedResponse $deploymentUrl '/api/health') | ConvertFrom-Json
            if ($health.status -ne 'ok') { throw 'The staged backend is unhealthy. Production was not promoted.' }
            Write-Host 'Staged frontend and backend verified. Promoting to production...'
            Invoke-Vercel @('promote', $deploymentUrl, '--yes', '--timeout', '3m')
        } finally { Pop-Location }

        $smokeArgs = @('--fail', '--silent', '--show-error', '--max-time', '20')
        $lastReason = ''
        for ($attempt = 1; $attempt -le 5; $attempt++) {
            try {
                $livePage = (Invoke-Native curl.exe ($smokeArgs + "$productionOrigin/workspace")) -join "`n"
                if ((Get-ReleaseAsset $livePage $ExpectedVersion) -ne $asset) {
                    throw 'The public domain has not switched to the staged build.'
                }
                $liveHealth = ((Invoke-Native curl.exe ($smokeArgs + "$productionOrigin/api/health")) -join "`n") | ConvertFrom-Json
                if ($liveHealth.status -ne 'ok') { throw 'The public backend is unhealthy.' }
                Write-Host "GTA Intel $ExpectedVersion is live at $productionOrigin"
                return
            } catch {
                $lastReason = $_.Exception.Message
                if ($attempt -lt 5) { Start-Sleep -Seconds 5 }
            }
        }
        throw "Vercel promoted $deploymentUrl, but the public check failed. $lastReason"
    } finally {
        $resolved = Resolve-Path -LiteralPath $deploymentRoot -ErrorAction SilentlyContinue
        if ($resolved -and (Split-Path -Parent $resolved.Path) -eq $tempRoot.TrimEnd('\', '/') -and
            (Split-Path -Leaf $resolved.Path).StartsWith('gta-intel-deploy-')) {
            for ($attempt = 1; $attempt -le 3; $attempt++) {
                try {
                    Remove-Item -LiteralPath $resolved.Path -Recurse -Force -ErrorAction Stop
                    break
                } catch {
                    if ($attempt -lt 3) { Start-Sleep -Seconds 2 }
                    else { Write-Warning "Windows could not remove the temporary upload folder $($resolved.Path)." }
                }
            }
        }
    }
}

function Add-FolderToZip($Archive, [string]$Folder, [string]$Prefix) {
    foreach ($item in (Get-ChildItem -LiteralPath $Folder -File -Recurse)) {
        $relative = $item.FullName.Substring($Folder.Length).TrimStart('\','/').Replace('\','/')
        if ($relative -match '(^|/)(__pycache__|\.env[^/]*)(/|$)' -or $relative.EndsWith('.pyc')) { continue }
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $item.FullName, "$Prefix$relative",
            [IO.Compression.CompressionLevel]::Optimal)
    }
}

$androidJar = Join-Path $AndroidSdk 'platforms/android-35/android.jar'
$toolset = Join-Path $AndroidSdk 'build-tools/35.0.1'
foreach ($file in @($androidJar, "$toolset/aapt2.exe", "$toolset/d8.bat", "$toolset/zipalign.exe", "$toolset/apksigner.bat")) {
    if (-not (Test-Path -LiteralPath $file)) { throw "Missing Android SDK component $file. Install platform 35 and build-tools 35.0.1." }
}
foreach ($tool in @('python.exe', 'npm.cmd', 'javac.exe', 'keytool.exe')) {
    [void](Get-Command $tool -ErrorAction Stop)
}

if (-not $BuildOnly) {
    $linkFile = Join-Path $Root '.vercel/project.json'
    if (!(Test-Path -LiteralPath $linkFile -PathType Leaf)) {
        throw "Run Vercel CLI login and link this folder to $vercelScope/gta-analysis-program, or use -BuildOnly."
    }
    $project = Get-Content -LiteralPath $linkFile -Raw | ConvertFrom-Json
    if ($project.projectId -ne $vercelProjectId -or $project.orgId -ne 'team_aQf8fXhFUHFriXkadDQcFzrj') {
        throw "Vercel project link must point to $vercelScope/gta-analysis-program."
    }
    Push-Location $Root
    try { Invoke-Vercel @('project', 'inspect') }
    finally { Pop-Location }
}

Push-Location $Frontend
try {
    if ($Bump) { Invoke-Native npm.cmd @('version', $Bump, '--no-git-tag-version', '--ignore-scripts') }
    $version = (Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json).version
    if ($version -notmatch '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$') { throw 'Use a stable MAJOR.MINOR.PATCH version.' }
    $metadataPath = Join-Path $Root 'backend/pyproject.toml'
    $metadata = (Get-Content -LiteralPath $metadataPath -Raw) -replace '(?m)^version = "[^"]+"', ('version = "' + $version + '"')
    [IO.File]::WriteAllText($metadataPath, $metadata, [Text.UTF8Encoding]::new($false))
    $major, $minor, $patch = $version.Split('.') | ForEach-Object { [int]$_ }
    if ($major -gt 2099 -or $minor -gt 999 -or $patch -gt 999) { throw 'Version exceeds the Android versionCode range.' }
    $versionCode = $major * 1000000 + $minor * 1000 + $patch
    if ($versionCode -lt 1) { throw 'Android versionCode must be positive.' }
    & (Join-Path $PSScriptRoot 'make-icons.ps1') -Root $Root
} finally { Pop-Location }

$builds = Join-Path $Root 'release'
$stage = Join-Path $builds ('.build-' + [Guid]::NewGuid().ToString('N'))
$product = Join-Path $builds $version
[void](New-Item -ItemType Directory -Force -Path $stage, $product)
$env:GTA_INTEL_SIGN_PASSWORD = $null
try {
    Push-Location $Root
    try { Invoke-Native python.exe @('-m', 'unittest', 'discover', '-s', 'tests', '-q') }
    finally { Pop-Location }
    if ((Get-FileHash (Join-Path $Frontend 'src/data/vehicle-catalog.json')).Hash -ne
        (Get-FileHash (Join-Path $Root 'backend/data/review_vehicles.json')).Hash) { throw 'Regenerate both vehicle catalogs before release.' }
    $web = Join-Path $stage 'assets/website'
    $buildFrontend = $Frontend
    if (-not $UseInstalledFrontendDeps) {
        $buildFrontend = Join-Path $stage 'frontend'
        [void](New-Item -ItemType Directory -Path $buildFrontend)
        foreach ($item in @('package.json', 'package-lock.json', 'vite.config.js', 'index.html', 'src', 'public')) {
            Copy-Item -LiteralPath (Join-Path $Frontend $item) -Destination $buildFrontend -Recurse
        }
    }
    Push-Location $buildFrontend
    try {
        if (-not $UseInstalledFrontendDeps) {
            Write-Host 'Installing frontend dependencies in the release workspace...'
            Invoke-Native npm.cmd @('ci', '--no-audit', '--no-fund')
        }
        Invoke-Native npm.cmd @('run', 'build', '--', '--outDir', $web)
    } finally { Pop-Location }
    [IO.File]::WriteAllText((Join-Path $stage 'assets/origin.txt'), $origin.GetLeftPart([UriPartial]::Authority), [Text.Encoding]::ASCII)
    $mipmap = Join-Path $stage 'res/mipmap-xxxhdpi'
    [void](New-Item -ItemType Directory -Path $mipmap, "$stage/classes", "$stage/dex" -Force)
    Copy-Item -LiteralPath (Join-Path $Frontend 'public/icons/gta-intel-192.png') -Destination (Join-Path $mipmap 'gta_intel.png')

    Invoke-Native "$toolset/aapt2.exe" @('compile', '--dir', "$stage/res", '-o', "$stage/resources.zip")
    Invoke-Native "$toolset/aapt2.exe" @('link', '-I', $androidJar,
        '--manifest', (Join-Path $Root 'android/AndroidManifest.xml'), '--min-sdk-version', '26', '--target-sdk-version', '35',
        '--version-name', $version, '--version-code', "$versionCode",
        '-o', "$stage/unsigned.apk", "$stage/resources.zip")
    Invoke-Native javac.exe @('--release', '8', '-classpath', $androidJar, '-d', "$stage/classes",
        (Join-Path $Root 'android/MainActivity.java'))
    $classFiles = Get-ChildItem -LiteralPath "$stage/classes" -Filter '*.class' -Recurse | ForEach-Object { $_.FullName }
    Invoke-Native "$toolset/d8.bat" (@('--lib', $androidJar, '--min-api', '26', '--output', "$stage/dex") + $classFiles)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::Open("$stage/unsigned.apk", 'Update')
    try {
        # Android AssetManager resolves ZIP asset names with forward slashes on every host.
        Add-FolderToZip $zip "$stage/assets" 'assets/'
        Add-FolderToZip $zip "$stage/dex" ''
        foreach ($entry in @('assets/website/index.html', 'assets/website/icons/gta-intel-192.png', 'assets/origin.txt', 'classes.dex')) {
            if (-not $zip.GetEntry($entry)) { throw "APK is missing $entry." }
        }
    } finally { $zip.Dispose() }
    Invoke-Native "$toolset/zipalign.exe" @('-f', '-p', '4', "$stage/unsigned.apk", "$stage/aligned.apk")

    [void](New-Item -ItemType Directory -Path $SigningDirectory -Force)
    $keyFile = Join-Path $SigningDirectory 'gta-intel.p12'
    $secretFile = Join-Path $SigningDirectory 'gta-intel.dpapi'
    if ((Test-Path -LiteralPath $keyFile) -ne (Test-Path -LiteralPath $secretFile)) {
        throw 'The signing key and its protected password must both be present. Restore the missing file before releasing.'
    }
    if (Test-Path -LiteralPath $keyFile) {
        $encrypted = (Get-Content -LiteralPath $secretFile -Raw).Trim()
        $secure = ConvertTo-SecureString $encrypted
        $env:GTA_INTEL_SIGN_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password
    } else {
        $bytes = [byte[]]::new(32)
        $random = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $random.GetBytes($bytes) } finally { $random.Dispose() }
        $env:GTA_INTEL_SIGN_PASSWORD = [Convert]::ToBase64String($bytes)
        Invoke-Native keytool.exe @('-genkeypair', '-noprompt', '-alias', 'gta-intel', '-storetype', 'PKCS12',
            '-keystore', $keyFile, '-storepass:env', 'GTA_INTEL_SIGN_PASSWORD', '-keyalg', 'RSA', '-keysize', '3072',
            '-validity', '10000', '-dname', 'CN=GTA Intel Release')
        ConvertTo-SecureString $env:GTA_INTEL_SIGN_PASSWORD -AsPlainText -Force |
            ConvertFrom-SecureString | Set-Content -LiteralPath $secretFile -Encoding ascii -NoNewline
    }
    $apkName = "GTA-Intel-$version.apk"
    Invoke-Native "$toolset/apksigner.bat" @('sign', '--ks', $keyFile, '--ks-key-alias', 'gta-intel',
        '--ks-pass', 'env:GTA_INTEL_SIGN_PASSWORD', '--key-pass', 'env:GTA_INTEL_SIGN_PASSWORD',
        '--out', "$stage/$apkName", "$stage/aligned.apk")
    Invoke-Native "$toolset/apksigner.bat" @('verify', '--verbose', "$stage/$apkName")
    Invoke-Native "$toolset/aapt2.exe" @('dump', 'badging', "$stage/$apkName")

    $webName = "GTA-Intel-Web-$version.zip"
    $zip = [IO.Compression.ZipFile]::Open("$stage/$webName", 'Create')
    try { Add-FolderToZip $zip $web '' } finally { $zip.Dispose() }
    $sourceName = "GTA-Intel-Source-$version.zip"
    $zip = [IO.Compression.ZipFile]::Open("$stage/$sourceName", 'Create')
    try {
        foreach ($folder in @('.github', 'android', 'backend/data', 'frontend/branding', 'frontend/public', 'frontend/src', 'scripts', 'tests')) {
            Add-FolderToZip $zip (Join-Path $Root $folder) "$folder/"
        }
        $sourceFiles = @('vercel.json', 'render.yaml', 'GTA-Automation-Relase.bat', 'CHANGELOG.md', 'RELEASE.md', 'README.md', '.gitignore', '.vercelignore', '.env.example',
            'frontend/package.json', 'frontend/package-lock.json', 'frontend/vite.config.js', 'frontend/vercel.json',
            'frontend/index.html', 'backend/pyproject.toml', 'backend/requirements.txt')
        $sourceFiles += @(Get-ChildItem -LiteralPath (Join-Path $Root 'backend') -Filter '*.py' -File | ForEach-Object { 'backend/' + $_.Name })
        $sourceFiles += @(Get-ChildItem -LiteralPath $Root -Filter 'start*' -File | ForEach-Object { $_.Name })
        foreach ($file in $sourceFiles) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $Root $file), $file,
                [IO.Compression.CompressionLevel]::Optimal)
        }
    } finally { $zip.Dispose() }
    foreach ($name in @($apkName, $webName, $sourceName)) {
        Move-Item -LiteralPath "$stage/$name" -Destination "$product/$name" -Force
    }
    (Get-FileHash -Algorithm SHA256 -LiteralPath "$product/$apkName", "$product/$webName", "$product/$sourceName" |
        ForEach-Object { "$($_.Hash.ToLowerInvariant())  $(Split-Path -Leaf $_.Path)" }) |
        Set-Content -LiteralPath "$product/SHA256SUMS.txt" -Encoding ascii
    "Release $version written to $product"
    if (-not $BuildOnly) {
        Publish-Release (Join-Path $product $sourceName) $version $project
    }
} finally {
    $env:GTA_INTEL_SIGN_PASSWORD = $null
    $resolvedStage = (Resolve-Path -LiteralPath $stage).Path
    $resolvedBuilds = (Resolve-Path -LiteralPath $builds).Path
    if ((Split-Path -Parent $resolvedStage) -eq $resolvedBuilds -and (Split-Path -Leaf $resolvedStage).StartsWith('.build-')) {
        Remove-Item -LiteralPath $resolvedStage -Recurse -Force
    }
}
