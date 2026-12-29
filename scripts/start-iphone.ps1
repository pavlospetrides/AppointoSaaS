# Run from any directory; prefer the repository-pinned Node runtime.
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $repoRoot '.tools/node-v24.22.3-win-x64/node.exe'
if (-not (Test-Path -LiteralPath $runtime)) { $runtime = (Get-Command node).Source }
Push-Location -LiteralPath $repoRoot
try {
    & $runtime scripts/start-iphone.ts
    exit $LASTEXITCODE
} finally { Pop-Location }
