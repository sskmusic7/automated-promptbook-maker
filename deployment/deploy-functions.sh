#!/bin/bash

# =============================================================================
# Deploy Cloud Functions Script
# =============================================================================
# This script deploys both Drip Ripper and Batch Coordinator functions to GCP
# Make sure to run gcp-setup.sh first and set your environment variables
# =============================================================================

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}E-Book Pipeline - Cloud Functions Deployment${NC}"
echo -e "${GREEN}==============================================================================${NC}"

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}Error: gcloud CLI is not installed${NC}"
    exit 1
fi

# Get current project
PROJECT_ID=$(gcloud config get-value project 2>/dev/null)

if [ -z "$PROJECT_ID" ]; then
    echo -e "${RED}Error: No GCP project is set${NC}"
    echo "Run: gcloud config set project YOUR_PROJECT_ID"
    exit 1
fi

echo -e "${YELLOW}Using GCP Project: ${PROJECT_ID}${NC}"
echo ""

# Configuration
REGION="us-central1"
BUCKET_NAME="${PROJECT_ID}-ebook-pipeline"

# Prompt for API keys
echo -e "${YELLOW}Enter your API keys (press Enter to skip):${NC}"
read -p "Google AI API Key (Gemini): " GOOGLE_API_KEY
read -p "Anthropic API Key (Claude) [optional]: " ANTHROPIC_API_KEY
read -p "OpenAI API Key [optional]: " OPENAI_API_KEY
read -p "Replicate API Token [optional]: " REPLICATE_API_TOKEN
read -p "FAL API Key [optional]: " FAL_API_KEY

echo ""
read -p "AI Provider (gemini/claude/openai) [gemini]: " AI_PROVIDER
AI_PROVIDER=${AI_PROVIDER:-gemini}

read -p "Generation Provider (gemini/replicate/fal) [gemini]: " GENERATION_PROVIDER
GENERATION_PROVIDER=${GENERATION_PROVIDER:-gemini}

echo ""
echo -e "${GREEN}Step 1: Deploying Drip Ripper Cloud Function...${NC}"

cd ../cloud-functions/drip-ripper

# Build env vars string
ENV_VARS="AI_PROVIDER=${AI_PROVIDER},BUCKET_NAME=${BUCKET_NAME}"
[ ! -z "$GOOGLE_API_KEY" ] && ENV_VARS="${ENV_VARS},GOOGLE_API_KEY=${GOOGLE_API_KEY}"
[ ! -z "$ANTHROPIC_API_KEY" ] && ENV_VARS="${ENV_VARS},ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}"
[ ! -z "$OPENAI_API_KEY" ] && ENV_VARS="${ENV_VARS},OPENAI_API_KEY=${OPENAI_API_KEY}"

gcloud functions deploy drip-ripper \
  --gen2 \
  --runtime=nodejs18 \
  --region=${REGION} \
  --trigger-http \
  --allow-unauthenticated \
  --entry-point=dripRipper \
  --timeout=300 \
  --memory=512MB \
  --set-env-vars="${ENV_VARS}"

DRIP_RIPPER_URL=$(gcloud functions describe drip-ripper --region=${REGION} --gen2 --format='value(serviceConfig.uri)')

echo -e "${GREEN}✓ Drip Ripper deployed successfully${NC}"
echo -e "${YELLOW}URL: ${DRIP_RIPPER_URL}${NC}"
echo ""

echo -e "${GREEN}Step 2: Deploying Batch Coordinator Cloud Function...${NC}"

cd ../batch-coordinator

# Build env vars string
ENV_VARS="GENERATION_PROVIDER=${GENERATION_PROVIDER},BUCKET_NAME=${BUCKET_NAME}"
[ ! -z "$GOOGLE_API_KEY" ] && ENV_VARS="${ENV_VARS},GOOGLE_API_KEY=${GOOGLE_API_KEY}"
[ ! -z "$REPLICATE_API_TOKEN" ] && ENV_VARS="${ENV_VARS},REPLICATE_API_TOKEN=${REPLICATE_API_TOKEN}"
[ ! -z "$FAL_API_KEY" ] && ENV_VARS="${ENV_VARS},FAL_API_KEY=${FAL_API_KEY}"

gcloud functions deploy batch-coordinator \
  --gen2 \
  --runtime=nodejs18 \
  --region=${REGION} \
  --trigger-http \
  --allow-unauthenticated \
  --entry-point=batchCoordinator \
  --timeout=540 \
  --memory=1GB \
  --set-env-vars="${ENV_VARS}"

BATCH_COORDINATOR_URL=$(gcloud functions describe batch-coordinator --region=${REGION} --gen2 --format='value(serviceConfig.uri)')

echo -e "${GREEN}✓ Batch Coordinator deployed successfully${NC}"
echo -e "${YELLOW}URL: ${BATCH_COORDINATOR_URL}${NC}"
echo ""

cd ../../deployment

echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}Cloud Functions Deployment Complete!${NC}"
echo -e "${GREEN}==============================================================================${NC}"
echo ""
echo -e "${YELLOW}Configuration Summary:${NC}"
echo "  Project ID:              ${PROJECT_ID}"
echo "  Region:                  ${REGION}"
echo "  Bucket:                  ${BUCKET_NAME}"
echo "  AI Provider:             ${AI_PROVIDER}"
echo "  Generation Provider:     ${GENERATION_PROVIDER}"
echo ""
echo -e "${YELLOW}Function URLs:${NC}"
echo "  Drip Ripper:             ${DRIP_RIPPER_URL}"
echo "  Batch Coordinator:       ${BATCH_COORDINATOR_URL}"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "  1. Save these URLs - you'll need them for Apps Script configuration"
echo "  2. Test the functions with the test script: ./test-functions.sh"
echo "  3. Set up Google Apps Script using the setup guide"
echo ""

# Save configuration to file
cat > function-urls.txt << EOF
# Cloud Function URLs
# Generated: $(date)

DRIP_RIPPER_URL=${DRIP_RIPPER_URL}
BATCH_COORDINATOR_URL=${BATCH_COORDINATOR_URL}

# Configuration
PROJECT_ID=${PROJECT_ID}
REGION=${REGION}
BUCKET_NAME=${BUCKET_NAME}
AI_PROVIDER=${AI_PROVIDER}
GENERATION_PROVIDER=${GENERATION_PROVIDER}
EOF

echo -e "${GREEN}Configuration saved to: function-urls.txt${NC}"
echo ""
