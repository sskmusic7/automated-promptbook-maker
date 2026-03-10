#!/bin/bash

# =============================================================================
# Test Cloud Functions Script
# =============================================================================
# This script tests the deployed Cloud Functions
# =============================================================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}E-Book Pipeline - Function Testing${NC}"
echo -e "${GREEN}==============================================================================${NC}"

# Load function URLs
if [ ! -f "function-urls.txt" ]; then
    echo -e "${RED}Error: function-urls.txt not found${NC}"
    echo "Run deploy-functions.sh first"
    exit 1
fi

source function-urls.txt

echo -e "${YELLOW}Testing Drip Ripper...${NC}"
curl -X POST ${DRIP_RIPPER_URL} \
  -H "Content-Type: application/json" \
  -d '{
    "batchId": "test_batch",
    "images": [{
      "promptFolderId": "test",
      "promptFolderName": "prompt_001",
      "references": [{
        "fileName": "test.jpg",
        "gcsUrl": "https://via.placeholder.com/800x1000"
      }]
    }]
  }'

echo ""
echo ""

echo -e "${YELLOW}Testing Batch Coordinator...${NC}"
curl -X POST ${BATCH_COORDINATOR_URL} \
  -H "Content-Type: application/json" \
  -d '{
    "batchId": "test_batch",
    "prompts": [{
      "promptFolderId": "test",
      "promptFolderName": "prompt_001",
      "extractedPrompt": "A professional fashion photograph of a model wearing elegant clothing",
      "success": true
    }]
  }'

echo ""
echo ""
echo -e "${GREEN}Testing complete!${NC}"
