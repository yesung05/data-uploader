const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const uploadsDir = path.join(__dirname, 'uploads');
const imageExtensions = new Set([
  '.jpg', '.jpeg', '.jpe', '.jfif', '.png', '.gif', '.webp', '.avif',
  '.bmp', '.svg', '.ico', '.tif', '.tiff', '.heic', '.heif',
]);

fs.mkdirSync(uploadsDir, { recursive: true });

function sanitizeName(raw) {
  return String(raw || 'unknown')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'unknown';
}

function isImageFile(fileName) {
  return imageExtensions.has(path.extname(fileName).toLowerCase());
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const personName = sanitizeName(req.body.person || 'unknown');
    const personDir = path.join(uploadsDir, personName);
    fs.mkdirSync(personDir, { recursive: true });
    cb(null, personDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const baseName = (file.originalname.replace(/\.[^/.]+$/, '') || 'image')
      .replace(/[^a-zA-Z0-9_-]/g, '_');
    cb(null, `${Date.now()}_${baseName}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    // Cloudflare's request limit is 100 MB. Keep a margin for multipart data.
    fileSize: 95 * 1024 * 1024,
    files: 200,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || isImageFile(file.originalname)) {
      cb(null, true);
      return;
    }
    cb(new Error('Only image files are allowed.'));
  },
});

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

app.get('/api/folders', (req, res) => {
  const people = fs
    .readdirSync(uploadsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const folderPath = path.join(uploadsDir, entry.name);
      const files = fs
        .readdirSync(folderPath)
        .filter((fileName) => fs.statSync(path.join(folderPath, fileName)).isFile() && isImageFile(fileName));

      const previewFile = files.find(isImageFile);
      const preview = previewFile
        ? `/uploads/${encodeURIComponent(entry.name)}/${encodeURIComponent(previewFile)}`
        : null;

      return {
        name: entry.name,
        count: files.length,
        preview,
      };
    })
    .sort((a, b) => b.count - a.count);

  res.json(people);
});

app.get('/api/folders/:name', (req, res) => {
  const folderName = sanitizeName(req.params.name);
  const folderPath = path.join(uploadsDir, folderName);

  if (!fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory()) {
    return res.status(404).json({ success: false, message: 'Folder not found.' });
  }

  const files = fs
    .readdirSync(folderPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && isImageFile(entry.name))
    .map((entry) => {
      const filePath = path.join(folderPath, entry.name);
      return {
        name: entry.name,
        url: `/uploads/${encodeURIComponent(folderName)}/${encodeURIComponent(entry.name)}`,
        isImage: isImageFile(entry.name),
        size: fs.statSync(filePath).size,
        uploadedAt: fs.statSync(filePath).mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

  res.json({ name: folderName, count: files.length, files });
});

app.post('/api/upload', (req, res) => {
  upload.array('images', 200)(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      let message = 'Upload failed.';

      if (err.code === 'LIMIT_FILE_SIZE') {
        message = 'Each file must be 95MB or smaller.';
      }

      if (err.code === 'LIMIT_FILE_COUNT') {
        message = 'Too many files. Maximum 200 files per upload.';
      }

      return res.status(400).json({ success: false, message });
    }

    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    const person = sanitizeName(req.body.person || 'unknown');

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one image.',
      });
    }

    const uploaded = req.files.map((file) => ({
      originalName: file.originalname,
      savedName: file.filename,
      url: `/uploads/${encodeURIComponent(person)}/${encodeURIComponent(file.filename)}`,
    }));

    res.json({
      success: true,
      person,
      count: uploaded.length,
      files: uploaded,
    });
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ success: false, message: 'Server error.' });
});

app.listen(PORT, () => {
  console.log(`Data uploader running at http://localhost:${PORT}`);
});
