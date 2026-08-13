const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const uploadsDir = path.join(__dirname, 'uploads');

fs.mkdirSync(uploadsDir, { recursive: true });

function sanitizeName(raw) {
  return String(raw || 'unknown')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'unknown';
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
    fileSize: 18 * 1024 * 1024,
    files: 200,
  },
  fileFilter: (req, file, cb) => {
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname || '').toLowerCase();

    if (allowedExts.includes(ext)) {
      cb(null, true);
      return;
    }

    cb(new Error('Only JPG, JPEG, PNG, and WEBP files are allowed.'));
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
        .filter((fileName) => /\.(jpe?g|png|webp)$/i.test(fileName));

      const preview = files[0]
        ? `/uploads/${encodeURIComponent(entry.name)}/${encodeURIComponent(files[0])}`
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

app.post('/api/upload', (req, res) => {
  upload.array('images', 200)(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      let message = 'Upload failed.';

      if (err.code === 'LIMIT_FILE_SIZE') {
        message = 'Each file must be 18MB or smaller.';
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
