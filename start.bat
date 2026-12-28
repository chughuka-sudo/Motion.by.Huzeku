@echo off
setlocal
cd /d "%~dp0"
set PORT=8000
echo Motion Lab: http://127.0.0.1:%PORT%
echo.
echo Computer network addresses for opening the site on a phone:
ipconfig
echo.
echo On the phone, open http://COMPUTER-IP:%PORT%
echo Use the IPv4 address of the Wi-Fi adapter. Both devices must use the same Wi-Fi.
echo Stop the server with Ctrl+C.
start "" http://127.0.0.1:%PORT%
python -m http.server %PORT% --bind 0.0.0.0
pause
