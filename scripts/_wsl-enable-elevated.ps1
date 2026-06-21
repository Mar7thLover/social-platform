# Non-interactive elevated worker: enables WSL2 features and logs to a file.
# Launched via Start-Process -Verb RunAs by the agent. Do not run directly.
$ErrorActionPreference = 'Continue'
$log = 'D:\Projects\SocialMedia\infra\wsl-enable.log'

"=== WSL enable started $(Get-Date -Format o) ===" | Out-File -FilePath $log -Encoding utf8

dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart *>> $log
$wsl = $LASTEXITCODE
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart *>> $log
$vmp = $LASTEXITCODE

"WSL_EXIT=$wsl VMP_EXIT=$vmp" | Out-File -Append -FilePath $log -Encoding utf8
"=== SENTINEL_DONE ===" | Out-File -Append -FilePath $log -Encoding utf8
