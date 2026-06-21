# Non-interactive elevated worker: repair WSL via direct web download (bypasses
# the broken Store/MSI COM path that throws REGDB_E_CLASSNOTREG).
# Launched via Start-Process -Verb RunAs by the agent. Do not run directly.
$log = 'D:\Projects\SocialMedia\infra\wsl-web.log'
"=== wsl web-download started $(Get-Date -Format o) ===" | Out-File -FilePath $log -Encoding utf8

# Kill any stuck wsl CLI instances from earlier attempts.
Get-Process wsl -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

"--- wsl --update --web-download ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --update --web-download 2>&1" | Out-File -Append -FilePath $log -Encoding utf8
"UPDATE_WEB_EXIT=$LASTEXITCODE" | Out-File -Append -FilePath $log -Encoding utf8

"--- wsl --version ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --version 2>&1" | Out-File -Append -FilePath $log -Encoding utf8

"--- wsl --status ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --status 2>&1" | Out-File -Append -FilePath $log -Encoding utf8

"=== SENTINEL_DONE ===" | Out-File -Append -FilePath $log -Encoding utf8
