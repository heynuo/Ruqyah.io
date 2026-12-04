[CmdletBinding()]
param(
    [string]$Root = '',

    # Explicit stamp (e.g. '2026-10-14' or a git short hash). Defaults to the
    # current UTC date, which changes once per day and is what GitHub Pages
    # deploys will pick up.
    [string]$Stamp = '',

    [switch]$WhatIf
)

if (-not $Root) {
    $Root = if ($PSScriptRoot) { Join-Path $PSScriptRoot '..' } else { '.' }
}

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

try {
    $rootPath = [System.IO.Path]::GetFullPath((Resolve-Path -LiteralPath $Root -ErrorAction Stop).ProviderPath)
} catch {
    Write-Error "Site root '$Root' could not be found: $($_.Exception.Message)"
    exit 2
}

$scriptPath = Join-Path $rootPath 'js/script.js'
$minScriptPath = Join-Path $rootPath 'js/script.min.js'
if (-not [System.IO.File]::Exists($scriptPath)) {
    Write-Error "Unable to find '$scriptPath'."
    exit 2
}

if ([string]::IsNullOrWhiteSpace($Stamp)) {
    $Stamp = [DateTime]::UtcNow.ToString('yyyy-MM-dd-HHmm')
}

if ($Stamp -notmatch '^[A-Za-z0-9._-]+$') {
    Write-Error "Stamp '$Stamp' contains characters that are unsafe in a URL query string."
    exit 2
}

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

# ---------------------------------------------------------------------------
# 1. js/script.js — the original build stamp, still read by the offline toast
#    and by any page that registers the worker from this file.
# ---------------------------------------------------------------------------
$jsMarker = [System.Text.RegularExpressions.Regex]::new(
    'var __HEYNUO_BUILD__ = .*?;',
    [System.Text.RegularExpressions.RegexOptions]::Singleline
)

$scriptText = [System.IO.File]::ReadAllText($scriptPath, [System.Text.Encoding]::UTF8)

if (-not $jsMarker.IsMatch($scriptText)) {
    Write-Error "No '__HEYNUO_BUILD__' declaration found in js/script.js. Expected a line like: var __HEYNUO_BUILD__ = 'dev';"
    exit 1
}

$updatedScript = $jsMarker.Replace($scriptText, "var __HEYNUO_BUILD__ = '$Stamp';", 1)
$scriptChanged = $updatedScript -cne $scriptText

# The pages now load the minified controller. Keep its fallback stamp in sync
# too, otherwise a release would deploy a bundle whose constant is one build
# behind (the meta tag still wins, but the fallback should not lie).
$minScriptText = $null
$updatedMinScript = $null
$minScriptChanged = $false
if ([System.IO.File]::Exists($minScriptPath)) {
    $minScriptText = [System.IO.File]::ReadAllText($minScriptPath, [System.Text.Encoding]::UTF8)
    $minMarker = [System.Text.RegularExpressions.Regex]::new(
        'var __HEYNUO_BUILD__\s*=\s*[''"][^''"]*[''"];'
    )

    if ($minMarker.IsMatch($minScriptText)) {
        $updatedMinScript = $minMarker.Replace($minScriptText, "var __HEYNUO_BUILD__='$Stamp';", 1)
        $minScriptChanged = $updatedMinScript -cne $minScriptText
    } else {
        Write-Warning "No '__HEYNUO_BUILD__' declaration found in js/script.min.js. Run node tools/build-assets.mjs to rebuild it."
    }
}

# ---------------------------------------------------------------------------
# 2. Every *.html page — the <meta name="heynuo-build"> tag and local
#    stylesheet URLs. js/script.js uses the stamp for service worker cache
#    versioning; the stylesheet query string also bypasses an old cache on the
#    first page load after a deploy, before the new worker takes control.
# ---------------------------------------------------------------------------
$metaMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<meta name="heynuo-build" content=")[^"]*(">)'
)
$metaReplacement = '${1}' + $Stamp + '${2}'
$stylesheetMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<link rel="stylesheet" href="css/shared-layout(?:\.min)?\.css)(?:\?v=[^"]*)?(">)'
)
$stylesheetReplacement = '${1}?v=' + $Stamp + '${2}'
$tailwindStylesheetMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<link rel="stylesheet" href="css/tailwind\.generated\.css)(?:\?v=[^"]*)?(">)'
)
$tailwindStylesheetReplacement = '${1}?v=' + $Stamp + '${2}'
$homeTailwindStylesheetMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<link rel="stylesheet" href="css/tailwind\.home\.generated\.css)(?:\?v=[^"]*)?(">)'
)
$homeTailwindStylesheetReplacement = '${1}?v=' + $Stamp + '${2}'
$quranTailwindStylesheetMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<link rel="stylesheet" href="css/tailwind\.quran\.generated\.css)(?:\?v=[^"]*)?(">)'
)
$quranTailwindStylesheetReplacement = '${1}?v=' + $Stamp + '${2}'
$versesTailwindStylesheetMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<link rel="stylesheet" href="css/tailwind\.verses\.generated\.css)(?:\?v=[^"]*)?(">)'
)
$versesTailwindStylesheetReplacement = '${1}?v=' + $Stamp + '${2}'
$quranLightStylesheetMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<link rel="stylesheet" href="css/quran-light\.css)(?:\?v=[^"]*)?(">)'
)
$quranLightStylesheetReplacement = '${1}?v=' + $Stamp + '${2}'
$sharedLayoutScriptMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<script (?:defer )?src="js/shared-layout(?:\.min)?\.js)(?:\?v=[^"]*)?("></script>)'
)
$sharedLayoutScriptReplacement = '${1}?v=' + $Stamp + '${2}'
$r2MediaScriptMarker = [System.Text.RegularExpressions.Regex]::new(
    '(<script (?:defer )?src="js/r2-media\.js)(?:\?v=[^"]*)?("></script>)'
)
$r2MediaScriptReplacement = '${1}?v=' + $Stamp + '${2}'

$htmlChanged = @()
$htmlMissing = @()
$stylesheetMissing = @()
$tailwindStylesheetMissing = @()

foreach ($file in (Get-ChildItem -LiteralPath $rootPath -Filter '*.html' -File)) {
    $html = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)

    if (-not $metaMarker.IsMatch($html)) {
        $htmlMissing += $file.Name
        continue
    }

    $newHtml = $metaMarker.Replace($html, $metaReplacement, 1)
    if ($stylesheetMarker.IsMatch($newHtml)) {
        $newHtml = $stylesheetMarker.Replace($newHtml, $stylesheetReplacement, 1)
    } else {
        $stylesheetMissing += $file.Name
    }

    if ($tailwindStylesheetMarker.IsMatch($newHtml)) {
        $newHtml = $tailwindStylesheetMarker.Replace($newHtml, $tailwindStylesheetReplacement, 1)
    } else {
        $tailwindStylesheetMissing += $file.Name
    }

    if ($homeTailwindStylesheetMarker.IsMatch($newHtml)) {
        $newHtml = $homeTailwindStylesheetMarker.Replace($newHtml, $homeTailwindStylesheetReplacement, 1)
    }

    if ($quranTailwindStylesheetMarker.IsMatch($newHtml)) {
        $newHtml = $quranTailwindStylesheetMarker.Replace($newHtml, $quranTailwindStylesheetReplacement, 1)
    }

    if ($versesTailwindStylesheetMarker.IsMatch($newHtml)) {
        $newHtml = $versesTailwindStylesheetMarker.Replace($newHtml, $versesTailwindStylesheetReplacement, 1)
    }

    if ($quranLightStylesheetMarker.IsMatch($newHtml)) {
        $newHtml = $quranLightStylesheetMarker.Replace($newHtml, $quranLightStylesheetReplacement, 1)
    }

    if ($sharedLayoutScriptMarker.IsMatch($newHtml)) {
        $newHtml = $sharedLayoutScriptMarker.Replace($newHtml, $sharedLayoutScriptReplacement, 1)
    }

    if ($r2MediaScriptMarker.IsMatch($newHtml)) {
        $newHtml = $r2MediaScriptMarker.Replace($newHtml, $r2MediaScriptReplacement, 1)
    }

    if ($newHtml -cne $html) {
        if (-not $WhatIf) {
            [System.IO.File]::WriteAllText($file.FullName, $newHtml, $utf8NoBom)
        }
        $htmlChanged += $file.Name
    }
}

# ---------------------------------------------------------------------------
# 3. Report
# ---------------------------------------------------------------------------
if ($WhatIf) {
    Write-Host "[WhatIf] Would set build stamp '$Stamp' in:" -ForegroundColor Cyan
    if ($scriptChanged) { Write-Host "  js/script.js" -ForegroundColor Cyan }
    if ($minScriptChanged) { Write-Host "  js/script.min.js" -ForegroundColor Cyan }
    foreach ($name in $htmlChanged) { Write-Host "  $name" -ForegroundColor Cyan }
    if (-not $scriptChanged -and -not $minScriptChanged -and $htmlChanged.Count -eq 0) {
        Write-Host "  (nothing to change)" -ForegroundColor Cyan
    }
    exit 0
}

if ($scriptChanged) {
    [System.IO.File]::WriteAllText($scriptPath, $updatedScript, $utf8NoBom)
    Write-Host "Stamped build '$Stamp' into js/script.js." -ForegroundColor Green
} else {
    Write-Host "js/script.js already stamped '$Stamp'." -ForegroundColor Yellow
}

if ($minScriptText -ne $null) {
    if ($minScriptChanged) {
        [System.IO.File]::WriteAllText($minScriptPath, $updatedMinScript, $utf8NoBom)
        Write-Host "Stamped build '$Stamp' into js/script.min.js." -ForegroundColor Green
    } else {
        Write-Host "js/script.min.js already stamped '$Stamp'." -ForegroundColor Yellow
    }
} else {
    Write-Warning 'js/script.min.js is missing. Run node tools/build-assets.mjs before releasing.'
}

if ($htmlChanged.Count -gt 0) {
    Write-Host "Stamped build '$Stamp' into $($htmlChanged.Count) HTML page(s):" -ForegroundColor Green
    foreach ($name in $htmlChanged) { Write-Host "  $name" -ForegroundColor DarkGray }
} else {
    Write-Host "All HTML pages already stamped '$Stamp'." -ForegroundColor Yellow
}

if ($htmlMissing.Count -gt 0) {
    Write-Warning ("These pages have no <meta name=`"heynuo-build`"> tag and were skipped: " + ($htmlMissing -join ', '))
    Write-Warning 'Add the tag directly after the viewport meta so offline cache busting covers them.'
}

if ($stylesheetMissing.Count -gt 0) {
    Write-Warning ('These pages have no shared-layout stylesheet link to version: ' + ($stylesheetMissing -join ', '))
}

if ($tailwindStylesheetMissing.Count -gt 0) {
    Write-Host ('These pages have no Tailwind bundle link to version: ' + ($tailwindStylesheetMissing -join ', ')) -ForegroundColor DarkGray
}

Write-Host "The service worker will register as sw.js?v=$Stamp and retire the previous cache." -ForegroundColor DarkGray
Write-Host "The shared stylesheet will load as css/shared-layout.css?v=$Stamp to avoid stale CSS on the first load." -ForegroundColor DarkGray
Write-Host "The compiled Tailwind stylesheet will load as css/tailwind.generated.css?v=$Stamp." -ForegroundColor DarkGray
Write-Host "The homepage Tailwind stylesheet will load as css/tailwind.home.generated.css?v=$Stamp." -ForegroundColor DarkGray
Write-Host "The Qur'an Tailwind stylesheet will load as css/tailwind.quran.generated.css?v=$Stamp." -ForegroundColor DarkGray
Write-Host "The verse archive Tailwind stylesheet will load as css/tailwind.verses.generated.css?v=$Stamp." -ForegroundColor DarkGray
Write-Host "The Qur'an light stylesheet will load as css/quran-light.css?v=$Stamp." -ForegroundColor DarkGray
