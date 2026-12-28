#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"

PORT="${PORT:-8000}"
HOST_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
if [ -z "$HOST_IP" ] && command -v ipconfig >/dev/null 2>&1; then
  HOST_IP="$(ipconfig getifaddr en0 2>/dev/null || true)"
fi

echo "Motion Lab: http://127.0.0.1:$PORT"
if [ -n "$HOST_IP" ]; then
  echo "For a phone on the same Wi-Fi: http://$HOST_IP:$PORT"
else
  echo "For a phone on the same Wi-Fi, find this computer's local IPv4 address."
fi
echo "Stop the server with Ctrl+C."

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:$PORT" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "http://127.0.0.1:$PORT" >/dev/null 2>&1 || true
fi

exec python3 -m http.server "$PORT" --bind 0.0.0.0
