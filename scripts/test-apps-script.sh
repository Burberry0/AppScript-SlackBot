#!/bin/bash
# =============================================================================
# Apps Script API Testing Script
# =============================================================================
# Usage: ./scripts/test-apps-script.sh [command]
#
# Environment variables are loaded from .dev.vars automatically,
# or you can set them manually:
#   APPS_SCRIPT_URL - Your Apps Script web app URL
#   APPS_SCRIPT_API_KEY - Your API key
# =============================================================================

# Get script directory and project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Load .dev.vars if it exists and variables aren't already set
if [ -f "$PROJECT_ROOT/.dev.vars" ]; then
    # Parse .dev.vars (handles KEY=value format, ignores comments)
    while IFS='=' read -r key value; do
        # Skip comments and empty lines
        [[ "$key" =~ ^#.*$ ]] && continue
        [[ -z "$key" ]] && continue
        # Remove leading/trailing whitespace
        key=$(echo "$key" | xargs)
        value=$(echo "$value" | xargs)
        # Only set if not already defined
        if [ -z "${!key}" ] && [ -n "$key" ]; then
            export "$key=$value"
        fi
    done < "$PROJECT_ROOT/.dev.vars"
fi

# Check required environment variables
if [ -z "$APPS_SCRIPT_URL" ]; then
    echo "Error: APPS_SCRIPT_URL environment variable not set"
    echo "Usage: APPS_SCRIPT_URL=https://script.google.com/... APPS_SCRIPT_API_KEY=your-key $0"
    echo "Or create a .dev.vars file in the project root"
    exit 1
fi

if [ -z "$APPS_SCRIPT_API_KEY" ]; then
    echo "Error: APPS_SCRIPT_API_KEY environment variable not set"
    exit 1
fi

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_header() {
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}  $1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}→ $1${NC}"
}

# API request helper
api_request() {
    local action=$1
    shift
    local params="action=$action&apiKey=$APPS_SCRIPT_API_KEY"
    
    # Add additional parameters
    while [ $# -gt 0 ]; do
        params="$params&$1"
        shift
    done
    
    curl -s -L "$APPS_SCRIPT_URL?$params"
}

test_health() {
    print_header "Testing Apps Script Health"
    print_info "GET ?action=health"
    
    response=$(api_request "health")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "Health check passed"
        return 0
    else
        print_error "Health check failed"
        return 1
    fi
}

test_get_question() {
    print_header "Testing Get Question"
    print_info "GET ?action=getQuestion&markAsAsked=false"
    
    response=$(api_request "getQuestion" "markAsAsked=false")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"question"'; then
        print_success "Get question passed"
        return 0
    else
        print_error "Get question failed"
        return 1
    fi
}

test_get_leaderboard() {
    print_header "Testing Get Leaderboard"
    print_info "GET ?action=getLeaderboard&limit=5"
    
    response=$(api_request "getLeaderboard" "limit=5")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "Get leaderboard passed"
        return 0
    else
        print_error "Get leaderboard failed"
        return 1
    fi
}

test_get_user_stats() {
    print_header "Testing Get User Stats"
    print_info "GET ?action=getUserStats&userId=U12345678"
    
    response=$(api_request "getUserStats" "userId=U12345678")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "Get user stats passed"
        return 0
    else
        print_error "Get user stats failed"
        return 1
    fi
}

test_get_active_channels() {
    print_header "Testing Get Active Channels"
    print_info "GET ?action=getActiveChannels"
    
    response=$(api_request "getActiveChannels")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "Get active channels passed"
        return 0
    else
        print_error "Get active channels failed"
        return 1
    fi
}

test_check_admin() {
    print_header "Testing Check Admin"
    print_info "GET ?action=checkAdmin&userId=U12345678"
    
    response=$(api_request "checkAdmin" "userId=U12345678")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":true'; then
        print_success "Check admin passed"
        return 0
    else
        print_error "Check admin failed"
        return 1
    fi
}

test_invalid_api_key() {
    print_header "Testing Invalid API Key (Should Fail)"
    print_info "GET ?action=health&apiKey=invalid-key"
    
    response=$(curl -s -L "$APPS_SCRIPT_URL?action=health&apiKey=invalid-key")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":false'; then
        print_success "Invalid API key correctly rejected"
        return 0
    else
        print_error "Invalid API key should have been rejected"
        return 1
    fi
}

test_invalid_action() {
    print_header "Testing Invalid Action (Should Fail)"
    print_info "GET ?action=invalidAction"
    
    response=$(api_request "invalidAction")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"success":false'; then
        print_success "Invalid action correctly rejected"
        return 0
    else
        print_error "Invalid action should have been rejected"
        return 1
    fi
}

run_all_tests() {
    print_header "Running All Apps Script API Tests"
    echo -e "${YELLOW}URL: $APPS_SCRIPT_URL${NC}"
    
    local passed=0
    local failed=0
    
    test_health && ((passed++)) || ((failed++))
    test_get_question && ((passed++)) || ((failed++))
    test_get_leaderboard && ((passed++)) || ((failed++))
    test_get_user_stats && ((passed++)) || ((failed++))
    test_get_active_channels && ((passed++)) || ((failed++))
    test_check_admin && ((passed++)) || ((failed++))
    test_invalid_api_key && ((passed++)) || ((failed++))
    test_invalid_action && ((passed++)) || ((failed++))
    
    print_header "Test Results"
    echo -e "${GREEN}Passed: $passed${NC}"
    echo -e "${RED}Failed: $failed${NC}"
    
    if [ $failed -eq 0 ]; then
        print_success "All tests passed!"
        return 0
    else
        print_error "Some tests failed"
        return 1
    fi
}

show_usage() {
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo "  health      - Test health endpoint"
    echo "  question    - Test get question"
    echo "  leaderboard - Test get leaderboard"
    echo "  stats       - Test get user stats"
    echo "  channels    - Test get active channels"
    echo "  admin       - Test check admin"
    echo "  invalid-key - Test invalid API key rejection"
    echo "  invalid-action - Test invalid action rejection"
    echo "  all         - Run all tests"
    echo ""
    echo "Required environment variables:"
    echo "  APPS_SCRIPT_URL     - Your Apps Script web app URL"
    echo "  APPS_SCRIPT_API_KEY - Your API key"
}

# Main
case "${1:-all}" in
    health)
        test_health
        ;;
    question)
        test_get_question
        ;;
    leaderboard)
        test_get_leaderboard
        ;;
    stats)
        test_get_user_stats
        ;;
    channels)
        test_get_active_channels
        ;;
    admin)
        test_check_admin
        ;;
    invalid-key)
        test_invalid_api_key
        ;;
    invalid-action)
        test_invalid_action
        ;;
    all)
        run_all_tests
        ;;
    --help|-h)
        show_usage
        ;;
    *)
        echo "Unknown command: $1"
        show_usage
        exit 1
        ;;
esac
