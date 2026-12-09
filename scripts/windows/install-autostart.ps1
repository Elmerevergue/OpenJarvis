# Registra la tarea "Jarvis - servidor": arranca jarvis-serve.ps1 al iniciar
# sesión del usuario actual, oculta y sin permisos de administrador.
#
# Quitar:  Unregister-ScheduledTask -TaskName "Jarvis - servidor" -Confirm:$false

$taskName = 'Jarvis - servidor'
$script = Join-Path $PSScriptRoot 'jarvis-serve.ps1'
$user = "$env:USERDOMAIN\$env:USERNAME"

$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
    -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger `
    -Settings $settings -Principal $principal `
    -Description 'Servidor de OpenJarvis en 127.0.0.1 (fork Jarvis)' -Force | Out-Null

Write-Output "Tarea '$taskName' registrada para $user."
