$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
if (-not $ScriptDir) {
    $ScriptDir = Get-Location
}

$PythonCmd = Get-Command python -ErrorAction SilentlyContinue
if ($PythonCmd) {
    & $PythonCmd.Source (Join-Path $ScriptDir "scripts/install_skills.py") @args
    exit $LASTEXITCODE
}

$PyLauncher = Get-Command py -ErrorAction SilentlyContinue
if ($PyLauncher) {
    & $PyLauncher.Source -3 (Join-Path $ScriptDir "scripts/install_skills.py") @args
    exit $LASTEXITCODE
}

Write-Error "Python 3.8+ is required. Please install Python and re-run install-skills.ps1."
