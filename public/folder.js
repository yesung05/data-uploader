const params = new URLSearchParams(window.location.search);
const folderName = params.get('name');
const title = document.getElementById('folderTitle');
const summary = document.getElementById('folderSummary');
const gallery = document.getElementById('imageGallery');
const dialog = document.getElementById('imageDialog');
const dialogImage = document.getElementById('dialogImage');
const dialogCaption = document.getElementById('dialogCaption');

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  }[character]));
}

function showImage(url, name) {
  dialogImage.src = url;
  dialogImage.alt = name;
  dialogCaption.textContent = name;
  dialog.showModal();
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function loadFolder() {
  if (!folderName) {
    title.textContent = '\uD3F4\uB354\uAC00 \uC120\uD0DD\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4';
    summary.textContent = '\uBA54\uC778 \uD654\uBA74\uC5D0\uC11C \uC5F4\uC5B4\uBCFC \uD3F4\uB354\uB97C \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.';
    return;
  }
  try {
    const response = await fetch(`/api/folders/${encodeURIComponent(folderName)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    document.title = `${data.name} \u00B7 AI \uD559\uC2B5 \uC0AC\uC9C4 \uC5C5\uB85C\uB4DC`;
    title.textContent = data.name;
    summary.textContent = `\uD30C\uC77C ${data.count}\uAC1C \u00B7 \uC774\uBBF8\uC9C0\uB294 \uD074\uB9AD\uD558\uBA74 \uD06C\uAC8C \uBCFC \uC218 \uC788\uC2B5\uB2C8\uB2E4.`;
    gallery.innerHTML = data.files.length
      ? data.files.map((file) => file.isImage
        ? `<button class="image-card" type="button" data-url="${file.url}" data-name="${escapeHtml(file.name)}"><img src="${file.url}" alt="${escapeHtml(file.name)}" loading="lazy" /><span>${escapeHtml(file.name)}<small>${formatFileSize(file.size)}</small></span></button>`
        : `<a class="file-card" href="${file.url}" download><strong>FILE</strong><span>${escapeHtml(file.name)}<small>${formatFileSize(file.size)} \u00B7 \uB2E4\uC6B4\uB85C\uB4DC</small></span></a>`).join('')
      : '<div class="empty-state">\uC774 \uD3F4\uB354\uC5D0 \uC5C5\uB85C\uB4DC\uB41C \uD30C\uC77C\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.</div>';
    gallery.querySelectorAll('.image-card').forEach((card) => {
      card.addEventListener('click', () => showImage(card.dataset.url, card.dataset.name));
    });
  } catch (error) {
    title.textContent = '\uD3F4\uB354\uB97C \uBD88\uB7EC\uC62C \uC218 \uC5C6\uC2B5\uB2C8\uB2E4';
    summary.textContent = error.message || '\uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.';
    gallery.innerHTML = '';
  }
}

document.getElementById('folderRefreshButton').addEventListener('click', loadFolder);
document.getElementById('closeDialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
loadFolder();
