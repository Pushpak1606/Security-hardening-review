# HotelShield — Dependency Audit Runner (Windows PowerShell)
param(
    [ValidateSet("before", "after")]
    [string]$Stage = "after"
)

New-Item -ItemType Directory -Force -Path "reports\dependencies" | Out-Null

Write-Host "==> Running pip-audit ($Stage)..." -ForegroundColor Cyan
Push-Location backend
try {
    .\.venv\Scripts\pip-audit.exe --requirement requirements.txt --format json --output "..\reports\dependencies\backend_$Stage.json"
    Write-Host "pip-audit exit code: $LASTEXITCODE"
} finally {
    Pop-Location
}

Write-Host "==> Running npm audit ($Stage)..." -ForegroundColor Cyan
Push-Location frontend
try {
    $out = npm audit --json
    $target = Join-Path (Get-Location) "..\reports\dependencies\frontend_$Stage.json"
    [System.IO.File]::WriteAllText($target, ($out -join "`n"), (New-Object System.Text.UTF8Encoding $false))
    Write-Host "npm audit exit code: $LASTEXITCODE"
} finally {
    Pop-Location
}
