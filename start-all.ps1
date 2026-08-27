$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Start-Process powershell -ArgumentList "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", "Set-Location '$root\\backend'; ./start.ps1"
Start-Process powershell -ArgumentList "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", "Set-Location '$root'; if (-not (Test-Path '.env.local')) { 'NEXT_PUBLIC_BACKEND_URL=http://localhost:8000' | Set-Content '.env.local' }; npm run dev"
