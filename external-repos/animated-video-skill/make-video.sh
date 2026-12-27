#!/usr/bin/env bash
# ./make-video.sh "your topic"   (sets everything up the first time)
set -e; cd "$(dirname "$0")"
[ -x .venv/bin/python ] || { echo "First run: installing..."; python3 -m venv .venv; .venv/bin/python -m pip install -q -r requirements.txt; }
T="${1:-}"; [ -n "$T" ] || read -rp "Your topic: " T
exec .venv/bin/python make.py "$T"
