@echo off
setlocal
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
 echo Google Chrome is not installed in the usual locations.
 pause
 exit /b 1
)
set "GAME=%~dp0peak_survival_3d_mountain_climbing_survival_game.html"
if not exist "%GAME%" (
 echo Game HTML not found in this folder.
 pause
 exit /b 1
)
rem Independent Chrome profile so the GPU flag always applies without closing your usual browser.
rem Export progress from your normal game and import it here from the pause menu.
set "PROFILE=%~dp0RTX-game-profile"
set "URL=file:///%GAME:\=/%#rtx-ultra"
start "" "%CHROME%" --force_high_performance_gpu --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check --start-maximized --app="%URL%"
exit /b 0
