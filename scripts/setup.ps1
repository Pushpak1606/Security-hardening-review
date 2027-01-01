# HotelShield — Local Development Setup Script (Windows PowerShell)
param(
    [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"

Write-Host "==> Checking prerequisites..." -ForegroundColor Cyan
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env from .env.example — update passwords and SECRET_KEY before running." -ForegroundColor Yellow
}

Write-Host "==> Setting up backend Python 3.12 virtual environment..." -ForegroundColor Cyan
if (-not (Test-Path "backend\.venv")) {
    if (Get-Command uv -ErrorAction SilentlyContinue) {
        uv venv --python 3.12 backend\.venv
    } else {
        py -3.12 -m venv backend\.venv
    }
}

backend\.venv\Scripts\python.exe -m pip install --upgrade pip
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt

Write-Host "==> Running database migrations..." -ForegroundColor Cyan
Push-Location backend
try {
    .\.venv\Scripts\alembic.exe upgrade head
    if (-not $SkipSeed) {
        Write-Host "==> Loading fictional Royal Heritage Hotels seed data..." -ForegroundColor Cyan
        .\.venv\Scripts\python.exe -m app.database.seed
    }
} finally {
    Pop-Location
}

Write-Host "==> Installing frontend dependencies..." -ForegroundColor Cyan
Push-Location frontend
try {
    npm ci
} finally {
    Pop-Location
}

Write-Host "==> Setup complete." -ForegroundColor Green
