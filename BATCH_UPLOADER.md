# 📤 Batch Uploader - Quick Start Guide

## ✅ Batch Uploader Deployed!

A beautiful, modern web interface for batch uploading images directly to your Google Drive Uploads folder.

---

## 🚀 Access Your Uploader

### Get Your Deployment URL

1. Go to your Apps Script project:
   https://script.google.com/d/1eXZfrJnkcNfGBr93CgA883hSEvay_4Pe_PoYI1JNPBOUAUV7rWPNUWv5/edit

2. Click **Deploy** → **Manage deployments**

3. Copy the **Web app URL** (it will look like):
   ```
   https://script.google.com/macros/s/AKfycb.../exec
   ```

4. **First time**: Click the URL and authorize access

5. **Bookmark it** for easy access!

---

## ✨ Features

### 🎨 Beautiful UI
- Modern gradient design
- Responsive layout (works on mobile too!)
- Smooth animations and transitions

### 📤 Easy Upload
- **Drag & Drop**: Just drag images onto the page
- **Click to Browse**: Traditional file picker
- **Batch Upload**: Upload multiple files at once
- **Progress Tracking**: See upload progress in real-time

### 📊 Smart Features
- **File Preview**: See all selected files before uploading
- **File Size Display**: Know how much you're uploading
- **Upload Status**: Track which files uploaded successfully
- **Auto-Processing**: Files automatically trigger the pipeline

### 🔒 Secure
- Hosted in Google Apps Script
- Uses your Google account authentication
- Files go directly to your Drive folder

---

## 📋 How to Use

### Step 1: Open the Uploader
Visit your deployment URL (see above)

### Step 2: Add Images
- **Drag & Drop**: Drag image files from your computer onto the upload area
- **Click to Browse**: Click the upload area to open file picker
- **Multiple Files**: Select multiple files at once (Ctrl/Cmd + Click)

### Step 3: Review Files
- See all selected files in the list
- Check file sizes
- Remove any files you don't want (click "Remove")

### Step 4: Upload
- Click **"Upload All Files"** button
- Watch the progress bar
- See real-time status for each file

### Step 5: Done!
- Files are uploaded to your Google Drive **Uploads** folder
- The pipeline automatically processes them (within 5 minutes)
- Check your **E-Books** folder for the finished PDF!

---

## 🎯 Supported Formats

- ✅ JPEG / JPG
- ✅ PNG
- ✅ WebP

**File Size**: No hard limit, but keep files under 10MB for best performance

---

## 📊 Statistics

The uploader shows:
- **Files Selected**: Total number of files ready to upload
- **Uploaded**: Number of successfully uploaded files
- **Total Size**: Combined size of all selected files

---

## 🔧 Troubleshooting

### "Authorization Required"
- First time accessing the URL, you need to authorize
- Click "Authorize" and grant permissions
- The app needs Drive access to upload files

### "Upload Failed"
- Check your internet connection
- Make sure files are images (JPEG, PNG, WebP)
- Try uploading one file at a time
- Check Apps Script logs for errors

### Files Not Processing
- Make sure you've run `initializePipeline()` in Apps Script
- Check that the Uploads folder exists
- Verify triggers are set up (5-minute check)

---

## 🎨 Customization

Want to customize the uploader? Edit `BatchUploader.html`:

- **Colors**: Change the gradient colors in the CSS
- **Text**: Modify the headings and labels
- **Layout**: Adjust spacing and sizing
- **Features**: Add more functionality

Then push with:
```bash
cd apps-script
clasp push
clasp deploy
```

---

## 🔗 Integration

The batch uploader is fully integrated with your pipeline:

1. **Upload** → Files go to Drive Uploads folder
2. **Detect** → Pipeline detects new files (5-min trigger)
3. **Process** → AI vision extracts prompts
4. **Generate** → New images created
5. **Compile** → Manuscript assembled
6. **Publish** → Gamma API creates PDF
7. **Deliver** → E-book appears in E-Books folder

**Total time**: 5-10 minutes from upload to PDF!

---

## 💡 Pro Tips

1. **Batch Upload**: Upload all images at once for faster processing
2. **Organize First**: Name your files clearly before uploading
3. **Check Size**: Keep individual files under 10MB
4. **Monitor**: Use the tracking sheet to monitor progress
5. **Bookmark**: Save the uploader URL for quick access

---

## 🎉 Enjoy!

Your batch uploader is ready to use! Just open the URL and start uploading images.

**Happy e-book creating!** 📚✨

---

*Created with ❤️ by Big Mitch / Playbook MPR*
