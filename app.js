import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const THEME_KEY = 'srm_board_theme_v1';

// Corporate Google Auth & Firebase configuration
const ALLOWED_DOMAIN = 'el-pixel.com';
const ADMIN_EMAILS = ['dmitriy.gusakov@el-pixel.com'];

if (window.location.hostname === 'srm-board-elpixel.web.app') {
  window.location.replace(
    `https://srm-board-elpixel.firebaseapp.com${window.location.pathname}${window.location.search}${window.location.hash}`
  );
}

const isSameOriginHosting = window.location.hostname === 'srm-board-elpixel.firebaseapp.com';

const firebaseConfig = {
  apiKey: 'AIzaSyC98MwHPH4QzOZ3YXnOhqn5t-eMe4h9F1M',
  authDomain: 'srm-board-elpixel.firebaseapp.com',
  projectId: 'srm-board-elpixel',
  storageBucket: 'srm-board-elpixel.firebasestorage.app',
  messagingSenderId: '910110312380',
  appId: '1:910110312380:web:317b3553611ca549258db9'
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  hd: ALLOWED_DOMAIN,
  prompt: 'select_account'
});

const COLUMNS = [
  { id: 'todo', title: 'Новые' },
  { id: 'in_progress', title: 'В работе' },
  { id: 'done', title: 'Выполнено' },
  { id: 'rejected', title: 'Отклонено' }
];

const PRIORITY_LABELS = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
  urgent: 'Срочный'
};

// State
let tasks = [];
let rawTasks = [];
let rawComments = [];
let unsubTasks = null;
let unsubComments = null;
let currentUser = null;
let authReady = false;
let activeSearch = '';
let activePriority = 'all';
let activeSort = 'newest';
let activeMobileCol = 'all';
let formTagsDraft = [];
let formImagesDraft = [];
let commentImageDraft = null;
let currentDetailTaskId = null;

// Auth DOM Refs
const authGate = document.getElementById('authGate');
const appShell = document.getElementById('appShell');
const googleSignInBtnWrap = document.getElementById('googleSignInBtnWrap');
const authStatusText = document.getElementById('authStatusText');
const authError = document.getElementById('authError');
const userBadge = document.getElementById('userBadge');
const userAvatar = document.getElementById('userAvatar');
const userNameEl = document.getElementById('userName');
const userRoleBadge = document.getElementById('userRoleBadge');
const logoutBtn = document.getElementById('logoutBtn');

// Board & Header DOM Refs
const boardEl = document.getElementById('board');
const searchInput = document.getElementById('searchInput');
const priorityFilter = document.getElementById('priorityFilter');
const sortFilter = document.getElementById('sortFilter');
const themeToggle = document.getElementById('themeToggle');
const newTaskBtn = document.getElementById('newTaskBtn');
const mobileTabs = document.getElementById('mobileTabs');

// Form Modal Refs
const taskFormModal = document.getElementById('taskFormModal');
const formModalTitle = document.getElementById('formModalTitle');
const taskForm = document.getElementById('taskForm');
const taskIdInput = document.getElementById('taskIdInput');
const taskTitleInput = document.getElementById('taskTitleInput');
const statusField = document.getElementById('statusField');
const taskStatusInput = document.getElementById('taskStatusInput');
const taskPriorityInput = document.getElementById('taskPriorityInput');
const taskTagsInput = document.getElementById('taskTagsInput');
const taskDescInput = document.getElementById('taskDescInput');
const statusCustomSelect = document.getElementById('statusCustomSelect');
const statusSelectTrigger = document.getElementById('statusSelectTrigger');
const statusSelectDot = document.getElementById('statusSelectDot');
const statusSelectLabel = document.getElementById('statusSelectLabel');
const statusSelectMenu = document.getElementById('statusSelectMenu');
const priorityCustomSelect = document.getElementById('priorityCustomSelect');
const prioritySelectTrigger = document.getElementById('prioritySelectTrigger');
const prioritySelectDot = document.getElementById('prioritySelectDot');
const prioritySelectLabel = document.getElementById('prioritySelectLabel');
const prioritySelectMenu = document.getElementById('prioritySelectMenu');
const tagsChipsList = document.getElementById('tagsChipsList');
const showTagInputBtn = document.getElementById('showTagInputBtn');
const tagInlineInput = document.getElementById('tagInlineInput');
const formUploadZone = document.getElementById('formUploadZone');
const formFileInput = document.getElementById('formFileInput');
const pasteClipboardBtn = document.getElementById('pasteClipboardBtn');
const browseFilesBtn = document.getElementById('browseFilesBtn');
const imageUrlInput = document.getElementById('imageUrlInput');
const addImageUrlBtn = document.getElementById('addImageUrlBtn');
const formImagesPreview = document.getElementById('formImagesPreview');

// Detail Modal Refs
const taskDetailModal = document.getElementById('taskDetailModal');
const detailStatusSelect = document.getElementById('detailStatusSelect');
const detailStatusBadge = document.getElementById('detailStatusBadge');
const detailPriorityBadge = document.getElementById('detailPriorityBadge');
const detailTitle = document.getElementById('detailTitle');
const detailMetaLine = document.getElementById('detailMetaLine');
const detailTags = document.getElementById('detailTags');
const detailDescription = document.getElementById('detailDescription');
const detailImagesCount = document.getElementById('detailImagesCount');
const detailGallery = document.getElementById('detailGallery');
const detailAddImageLabel = document.getElementById('detailAddImageLabel');
const detailAddImageInput = document.getElementById('detailAddImageInput');
const detailEditBtn = document.getElementById('detailEditBtn');
const detailDeleteBtn = document.getElementById('detailDeleteBtn');

// Comments Refs
const detailCommentsCount = document.getElementById('detailCommentsCount');
const commentsList = document.getElementById('commentsList');
const commentForm = document.getElementById('commentForm');
const commentTextInput = document.getElementById('commentTextInput');
const commentImageInput = document.getElementById('commentImageInput');
const commentDraftPreview = document.getElementById('commentDraftPreview');

// Lightbox & Toast
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxClose = document.getElementById('lightboxClose');
const toastContainer = document.getElementById('toastContainer');

// Init
initTheme();
bindEvents();
initFirebaseAuth();

// --- Firebase Auth & Firestore Realtime Sync ---
function isAllowedCorporateEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  const atIdx = normalized.lastIndexOf('@');
  return atIdx > 0 && normalized.slice(atIdx + 1) === ALLOWED_DOMAIN;
}

function isAdminUser(user = currentUser) {
  return Boolean(user?.email && ADMIN_EMAILS.includes(user.email.trim().toLowerCase()));
}

function showAuthError(msg) {
  authError.textContent = msg || '';
  authError.hidden = !msg;
}

function renderGoogleSignInButton() {
  if (window.location.protocol === 'file:') {
    showAuthError('Откройте проект через HTTP/HTTPS (например GitHub Pages или localhost), через file:// Firebase Auth не работает.');
  }

  googleSignInBtnWrap.innerHTML = '';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'google-firebase-btn';
  btn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
    </svg>
    <span>Войти через Google (@${ALLOWED_DOMAIN})</span>
  `;

  btn.addEventListener('click', async () => {
    showAuthError('');
    btn.disabled = true;
    authStatusText.textContent = 'Открытие окна Google...';
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked') {
        if (isSameOriginHosting) {
          authStatusText.textContent = 'Перенаправление на Google...';
          await signInWithRedirect(auth, googleProvider);
          return;
        }
        showAuthError('Всплывающее окно заблокировано браузером. Разрешите всплывающие окна или откройте доску через https://srm-board-elpixel.firebaseapp.com/');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showAuthError('');
      } else if (code === 'auth/unauthorized-domain') {
        showAuthError(`Домен ${window.location.hostname} не добавлен в Authorized domains в Firebase Console.`);
      } else if (code === 'auth/operation-not-allowed') {
        showAuthError('Включите вход через Google в Firebase Console (Authentication → Sign-in method → Google).');
      } else {
        showAuthError(err?.message || 'Ошибка входа через Google.');
      }
      authStatusText.textContent = 'Только для сотрудников @el-pixel.com';
    } finally {
      btn.disabled = false;
    }
  });

  googleSignInBtnWrap.appendChild(btn);
  authStatusText.textContent = authReady ? 'Только для сотрудников @el-pixel.com' : 'Проверка сессии...';
}

function stopRealtimeSync() {
  if (typeof unsubTasks === 'function') {
    unsubTasks();
    unsubTasks = null;
  }
  if (typeof unsubComments === 'function') {
    unsubComments();
    unsubComments = null;
  }
}

function rebuildTasksFromSnapshots() {
  const commentsByTask = new Map();
  const sortedComments = [...rawComments].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  for (const comment of sortedComments) {
    if (!comment?.taskId) continue;
    if (!commentsByTask.has(comment.taskId)) {
      commentsByTask.set(comment.taskId, []);
    }
    commentsByTask.get(comment.taskId).push(comment);
  }

  tasks = [...rawTasks]
    .sort((a, b) => {
      const ao = typeof a.order === 'number' ? a.order : -(a.createdAt || 0);
      const bo = typeof b.order === 'number' ? b.order : -(b.createdAt || 0);
      return ao - bo;
    })
    .map(task => ({
      ...task,
      tags: Array.isArray(task.tags) ? task.tags : [],
      images: Array.isArray(task.images) ? task.images : [],
      comments: commentsByTask.get(task.id) || []
    }));

  renderBoard();
  syncOpenDetailModal();
}

function subscribeRealtimeData() {
  stopRealtimeSync();

  unsubTasks = onSnapshot(
    collection(db, 'tasks'),
    (snapshot) => {
      rawTasks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      rebuildTasksFromSnapshots();
    },
    (err) => {
      console.error('Firestore tasks error:', err);
      showToast('Нет доступа к задачам Firestore. Проверьте правила или домен.');
    }
  );

  unsubComments = onSnapshot(
    collection(db, 'comments'),
    (snapshot) => {
      rawComments = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      rebuildTasksFromSnapshots();
    },
    (err) => {
      console.error('Firestore comments error:', err);
    }
  );
}

function initFirebaseAuth() {
  renderGoogleSignInButton();

  getRedirectResult(auth).catch((err) => {
    if (err?.code && err.code !== 'auth/null-user') {
      showAuthError(err?.message || 'Ошибка входа через Google.');
    }
  });

  onAuthStateChanged(auth, async (fbUser) => {
    authReady = true;

    if (!fbUser) {
      stopRealtimeSync();
      rawTasks = [];
      rawComments = [];
      tasks = [];
      currentUser = null;
      applyAuthState();
      return;
    }

    const cleanEmail = (fbUser.email || '').trim().toLowerCase();
    if (!isAllowedCorporateEmail(cleanEmail)) {
      stopRealtimeSync();
      rawTasks = [];
      rawComments = [];
      tasks = [];
      currentUser = null;
      try {
        await signOut(auth);
      } catch {}
      applyAuthState();
      showAuthError(`Доступ запрещён для ${cleanEmail || 'этого аккаунта'}. Используйте почту @${ALLOWED_DOMAIN}.`);
      return;
    }

    showAuthError('');
    currentUser = {
      uid: fbUser.uid,
      email: cleanEmail,
      name: (fbUser.displayName || '').trim() || cleanEmail.split('@')[0],
      picture: fbUser.photoURL || '',
      role: isAdminUser({ email: cleanEmail }) ? 'admin' : 'member',
      provider: 'firebase-google'
    };

    applyAuthState();
    subscribeRealtimeData();
  });
}

async function logoutUser() {
  stopRealtimeSync();
  rawTasks = [];
  rawComments = [];
  tasks = [];
  currentUser = null;
  try {
    await signOut(auth);
  } catch (err) {
    console.error('Sign out error:', err);
  }
  applyAuthState();
}

function applyAuthState() {
  if (!currentUser) {
    authGate.hidden = false;
    appShell.hidden = true;
    userBadge.hidden = true;
    if (taskDetailModal.classList.contains('open')) closeModal(taskDetailModal);
    if (taskFormModal.classList.contains('open')) closeModal(taskFormModal);
    renderGoogleSignInButton();
    return;
  }

  authGate.hidden = true;
  appShell.hidden = false;
  userBadge.hidden = false;

  const admin = isAdminUser(currentUser);
  userBadge.title = `${currentUser.name} (${currentUser.email})`;
  userNameEl.textContent = currentUser.name;
  userRoleBadge.textContent = admin ? 'Админ' : 'Сотрудник';
  userRoleBadge.className = `role-badge ${admin ? 'admin' : 'member'}`;

  const initials = escapeHtml(getInitials(currentUser.name));
  if (currentUser.picture) {
    userAvatar.innerHTML = `<img src="${escapeHtml(currentUser.picture)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.textContent='${initials}'" />`;
  } else {
    userAvatar.textContent = initials;
  }

  renderBoard();
}

function estimateDocBytes(obj) {
  return new Blob([JSON.stringify(obj)]).size;
}

// --- Helpers ---
function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitials(name = '') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('') || 'EP';
}

function renderAvatarHtml(name, avatarUrl, extraClass = '') {
  const initials = escapeHtml(getInitials(name));
  const cls = ['avatar-circle', extraClass].filter(Boolean).join(' ');
  if (avatarUrl) {
    return `<span class="${cls}"><img src="${escapeHtml(avatarUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.textContent='${initials}'" /></span>`;
  }
  return `<span class="${cls}">${initials}</span>`;
}

function getTaskCreatorInfo(task) {
  const raw = (task.createdBy || '').trim();
  const parsedName = raw.replace(/\s*\([^)]*@[^)]*\)\s*$/, '').trim();
  const emailMatch = raw.match(/\(([^)]*@[^)]*)\)/);
  const name = (task.createdByName || parsedName || '').trim();
  const email = (task.createdByEmail || (emailMatch ? emailMatch[1] : '') || '').trim();
  let avatar = (task.createdByAvatar || '').trim();

  if (!avatar && email && currentUser && email.toLowerCase() === currentUser.email && currentUser.picture) {
    avatar = currentUser.picture;
  }

  return {
    name,
    email,
    avatar,
    fullLabel: email && name ? `${name} (${email})` : (name || email)
  };
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function formatDateTime(ts) {
  return new Date(ts).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function showToast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 0.2s, transform 0.2s';
    setTimeout(() => el.remove(), 220);
  }, 2600);
}

function compressImageFile(file, maxDim = 960, quality = 0.72, maxBytes = 220 * 1024) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Ошибка чтения файла'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Некорректное изображение'));
      img.onload = () => {
        const renderAt = (dimLimit, q) => {
          let { width, height } = img;
          if (width > dimLimit || height > dimLimit) {
            const ratio = Math.min(dimLimit / width, dimLimit / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          let dataUrl = canvas.toDataURL('image/webp', q);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', q);
          }
          return dataUrl;
        };

        let currDim = maxDim;
        let currQuality = quality;
        let result = renderAt(currDim, currQuality);

        for (let step = 0; step < 5 && estimateDataUrlBytes(result) > maxBytes; step++) {
          if (currQuality > 0.5) {
            currQuality = Math.max(0.45, currQuality - 0.12);
          } else {
            currDim = Math.max(480, Math.round(currDim * 0.75));
          }
          result = renderAt(currDim, currQuality);
        }

        resolve(result);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// --- Rendering ---
function getFilteredTasks() {
  const q = activeSearch.trim().toLowerCase();
  const filtered = tasks.filter(t => {
    if (activePriority !== 'all' && t.priority !== activePriority) return false;
    if (!q) return true;
    const creator = getTaskCreatorInfo(t);
    return (
      t.title.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      creator.fullLabel.toLowerCase().includes(q) ||
      (t.tags || []).some(tag => tag.toLowerCase().includes(q)) ||
      (t.comments || []).some(c =>
        (c.text || '').toLowerCase().includes(q) ||
        (c.author || '').toLowerCase().includes(q) ||
        (c.authorEmail || '').toLowerCase().includes(q)
      )
    );
  });

  if (activeSort === 'newest') {
    return [...filtered].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  if (activeSort === 'oldest') {
    return [...filtered].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }
  return filtered;
}

function updateStats() {
  const total = tasks.length;
  const todo = tasks.filter(t => t.status === 'todo').length;
  const progress = tasks.filter(t => t.status === 'in_progress').length;
  const done = tasks.filter(t => t.status === 'done').length;
  const rejected = tasks.filter(t => t.status === 'rejected').length;

  document.getElementById('statTotal').textContent = total;
  document.getElementById('statTodo').textContent = todo;
  document.getElementById('statProgress').textContent = progress;
  document.getElementById('statDone').textContent = done;
  document.getElementById('statRejected').textContent = rejected;

  const activeTotal = total - rejected;
  const percent = activeTotal > 0 ? Math.round((done / activeTotal) * 100) : 0;
  document.getElementById('progressPercent').textContent = `${percent}%`;
  document.getElementById('progressFill').style.width = `${percent}%`;
}

function renderBoard() {
  updateStats();
  const visibleTasks = getFilteredTasks();
  boardEl.innerHTML = '';

  COLUMNS.forEach(col => {
    const colTasks = visibleTasks.filter(t => t.status === col.id);
    const colEl = document.createElement('section');
    colEl.className = 'column glass';
    colEl.dataset.status = col.id;
    if (activeMobileCol !== 'all' && activeMobileCol !== col.id) {
      colEl.classList.add('mobile-hidden');
    }

    colEl.innerHTML = `
      <div class="column-header">
        <div class="column-title-wrap">
          <span class="column-indicator"></span>
          <h2 class="column-title">${col.title}</h2>
          <span class="column-count">${colTasks.length}</span>
        </div>
      </div>
      <div class="column-list" data-list-status="${col.id}"></div>
    `;

    const listEl = colEl.querySelector('.column-list');
    if (colTasks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-column';
      empty.textContent = isAdminUser()
        ? 'Перетащите задачу сюда или создайте новую'
        : 'В этой колонке пока нет задач';
      listEl.appendChild(empty);
    } else {
      colTasks.forEach(task => listEl.appendChild(createCardElement(task)));
    }

    boardEl.appendChild(colEl);
  });
}

function createCardElement(task) {
  const admin = isAdminUser();
  const card = document.createElement('article');
  card.className = admin ? 'task-card' : 'task-card readonly-card';
  card.dataset.taskId = task.id;

  const images = task.images || [];
  const commentsCount = (task.comments || []).length;
  const coverHtml = images.length > 0
    ? `
      <div class="card-cover">
        <img src="${escapeHtml(images[0])}" alt="" loading="lazy" />
        ${images.length > 1 ? `<span class="card-cover-badge">+${images.length - 1}</span>` : ''}
      </div>
    `
    : '';

  const tagsHtml = (task.tags && task.tags.length)
    ? `<div class="tag-list">${task.tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</div>`
    : '';

  const descHtml = task.description
    ? `<p class="card-desc">${escapeHtml(task.description)}</p>`
    : '';

  const creator = getTaskCreatorInfo(task);
  const authorHtml = creator.name
    ? `
      <div class="card-author" title="${escapeHtml(creator.fullLabel)}">
        ${renderAvatarHtml(creator.name, creator.avatar, 'card-author-avatar')}
        <span class="card-author-name">${escapeHtml(creator.name)}</span>
      </div>
    `
    : '';

  const nextStatusMap = {
    todo: { id: 'in_progress', label: 'В работу →' },
    in_progress: { id: 'done', label: 'Готово ✓' },
    done: { id: 'rejected', label: 'Отклонить' },
    rejected: { id: 'todo', label: 'Вернуть' }
  };
  const next = nextStatusMap[task.status];

  card.innerHTML = `
    ${coverHtml}
    <div class="card-top">
      <span class="priority-badge priority-${task.priority}">${PRIORITY_LABELS[task.priority] || 'Средний'}</span>
      <span class="card-date">${formatDate(task.createdAt)}</span>
    </div>
    <h3 class="card-title">${escapeHtml(task.title)}</h3>
    ${descHtml}
    ${tagsHtml}
    ${authorHtml}
    <div class="card-footer">
      <div class="card-metrics">
        <span class="metric" title="Изображения">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
          ${images.length}
        </span>
        <span class="metric" title="Комментарии">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          ${commentsCount}
        </span>
      </div>
      ${admin ? `
        <button type="button" class="card-quick-move" data-quick-move="${task.id}" data-target-status="${next.id}">
          ${next.label}
        </button>
      ` : ''}
    </div>
  `;

  setupCardPointerDnD(card, task.id);
  return card;
}

// --- Smooth Pointer-Events Drag & Drop (Mouse + Touch, Admin Only) ---
let dragState = null;

function setupCardPointerDnD(card, taskId) {
  if (!isAdminUser()) {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openDetailModal(taskId);
    });
    return;
  }

  card.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('button')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const rect = card.getBoundingClientRect();
    let started = false;
    let longPressTimer = null;

    const beginDrag = (currX, currY) => {
      if (started) return;
      started = true;

      const ghost = card.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.style.width = `${rect.width}px`;
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      document.body.appendChild(ghost);

      const placeholder = document.createElement('div');
      placeholder.className = 'drop-placeholder';
      placeholder.style.height = `${rect.height}px`;

      card.classList.add('is-dragging-source');
      card.after(placeholder);

      dragState = {
        taskId,
        card,
        ghost,
        placeholder,
        offsetX: currX - rect.left,
        offsetY: currY - rect.top,
        targetStatus: card.closest('.column').dataset.status
      };

      document.body.style.userSelect = 'none';
      if (e.pointerType === 'touch') document.body.style.touchAction = 'none';
    };

    if (e.pointerType === 'touch') {
      longPressTimer = setTimeout(() => beginDrag(startX, startY), 190);
    }

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (!started) {
        if (e.pointerType === 'touch') {
          if (Math.hypot(dx, dy) > 10) {
            clearTimeout(longPressTimer);
            cleanup();
          }
          return;
        }
        if (Math.hypot(dx, dy) > 6) {
          beginDrag(ev.clientX, ev.clientY);
        } else {
          return;
        }
      }

      if (!dragState) return;
      ev.preventDefault();

      dragState.ghost.style.left = `${ev.clientX - dragState.offsetX}px`;
      dragState.ghost.style.top = `${ev.clientY - dragState.offsetY}px`;

      const elUnder = document.elementFromPoint(ev.clientX, ev.clientY);
      const colEl = elUnder?.closest('.column');

      document.querySelectorAll('.column.drag-over').forEach(c => c.classList.remove('drag-over'));
      if (!colEl) return;

      colEl.classList.add('drag-over');
      dragState.targetStatus = colEl.dataset.status;
      const listEl = colEl.querySelector('.column-list');

      const emptyEl = listEl.querySelector('.empty-column');
      if (emptyEl) emptyEl.style.display = 'none';

      const cardsInCol = [...listEl.querySelectorAll('.task-card:not(.is-dragging-source)')];
      let inserted = false;
      for (const other of cardsInCol) {
        const r = other.getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) {
          listEl.insertBefore(dragState.placeholder, other);
          inserted = true;
          break;
        }
      }
      if (!inserted) listEl.appendChild(dragState.placeholder);
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    const onUp = () => {
      clearTimeout(longPressTimer);
      cleanup();

      if (!started) {
        openDetailModal(taskId);
        return;
      }

      if (dragState) {
        const { taskId: movedId, placeholder, ghost, targetStatus } = dragState;
        const parentList = placeholder.parentElement;
        const siblings = [...parentList.children].filter(
          el => (el.classList.contains('task-card') && !el.classList.contains('is-dragging-source')) || el === placeholder
        );
        const newIndexInCol = siblings.indexOf(placeholder);

        ghost.remove();
        placeholder.remove();
        document.querySelectorAll('.column.drag-over').forEach(c => c.classList.remove('drag-over'));
        document.body.style.userSelect = '';
        document.body.style.touchAction = '';
        dragState = null;

        moveTaskToPosition(movedId, targetStatus, newIndexInCol);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}

async function moveTaskToPosition(taskId, newStatus, indexInCol) {
  if (!isAdminUser()) {
    showToast('Перемещать задачи может только администратор');
    return;
  }
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;

  const oldStatus = task.status;
  const sameColTasks = tasks.filter(t => t.status === newStatus && t.id !== taskId);

  let newOrder;
  if (sameColTasks.length === 0) {
    newOrder = -Date.now();
  } else if (indexInCol <= 0) {
    const firstOrder = typeof sameColTasks[0].order === 'number' ? sameColTasks[0].order : -(sameColTasks[0].createdAt || 0);
    newOrder = firstOrder - 1000;
  } else if (indexInCol >= sameColTasks.length) {
    const last = sameColTasks[sameColTasks.length - 1];
    const lastOrder = typeof last.order === 'number' ? last.order : -(last.createdAt || 0);
    newOrder = lastOrder + 1000;
  } else {
    const prev = sameColTasks[indexInCol - 1];
    const next = sameColTasks[indexInCol];
    const prevOrder = typeof prev.order === 'number' ? prev.order : -(prev.createdAt || 0);
    const nextOrder = typeof next.order === 'number' ? next.order : (prevOrder + 2000);
    newOrder = prevOrder === nextOrder ? prevOrder + 1 : (prevOrder + nextOrder) / 2;
  }

  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      status: newStatus,
      order: newOrder
    });
    if (oldStatus !== newStatus) {
      const colTitle = COLUMNS.find(c => c.id === newStatus)?.title || '';
      showToast(`Перенесено в «${colTitle}»`);
    }
  } catch (err) {
    console.error('Move task error:', err);
    showToast('Не удалось переместить задачу в базе');
    renderBoard();
  }
}

// --- Modals ---
function openModal(el) {
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
}

function closeModal(el) {
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
}

function syncCustomSelects() {
  const statusVal = taskStatusInput.value || 'todo';
  const statusTitle = COLUMNS.find(c => c.id === statusVal)?.title || 'Новые';
  statusSelectDot.className = `select-dot dot-${statusVal}`;
  statusSelectLabel.textContent = statusTitle;
  statusSelectTrigger.disabled = Boolean(taskStatusInput.disabled);
  statusSelectMenu.querySelectorAll('.custom-select-option').forEach(opt => {
    opt.classList.toggle('active', opt.dataset.value === statusVal);
  });

  const prioVal = taskPriorityInput.value || 'medium';
  prioritySelectDot.className = `select-pill-dot prio-dot-${prioVal}`;
  prioritySelectLabel.textContent = PRIORITY_LABELS[prioVal] || 'Средний';
  prioritySelectMenu.querySelectorAll('.custom-select-option').forEach(opt => {
    opt.classList.toggle('active', opt.dataset.value === prioVal);
  });
}

function closeAllCustomSelects() {
  [
    { wrap: statusCustomSelect, trigger: statusSelectTrigger, menu: statusSelectMenu },
    { wrap: priorityCustomSelect, trigger: prioritySelectTrigger, menu: prioritySelectMenu }
  ].forEach(({ wrap, trigger, menu }) => {
    wrap.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
  });
}

function renderFormTags() {
  taskTagsInput.value = formTagsDraft.join(', ');
  tagsChipsList.innerHTML = '';
  formTagsDraft.forEach((tag, idx) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip-item';
    chip.innerHTML = `
      <span>${escapeHtml(tag)}</span>
      <button type="button" class="tag-chip-remove" data-remove-tag="${idx}" aria-label="Удалить тег">&times;</button>
    `;
    tagsChipsList.appendChild(chip);
  });
  showTagInputBtn.hidden = formTagsDraft.length >= 6;
}

function addFormTag(rawTag) {
  const clean = String(rawTag || '').replace(/,/g, '').trim();
  if (!clean) return;
  if (formTagsDraft.length >= 6) {
    showToast('Максимум 6 тегов');
    return;
  }
  if (!formTagsDraft.some(t => t.toLowerCase() === clean.toLowerCase())) {
    formTagsDraft.push(clean);
    renderFormTags();
  }
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return 'WebP';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function estimateDataUrlBytes(src) {
  if (!src || !src.startsWith('data:')) return 0;
  const commaIdx = src.indexOf(',');
  if (commaIdx === -1) return 0;
  return Math.round((src.length - commaIdx - 1) * 0.75);
}

function extractUrlFileName(url) {
  try {
    const pathname = new URL(url).pathname;
    const base = pathname.split('/').filter(Boolean).pop();
    return base ? decodeURIComponent(base).slice(0, 28) : 'image-url.jpg';
  } catch {
    return 'image-url.jpg';
  }
}

function normalizeImageDraftItem(item, index = 0) {
  if (item && typeof item === 'object' && item.src) return item;
  const src = String(item || '');
  const isUrl = /^https?:\/\//i.test(src);
  const isSvg = src.startsWith('data:image/svg');
  return {
    src,
    name: isUrl ? extractUrlFileName(src) : isSvg ? `preview_${index + 1}.svg` : `image_${index + 1}.webp`,
    sizeLabel: isUrl ? 'URL' : formatFileSize(estimateDataUrlBytes(src))
  };
}

function openCreateModal() {
  formModalTitle.textContent = 'Новая задача';
  taskIdInput.value = '';
  taskForm.reset();
  statusField.hidden = true;
  taskStatusInput.value = 'todo';
  taskStatusInput.disabled = true;
  taskPriorityInput.value = 'medium';
  closeAllCustomSelects();
  syncCustomSelects();

  formTagsDraft = [];
  tagInlineInput.value = '';
  tagInlineInput.hidden = true;
  renderFormTags();

  formImagesDraft = [];
  renderFormImagesPreview();
  openModal(taskFormModal);
  setTimeout(() => taskTitleInput.focus(), 60);
}

function openEditModal(taskId) {
  if (!isAdminUser()) {
    showToast('Редактировать задачи может только администратор');
    return;
  }
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  statusField.hidden = false;
  taskStatusInput.disabled = false;

  formModalTitle.textContent = 'Редактировать задачу';
  taskIdInput.value = task.id;
  taskTitleInput.value = task.title;
  taskStatusInput.value = task.status;
  taskPriorityInput.value = task.priority;
  closeAllCustomSelects();
  syncCustomSelects();

  formTagsDraft = [...(task.tags || [])];
  tagInlineInput.value = '';
  tagInlineInput.hidden = true;
  renderFormTags();

  taskDescInput.value = task.description || '';
  formImagesDraft = (task.images || []).map((img, idx) => normalizeImageDraftItem(img, idx));
  renderFormImagesPreview();
  openModal(taskFormModal);
}

function renderFormImagesPreview() {
  formImagesPreview.innerHTML = '';
  if (formImagesDraft.length === 0) {
    formImagesPreview.hidden = true;
    return;
  }

  formImagesPreview.hidden = false;
  formImagesDraft.forEach((itemObj, idx) => {
    const item = normalizeImageDraftItem(itemObj, idx);
    const card = document.createElement('div');
    card.className = 'attachment-card';
    card.innerHTML = `
      <div class="attachment-thumb">
        <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.name)}" />
        <button type="button" class="preview-remove" data-remove-draft="${idx}" aria-label="Удалить">&times;</button>
      </div>
      <div class="attachment-meta">
        <span class="attachment-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
        <span class="attachment-size">${escapeHtml(item.sizeLabel)}</span>
      </div>
    `;
    formImagesPreview.appendChild(card);
  });

  const addTile = document.createElement('button');
  addTile.type = 'button';
  addTile.className = 'attachment-add-tile';
  addTile.innerHTML = '<span>+ Добавить фото</span>';
  addTile.addEventListener('click', () => formFileInput.click());
  formImagesPreview.appendChild(addTile);
}

function populateDetailModal(task) {
  const admin = isAdminUser();
  const statusLabel = COLUMNS.find(c => c.id === task.status)?.title || 'Новые';

  detailStatusSelect.value = task.status;
  detailStatusSelect.hidden = !admin;
  detailStatusBadge.textContent = statusLabel;
  detailStatusBadge.hidden = admin;

  detailEditBtn.hidden = !admin;
  detailDeleteBtn.hidden = !admin;
  detailAddImageLabel.hidden = !admin;

  detailPriorityBadge.className = `priority-badge priority-${task.priority}`;
  detailPriorityBadge.textContent = PRIORITY_LABELS[task.priority] || 'Средний';
  detailTitle.textContent = task.title;

  const creator = getTaskCreatorInfo(task);
  if (creator.name) {
    detailMetaLine.innerHTML = `
      ${renderAvatarHtml(creator.name, creator.avatar, 'detail-author-avatar')}
      <span><strong>${escapeHtml(creator.name)}</strong>${creator.email ? ` (${escapeHtml(creator.email)})` : ''}</span>
      <span>· Создано: ${formatDateTime(task.createdAt)}</span>
    `;
  } else {
    detailMetaLine.textContent = `Создано: ${formatDateTime(task.createdAt)}`;
  }

  detailTags.innerHTML = (task.tags || [])
    .map(t => `<span class="tag">${escapeHtml(t)}</span>`)
    .join('');

  detailDescription.textContent = task.description || 'Описание не добавлено.';

  renderDetailGallery(task);
  renderDetailComments(task);
}

function syncOpenDetailModal() {
  if (!taskDetailModal.classList.contains('open') || !currentDetailTaskId) return;
  const task = tasks.find(t => t.id === currentDetailTaskId);
  if (!task) {
    closeModal(taskDetailModal);
    currentDetailTaskId = null;
    return;
  }
  populateDetailModal(task);
}

function openDetailModal(taskId) {
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  currentDetailTaskId = taskId;
  populateDetailModal(task);
  clearCommentImageDraft();
  openModal(taskDetailModal);
}

function renderDetailGallery(task) {
  const admin = isAdminUser();
  const images = task.images || [];
  detailImagesCount.textContent = images.length;
  detailGallery.innerHTML = '';

  if (images.length === 0) {
    detailGallery.innerHTML = '<span class="muted">Нет прикреплённых изображений</span>';
    return;
  }

  images.forEach((src, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'gallery-item';
    wrap.innerHTML = `
      <img src="${escapeHtml(src)}" alt="Вложение ${idx + 1}" />
      ${admin ? `<button type="button" class="preview-remove" data-remove-task-img="${idx}" title="Удалить фото">&times;</button>` : ''}
    `;
    wrap.querySelector('img').addEventListener('click', () => openLightbox(src));
    detailGallery.appendChild(wrap);
  });
}

function renderDetailComments(task) {
  const admin = isAdminUser();
  const comments = task.comments || [];
  detailCommentsCount.textContent = comments.length;
  commentsList.innerHTML = '';

  if (comments.length === 0) {
    commentsList.innerHTML = '<div class="comments-empty">Пока нет комментариев. Напишите первый!</div>';
    return;
  }

  comments.forEach(c => {
    const canDelete = admin || (currentUser && c.authorEmail && c.authorEmail === currentUser.email);
    const emailHtml = c.authorEmail ? `<span class="comment-email">${escapeHtml(c.authorEmail)}</span>` : '';
    let avatarUrl = (c.authorAvatar || '').trim();
    if (!avatarUrl && c.authorEmail && currentUser && c.authorEmail.toLowerCase() === currentUser.email && currentUser.picture) {
      avatarUrl = currentUser.picture;
    }

    const el = document.createElement('div');
    el.className = 'comment-item';
    el.innerHTML = `
      <div class="comment-head">
        <div class="comment-user">
          ${renderAvatarHtml(c.author || 'П', avatarUrl, 'comment-avatar')}
          <div class="comment-user-meta">
            <div class="comment-author-line">
              <span class="comment-author">${escapeHtml(c.author || 'Пользователь')}</span>
              ${emailHtml}
            </div>
            <div class="comment-time">${formatDateTime(c.createdAt)}</div>
          </div>
        </div>
        ${canDelete ? `<button type="button" class="comment-delete" data-delete-comment="${c.id}" title="Удалить">&times;</button>` : ''}
      </div>
      ${c.text ? `<p class="comment-text">${escapeHtml(c.text)}</p>` : ''}
      ${c.image ? `<img class="comment-img" src="${escapeHtml(c.image)}" alt="Вложение комментария" />` : ''}
    `;

    const imgEl = el.querySelector('.comment-img');
    if (imgEl) imgEl.addEventListener('click', () => openLightbox(c.image));
    commentsList.appendChild(el);
  });

  commentsList.scrollTop = commentsList.scrollHeight;
}

function clearCommentImageDraft() {
  commentImageDraft = null;
  commentImageInput.value = '';
  commentDraftPreview.innerHTML = '';
  commentDraftPreview.hidden = true;
}

function openLightbox(src) {
  lightboxImg.src = src;
  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
}

function closeLightbox() {
  lightbox.classList.remove('open');
  lightbox.setAttribute('aria-hidden', 'true');
}

// --- Theme ---
function initTheme() {
  document.documentElement.setAttribute('data-theme', localStorage.getItem(THEME_KEY) || 'light');
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
}

// --- Events ---
function bindEvents() {
  logoutBtn.addEventListener('click', async () => {
    await logoutUser();
    showToast('Вы вышли из аккаунта');
  });

  newTaskBtn.addEventListener('click', openCreateModal);
  themeToggle.addEventListener('click', toggleTheme);

  searchInput.addEventListener('input', (e) => {
    activeSearch = e.target.value;
    renderBoard();
  });

  priorityFilter.addEventListener('change', (e) => {
    activePriority = e.target.value;
    renderBoard();
  });

  sortFilter.addEventListener('change', (e) => {
    activeSort = e.target.value;
    renderBoard();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      searchInput.focus();
    }
    if (e.key === 'Escape') {
      if (lightbox.classList.contains('open')) return closeLightbox();
      if (taskFormModal.classList.contains('open')) return closeModal(taskFormModal);
      if (taskDetailModal.classList.contains('open')) return closeModal(taskDetailModal);
    }
  });

  mobileTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.mobile-tab');
    if (!btn) return;
    activeMobileCol = btn.dataset.col;
    mobileTabs.querySelectorAll('.mobile-tab').forEach(b => b.classList.toggle('active', b === btn));
    renderBoard();
  });

  boardEl.addEventListener('click', (e) => {
    const moveBtn = e.target.closest('[data-quick-move]');
    if (moveBtn) {
      e.stopPropagation();
      moveTaskToPosition(moveBtn.dataset.quickMove, moveBtn.dataset.targetStatus, 999);
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) closeModal(target);
    });
  });

  [taskFormModal, taskDetailModal].forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  // Custom Status & Priority Select menus
  statusSelectTrigger.addEventListener('click', () => {
    if (statusSelectTrigger.disabled) return;
    const isOpen = !statusSelectMenu.hidden;
    closeAllCustomSelects();
    if (!isOpen) {
      statusCustomSelect.classList.add('open');
      statusSelectTrigger.setAttribute('aria-expanded', 'true');
      statusSelectMenu.hidden = false;
    }
  });

  statusSelectMenu.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-value]');
    if (!opt) return;
    taskStatusInput.value = opt.dataset.value;
    syncCustomSelects();
    closeAllCustomSelects();
  });

  prioritySelectTrigger.addEventListener('click', () => {
    const isOpen = !prioritySelectMenu.hidden;
    closeAllCustomSelects();
    if (!isOpen) {
      priorityCustomSelect.classList.add('open');
      prioritySelectTrigger.setAttribute('aria-expanded', 'true');
      prioritySelectMenu.hidden = false;
    }
  });

  prioritySelectMenu.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-value]');
    if (!opt) return;
    taskPriorityInput.value = opt.dataset.value;
    syncCustomSelects();
    closeAllCustomSelects();
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.custom-select')) {
      closeAllCustomSelects();
    }
  });

  // Interactive Tag Chips
  showTagInputBtn.addEventListener('click', () => {
    showTagInputBtn.hidden = true;
    tagInlineInput.hidden = false;
    tagInlineInput.focus();
  });

  tagInlineInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addFormTag(tagInlineInput.value);
      tagInlineInput.value = '';
      if (formTagsDraft.length >= 6) {
        tagInlineInput.hidden = true;
      }
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      tagInlineInput.value = '';
      tagInlineInput.hidden = true;
      showTagInputBtn.hidden = formTagsDraft.length >= 6;
    }
  });

  tagInlineInput.addEventListener('blur', () => {
    if (tagInlineInput.value.trim()) {
      addFormTag(tagInlineInput.value);
    }
    tagInlineInput.value = '';
    tagInlineInput.hidden = true;
    showTagInputBtn.hidden = formTagsDraft.length >= 6;
  });

  tagsChipsList.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-tag]');
    if (!btn) return;
    formTagsDraft.splice(Number(btn.dataset.removeTag), 1);
    renderFormTags();
  });

  // Form image upload (click, full-modal Drag & Drop, Ctrl+V, URL)
  formUploadZone.addEventListener('click', (e) => {
    if (e.target.closest('#pasteClipboardBtn')) return;
    formFileInput.click();
  });

  browseFilesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    formFileInput.click();
  });

  pasteClipboardBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!navigator.clipboard?.read) {
      showToast('Нажмите Ctrl + V на клавиатуре для вставки фото');
      return;
    }
    try {
      const clipItems = await navigator.clipboard.read();
      const files = [];
      for (const item of clipItems) {
        const imgType = item.types.find(t => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split('/')[1] || 'png';
          files.push(new File([blob], `clipboard.${ext}`, { type: imgType }));
        }
      }
      if (!files.length) {
        showToast('В буфере обмена нет изображения');
        return;
      }
      await handleFormFiles(files, true);
      showToast('Картинка вставлена из буфера');
    } catch {
      showToast('Нажмите Ctrl + V на клавиатуре для вставки фото');
    }
  });

  formFileInput.addEventListener('change', async (e) => {
    await handleFormFiles(e.target.files, false);
    formFileInput.value = '';
  });

  // Drag & Drop anywhere over the task form modal
  let modalDragDepth = 0;
  taskFormModal.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    modalDragDepth++;
    formUploadZone.classList.add('drag-active');
  });

  taskFormModal.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    formUploadZone.classList.add('drag-active');
  });

  taskFormModal.addEventListener('dragleave', () => {
    modalDragDepth = Math.max(0, modalDragDepth - 1);
    if (modalDragDepth === 0) {
      formUploadZone.classList.remove('drag-active');
    }
  });

  taskFormModal.addEventListener('drop', async (e) => {
    e.preventDefault();
    modalDragDepth = 0;
    formUploadZone.classList.remove('drag-active');
    if (e.dataTransfer?.files?.length) {
      await handleFormFiles(e.dataTransfer.files, false);
    }
  });

  addImageUrlBtn.addEventListener('click', () => {
    const url = imageUrlInput.value.trim();
    if (!url) return;
    formImagesDraft.push({
      src: url,
      name: extractUrlFileName(url),
      sizeLabel: 'URL'
    });
    imageUrlInput.value = '';
    renderFormImagesPreview();
  });

  formImagesPreview.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-draft]');
    if (!btn) return;
    formImagesDraft.splice(Number(btn.dataset.removeDraft), 1);
    renderFormImagesPreview();
  });

  window.addEventListener('paste', async (e) => {
    const files = [];
    const items = e.clipboardData?.items;
    if (items) {
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
    }
    if (!files.length && e.clipboardData?.files?.length) {
      for (const f of e.clipboardData.files) {
        if (f.type.startsWith('image/')) files.push(f);
      }
    }
    if (!files.length) return;

    if (taskFormModal.classList.contains('open')) {
      e.preventDefault();
      await handleFormFiles(files, true);
      showToast('Картинка вставлена из буфера');
    } else if (taskDetailModal.classList.contains('open') && currentDetailTaskId) {
      e.preventDefault();
      commentImageDraft = await compressImageFile(files[0]);
      renderCommentDraftPreview();
      showToast('Картинка прикреплена к комментарию');
    }
  });

  // Save Task
  taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = taskTitleInput.value.trim();
    if (!title || !currentUser) return;

    if (!tagInlineInput.hidden && tagInlineInput.value.trim()) {
      addFormTag(tagInlineInput.value);
      tagInlineInput.value = '';
      tagInlineInput.hidden = true;
    }

    const tags = [...formTagsDraft].slice(0, 6);
    const imageUrls = formImagesDraft.map(item => normalizeImageDraftItem(item).src);
    const existingId = taskIdInput.value;

    const submitBtn = taskForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (existingId) {
        if (!isAdminUser()) {
          showToast('Редактировать задачи может только администратор');
          return;
        }
        const updatePayload = {
          title,
          status: taskStatusInput.value,
          priority: taskPriorityInput.value,
          tags,
          description: taskDescInput.value.trim(),
          images: imageUrls
        };
        if (estimateDocBytes(updatePayload) > 920 * 1024) {
          showToast('Слишком много изображений в одной задаче (лимит 900 КБ). Удалите лишние фото.');
          return;
        }
        await updateDoc(doc(db, 'tasks', existingId), updatePayload);
        showToast('Задача обновлена');
      } else {
        const todoTasks = tasks.filter(t => t.status === 'todo');
        const minOrder = todoTasks.length
          ? Math.min(...todoTasks.map(t => (typeof t.order === 'number' ? t.order : -(t.createdAt || 0))))
          : -Date.now();
        const newId = uid('task');
        const taskPayload = {
          id: newId,
          status: 'todo',
          order: minOrder - 1000,
          title,
          description: taskDescInput.value.trim(),
          priority: taskPriorityInput.value,
          tags,
          images: imageUrls,
          createdBy: `${currentUser.name} (${currentUser.email})`,
          createdByName: currentUser.name,
          createdByEmail: currentUser.email,
          createdByAvatar: currentUser.picture || '',
          createdAt: Date.now()
        };
        if (estimateDocBytes(taskPayload) > 920 * 1024) {
          showToast('Слишком много изображений в одной задаче (лимит 900 КБ). Удалите лишние фото.');
          return;
        }
        await setDoc(doc(db, 'tasks', newId), taskPayload);
        showToast('Задача создана');
      }

      closeModal(taskFormModal);
    } catch (err) {
      console.error('Save task error:', err);
      showToast('Не удалось сохранить задачу в Firestore');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  // Detail modal controls
  detailStatusSelect.addEventListener('change', () => {
    if (!currentDetailTaskId) return;
    moveTaskToPosition(currentDetailTaskId, detailStatusSelect.value, 0);
  });

  detailEditBtn.addEventListener('click', () => {
    if (currentDetailTaskId) openEditModal(currentDetailTaskId);
  });

  detailDeleteBtn.addEventListener('click', async () => {
    if (!currentDetailTaskId || !isAdminUser()) return;
    if (!confirm('Удалить эту задачу?')) return;
    const targetId = currentDetailTaskId;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'tasks', targetId));
      rawComments
        .filter(c => c.taskId === targetId)
        .forEach(c => batch.delete(doc(db, 'comments', c.id)));
      await batch.commit();
      closeModal(taskDetailModal);
      currentDetailTaskId = null;
      showToast('Задача удалена');
    } catch (err) {
      console.error('Delete task error:', err);
      showToast('Не удалось удалить задачу');
    }
  });

  detailAddImageInput.addEventListener('change', async (e) => {
    const task = tasks.find(t => t.id === currentDetailTaskId);
    if (!task || !isAdminUser()) return;
    const nextImages = [...(task.images || [])];
    for (const file of e.target.files) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await compressImageFile(file);
      nextImages.push(dataUrl);
    }
    e.target.value = '';
    if (estimateDocBytes({ ...task, images: nextImages }) > 920 * 1024) {
      showToast('Слишком много изображений в одной задаче (лимит 900 КБ).');
      return;
    }
    try {
      await updateDoc(doc(db, 'tasks', task.id), { images: nextImages });
      showToast('Фото добавлено');
    } catch (err) {
      console.error('Add image error:', err);
      showToast('Не удалось добавить фото');
    }
  });

  detailGallery.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-task-img]');
    if (!btn || !isAdminUser()) return;
    e.stopPropagation();
    const task = tasks.find(t => t.id === currentDetailTaskId);
    if (!task) return;
    const idx = Number(btn.dataset.removeTaskImg);
    const nextImages = (task.images || []).filter((_, i) => i !== idx);
    try {
      await updateDoc(doc(db, 'tasks', task.id), { images: nextImages });
    } catch (err) {
      console.error('Remove image error:', err);
      showToast('Не удалось удалить фото');
    }
  });

  // Comments
  commentImageInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    commentImageDraft = await compressImageFile(file, 900, 0.72, 200 * 1024);
    renderCommentDraftPreview();
  });

  commentTextInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      commentForm.requestSubmit();
    }
  });

  commentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const task = tasks.find(t => t.id === currentDetailTaskId);
    if (!task || !currentUser) return;

    const text = commentTextInput.value.trim();
    if (!text && !commentImageDraft) return;

    const commentId = uid('c');
    const commentPayload = {
      id: commentId,
      taskId: task.id,
      author: currentUser.name || 'Сотрудник',
      authorEmail: currentUser.email || '',
      authorAvatar: currentUser.picture || '',
      text,
      image: commentImageDraft,
      createdAt: Date.now()
    };

    try {
      await setDoc(doc(db, 'comments', commentId), commentPayload);
      commentTextInput.value = '';
      clearCommentImageDraft();
    } catch (err) {
      console.error('Comment error:', err);
      showToast('Не удалось отправить комментарий');
    }
  });

  commentsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-comment]');
    if (!btn) return;
    const task = tasks.find(t => t.id === currentDetailTaskId);
    if (!task) return;
    const comment = (task.comments || []).find(c => c.id === btn.dataset.deleteComment);
    if (!comment) return;
    const canDelete = isAdminUser() || (currentUser && comment.authorEmail && comment.authorEmail === currentUser.email);
    if (!canDelete) return;
    try {
      await deleteDoc(doc(db, 'comments', comment.id));
    } catch (err) {
      console.error('Delete comment error:', err);
      showToast('Не удалось удалить комментарий');
    }
  });

  // Lightbox
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
}

async function handleFormFiles(fileList, isClipboard = false) {
  let added = 0;
  for (const file of fileList) {
    if (!file.type.startsWith('image/')) continue;
    if (file.size > 10 * 1024 * 1024) {
      showToast(`Файл ${file.name} больше 10 МБ`);
      continue;
    }
    try {
      const dataUrl = await compressImageFile(file);
      const stamp = new Date().toTimeString().slice(0, 5).replace(':', '-');
      const displayName = isClipboard
        ? `screenshot_${stamp}${added > 0 ? `_${added + 1}` : ''}.png`
        : (file.name || `image_${formImagesDraft.length + 1}.webp`);
      formImagesDraft.push({
        src: dataUrl,
        name: displayName,
        sizeLabel: formatFileSize(file.size)
      });
      added++;
    } catch {
      showToast('Не удалось обработать изображение');
    }
  }
  renderFormImagesPreview();
}

function renderCommentDraftPreview() {
  if (!commentImageDraft) {
    commentDraftPreview.hidden = true;
    return;
  }
  commentDraftPreview.hidden = false;
  commentDraftPreview.innerHTML = `
    <img src="${escapeHtml(commentImageDraft)}" alt="" />
    <button type="button" class="btn-ghost btn-sm" id="removeCommentDraftBtn">Убрать фото</button>
  `;
  document.getElementById('removeCommentDraftBtn').addEventListener('click', clearCommentImageDraft);
}