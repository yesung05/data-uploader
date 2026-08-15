const uploadForm = document.getElementById('uploadForm');
const uploadStatus = document.getElementById('uploadStatus');
const folderList = document.getElementById('folderList');
const refreshButton = document.getElementById('refreshButton');
const MAX_EDGE_LENGTH = 700;
const MAX_REQUEST_BYTES = 95 * 1024 * 1024;

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  }[character]));
}

function setStatus(message, type = '') {
  uploadStatus.textContent = message;
  uploadStatus.className = `status-box ${type}`.trim();
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image decode failed.')); };
    image.src = url;
  });
}

function canvasToWebp(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Image compression failed.')), 'image/webp', 0.82);
  });
}

async function compressImage(file) {
  const image = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE_LENGTH / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(image, 0, 0, width, height);
  const blob = await canvasToWebp(canvas);
  const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
  return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: file.lastModified });
}

async function loadFolders() {
  try {
    const response = await fetch('/api/folders');
    const folders = await response.json();
    if (!folders.length) {
      folderList.innerHTML = '<div class="empty-state">\uC5C5\uB85C\uB4DC\uB41C \uD3F4\uB354\uAC00 \uC544\uC9C1 \uC5C6\uC2B5\uB2C8\uB2E4.</div>';
      return;
    }
    folderList.innerHTML = folders.map((folder) => {
      const preview = folder.preview
        ? `<img src="${folder.preview}" alt="${escapeHtml(folder.name)} preview" />`
        : '<div style="height:170px; display:flex; align-items:center; justify-content:center; color:#6b7280; background:#e5e7eb;">No preview</div>';
      return `<article class="folder-card">${preview}<div class="folder-content"><div class="folder-name">${escapeHtml(folder.name)}</div><div class="folder-meta">\uC0AC\uC9C4 ${folder.count}\uC7A5</div><a class="folder-link" href="/folder.html?name=${encodeURIComponent(folder.name)}">\uD3F4\uB354 \uC5F4\uAE30</a></div></article>`;
    }).join('');
  } catch (error) {
    console.error(error);
    folderList.innerHTML = '<div class="empty-state">\uD3F4\uB354 \uBAA9\uB85D\uC744 \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.</div>';
  }
}

uploadForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const person = document.getElementById('personName').value.trim();
  const files = [...document.getElementById('imageInput').files];
  if (!person) return setStatus('\uC778\uBB3C \uC774\uB984 \uB610\uB294 ID\uB97C \uC785\uB825\uD574 \uC8FC\uC138\uC694.', 'error');
  if (!files.length) return setStatus('\uC5C5\uB85C\uB4DC\uD560 \uC774\uBBF8\uC9C0\uB97C \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.', 'error');
  if (files.some((file) => !file.type.startsWith('image/'))) return setStatus('\uC774\uBBF8\uC9C0 \uD30C\uC77C\uB9CC \uC5C5\uB85C\uB4DC\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.', 'error');

  try {
    const compressedFiles = [];
    for (let index = 0; index < files.length; index += 1) {
      setStatus(`\uC774\uBBF8\uC9C0 \uC555\uCD95 \uC911... (${index + 1}/${files.length})`);
      compressedFiles.push(await compressImage(files[index]));
    }
    const totalSize = compressedFiles.reduce((total, file) => total + file.size, 0);
    if (totalSize > MAX_REQUEST_BYTES) {
      setStatus('\uC555\uCD95 \uD6C4 \uD30C\uC77C \uCD1D\uB7C9\uC774 95MB\uB97C \uCD08\uACFC\uD569\uB2C8\uB2E4. \uD30C\uC77C\uC744 \uB098\uB204\uC5B4 \uC5C5\uB85C\uB4DC\uD574 \uC8FC\uC138\uC694.', 'error');
      return;
    }
    const formData = new FormData();
    formData.append('person', person);
    compressedFiles.forEach((file) => formData.append('images', file));
    setStatus('\uC555\uCD95\uB41C \uC774\uBBF8\uC9C0\uB97C \uC5C5\uB85C\uB4DC \uC911\uC785\uB2C8\uB2E4...');
    const response = await fetch('/api/upload', { method: 'POST', body: formData });
    const result = await response.json();
    if (!response.ok || !result.success) return setStatus(result.message || '\uC5C5\uB85C\uB4DC\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.', 'error');
    setStatus(`${result.person}\uB2D8 \uB370\uC774\uD130 ${result.count}\uC7A5\uC774 \uC5C5\uB85C\uB4DC\uB418\uC5C8\uC2B5\uB2C8\uB2E4.`, 'success');
    uploadForm.reset();
    await loadFolders();
  } catch (error) {
    console.error(error);
    setStatus('\uC774\uBBF8\uC9C0 \uC555\uCD95 \uB610\uB294 \uC5C5\uB85C\uB4DC \uC911 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4. \uB2E4\uB978 \uC774\uBBF8\uC9C0\uB85C \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.', 'error');
  }
});

refreshButton.addEventListener('click', loadFolders);
loadFolders();
