param(
  [string]$BindHost = "0.0.0.0",
  [int]$Port = 8000
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path ".venv")) {
  python -m venv .venv
}

. .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt

uvicorn app:app --reload --host $BindHost --port $Port
