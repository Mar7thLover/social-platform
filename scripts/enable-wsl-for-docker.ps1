# Enable WSL2 so the Docker Desktop engine can start.
# RUN AS ADMINISTRATOR (right-click PowerShell -> Run as administrator), then REBOOT.
#
# Why: Docker Desktop 4.78 uses the WSL2 backend. On this machine the
# "Windows Subsystem for Linux" feature is disabled, so the engine can't start.
# VirtualMachinePlatform is already enabled.

$ErrorActionPreference = 'Stop'

function Assert-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Error 'This script must be run as Administrator.'
    exit 1
  }
}

Assert-Admin

Write-Host '==> Enabling Microsoft-Windows-Subsystem-Linux ...' -ForegroundColor Cyan
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart

Write-Host '==> Ensuring VirtualMachinePlatform ...' -ForegroundColor Cyan
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart

Write-Host ''
Write-Host '==> Features enabled. A REBOOT is required now.' -ForegroundColor Yellow
Write-Host '    After reboot, run (normal terminal is fine):' -ForegroundColor Yellow
Write-Host '        wsl --update'
Write-Host '        wsl --set-default-version 2'
Write-Host '    then launch Docker Desktop. The engine should start.'
Write-Host ''
$ans = Read-Host 'Reboot now? (y/N)'
if ($ans -eq 'y' -or $ans -eq 'Y') { Restart-Computer -Force }
