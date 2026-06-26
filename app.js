// ===== データ管理 =====
const DB_KEY = 'kantanPhone_contacts';
const PHOTOS_KEY = 'kantanPhone_photos';

function loadContacts() {
  try { return JSON.parse(localStorage.getItem(DB_KEY)) || []; }
  catch { return []; }
}

function saveContacts(contacts) {
  localStorage.setItem(DB_KEY, JSON.stringify(contacts));
}

function loadPhotos() {
  try { return JSON.parse(localStorage.getItem(PHOTOS_KEY)) || []; }
  catch { return []; }
}

function savePhotos(photos) {
  localStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
}

// ===== 画面切替 =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ===== ホーム画面 =====
function renderHome() {
  const contacts = loadContacts();
  const area = document.getElementById('contactsArea');
  const noContacts = document.getElementById('noContacts');

  area.innerHTML = '';

  if (contacts.length === 0) {
    area.style.display = 'none';
    noContacts.style.display = 'flex';
  } else {
    area.style.display = 'flex';
    noContacts.style.display = 'none';
    contacts.forEach(c => {
      const card = document.createElement('div');
      card.className = 'contact-card';
      card.innerHTML = `
        <div class="contact-photo">
          ${c.photo
            ? `<img src="${c.photo}" alt="${c.name}">`
            : '👤'}
        </div>
        <div class="contact-name">${c.name}</div>
      `;
      card.addEventListener('click', () => {
        if (confirm(`${c.name} に でんわを かけますか？`)) {
          window.location.href = `tel:${c.phone}`;
        }
      });
      area.appendChild(card);
    });
  }
}

// ===== LINEを開く =====
function openLine() {
  const a = document.createElement('a');
  a.href = 'line://';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  // ページにフォーカスが残っていたらLINEが開けなかった可能性
  setTimeout(() => {
    if (document.hasFocus()) {
      showToast('LINEが みつかりません。\nインストールを かくにんしてください。');
    }
  }, 2000);
}

// ===== 写真画面 =====
function renderPhotos() {
  const photos = loadPhotos();
  const grid = document.getElementById('photoGrid');
  const noPhotos = document.getElementById('noPhotos');

  grid.innerHTML = '';

  if (photos.length === 0) {
    grid.style.display = 'none';
    noPhotos.style.display = 'flex';
  } else {
    grid.style.display = 'grid';
    noPhotos.style.display = 'none';
    photos.forEach((src, i) => {
      const item = document.createElement('div');
      item.className = 'photo-item';
      item.innerHTML = `<img src="${src}" loading="lazy">`;
      item.addEventListener('click', () => openPhotoViewer(src));
      grid.appendChild(item);
    });
  }
}

function openPhotoViewer(src) {
  const viewer = document.getElementById('photoViewer');
  document.getElementById('photoViewerImg').src = src;
  viewer.classList.add('show');
}

function closePhotoViewer() {
  document.getElementById('photoViewer').classList.remove('show');
}

// カメラで撮影
function takePhoto() {
  const input = document.getElementById('cameraInput');
  input.value = '';
  input.click();
}

// 画像をリサイズ・圧縮してからBase64で返す
function compressImage(dataUrl, callback) {
  const img = new Image();
  img.onload = () => {
    const maxWidth = 800;
    let w = img.width;
    let h = img.height;
    if (w > maxWidth) {
      h = Math.round(h * maxWidth / w);
      w = maxWidth;
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    callback(canvas.toDataURL('image/jpeg', 0.7));
  };
  img.src = dataUrl;
}

document.getElementById('cameraInput').addEventListener('change', function() {
  const file = this.files[0];
  if (!file) return;
  this.value = '';

  const reader = new FileReader();
  reader.onload = (e) => {
    compressImage(e.target.result, (compressed) => {
      const photos = loadPhotos();
      photos.unshift(compressed);
      // 最大50枚まで保存
      if (photos.length > 50) photos.splice(50);
      try {
        savePhotos(photos);
        renderPhotos();
        showToast('しゃしんを ほぞん しました');
      } catch (err) {
        showToast('ほぞんに しっぱい しました。\nしゃしんを けして ようりょうを あけてください。');
      }
    });
  };
  reader.readAsDataURL(file);
});

// ===== 設定画面 =====
function renderSettings() {
  const contacts = loadContacts();
  const list = document.getElementById('contactSettingList');
  const addBtn = document.getElementById('btnAddContact');
  const maxNote = document.getElementById('maxNote');

  list.innerHTML = '';

  contacts.forEach((c, i) => {
    const item = document.createElement('div');
    item.className = 'contact-setting-item';
    item.innerHTML = `
      <div class="setting-photo">
        ${c.photo ? `<img src="${c.photo}" alt="${c.name}">` : '👤'}
      </div>
      <div class="setting-info">
        <div class="setting-name">${c.name}</div>
        <div class="setting-phone">${formatPhone(c.phone)}</div>
      </div>
      <div class="setting-actions">
        <button class="btn-edit" onclick="editContact(${i})">へんしゅう</button>
        <button class="btn-delete" onclick="deleteContact(${i})">け す</button>
      </div>
    `;
    list.appendChild(item);
  });

  const isFull = contacts.length >= 3;
  addBtn.disabled = isFull;
  maxNote.classList.toggle('show', isFull);
}

function editContact(index) {
  const contacts = loadContacts();
  const c = contacts[index];
  openAddContactScreen(index, c.name, c.phone, c.photo);
}

function deleteContact(index) {
  const contacts = loadContacts();
  const name = contacts[index].name;
  if (confirm(`「${name}」を けしますか？`)) {
    contacts.splice(index, 1);
    saveContacts(contacts);
    renderSettings();
    renderHome();
    showToast(`${name} を けしました`);
  }
}

// ===== 連絡先追加・編集 =====
let editingIndex = -1;
let tempPhotoData = null;

function openAddContactScreen(index = -1, name = '', phone = '', photo = null) {
  editingIndex = index;
  tempPhotoData = photo;

  document.getElementById('formName').value = name;
  document.getElementById('formPhone').value = phone;
  updateFormPhoto(photo);
  showScreen('screen-add-contact');
}

function updateFormPhoto(src) {
  const picker = document.getElementById('photoPicker');
  picker.innerHTML = src
    ? `<img src="${src}" alt="写真">`
    : '👤';
}

document.getElementById('photoPicker').addEventListener('click', () => {
  document.getElementById('contactPhotoInput').click();
});

document.getElementById('contactPhotoInput').addEventListener('change', function() {
  const file = this.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    tempPhotoData = e.target.result;
    updateFormPhoto(tempPhotoData);
  };
  reader.readAsDataURL(file);
  this.value = '';
});

function saveContact() {
  const name = document.getElementById('formName').value.trim();
  const phone = document.getElementById('formPhone').value.trim();

  if (!name) { showToast('なまえを いれてください'); return; }
  if (!phone) { showToast('でんわばんごうを いれてください'); return; }

  const contacts = loadContacts();
  const contact = { name, phone, photo: tempPhotoData };

  if (editingIndex >= 0) {
    contacts[editingIndex] = contact;
  } else {
    contacts.push(contact);
  }

  saveContacts(contacts);
  renderHome();
  renderSettings();
  showScreen('screen-settings');
  showToast('ほぞん しました');
}

// ===== 設定画面への隠しアクセス（バージョンラベルを5秒長押し） =====
let versionPressTimer = null;

document.getElementById('versionLabel').addEventListener('touchstart', () => {
  versionPressTimer = setTimeout(() => {
    showScreen('screen-settings');
    renderSettings();
  }, 5000);
}, { passive: true });

document.getElementById('versionLabel').addEventListener('touchend', () => {
  clearTimeout(versionPressTimer);
}, { passive: true });

// PCでのテスト用（マウス）
document.getElementById('versionLabel').addEventListener('mousedown', () => {
  versionPressTimer = setTimeout(() => {
    showScreen('screen-settings');
    renderSettings();
  }, 5000);
});
document.getElementById('versionLabel').addEventListener('mouseup', () => {
  clearTimeout(versionPressTimer);
});

// ===== ユーティリティ =====
function formatPhone(phone) {
  const n = phone.replace(/\D/g, '');
  if (n.length === 11) return `${n.slice(0,3)}-${n.slice(3,7)}-${n.slice(7)}`;
  if (n.length === 10) return `${n.slice(0,3)}-${n.slice(3,6)}-${n.slice(6)}`;
  return phone;
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ===== 戻るボタン制御 =====
window.addEventListener('popstate', () => {
  const active = document.querySelector('.screen.active');
  if (active && active.id !== 'screen-home') {
    showScreen('screen-home');
    history.pushState(null, '', '');
  }
});

// ===== 初期化 =====
window.addEventListener('load', () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js');
  }

  renderHome();
  showScreen('screen-home');
  history.pushState(null, '', '');
});
