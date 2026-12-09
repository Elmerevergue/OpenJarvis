# Mantiene vivo el servidor de OpenJarvis (127.0.0.1) y lo reinicia si se cae.
# Lo lanza la tarea "Jarvis - servidor" al iniciar sesión (ver install-autostart.ps1).
# Log: %USERPROFILE%\.openjarvis\serve.log

$ErrorActionPreference = 'Continue'
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$jarvis = Join-Path $repo '.venv\Scripts\jarvis.exe'
$log = Join-Path $env:USERPROFILE '.openjarvis\serve.log'
$env:PYTHONWARNINGS = 'ignore'
$env:PYTHONIOENCODING = 'utf-8'

# Sirve el panel web de Jarvis si ya está compilado (web/dist).
$webDist = Join-Path $repo 'web\dist'
if (Test-Path (Join-Path $webDist 'index.html')) { $env:JARVIS_WEB_DIR = $webDist }

function Write-Log([string]$msg) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $msg" | Out-File -FilePath $log -Append -Encoding utf8
}

# Recorta el log si pasa de 5 MB
if ((Test-Path $log) -and (Get-Item $log).Length -gt 5MB) {
    Move-Item $log "$log.old" -Force
}

Set-Location $repo
while ($true) {
    Write-Log "Iniciando jarvis serve"
    # Out-File -Encoding utf8: con *>> PowerShell 5.1 escribiría UTF-16.
    & $jarvis serve 2>&1 | ForEach-Object { "$_" } | Out-File -FilePath $log -Append -Encoding utf8
    Write-Log "jarvis serve terminó (código $LASTEXITCODE). Reinicio en 10 s."
    Start-Sleep -Seconds 10
}
