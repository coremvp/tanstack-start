#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

# shellcheck source=common.sh
source "$SCRIPT_DIR/common.sh"

state_text() {
    local state="$1"
    case "$state" in
        set|exists|ignored)
            colored_state_text "$GREEN" "$state"
            ;;
        missing)
            colored_state_text "$YELLOW" "$state"
            ;;
        *)
            printf '%s' "$state"
            ;;
    esac
}

artifact_state() {
    local path="$1"
    if [ -e "$TEMPLATE_DIR/$path" ]; then
        state_text "exists"
    else
        state_text "missing"
    fi
}

ignore_state() {
    local path="$1"
    if (cd "$TEMPLATE_DIR" && git check-ignore -q -- "$path" 2>/dev/null); then
        state_text "ignored"
    else
        printf 'not ignored'
    fi
}

env_key_state() {
    local file="$1"
    local key="$2"
    if [ -f "$TEMPLATE_DIR/$file" ] && grep -Eq "^[[:space:]]*${key}=" "$TEMPLATE_DIR/$file"; then
        state_text "set"
    else
        state_text "missing"
    fi
}

print_file_status() {
    local path="$1"
    printf '  %-24s │ %s, %s\n' "$path" "$(artifact_state "$path")" "$(ignore_state "$path")"
}

print_artifact_status() {
    local path="$1"
    printf '  %-28s │ %s, %s\n' "$path" "$(artifact_state "$path")" "$(ignore_state "$path")"
}

print_env_key() {
    local file="$1"
    local key="$2"
    local category="$3"
    printf '  %-36s │ %-16s │ %s\n' "$key" "$category" "$(env_key_state "$file" "$key")"
}

main() {
    if [ "${1:-}" = "-h" ] || [ "${1:-}" = "--help" ]; then
        cat <<EOF
CoreMVP Env List

Usage:
  ./coremvp env list

Prints env key presence and generated artifact status without printing values.
EOF
        exit 0
    fi

    printf "%bCoreMVP Env List%b\n\n" "$ORANGE" "$NC"
    print_kv_line "mode" "redacted key presence only"
    print_kv_line "template" "tanstack-start"
    echo ""

    log_step "1/4 Env files"
    print_file_status ".env"
    print_file_status ".env.local"
    echo ""

    log_step "2/4 Operator env keys from .env"
    print_env_key ".env" "NEXT_PUBLIC_APP_URL" "public web"
    print_env_key ".env" "NEXT_PUBLIC_SUPABASE_URL" "public web"
    print_env_key ".env" "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" "public web"
    print_env_key ".env" "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY" "public web"
    print_env_key ".env" "DATABASE_URL" "server"
    print_env_key ".env" "STRIPE_SECRET_KEY" "server secret"
    print_env_key ".env" "STRIPE_WEBHOOK_SECRET" "server secret"
    print_env_key ".env" "SUPABASE_SECRET_KEY" "server secret"
    print_env_key ".env" "EMAIL_DELIVERY_MODE" "server"
    print_env_key ".env" "TEST_EMAIL_CAPTURE_TOKEN" "test secret"
    print_env_key ".env" "RESEND_API_KEY" "server secret"
    print_env_key ".env" "RESEND_FROM_EMAIL" "server"
    echo ""

    log_step "3/4 Local env keys from .env.local"
    print_env_key ".env.local" "NEXT_PUBLIC_APP_URL" "public web"
    print_env_key ".env.local" "NEXT_PUBLIC_SUPABASE_URL" "public web"
    print_env_key ".env.local" "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" "public web"
    print_env_key ".env.local" "DATABASE_URL" "server"
    print_env_key ".env.local" "SUPABASE_SECRET_KEY" "local secret"
    print_env_key ".env.local" "STRIPE_SECRET_KEY" "server secret"
    print_env_key ".env.local" "STRIPE_WEBHOOK_SECRET" "server secret"
    print_env_key ".env.local" "PAYMENT_PROVIDER" "server"
    print_env_key ".env.local" "POLAR_ENVIRONMENT" "server"
    print_env_key ".env.local" "POLAR_ORGANIZATION_ID" "server"
    print_env_key ".env.local" "POLAR_INDIVIDUAL_PRODUCT_ID" "server"
    print_env_key ".env.local" "POLAR_TEAM_PRODUCT_ID" "server"
    for tier in STARTER PRO BUSINESS; do
        print_env_key ".env.local" "POLAR_${tier}_PRODUCT_ID_MONTHLY" "server"
        print_env_key ".env.local" "POLAR_${tier}_PRODUCT_ID_YEARLY" "server"
    done
    print_env_key ".env.local" "POLAR_ACCESS_TOKEN" "server secret"
    print_env_key ".env.local" "POLAR_WEBHOOK_SECRET" "server secret"
    print_env_key ".env.local" "EMAIL_DELIVERY_MODE" "server"
    print_env_key ".env.local" "TEST_EMAIL_CAPTURE_TOKEN" "test secret"
    print_env_key ".env.local" "RESEND_API_KEY" "server secret"
    print_env_key ".env.local" "RESEND_FROM_EMAIL" "server"
    echo ""

    log_step "4/4 Generated artifacts"
    print_artifact_status "tmp/tests"
}

main "$@"
