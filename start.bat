@echo off
setlocal
cd /d "%~dp0"
set PORT=8000
echo Motion Lab: http://127.0.0.1:%PORT%
echo.
echo IPv4 address for opening the site on a phone (same Wi-Fi):
ipconfig | findstr /C:"IPv4 Address"
echo.
echo On the phone open http://COMPUTER-IP:%PORT%
echo Stop the server with Ctrl+C.
start "" http://127.0.0.1:%PORT%
python -m http.server %PORT% --bind 0.0.0.0
pause
