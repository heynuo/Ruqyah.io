$ErrorActionPreference = 'Stop'

$validator = Join-Path $PSScriptRoot 'validate-site.ps1'
$tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("ruqyah-r2-validator-" + [guid]::NewGuid().ToString('N'))
$listener = $null

function Invoke-ValidatorFixture {
    param(
        [Parameter(Mandatory)][string]$Fixture,
        [Parameter(Mandatory)][string]$Reference,
        [Parameter(Mandatory)][bool]$ExpectedPass,
        [Parameter(Mandatory)][int]$ExpectedMediaStatus
    )

    [System.IO.File]::WriteAllText(
        (Join-Path $Fixture 'index.html'),
        "<!doctype html><html lang=`"en`"><head><title>R2 fixture</title></head><body><video src=`"$Reference`"></video></body></html>"
    )

    $stdoutPath = Join-Path $Fixture 'validator.stdout'
    $stderrPath = Join-Path $Fixture 'validator.stderr'
    $contextWait = $listener.BeginGetContext($null, $null)
    $arguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Root "{1}"' -f $validator, $Fixture
    $process = Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -ArgumentList $arguments `
        -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath

    if (-not $contextWait.AsyncWaitHandle.WaitOne(15000)) {
        if (-not $process.HasExited) { Stop-Process -Id $process.Id }
        throw 'Validator did not request the remote media object.'
    }

    $context = $listener.EndGetContext($contextWait)
    $requestPath = $context.Request.Url.AbsolutePath
    $actualMediaStatus = if ($requestPath -eq '/assets/videos/present.mp4') { 200 } else { 404 }
    $context.Response.StatusCode = $actualMediaStatus
    $context.Response.ContentLength64 = 0
    $context.Response.Close()

    $process.WaitForExit(15000) | Out-Null
    if (-not $process.HasExited) {
        Stop-Process -Id $process.Id
        throw 'Validator did not finish after the media response.'
    }
    $process.Refresh()

    $output = ''
    if (Test-Path -LiteralPath $stdoutPath) { $output += [System.IO.File]::ReadAllText($stdoutPath) }
    if (Test-Path -LiteralPath $stderrPath) { $output += [System.IO.File]::ReadAllText($stderrPath) }
    if ($actualMediaStatus -ne $ExpectedMediaStatus) {
        throw "Expected the test server to return HTTP $ExpectedMediaStatus, got $actualMediaStatus."
    }
    if ($ExpectedPass -and $output -notmatch 'Validation passed\.') {
        throw "Validator did not accept the available remote object.`n$output"
    }
    if (-not $ExpectedPass -and $output -notmatch 'R2 media check failed.*HTTP 404') {
        throw "Validator did not report the missing remote object.`n$output"
    }
}

try {
    New-Item -ItemType Directory -Path $tempRoot | Out-Null
    $fixture = Join-Path $tempRoot 'site'
    New-Item -ItemType Directory -Path (Join-Path $fixture 'js') -Force | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $fixture 'assets\videos') -Force | Out-Null
    [System.IO.File]::WriteAllText((Join-Path $fixture 'js\r2-config.js'), 'window.RUQYAH_R2_PUBLIC_URL = "PLACEHOLDER";')
    [System.IO.File]::WriteAllText((Join-Path $fixture 'manifest.json'), '{}')
    [System.IO.File]::WriteAllText((Join-Path $fixture 'sw.js'), '')
    [System.IO.File]::WriteAllText((Join-Path $fixture 'rss.xml'), '<rss/>')
    [System.IO.File]::WriteAllText((Join-Path $fixture 'sitemap.xml'), '<urlset/>')
    [System.IO.File]::WriteAllText((Join-Path $fixture 'LICENSE'), '')

    $portProbe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $portProbe.Start()
    $port = ([System.Net.IPEndPoint]$portProbe.LocalEndpoint).Port
    $portProbe.Stop()

    $listener = [System.Net.HttpListener]::new()
    $listener.Prefixes.Add("http://127.0.0.1:$port/")
    $listener.Start()
    $config = 'window.RUQYAH_R2_PUBLIC_URL = "http://127.0.0.1:{0}";' -f $port
    [System.IO.File]::WriteAllText((Join-Path $fixture 'js\r2-config.js'), $config)

    Invoke-ValidatorFixture -Fixture $fixture -Reference 'assets/videos/present.mp4' `
        -ExpectedPass $true -ExpectedMediaStatus 200
    Invoke-ValidatorFixture -Fixture $fixture -Reference 'assets/videos/missing.mp4' `
        -ExpectedPass $false -ExpectedMediaStatus 404

    Write-Output 'R2 media validation checks remote media and reports missing objects.'
} finally {
    if ($null -ne $listener) {
        if ($listener.IsListening) { $listener.Stop() }
        $listener.Close()
    }
    if (Test-Path -LiteralPath $tempRoot) {
        Remove-Item -LiteralPath $tempRoot -Recurse -Force
    }
}
