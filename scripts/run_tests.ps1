# HotelShield — Automated Verification & Test Runner (Windows PowerShell)
$ErrorActionPreference = "Stop"

Write-Host "==> Running backend Ruff lint..." -ForegroundColor Cyan
Push-Location backend
try {
    .\.venv\Scripts\ruff.exe check app tests
    Write-Host "==> Running backend Pytest suite..." -ForegroundColor Cyan
    .\.venv\Scripts\pytest.exe -v
} finally {
    Pop-Location
}

Write-Host "==> Running frontend TypeScript check, ESLint, tests, and production build..." -ForegroundColor Cyan
Push-Location frontend
try {
    npm run typecheck
    npm run lint
    npm test
    npm run build
} finally {
    Pop-Location
}

Write-Host "==> All checks passed." -ForegroundColor Green
