# CampMap — Neon + Vercel setup (run after you have a Neon URL)

param(
  [Parameter(Mandatory = $true)]
  [string]$DatabaseUrl
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $root "package.json"))) {
  $root = Get-Location
}

$secret = [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }) -as [byte[]])
# Prefer OpenSSL / .NET crypto
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$secret = [Convert]::ToBase64String($bytes)

$envPath = Join-Path $root ".env"
@"
DATABASE_URL="$DatabaseUrl"
AUTH_SECRET="$secret"
AUTH_URL="http://localhost:3000"
"@ | Set-Content -Path $envPath -Encoding utf8

Write-Host "Wrote .env"
Set-Location $root
npm run db:setup
Write-Host ""
Write-Host "Local DB ready. Next: npm run dev"
Write-Host "Then deploy: npx vercel (set the same env vars in Vercel dashboard)"
