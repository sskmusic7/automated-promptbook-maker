#!/bin/bash

# =============================================================================
# GCP Infrastructure Setup Script
# =============================================================================
# This script sets up all required GCP infrastructure for the e-book pipeline
# Run this script after setting your GCP project ID
# =============================================================================

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}E-Book Pipeline - GCP Infrastructure Setup${NC}"
echo -e "${GREEN}==============================================================================${NC}"

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}Error: gcloud CLI is not installed${NC}"
    echo "Please install it from: https://cloud.google.com/sdk/docs/install"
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
BUCKET_NAME="${PROJECT_ID}-ebook-pipeline"
SERVICE_ACCOUNT_NAME="ebook-pipeline-sa"
SERVICE_ACCOUNT_EMAIL="${SERVICE_ACCOUNT_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
REGION="us-central1"
KEY_FILE="service-account-key.json"

echo -e "${GREEN}Step 1: Enabling required APIs...${NC}"
gcloud services enable \
  cloudfunctions.googleapis.com \
  storage.googleapis.com \
  cloudbuild.googleapis.com \
  run.googleapis.com \
  cloudscheduler.googleapis.com \
  cloudtasks.googleapis.com \
  firestore.googleapis.com \
  logging.googleapis.com \
  monitoring.googleapis.com

echo -e "${GREEN}✓ APIs enabled${NC}"
echo ""

echo -e "${GREEN}Step 2: Creating Cloud Storage bucket...${NC}"
if gsutil ls -b gs://${BUCKET_NAME} &>/dev/null; then
    echo -e "${YELLOW}Bucket already exists: gs://${BUCKET_NAME}${NC}"
else
    gsutil mb -l ${REGION} gs://${BUCKET_NAME}
    echo -e "${GREEN}✓ Bucket created: gs://${BUCKET_NAME}${NC}"
fi

echo -e "${GREEN}Step 3: Configuring CORS for bucket...${NC}"
cat > cors.json << EOF
[
  {
    "origin": ["*"],
    "method": ["GET", "HEAD"],
    "responseHeader": ["Content-Type"],
    "maxAgeSeconds": 3600
  }
]
EOF

gsutil cors set cors.json gs://${BUCKET_NAME}
rm cors.json
echo -e "${GREEN}✓ CORS configured${NC}"

echo -e "${GREEN}Step 4: Making bucket publicly readable...${NC}"
gsutil iam ch allUsers:objectViewer gs://${BUCKET_NAME}
echo -e "${GREEN}✓ Bucket is now publicly readable${NC}"

echo -e "${GREEN}Step 5: Setting up lifecycle policy for cost optimization...${NC}"
cat > lifecycle.json << EOF
{
  "lifecycle": {
    "rule": [
      {
        "action": {"type": "Delete"},
        "condition": {
          "age": 90,
          "matchesPrefix": ["generated/"]
        }
      },
      {
        "action": {"type": "SetStorageClass", "storageClass": "NEARLINE"},
        "condition": {
          "age": 30,
          "matchesPrefix": ["batch_"]
        }
      }
    ]
  }
}
EOF

gsutil lifecycle set lifecycle.json gs://${BUCKET_NAME}
rm lifecycle.json
echo -e "${GREEN}✓ Lifecycle policy configured${NC}"

echo -e "${GREEN}Step 6: Creating service account...${NC}"
if gcloud iam service-accounts describe ${SERVICE_ACCOUNT_EMAIL} &>/dev/null; then
    echo -e "${YELLOW}Service account already exists: ${SERVICE_ACCOUNT_EMAIL}${NC}"
else
    gcloud iam service-accounts create ${SERVICE_ACCOUNT_NAME} \
      --display-name="E-Book Pipeline Service Account" \
      --description="Service account for automated e-book pipeline"
    echo -e "${GREEN}✓ Service account created${NC}"
fi

echo -e "${GREEN}Step 7: Granting IAM permissions...${NC}"
gcloud projects add-iam-policy-binding ${PROJECT_ID} \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/storage.admin" \
  --condition=None

gcloud projects add-iam-policy-binding ${PROJECT_ID} \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/cloudfunctions.invoker" \
  --condition=None

gcloud projects add-iam-policy-binding ${PROJECT_ID} \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/logging.logWriter" \
  --condition=None

echo -e "${GREEN}✓ IAM permissions granted${NC}"

echo -e "${GREEN}Step 8: Creating service account key...${NC}"
if [ -f "${KEY_FILE}" ]; then
    echo -e "${YELLOW}Key file already exists: ${KEY_FILE}${NC}"
    read -p "Overwrite? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        gcloud iam service-accounts keys create ${KEY_FILE} \
          --iam-account=${SERVICE_ACCOUNT_EMAIL}
        echo -e "${GREEN}✓ Service account key created: ${KEY_FILE}${NC}"
    fi
else
    gcloud iam service-accounts keys create ${KEY_FILE} \
      --iam-account=${SERVICE_ACCOUNT_EMAIL}
    echo -e "${GREEN}✓ Service account key created: ${KEY_FILE}${NC}"
fi

echo ""
echo -e "${GREEN}==============================================================================${NC}"
echo -e "${GREEN}GCP Infrastructure Setup Complete!${NC}"
echo -e "${GREEN}==============================================================================${NC}"
echo ""
echo -e "${YELLOW}Configuration Summary:${NC}"
echo "  Project ID:          ${PROJECT_ID}"
echo "  Bucket Name:         ${BUCKET_NAME}"
echo "  Service Account:     ${SERVICE_ACCOUNT_EMAIL}"
echo "  Region:              ${REGION}"
echo "  Key File:            ${KEY_FILE}"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "  1. Save the configuration values above"
echo "  2. Keep ${KEY_FILE} secure (do NOT commit to git)"
echo "  3. Deploy Cloud Functions using deploy-functions.sh"
echo ""
echo -e "${RED}IMPORTANT: Add ${KEY_FILE} to .gitignore${NC}"
echo ""
