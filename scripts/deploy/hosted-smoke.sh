#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
TEST_DIR="$TEMPLATE_DIR/tmp/tests"
ARTIFACT_FILE="$TEST_DIR/hosted-smoke.txt"
BASE_URL=""
CONNECT_TIMEOUT_SECONDS=5
REQUEST_TIMEOUT_SECONDS=10

# shellcheck source=common.sh
source "$SCRIPT_DIR/common.sh"

show_help() {
    cat <<EOF
CoreMVP Production Smoke

Usage:
  ./coremvp prod e2e smoke <production-url>

Checks:
  GET /
  GET /api/health
  GET /pricing

This is a bounded liveness check. It does not prove Auth, billing, or provider configuration.
Each request has a ${CONNECT_TIMEOUT_SECONDS}-second connection deadline and a ${REQUEST_TIMEOUT_SECONDS}-second overall deadline.
EOF
}

record_kv_line() {
    local label="$1"
    local value="$2"
    print_kv_line "$label" "$value"
    printf '%s\t%s\n' "$label" "$value" >> "$ARTIFACT_FILE"
}

parse_args() {
    if [ "$#" -ne 1 ]; then
        log_error "Production smoke requires exactly one URL"
        show_help
        exit 1
    fi

    case "${1:-}" in
        -h|--help)
            show_help
            exit 0
            ;;
        "")
            log_error "Missing production app URL"
            show_help
            exit 1
            ;;
        http://*|https://*)
            BASE_URL="${1%/}"
            ;;
        *)
            log_error "Production app URL must start with http:// or https://"
            exit 1
            ;;
    esac
}

check_route() {
    local path="$1"
    local required="$2"
    local status
    local curl_status

    set +e
    status="$(
        curl \
            --connect-timeout "$CONNECT_TIMEOUT_SECONDS" \
            --max-time "$REQUEST_TIMEOUT_SECONDS" \
            -L \
            -sS \
            -o /dev/null \
            -w "%{http_code}" \
            "$BASE_URL$path"
    )"
    curl_status=$?
    set -e

    if [ "$curl_status" -ne 0 ]; then
        record_kv_line "$path" "$(colored_state_text "$RED" "request failed")"
        return "$required"
    fi

    case "$status" in
        2*|3*)
            record_kv_line "$path" "$(colored_state_text "$GREEN" "HTTP $status")"
            return 0
            ;;
    esac

    if [ "$required" -eq 0 ]; then
        record_kv_line "$path" "$(colored_state_text "$YELLOW" "HTTP $status optional")"
        return 0
    fi

    record_kv_line "$path" "$(colored_state_text "$RED" "HTTP $status")"
    return 1
}

main() {
    parse_args "$@"
    mkdir -p "$TEST_DIR"
    : > "$ARTIFACT_FILE"

    printf "%bCoreMVP Production Smoke%b\n\n" "$ORANGE" "$NC"
    record_kv_line "url" "$BASE_URL"
    record_kv_line "scope" "liveness only"
    echo ""

    log_step "1/2 Checking production routes"
    local failures=0
    check_route "/" 1 || failures=$((failures + 1))
    check_route "/api/health" 1 || failures=$((failures + 1))
    check_route "/pricing" 0 || failures=$((failures + 1))
    echo ""

    log_step "2/2 Summary"
    if [ "$failures" -eq 0 ]; then
        record_kv_line "result" "$(colored_state_text "$GREEN" "Production app is reachable")"
        exit 0
    fi

    record_kv_line "result" "$(colored_state_text "$RED" "Production smoke failed")"
    record_kv_line "failures" "$failures"
    exit 1
}

main "$@"
