#!/usr/bin/env bash

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
ORANGE='\033[38;2;249;115;22m'
CYAN='\033[0;36m'
NC='\033[0m'

log_step() { printf "%b%s%b\n" "$ORANGE" "$1" "$NC"; }
log_error() { printf "  %b%s%b\n" "$RED" "$1" "$NC" >&2; }

colored_state_text() {
    local color="$1"
    local value="$2"
    printf '%b%s%b' "$color" "$value" "$NC"
}

print_kv_line() {
    local label="$1"
    local value="$2"
    printf '  %-8s │ %s\n' "$label" "$value"
}

print_file_lines() {
    local label="$1"
    local file="$2"

    if [ ! -s "$file" ]; then
        return 0
    fi

    while IFS= read -r line; do
        [ -n "$line" ] && print_kv_line "$label" "$line"
    done < "$file"
}
