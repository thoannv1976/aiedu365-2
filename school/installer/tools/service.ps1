# Quan ly tac vu chay nen cua Chatbot AIEDU365 (Task Scheduler, tai khoan SYSTEM, tu chay khi bat may)
#   service.ps1 install   -AppDir "C:\Program Files\AIEDU365 Chatbot" -Port 8787 [-Firewall]
#   service.ps1 uninstall -AppDir ...
#   service.ps1 start | stop | restart | status -AppDir ...
param(
  [Parameter(Mandatory = $true)][ValidateSet('install', 'uninstall', 'start', 'stop', 'restart', 'status')][string]$Action,
  [string]$AppDir = (Split-Path -Parent $PSScriptRoot),
  [int]$Port = 0,
  [switch]$Firewall
)
$ErrorActionPreference = 'Stop'
$TaskName = 'AIEDU365 Chatbot'
$RuleName = 'AIEDU365 Chatbot'
$Node = Join-Path $AppDir 'node\node.exe'
$Start = Join-Path $AppDir 'app\server\start.js'
$PortFile = Join-Path $AppDir 'port.txt'

if ($Port -le 0) { if (Test-Path $PortFile) { $Port = [int](Get-Content $PortFile -Raw).Trim() } else { $Port = 8787 } }

function Stop-Chatbot {
  try { Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue } catch {}
  # dung moi tien trinh node cua ban cai dat nay (bo giam sat + chatbot)
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ExecutablePath -and ($_.ExecutablePath -ieq $Node) } |
    ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } catch {} }
  Start-Sleep -Seconds 1
}

function Wait-Healthy([int]$Seconds = 40) {
  for ($i = 0; $i -lt $Seconds; $i++) {
    try {
      $wc = New-Object System.Net.WebClient
      $wc.Proxy = $null
      if ($wc.DownloadString("http://127.0.0.1:$Port/api/health") -match '"ok":true') { return $true }
    } catch {}
    Start-Sleep -Seconds 1
  }
  return $false
}

switch ($Action) {
  'install' {
    Stop-Chatbot
    Set-Content -Path $PortFile -Value $Port -Encoding ASCII
    $act = New-ScheduledTaskAction -Execute $Node -Argument "`"$Start`" --port=$Port --log --supervise" -WorkingDirectory (Join-Path $AppDir 'app')
    $trig = New-ScheduledTaskTrigger -AtStartup
    $prin = New-ScheduledTaskPrincipal -UserId 'NT AUTHORITY\SYSTEM' -LogonType ServiceAccount -RunLevel Highest
    $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
      -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
    Register-ScheduledTask -TaskName $TaskName -Action $act -Trigger $trig -Principal $prin -Settings $set `
      -Description 'Chatbot hoi dap theo tai lieu cua Nha truong (AIEDU365). Tu chay khi bat may.' -Force | Out-Null

    Remove-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue
    if ($Firewall) {
      New-NetFirewallRule -DisplayName $RuleName -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow -Profile Domain, Private `
        -Description 'Cho phep may khac trong mang noi bo mo Chatbot AIEDU365' | Out-Null
    }
    Start-ScheduledTask -TaskName $TaskName
    if (Wait-Healthy) { Write-Output "OK: chatbot dang chay tai http://localhost:$Port/" ; exit 0 }
    Write-Output "CANH BAO: chatbot chua phan hoi. Xem nhat ky: $env:ProgramData\AIEDU365Chatbot\logs\chatbot.log"
    exit 2
  }
  'uninstall' {
    Stop-Chatbot
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
    Remove-NetFirewallRule -DisplayName $RuleName -ErrorAction SilentlyContinue
    Write-Output 'OK: da go tac vu chay nen'
  }
  'start' { Start-ScheduledTask -TaskName $TaskName; if (Wait-Healthy) { 'OK' } else { 'Chua phan hoi' } }
  'stop' { Stop-Chatbot; 'OK: da dung' }
  'restart' { Stop-Chatbot; Start-ScheduledTask -TaskName $TaskName; if (Wait-Healthy) { "OK: da khoi dong lai - http://localhost:$Port/" } else { 'Chua phan hoi, xem nhat ky' } }
  'status' {
    $t = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if (-not $t) { 'Chua cai tac vu'; exit 1 }
    "Tac vu: $($t.State)"
    if (Wait-Healthy 2) { "Chatbot: dang chay tai http://localhost:$Port/" } else { 'Chatbot: khong phan hoi' }
  }
}
