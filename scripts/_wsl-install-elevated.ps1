# Non-interactive elevated worker: repair/install the WSL2 kernel and set v2 default.
# Launched via Start-Process -Verb RunAs by the agent. Do not run directly.
$log = 'D:\Projects\SocialMedia\infra\wsl-install.log'
"=== wsl repair started $(Get-Date -Format o) ===" | Out-File -FilePath $log -Encoding utf8

"--- wsl --update ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --update 2>&1" | Out-File -Append -FilePath $log -Encoding utf8
"UPDATE_EXIT=$LASTEXITCODE" | Out-File -Append -FilePath $log -Encoding utf8

"--- wsl --install --no-distribution ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --install --no-distribution 2>&1" | Out-File -Append -FilePath $log -Encoding utf8
"INSTALL_EXIT=$LASTEXITCODE" | Out-File -Append -FilePath $log -Encoding utf8

"--- wsl --set-default-version 2 ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --set-default-version 2 2>&1" | Out-File -Append -FilePath $log -Encoding utf8

"--- wsl --status ---" | Out-File -Append -FilePath $log -Encoding utf8
cmd /c "wsl --status 2>&1" | Out-File -Append -FilePath $log -Encoding utf8

"=== SENTINEL_DONE ===" | Out-File -Append -FilePath $log -Encoding utf8
