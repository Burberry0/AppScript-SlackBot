#!/bin/bash
# =============================================================================
# Local Testing Script for Slack Quiz Bot
# =============================================================================
# Usage: ./scripts/test-local.sh [command]
#
# Commands:
#   health      - Test worker health endpoint
#   api-health  - Test full API connectivity
#   leaderboard - Test /leaderboard command
#   mystats     - Test /mystats command
#   help        - Test /quiz-help command
#   quiz        - Test /quiz command (admin only)
#   answer      - Test answer button click
#   all         - Run all tests
#
# Environment variables are loaded from .dev.vars automatically
# =============================================================================

# Get script directory and project root
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Load .dev.vars if it exists
if [ -f "$PROJECT_ROOT/.dev.vars" ]; then
    while IFS='=' read -r key value; do
        [[ "$key" =~ ^#.*$ ]] && continue
        [[ -z "$key" ]] && continue
        key=$(echo "$key" | xargs)
        value=$(echo "$value" | xargs)
        if [ -z "${!key}" ] && [ -n "$key" ]; then
            export "$key=$value"
        fi
    done < "$PROJECT_ROOT/.dev.vars"
fi

WORKER_URL="${WORKER_URL:-http://localhost:8787}"
USER_ID="${USER_ID:-U12345678}"
USER_NAME="${USER_NAME:-testuser}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print functions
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

# Test functions
test_health() {
    print_header "Testing Worker Health Endpoint"
    print_info "GET $WORKER_URL/health"
    
    response=$(curl -s "$WORKER_URL/health")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"status":"ok"'; then
        print_success "Health check passed"
        return 0
    else
        print_error "Health check failed"
        return 1
    fi
}

test_api_health() {
    print_header "Testing API Health (Apps Script Connectivity)"
    print_info "GET $WORKER_URL/api-health"
    
    response=$(curl -s "$WORKER_URL/api-health")
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"worker":"ok"'; then
        print_success "Worker health OK"
    else
        print_error "Worker health failed"
    fi
    
    if echo "$response" | grep -q '"status":"ok"'; then
        print_success "Apps Script connectivity OK"
        return 0
    else
        print_error "Apps Script connectivity failed"
        return 1
    fi
}

test_leaderboard() {
    print_header "Testing /leaderboard Command"
    print_info "POST $WORKER_URL"
    
    response=$(curl -s -X POST "$WORKER_URL" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=$USER_ID&user_name=$USER_NAME&command=/leaderboard&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef")
    
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"response_type"'; then
        print_success "Leaderboard command returned valid response"
        return 0
    else
        print_error "Leaderboard command failed"
        return 1
    fi
}

test_mystats() {
    print_header "Testing /mystats Command"
    print_info "POST $WORKER_URL (user_id: $USER_ID)"
    
    response=$(curl -s -X POST "$WORKER_URL" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=$USER_ID&user_name=$USER_NAME&command=/mystats&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef")
    
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"response_type"'; then
        print_success "Stats command returned valid response"
        return 0
    else
        print_error "Stats command failed"
        return 1
    fi
}

test_help() {
    print_header "Testing /quiz-help Command"
    print_info "POST $WORKER_URL"
    
    response=$(curl -s -X POST "$WORKER_URL" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=$USER_ID&user_name=$USER_NAME&command=/quiz-help&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef")
    
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '/quiz'; then
        print_success "Help command returned valid response"
        return 0
    else
        print_error "Help command failed"
        return 1
    fi
}

test_quiz() {
    print_header "Testing /quiz Command (Admin Only)"
    print_info "POST $WORKER_URL (user_id: $USER_ID)"
    
    response=$(curl -s -X POST "$WORKER_URL" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        -d "token=test-token&team_id=T12345678&team_domain=test-workspace&channel_id=C12345678&channel_name=general&user_id=$USER_ID&user_name=$USER_NAME&command=/quiz&text=&api_app_id=A12345678&response_url=https://hooks.slack.com/commands/T12345678/1234567890/abcdef")
    
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"response_type"'; then
        print_success "Quiz command returned valid response"
        return 0
    else
        print_error "Quiz command failed"
        return 1
    fi
}

test_answer() {
    print_header "Testing Answer Button Click"
    print_info "POST $WORKER_URL (Answer: B)"
    
    payload='{"type":"block_actions","user":{"id":"'$USER_ID'","username":"'$USER_NAME'","name":"Test User"},"actions":[{"action_id":"answer_b","value":"{\"question_id\":\"Q001\",\"answer\":\"B\"}","type":"button"}],"response_url":"https://hooks.slack.com/actions/T12345678/1234567890/abcdef"}'
    
    response=$(curl -s -X POST "$WORKER_URL" \
        -H "Content-Type: application/x-www-form-urlencoded" \
        -d "payload=$payload")
    
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    if echo "$response" | grep -q '"response_type"'; then
        print_success "Answer button returned valid response"
        return 0
    else
        print_error "Answer button failed"
        return 1
    fi
}

test_url_verification() {
    print_header "Testing URL Verification Challenge"
    print_info "POST $WORKER_URL (JSON)"
    
    response=$(curl -s -X POST "$WORKER_URL" \
        -H "Content-Type: application/json" \
        -d '{"type":"url_verification","challenge":"test-challenge-12345","token":"test-token"}')
    
    echo "Response: $response"
    
    if [ "$response" = "test-challenge-12345" ]; then
        print_success "URL verification passed"
        return 0
    else
        print_error "URL verification failed"
        return 1
    fi
}

run_all_tests() {
    print_header "Running All Tests"
    echo -e "${YELLOW}Worker URL: $WORKER_URL${NC}"
    echo -e "${YELLOW}User ID: $USER_ID${NC}"
    
    local passed=0
    local failed=0
    
    test_health && ((passed++)) || ((failed++))
    test_api_health && ((passed++)) || ((failed++))
    test_url_verification && ((passed++)) || ((failed++))
    test_help && ((passed++)) || ((failed++))
    test_leaderboard && ((passed++)) || ((failed++))
    test_mystats && ((passed++)) || ((failed++))
    test_quiz && ((passed++)) || ((failed++))
    test_answer && ((passed++)) || ((failed++))
    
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

# Show usage
show_usage() {
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo "  health      - Test worker health endpoint"
    echo "  api-health  - Test full API connectivity"
    echo "  leaderboard - Test /leaderboard command"
    echo "  mystats     - Test /mystats command"
    echo "  help        - Test /quiz-help command"
    echo "  quiz        - Test /quiz command (admin only)"
    echo "  answer      - Test answer button click"
    echo "  verify      - Test URL verification"
    echo "  all         - Run all tests"
    echo ""
    echo "Environment variables:"
    echo "  WORKER_URL  - Worker URL (default: http://localhost:8787)"
    echo "  USER_ID     - Test user ID (default: U12345678)"
    echo "  USER_NAME   - Test user name (default: testuser)"
}

# Main
case "${1:-all}" in
    health)
        test_health
        ;;
    api-health)
        test_api_health
        ;;
    leaderboard)
        test_leaderboard
        ;;
    mystats)
        test_mystats
        ;;
    help)
        test_help
        ;;
    quiz)
        test_quiz
        ;;
    answer)
        test_answer
        ;;
    verify)
        test_url_verification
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
