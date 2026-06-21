# Non-interactive elevated worker: REINSTALL WSL by installing the official MSI
# directly from GitHub, bypassing the broken Store/MSI COM path (REGDB_E_CLASSNOTREG).
# Launched via Start-Process -Verb RunAs by the agent. Do not run directly.
$ErrorActionPreference = 'Continue'
$log = 'D:\Projects\SocialMedia\infra\wsl-reinstall.log'
function Log($m) { $m | Out-File -Append -FilePath $log -Encoding utf8 }

"=== wsl reinstall started $(Get-Date -Format o) ===" | Out-File -FilePath $log -Encoding utf8

# Clear stuck wsl CLI instances.
Get-Process wsl -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# Optional: re-register the existing Appx first (cheap, sometimes enough).
Log "--- re-register existing WSL appx ---"
try {
  Get-AppxPackage *WindowsSubsystemForLinux* | ForEach-Object {
    $mani = Join-Path $_.InstallLocation 'AppxManifest.xml'
    if (Test-Path $mani) { Add-AppxPackage -DisableDevelopmentMode -Register $mani -ErrorAction Stop; Log ("re-registered " + $_.PackageFullName) }
  }
} catch { Log ("REREGISTER_ERR: " + $_.Exception.Message) }

# Download + install the latest official WSL MSI from GitHub.
Log "--- download latest WSL MSI from GitHub ---"
try {
  $headers = @{ 'User-Agent' = 'wsl-fix' }
  $rel = Invoke-RestMethod -Uri 'https://api.github.com/repos/microsoft/WSL/releases/latest' -Headers $headers
  Log ("latest release: " + $rel.tag_name)
  $asset = $rel.assets | Where-Object { $_.name -like '*x64.msi' } | Select-Object -First 1
  if (-not $asset) { $asset = $rel.assets | Where-Object { $_.name -like '*.msi' } | Select-Object -First 1 }
  if ($asset) {
    $msi = Join-Path $env:TEMP $asset.name
    Log ("downloading " + $asset.name + " ...")
    Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $msi -Headers $headers
    Log ("installing " + $msi + " ...")
    $p = Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /quiet /norestart" -Wait -PassThru
    Log ("MSIEXEC_EXIT=" + $p.ExitCode)
  } else {
    Log "NO_MSI_ASSET_FOUND"
  }
} catch { Log ("DOWNLOAD_INSTALL_ERR: " + $_.Exception.Message) }

Start-Sleep -Seconds 3
Log "--- wsl --version ---"
cmd /c "wsl --version 2>&1" | Out-File -Append -FilePath $log -Encoding utf8
Log "--- wsl --status ---"
cmd /c "wsl --status 2>&1" | Out-File -Append -FilePath $log -Encoding utf8
Log "STATUS_EXIT=$LASTEXITCODE"

"=== SENTINEL_DONE ===" | Out-File -Append -FilePath $log -Encoding utf8
