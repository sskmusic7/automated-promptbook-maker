#!/bin/bash

# =============================================================================
# Detailed Backend Testing with Real Drive Files
# =============================================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

DRIP_RIPPER_URL="https://us-central1-eminent-century-464801-b0.cloudfunctions.net/drip-ripper"
BATCH_COORDINATOR_URL="https://us-central1-eminent-century-464801-b0.cloudfunctions.net/batch-coordinator"

echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}Detailed Backend Testing${NC}"
echo -e "${GREEN}==============================================================================${NC}"
echo ""

# Get a real Drive file ID from user or use default
if [ -z "$1" ]; then
    echo -e "${YELLOW}Usage: $0 <DRIVE_FILE_ID>${NC}"
    echo "Example: $0 1NuDtwO0qqdya9MOQqFmE8z6ebiAPGmar"
    echo ""
    echo "Testing with a placeholder URL instead..."
    TEST_IMAGE_URL="https://via.placeholder.com/800x1000.jpg"
    USE_DRIVE=false
else
    TEST_DRIVE_FILE_ID="$1"
    TEST_IMAGE_URL="drive://${TEST_DRIVE_FILE_ID}"
    USE_DRIVE=true
    echo -e "${BLUE}Using Drive file ID: ${TEST_DRIVE_FILE_ID}${NC}"
fi
echo ""

# Test Drip Ripper
echo -e "${BLUE}[TEST] Drip Ripper with ${USE_DRIVE:+Drive file}${USE_DRIVE:-placeholder image}${NC}"

if [ "$USE_DRIVE" = true ]; then
    PAYLOAD=$(cat <<EOF
{
  "batchId": "test_batch_$(date +%s)",
  "batchFolderId": "test_folder",
  "images": [
    {
      "promptFolderId": "test_prompt_001",
      "promptFolderName": "prompt_001",
      "references": [
        {
          "fileName": "reference_1.png",
          "driveId": "${TEST_DRIVE_FILE_ID}",
          "gcsUrl": "drive://${TEST_DRIVE_FILE_ID}"
        }
      ]
    }
  ],
  "callbackUrl": null
}
EOF
)
else
    PAYLOAD=$(cat <<EOF
{
  "batchId": "test_batch_$(date +%s)",
  "batchFolderId": "test_folder",
  "images": [
    {
      "promptFolderId": "test_prompt_001",
      "promptFolderName": "prompt_001",
      "references": [
        {
          "fileName": "test.jpg",
          "driveId": "test",
          "gcsUrl": "${TEST_IMAGE_URL}"
        }
      ]
    }
  ],
  "callbackUrl": null
}
EOF
)
fi

echo "Sending request..."
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${DRIP_RIPPER_URL}" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP Status: $HTTP_CODE"
echo "Response:"
if command -v jq &> /dev/null; then
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo "$BODY"
fi

if [ "$HTTP_CODE" = "200" ]; then
    if echo "$BODY" | grep -q '"success":true'; then
        echo -e "${GREEN}✓ SUCCESS - Prompt extracted!${NC}"
        EXTRACTED=$(echo "$BODY" | jq -r '.prompts[0].extractedPrompt // empty' 2>/dev/null)
        if [ -n "$EXTRACTED" ]; then
            echo ""
            echo "Extracted Prompt:"
            echo "$EXTRACTED" | head -c 200
            echo "..."
        fi
    else
        echo -e "${RED}✗ FAILED - Check error message above${NC}"
    fi
else
    echo -e "${RED}✗ HTTP Error: $HTTP_CODE${NC}"
fi

echo ""
echo -e "${GREEN}==============================================================================${NC}"
echo "Test complete!"
echo ""
echo "To test with your own Drive file:"
echo "  1. Get a Drive file ID (from the URL: drive.google.com/file/d/FILE_ID/view)"
echo "  2. Make sure the file is publicly accessible (Anyone with link can view)"
echo "  3. Run: $0 FILE_ID"
echo ""
