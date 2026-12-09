# Detiene la tarea "Jarvis - servidor" y el servidor que lanzó.
# Stop-ScheduledTask solo mata el PowerShell de la tarea; jarvis serve sigue
# vivo como proceso hijo, por eso hay que cerrarlo aparte.
#
#   .\stop-jarvis.ps1             # detener (vuelve al próximo inicio de sesión)
#   .\stop-jarvis.ps1 -Uninstall  # detener y quitar el arranque automático

param([switch]$Uninstall)

$taskName = 'Jarvis - servidor'
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$venvJarvis = Join-Path $repo '.venv\Scripts\jarvis.exe'

if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $taskName
}
Start-Sleep -Seconds 1
Get-CimInstance Win32_Process |
    Where-Object {
        $_.ExecutablePath -eq $venvJarvis -or
        ($_.CommandLine -match 'jarvis-serve\.ps1') -or
        ($_.Name -eq 'python.exe' -and $_.CommandLine -match 'jarvis.*\bserve\b')
    } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

if ($Uninstall) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Write-Output "Servidor detenido y tarea '$taskName' eliminada."
} else {
    Write-Output "Servidor detenido. Vuelve a arrancar al iniciar sesión (o con Start-ScheduledTask '$taskName')."
}
