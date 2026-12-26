# Diagnostic de démarrage UnRobot (Windows).
# Usage : powershell -ExecutionPolicy Bypass -File scripts\diagnose-windows-startup.ps1
# Le script ne modifie rien. Il lit le registre, lance l'application quelques
# secondes et lit le journal d'événements Application.

$ErrorActionPreference = "SilentlyContinue"

Write-Host "== Systeme =="
Write-Host ([System.Environment]::OSVersion.VersionString)
Write-Host (Get-CimInstance Win32_OperatingSystem).Caption

Write-Host ""
Write-Host "== Runtime Microsoft Edge WebView2 =="
$wv2Guid = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
$wv2Keys = @(
  "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$wv2Guid",
  "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$wv2Guid",
  "HKCU:\Software\Microsoft\EdgeUpdate\Clients\$wv2Guid"
)
$wv2Version = $null
foreach ($key in $wv2Keys) {
  $pv = (Get-ItemProperty -Path $key -ErrorAction SilentlyContinue).pv
  if ($pv) {
    Write-Host "Trouve : $key -> version $pv"
    $wv2Version = $pv
  }
}
$wv2Folder = Join-Path ${env:ProgramFiles(x86)} "Microsoft\EdgeWebView\Application"
if (Test-Path $wv2Folder) {
  Write-Host "Dossier present : $wv2Folder"
  Get-ChildItem $wv2Folder -Directory | Select-Object -ExpandProperty Name | ForEach-Object { Write-Host "  version sur disque : $_" }
}
if (-not $wv2Version -and -not (Test-Path $wv2Folder)) {
  Write-Host "AUCUN runtime WebView2 detecte. C'est la cause probable du non-demarrage."
} elseif ($wv2Version) {
  Write-Host "Runtime WebView2 declare : $wv2Version"
}

Write-Host ""
Write-Host "== Fichier UnRobot =="
$candidates = @(
  (Join-Path $env:LOCALAPPDATA "UnRobot\unrobot-desktop.exe"),
  (Join-Path $env:LOCALAPPDATA "UnRobot\UnRobot.exe"),
  (Join-Path $env:LOCALAPPDATA "Programs\UnRobot\unrobot-desktop.exe"),
  (Join-Path $env:LOCALAPPDATA "Programs\UnRobot\UnRobot.exe"),
  (Join-Path $env:ProgramFiles "UnRobot\unrobot-desktop.exe"),
  (Join-Path $env:ProgramFiles "UnRobot\UnRobot.exe")
)
$exe = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $exe) {
  $exe = Get-ChildItem $env:LOCALAPPDATA -Recurse -Filter "unrobot-desktop.exe" -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $exe) {
  Write-Host "Executable introuvable. Dites le chemin installe ou utilisez le zip portable."
} else {
  Write-Host "Executable : $exe"
  $p = Start-Process -FilePath $exe -PassThru
  Start-Sleep -Seconds 6
  if ($p.HasExited) {
    Write-Host ("L'application s'est fermee seule. Code de sortie : 0x{0:X}" -f $p.ExitCode)
  } else {
    Write-Host "L'application tourne (processus vivant). Fenetre visible ?"
    Stop-Process -Id $p.Id -Force
    Write-Host "Processus de test arrete."
  }
}

Write-Host ""
Write-Host "== Journal d'evenements (Application, 15 dernieres minutes) =="
$since = (Get-Date).AddMinutes(-15)
Get-WinEvent -FilterHashtable @{ LogName = "Application"; StartTime = $since } |
  Where-Object { $_.Message -match "unrobot|WebView2|WebviewRuntimeNotInstalled" } |
  Select-Object -First 5 |
  ForEach-Object {
    Write-Host ("[{0}] {1} (id {2}) : {3}" -f $_.TimeCreated, $_.ProviderName, $_.Id, $_.Message)
  }
if (-not (Get-WinEvent -FilterHashtable @{ LogName = "Application"; StartTime = $since } |
  Where-Object { $_.Message -match "unrobot|WebView2|WebviewRuntimeNotInstalled" })) {
  Write-Host "Aucune entree correspondante."
}

Write-Host ""
Write-Host "Fin du diagnostic."
