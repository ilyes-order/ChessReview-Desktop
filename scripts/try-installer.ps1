# Installs ChessReview on this machine, checks it, opens it, analyses nothing, then uninstalls it.
# For disposable machines only (CI): it uses the normal ChessReview folders.
$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'This script is meant for a disposable CI machine.' }
$v = (Get-Content package.json -Raw | ConvertFrom-Json).version
$setup = (Resolve-Path "release/ChessReview-Setup-$v.exe").Path
$dir = Join-Path $env:LOCALAPPDATA 'Programs\ChessReview'
$data = Join-Path $env:APPDATA 'ChessReview'
if (Test-Path $data) { throw 'A library already exists on this machine.' }

$p = Start-Process $setup '/S', '/currentuser' -Wait -PassThru
if ($p.ExitCode -ne 0) { throw "Installer exit code $($p.ExitCode)" }
$exe = Join-Path $dir 'ChessReview.exe'
if (-not (Test-Path $exe)) { throw 'ChessReview.exe is missing.' }
$found = (Get-Item $exe).VersionInfo.ProductVersion
if ($found -notlike "$v*") { throw "Unexpected version $found" }
foreach ($f in 'resources\native-engine\stockfish.exe', 'resources\licenses\Copying.txt', 'resources\licenses\stockfish-sf_19-source.zip') {
  if (-not (Test-Path (Join-Path $dir $f))) { throw "Missing file: $f" }
}
Write-Host "Installed $found"

$app = Start-Process $exe '--remote-debugging-port=9333', '--remote-allow-origins=*' -PassThru
node scripts/try-app.mjs 9333 $v
if ($LASTEXITCODE -ne 0) { throw 'The application check failed.' }
if (-not $app.CloseMainWindow()) { throw 'No main window to close.' }
if (-not $app.WaitForExit(20000)) { throw 'The application did not close.' }
if (-not (Test-Path (Join-Path $data 'chessreview.db'))) { throw 'The library was not created.' }

$p = Start-Process (Join-Path $dir 'Uninstall ChessReview.exe') '/S', '/currentuser' -Wait -PassThru
for ($i = 0; $i -lt 60 -and (Test-Path $exe); $i++) { Start-Sleep 1 }
if (Test-Path $exe) { throw 'The application is still installed.' }
if (-not (Test-Path (Join-Path $data 'chessreview.db'))) { throw 'Uninstalling removed the library.' }
Write-Host 'Uninstalled, library kept.'
