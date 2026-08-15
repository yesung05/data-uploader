const uploadForm = document.getElementById('uploadForm');
const uploadStatus = document.getElementById('uploadStatus');
const folderList = document.getElementById('folderList');
const refreshButton = document.getElementById('refreshButton');

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  }[character]));
}

function setStatus(message, type = '') {
  uploadStatus.textContent = message;
  uploadStatus.className = `status-box ${type}`.trim();
}

async function loadFolders() {
  try {
    const response = await fetch('/api/folders');
    const folders = await response.json();

    if (!folders.length) {
      folderList.innerHTML = '<div class="empty-state">업로드된 폴더가 아직 없습니다.</div>';
      return;
    }

    folderList.innerHTML = folders
      .map((folder) => {
        const preview = folder.preview
          ? `<img src="${folder.preview}" alt="${escapeHtml(folder.name)} 미리보기" />`
          : '<div style="height:170px; display:flex; align-items:center; justify-content:center; color:#6b7280; background:#e5e7eb;">No preview</div>';

        return `
          <article class="folder-card">
            ${preview}
            <div class="folder-content">
              <div class="folder-name">${escapeHtml(folder.name)}</div>
              <div class="folder-meta">파일 ${folder.count}개</div>
              <a class="folder-link" href="/folder.html?name=${encodeURIComponent(folder.name)}">폴더 열기</a>
            </div>
          </article>
        `;
      })
      .join('');
  } catch (error) {
    console.error(error);
    folderList.innerHTML = '<div class="empty-state">폴더 목록을 불러오지 못했습니다.</div>';
  }
}

uploadForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const person = document.getElementById('personName').value.trim();
  const fileInput = document.getElementById('imageInput');
  const files = fileInput.files;

  if (!person) {
    setStatus('사람 이름 또는 ID를 입력해 주세요.', 'error');
    return;
  }

  if (!files || files.length === 0) {
    setStatus('업로드할 사진을 선택해 주세요.', 'error');
    return;
  }

  const formData = new FormData();
  formData.append('person', person);

  for (const file of files) {
    formData.append('images', file);
  }

  try {
    setStatus('업로드 중입니다...', '');

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      setStatus(result.message || '업로드에 실패했습니다.', 'error');
      return;
    }

    setStatus(`${result.person}님 데이터 파일 ${result.count}개가 업로드되었습니다.`, 'success');
    uploadForm.reset();
    await loadFolders();
  } catch (error) {
    console.error(error);
    setStatus('업로드 중 오류가 발생했습니다.', 'error');
  }
});

refreshButton.addEventListener('click', loadFolders);
loadFolders();
