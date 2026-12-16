# Dựng bộ cài: chuẩn bị build\stage (Node.js + ứng dụng + công cụ + hướng dẫn) rồi gọi Inno Setup.
#   powershell -ExecutionPolicy Bypass -File installer\build.ps1 [-Version 1.0.0]
param([string]$Version = "")
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot          # thư mục school
$Stage = Join-Path $Root "build\stage"
$Dist = Join-Path $Root "dist"
if (-not $Version) { $Version = (Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json).version }

$Iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Iscc) { throw "Chưa cài Inno Setup 6" }
$NodeExe = (Get-Command node).Source
$NodeVer = (& $NodeExe --version)

Write-Host "== Dựng bộ cài v$Version (Node $NodeVer)"
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path "$Stage\node", "$Stage\app", "$Stage\tools", "$Stage\docs", $Dist | Out-Null

# 1. Node.js (chạy ứng dụng, đi kèm để trường không phải cài)
Copy-Item $NodeExe "$Stage\node\node.exe"
$NodeLicense = Join-Path (Split-Path $NodeExe) "LICENSE"
if (Test-Path $NodeLicense) { Copy-Item $NodeLicense "$Stage\node\LICENSE.txt" }

# 2. Ứng dụng + thư viện (chỉ phần chạy, không có công cụ phát triển)
Copy-Item -Recurse (Join-Path $Root "server") "$Stage\app\server"
Copy-Item -Recurse (Join-Path $Root "web") "$Stage\app\web"
Copy-Item (Join-Path $Root "package.json"), (Join-Path $Root "package-lock.json") "$Stage\app\"
Push-Location "$Stage\app"
try {
  npm ci --omit=dev --no-audit --no-fund --loglevel=error
  if ($LASTEXITCODE -ne 0) { throw "npm ci lỗi" }
} finally { Pop-Location }

# 3. Công cụ quản lý (chạy nền, khởi động lại, đặt lại mật khẩu, nhật ký)
Copy-Item (Join-Path $PSScriptRoot "tools\*") "$Stage\tools\"

# 4. Hướng dẫn (nếu đã có)
$Guide = Join-Path $Root "docs\Huong-dan-cai-dat-Chatbot-AIEDU365.pdf"
if (Test-Path $Guide) { Copy-Item $Guide "$Stage\docs\" } else { Write-Warning "Chưa có hướng dẫn PDF: $Guide" }

# 5. Kiểm tra nhanh: ứng dụng nạp được bằng Node đi kèm
$tmp = Join-Path $env:TEMP "aiedu-build-check-$(Get-Random)"
$env:AIEDU_DATA = $tmp
$ErrorActionPreference = "Continue"
& "$Stage\node\node.exe" "$Stage\app\server\start.js" --reset-password khongco 2>&1 | Out-Null
$ErrorActionPreference = "Stop"
Remove-Item Env:AIEDU_DATA
if (-not (Test-Path "$tmp\chatbot.db")) { throw "Ứng dụng không chạy được với Node đi kèm" }
Remove-Item $tmp -Recurse -Force

# 6. Inno Setup
& $Iscc "/DAppVersion=$Version" "/Q" (Join-Path $PSScriptRoot "setup.iss")
if ($LASTEXITCODE -ne 0) { throw "Inno Setup lỗi" }
$out = Join-Path $Dist "AIEDU365-Chatbot-Setup-$Version.exe"
$hash = (Get-FileHash $out -Algorithm SHA256).Hash
Set-Content -Path "$out.sha256.txt" -Value "$hash  AIEDU365-Chatbot-Setup-$Version.exe" -Encoding ASCII
Write-Host ("== Xong: {0} ({1:N1} MB)  SHA256 {2}" -f $out, ((Get-Item $out).Length / 1MB), $hash)
