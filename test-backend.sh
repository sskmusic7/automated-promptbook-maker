#!/bin/bash

# =============================================================================
# Backend Cloud Functions Test Script
# =============================================================================
# Tests both Drip Ripper and Batch Coordinator functions
# =============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function URLs
DRIP_RIPPER_URL="https://us-central1-eminent-century-464801-b0.cloudfunctions.net/drip-ripper"
BATCH_COORDINATOR_URL="https://us-central1-eminent-century-464801-b0.cloudfunctions.net/batch-coordinator"

echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}E-Book Pipeline - Backend Function Testing${NC}"
echo -e "${GREEN}==============================================================================${NC}"
echo ""

# =============================================================================
# Test 1: Health Check - Drip Ripper
# =============================================================================
echo -e "${BLUE}[TEST 1] Health Check - Drip Ripper${NC}"
echo -e "${YELLOW}Testing: GET ${DRIP_RIPPER_URL}${NC}"
HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" "${DRIP_RIPPER_URL}" || echo "ERROR")
HTTP_CODE=$(echo "$HEALTH_RESPONSE" | tail -n1)
BODY=$(echo "$HEALTH_RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "405" ]; then
    echo -e "${GREEN}✓ Status: $HTTP_CODE${NC}"
    echo "Response: $BODY"
else
    echo -e "${RED}✗ Failed: HTTP $HTTP_CODE${NC}"
    echo "Response: $BODY"
fi
echo ""

# =============================================================================
# Test 2: Health Check - Batch Coordinator
# =============================================================================
echo -e "${BLUE}[TEST 2] Health Check - Batch Coordinator${NC}"
echo -e "${YELLOW}Testing: GET ${BATCH_COORDINATOR_URL}${NC}"
HEALTH_RESPONSE=$(curl -s -w "\n%{http_code}" "${BATCH_COORDINATOR_URL}" || echo "ERROR")
HTTP_CODE=$(echo "$HEALTH_RESPONSE" | tail -n1)
BODY=$(echo "$HEALTH_RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ] || [ "$HTTP_CODE" = "405" ]; then
    echo -e "${GREEN}✓ Status: $HTTP_CODE${NC}"
    echo "Response: $BODY"
else
    echo -e "${RED}✗ Failed: HTTP $HTTP_CODE${NC}"
    echo "Response: $BODY"
fi
echo ""

# =============================================================================
# Test 3: Drip Ripper - Test with Drive file
# =============================================================================
echo -e "${BLUE}[TEST 3] Drip Ripper - Extract Prompt from Image${NC}"
echo -e "${YELLOW}Testing: POST ${DRIP_RIPPER_URL}${NC}"
echo "Using a test Drive file ID (you can replace this with a real one)"
echo ""

# You can replace this with an actual Drive file ID from your test images
TEST_DRIVE_FILE_ID="1NuDtwO0qqdya9MOQqFmE8z6ebiAPGmar"  # Example from your prompt_005 folder

DRIP_PAYLOAD=$(cat <<EOF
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

echo "Payload:"
echo "$DRIP_PAYLOAD" | jq '.' 2>/dev/null || echo "$DRIP_PAYLOAD"
echo ""

DRIP_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${DRIP_RIPPER_URL}" \
  -H "Content-Type: application/json" \
  -d "$DRIP_PAYLOAD" || echo "ERROR")

HTTP_CODE=$(echo "$DRIP_RESPONSE" | tail -n1)
BODY=$(echo "$DRIP_RESPONSE" | sed '$d')

echo "Response (HTTP $HTTP_CODE):"
if command -v jq &> /dev/null; then
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo "$BODY"
fi

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✓ Drip Ripper test PASSED${NC}"
    # Check if response has success status
    if echo "$BODY" | grep -q '"status":"success"'; then
        echo -e "${GREEN}✓ Response indicates success${NC}"
    fi
else
    echo -e "${RED}✗ Drip Ripper test FAILED: HTTP $HTTP_CODE${NC}"
    # Check if it's an HTML error page
    if echo "$BODY" | grep -q "<!DOCTYPE\|<html"; then
        echo -e "${RED}✗ Function returned HTML error page (likely Internal Server Error)${NC}"
        echo "First 500 chars:"
        echo "$BODY" | head -c 500
    fi
fi
echo ""

# =============================================================================
# Test 4: Batch Coordinator - Test Image Generation
# =============================================================================
echo -e "${BLUE}[TEST 4] Batch Coordinator - Generate Image${NC}"
echo -e "${YELLOW}Testing: POST ${BATCH_COORDINATOR_URL}${NC}"
echo ""

BATCH_PAYLOAD=$(cat <<EOF
{
  "batchId": "test_batch_$(date +%s)",
  "batchFolderId": "test_folder",
  "prompts": [
    {
      "promptFolderId": "test_prompt_001",
      "promptFolderName": "prompt_001",
      "extractedPrompt": "A confident, beautiful female in her late 20s with an olive skin tone and slender yet curvy physique, sitting comfortably. She wears a triangle bikini top with a distinct brown, beige, and black abstract wave-like pattern, paired with solid dark brown, tie-side Brazilian style bikini bottoms. Accessories include small stud earrings, subtle belly button piercing, dark oval sunglasses pushed up onto her head, and a light blue wristband on her left wrist. Her feet are bare with a classic French tip pedicure. Her long, dark brown hair with subtle lighter highlights is styled in loose, natural waves, cascading over her shoulders. Her makeup is natural and radiant, featuring defined brows, subtle eyeliner, and a light, glossy lip. She is posed relaxed on a white cushioned outdoor sofa with a beige throw pillow, her left arm resting on the cushion, right hand gently touching her wavy hair, with her legs crossed and slightly bent. Her gaze is soft and direct at the camera, conveying a confident and serene attitude. The setting is an outdoor luxury resort or hotel by a pool, with palm trees and modern architecture visible in the background, bathed in warm, golden hour sunlight creating soft shadows. The photography style is a high-resolution, candid \"raw iPhone aesthetic\" with natural lighting and a slightly warm color grade.",
      "success": true
    }
  ],
  "callbackUrl": null
}
EOF
)

echo "Payload:"
echo "$BATCH_PAYLOAD" | jq '.' 2>/dev/null || echo "$BATCH_PAYLOAD"
echo ""
echo -e "${YELLOW}Note: This may take 30-60 seconds...${NC}"

BATCH_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "${BATCH_COORDINATOR_URL}" \
  -H "Content-Type: application/json" \
  -d "$BATCH_PAYLOAD" || echo "ERROR")

HTTP_CODE=$(echo "$BATCH_RESPONSE" | tail -n1)
BODY=$(echo "$BATCH_RESPONSE" | sed '$d')

echo ""
echo "Response (HTTP $HTTP_CODE):"
if command -v jq &> /dev/null; then
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo "$BODY"
fi

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✓ Batch Coordinator test PASSED${NC}"
    # Check if response has success status
    if echo "$BODY" | grep -q '"status":"success"'; then
        echo -e "${GREEN}✓ Response indicates success${NC}"
        # Extract generated image URL if present
        IMAGE_URL=$(echo "$BODY" | jq -r '.results[0].generatedImageUrl // empty' 2>/dev/null)
        if [ -n "$IMAGE_URL" ] && [ "$IMAGE_URL" != "null" ]; then
            echo -e "${GREEN}✓ Generated image URL: $IMAGE_URL${NC}"
        fi
    fi
else
    echo -e "${RED}✗ Batch Coordinator test FAILED: HTTP $HTTP_CODE${NC}"
    # Check if it's an HTML error page
    if echo "$BODY" | grep -q "<!DOCTYPE\|<html"; then
        echo -e "${RED}✗ Function returned HTML error page (likely Internal Server Error)${NC}"
        echo "First 500 chars:"
        echo "$BODY" | head -c 500
    fi
fi
echo ""

# =============================================================================
# Summary
# =============================================================================
echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}Testing Complete${NC}"
echo -e "${GREEN}==============================================================================${NC}"
echo ""
echo "Function URLs:"
echo "  Drip Ripper: $DRIP_RIPPER_URL"
echo "  Batch Coordinator: $BATCH_COORDINATOR_URL"
echo ""
echo "To test with your own files:"
echo "  1. Replace TEST_DRIVE_FILE_ID with a real Drive file ID"
echo "  2. Make sure the Drive file is publicly accessible"
echo "  3. Run this script again"
echo ""
