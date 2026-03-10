# 🍌 Automated E-Book Pipeline: Full Implementation Guide

## Executive Summary

This document provides a complete implementation for an automated e-book creation pipeline that:
1. Monitors Google Drive for image uploads
2. Processes images through a vision AI "Drip Ripper" to extract prompts
3. Sends prompts to a Banana Batch Generator for AI image generation
4. Compiles successful generations into a manuscript
5. Creates a professional e-book via Gamma API
6. Returns the finished e-book to Google Drive

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           AUTOMATED E-BOOK PIPELINE                              │
└─────────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   GOOGLE     │     │    GCP       │     │   BANANA     │     │   GOOGLE     │
│   DRIVE      │────▶│   BACKEND    │────▶│   BATCH      │────▶│   DRIVE      │
│   (Upload)   │     │   PROCESS    │     │   GENERATOR  │     │   (Process)  │
└──────────────┘     └──────────────┘     └──────────────┘     └──────────────┘
       │                    │                    │                    │
       │                    │                    │                    │
       ▼                    ▼                    ▼                    ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Time-Based  │     │ Vision AI    │     │  Ref Images  │     │ Prompt+Image │
│  Folder Sort │     │ Drip Ripper  │     │  + Prompts   │     │   Folders    │
└──────────────┘     └──────────────┘     └──────────────┘     └──────────────┘
                                                                      │
                                                                      ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│                              MANUSCRIPT COMPILATION                               │
└──────────────────────────────────────────────────────────────────────────────────┘
                                          │
                                          ▼
                                  ┌──────────────┐
                                  │   GAMMA      │
                                  │   API        │
                                  │   (E-Book)   │
                                  └──────────────┘
                                          │
                                          ▼
                                  ┌──────────────┐
                                  │   GOOGLE     │
                                  │   DRIVE      │
                                  │   (Output)   │
                                  └──────────────┘
```

---

## Component Details

### 1. Google Apps Script (Main Orchestrator)

The Google Apps Script serves as the central orchestrator, handling:
- File upload detection via Drive API triggers
- Folder organization by timestamp
- Communication with GCP backend
- Manuscript compilation
- Gamma API integration
- Final e-book storage

### 2. GCP Backend Services

- **Cloud Storage Bucket**: Receives images from Google Drive
- **Cloud Function (Drip Ripper)**: Vision AI processing to extract prompts
- **Cloud Function (Batch Coordinator)**: Manages batch generation workflow
- **Pub/Sub**: Event-driven communication between services

### 3. Banana Suite Integration

Leverages your existing banana-builder tools:
- **Drip Extractor**: Multi-provider AI vision analysis (Claude, Gemini, OpenAI)
- **Batch Generator**: Reference image + prompt based generation

### 4. Gamma API Integration

- **Endpoint**: `https://public-api.gamma.app/v1.0/generations`
- **Format**: Document (landscape e-book)
- **Export**: PDF
- **Features**: Custom images via URL, text preservation mode

---

## Gamma API Configuration (Key Discovery)

Based on research, here's the optimal Gamma API configuration for e-books:

```javascript
{
  "inputText": "YOUR_MANUSCRIPT_CONTENT_HERE",
  "textMode": "preserve",  // Keep exact text, don't regenerate
  "format": "document",    // Document format for e-books
  "numCards": 20,          // Adjust based on content
  "cardSplit": "inputTextBreaks",  // Use \n---\n for page breaks
  "additionalInstructions": "Create a visually stunning e-book with the provided images",
  "exportAs": "pdf",
  "textOptions": {
    "amount": "detailed",
    "language": "en"
  },
  "imageOptions": {
    "source": "noImages"  // We're providing our own images via URLs
  },
  "cardOptions": {
    "dimensions": "16x9"  // Landscape format
  }
}
```

**Critical Note**: Images must be provided as URLs within the `inputText` using markdown format:
```
![Image Title](https://your-image-url.com/image.png)
```

---

## Implementation Files

The implementation consists of:

1. **Main Google Apps Script** (`Code.gs`)
2. **GCP Cloud Function - Drip Ripper** (`drip-ripper/index.js`)
3. **GCP Cloud Function - Batch Coordinator** (`batch-coordinator/index.js`)
4. **Configuration** (`config.gs`)
5. **Utilities** (`utils.gs`)

---

## Folder Structure (Google Drive)

```
📁 E-Book Pipeline/
├── 📁 Uploads/                    # Raw image uploads land here
├── 📁 Processing/
│   ├── 📁 Batches/               # Active batches
│   │   └── 📁 batch_2026-01-23_143022/
│   │       ├── 📁 prompt_001/    # Individual prompt folders
│   │       │   ├── prompt.txt    # The extracted prompt
│   │       │   ├── reference_1.jpg
│   │       │   ├── reference_2.jpg
│   │       │   ├── reference_3.jpg
│   │       │   └── generated.jpg # Generated image
│   │       └── 📁 prompt_002/
│   └── 📁 Completed/             # Finished batches
├── 📁 Manuscripts/               # Compiled manuscripts
└── 📁 E-Books/                   # Final PDF e-books
```

---

## Detailed Flow

### Phase 1: Upload Detection & Sorting

1. User uploads images to `Uploads/` folder
2. Apps Script trigger detects new files
3. Files are moved to time-stamped batch folder
4. Metadata is logged to tracking sheet

### Phase 2: Backend Processing

1. Images are uploaded to GCP Cloud Storage
2. Drip Ripper Cloud Function is triggered
3. Vision AI analyzes images and extracts prompts
4. Prompts are stored with image references

### Phase 3: Batch Generation

1. Batch Coordinator receives prompts + reference images
2. Calls Banana Batch Generator for each prompt
3. Generated images are saved with their prompts
4. Status is updated in tracking sheet

### Phase 4: Manuscript Compilation

1. When batch is complete, Apps Script is notified
2. Script iterates through prompt folders
3. Compiles images and prompts into structured markdown
4. Manuscript is saved to `Manuscripts/` folder

### Phase 5: Gamma E-Book Generation

1. Manuscript is formatted for Gamma API
2. Images are made publicly accessible (signed URLs)
3. Gamma API generates the e-book
4. PDF is downloaded and saved to `E-Books/`

### Phase 6: Completion

1. Original batch folder is moved to `Completed/`
2. Tracking sheet is updated
3. Optional: Email notification sent
