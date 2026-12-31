#!/usr/bin/env bash
# Starts the AppImage and the installed .deb once and checks that the window loads. For CI on Linux.
set -u
starts() {
  local name=$1; shift
  local data; data=$(mktemp -d)
  KULISSE_TEST=1 KULISSE_DATA=$data xvfb-run -a "$@" --remote-debugging-port=9222 >"$data/log" 2>&1 &
  local job=$!
  for _ in $(seq 60); do
    if curl -s http://127.0.0.1:9222/json | grep -q 'kulisse://app/index.html'; then
      echo "$name starts"
      pkill -f remote-debugging-port=9222; wait $job 2>/dev/null; sleep 1
      return 0
    fi
    sleep 0.5
  done
  echo "::error::$name does not start: $(tail -c 600 "$data/log" | tr '\n' ' ')"
  return 1
}
chmod +x dist/*.AppImage
starts AppImage dist/*.AppImage --appimage-extract-and-run || exit 1
sudo apt-get install -y ./dist/*.deb >/dev/null || { echo '::error::The .deb does not install'; exit 1; }
starts deb tune
