@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  start "Kalkulator HPP Server" /min py -m http.server 8080
) else (
  start "Kalkulator HPP Server" /min python -m http.server 8080
)
timeout /t 2 /nobreak >nul
start "" http://localhost:8080
exit
