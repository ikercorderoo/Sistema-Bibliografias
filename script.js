// Estado global
let references = [];
let nextId = 1;
let editingId = null;
let currentUser = null;

const typeConfig = {
  book: { label: "Llibre", icon: "menu_book", color: "amber" },
  web: { label: "Web", icon: "language", color: "blue" },
  article: { label: "Article", icon: "article", color: "purple" },
  video: { label: "Vídeo", icon: "video_library", color: "red" }
};

// Elementos del DOM
const authModal = document.getElementById('authModal');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const showRegisterBtn = document.getElementById('showRegisterBtn');
const showLoginBtn = document.getElementById('showLoginBtn');
const mainApp = document.getElementById('mainApp');

const form = document.getElementById('referenceForm');
const referencesList = document.getElementById('referencesList');
const emptyMessage = document.getElementById('emptyMessage');
const counter = document.getElementById('counter');
const formTitle = document.getElementById('formTitle');
const submitText = document.getElementById('submitText');
const cancelBtn = document.getElementById('cancelBtn');
const searchInput = document.getElementById('searchInput');
const profileBtn = document.getElementById('profileBtn');
const profileDropdown = document.getElementById('profileDropdown');
const logoutBtn = document.getElementById('logoutBtn');
const userDisplayName = document.getElementById('userDisplayName');
const userDisplayUsername = document.getElementById('userDisplayUsername');

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
  checkSession();

  loginForm.addEventListener('submit', handleLogin);
  registerForm.addEventListener('submit', handleRegister);
  showRegisterBtn.addEventListener('click', showRegister);
  showLoginBtn.addEventListener('click', showLogin);
  form.addEventListener('submit', handleSubmit);
  cancelBtn.addEventListener('click', resetForm);
  searchInput.addEventListener('input', handleSearch);
  profileBtn.addEventListener('click', toggleProfileDropdown);
  logoutBtn.addEventListener('click', handleLogout);

  document.addEventListener('click', (e) => {
    if (!profileBtn.contains(e.target) && !profileDropdown.contains(e.target)) {
      profileDropdown.classList.add('hidden');
    }
  });
});

// ==================== UTILS ====================
async function apiFetch(url, options = {}) {
  const fullUrl = url.includes('?') ? `api/${url}` : `api/${url}`;
  const res = await fetch(fullUrl, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error en la solicitud');
  return data;
}

// ==================== AUTH ====================
function checkSession() {
  // Solo comprobamos si hay sesión activa en el servidor
  fetch('/api/login.php', { method: 'GET', credentials: 'include' })
    .then(res => {
      if (res.ok) {
        return res.json();
      } else {
        throw new Error();
      }
    })
    .then(data => {
      currentUser = data.user;
      loadUserData();
      showMainApp();
    })
    .catch(() => {
      // Sesión no activa → mantener en login
    });
}

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  try {
    const data = await apiFetch('login.php', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    currentUser = data.user;
    await loadUserData();
    showMainApp();
    showToast('Benvingut/da ' + currentUser.name + '!', 'success');
    loginForm.reset();
  } catch (err) {
    showToast(err.message || 'Error al iniciar sessió', 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('registerName').value.trim();
  const username = document.getElementById('registerUsername').value.trim();
  const password = document.getElementById('registerPassword').value;
  const passwordConfirm = document.getElementById('registerPasswordConfirm').value;

  if (password !== passwordConfirm) {
    showToast('Les contrasenyes no coincideixen', 'error');
    return;
  }
  if (password.length < 4) {
    showToast('La contrasenya ha de tenir almenys 4 caràcters', 'error');
    return;
  }

  try {
    await apiFetch('register.php', {
      method: 'POST',
      body: JSON.stringify({ name, username, password })
    });
    // Auto-login
    const loginData = await apiFetch('login.php', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    currentUser = loginData.user;
    await loadUserData();
    showMainApp();
    showToast('Compte creat amb èxit!', 'success');
    registerForm.reset();
  } catch (err) {
    showToast(err.message || 'Error al registrar', 'error');
  }
}

function showRegister() {
  loginForm.classList.add('hidden');
  registerForm.classList.remove('hidden');
}

function showLogin() {
  registerForm.classList.add('hidden');
  loginForm.classList.remove('hidden');
}

function showMainApp() {
  authModal.classList.add('hidden');
  mainApp.classList.remove('hidden');
  renderReferences();
  updateCounter();
}

// ==================== REFERENCES ====================
async function loadUserData() {
  const refs = await apiFetch('references.php', { method: 'GET' });
  references = refs;
  const maxId = Math.max(0, ...refs.map(r => r.id));
  nextId = maxId + 1;

  userDisplayName.textContent = currentUser.name;
  userDisplayUsername.textContent = '@' + currentUser.username;
}

async function handleSubmit(e) {
  e.preventDefault();

  const title = document.getElementById('title').value.trim();
  const author = document.getElementById('author').value.trim();
  const year = document.getElementById('year').value;
  const type = document.getElementById('type').value;
  const url = document.getElementById('url').value.trim();

  if (url && !isValidUrl(url)) {
    document.getElementById('urlError').classList.remove('hidden');
    return;
  }
  document.getElementById('urlError').classList.add('hidden');

  try {
    if (editingId) {
      await apiFetch('references.php', {
        method: 'POST',
        body: JSON.stringify({ id: editingId, title, author, year, type, url })
      });
      showToast('Referència actualitzada', 'success');
    } else {
      await apiFetch('references.php', {
        method: 'POST',
        body: JSON.stringify({ title, author, year, type, url })
      });
      showToast('Referència afegida', 'success');
    }
    await loadUserData();
    renderReferences();
    updateCounter();
    resetForm();
  } catch (err) {
    showToast(err.message || 'Error al guardar', 'error');
  }
}

async function deleteReference(id) {
  if (!confirm('Estàs segur que vols eliminar aquesta referència?')) return;

  try {
    await apiFetch(`references.php?id=${id}`, { method: 'DELETE' });
    await loadUserData();
    renderReferences();
    updateCounter();
    showToast('Referència eliminada', 'success');
    if (editingId === id) resetForm();
  } catch (err) {
    showToast(err.message || 'Error al eliminar', 'error');
  }
}

function resetForm() {
  form.reset();
  editingId = null;
  formTitle.textContent = 'Nova Referència';
  submitText.textContent = 'Afegir referència';
  document.querySelector('#submitBtn .material-symbols-outlined').textContent = 'add';
  cancelBtn.classList.add('hidden');
  document.getElementById('urlError').classList.add('hidden');
}

function renderReferences(filter = '') {
  const filteredRefs = filter
    ? references.filter(ref =>
      ref.title.toLowerCase().includes(filter.toLowerCase()) ||
      ref.author.toLowerCase().includes(filter.toLowerCase())
    )
    : references;

  if (filteredRefs.length === 0) {
    referencesList.innerHTML = '';
    emptyMessage.style.display = 'block';
    return;
  }

  emptyMessage.style.display = 'none';
  referencesList.innerHTML = filteredRefs.map(ref => createReferenceCard(ref)).join('');

  filteredRefs.forEach(ref => {
    document.getElementById(`edit-${ref.id}`)?.addEventListener('click', () => editReference(ref.id));
    document.getElementById(`delete-${ref.id}`)?.addEventListener('click', () => deleteReference(ref.id));
  });
}

function createReferenceCard(ref) {
  const config = typeConfig[ref.type] || typeConfig.book;
  return `
    <div class="reference-card group relative bg-[#252525] p-4 rounded-xl border border-[#326747] hover:border-primary transition-all shadow-sm hover:shadow-md fade-in">
      <div class="flex justify-between items-start gap-4">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1.5">
            <span class="bg-${config.color}-900/30 text-${config.color}-300 text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
              <span class="material-symbols-outlined text-[12px]">${config.icon}</span> ${config.label}
            </span>
            ${ref.year ? `<span class="text-gray-400 text-xs font-mono">${ref.year}</span>` : ''}
          </div>
          <h4 class="text-base font-bold text-white mb-0.5 truncate leading-tight group-hover:text-primary transition-colors">${ref.title}</h4>
          <p class="text-gray-300 text-xs mb-2">${ref.author}</p>
          ${ref.url
      ? `<a class="inline-flex items-center gap-1 text-[10px] text-primary hover:underline truncate max-w-full" href="${ref.url}" target="_blank">
                <span class="material-symbols-outlined text-[12px]">link</span>
                ${ref.url}
              </a>`
      : `<div class="text-[10px] text-gray-500 italic">Sense URL</div>`
    }
        </div>
        <div class="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button id="edit-${ref.id}" class="p-1.5 rounded-lg bg-[#1f1f1f] hover:bg-primary hover:text-[#102217] text-gray-400 transition-colors" title="Editar">
            <span class="material-symbols-outlined text-[16px]">edit</span>
          </button>
          <button id="delete-${ref.id}" class="p-1.5 rounded-lg bg-[#1f1f1f] hover:bg-error hover:text-white text-gray-400 transition-colors" title="Eliminar">
            <span class="material-symbols-outlined text-[16px]">delete</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function editReference(id) {
  const ref = references.find(r => r.id === id);
  if (!ref) return;

  editingId = id;
  document.getElementById('title').value = ref.title;
  document.getElementById('author').value = ref.author;
  document.getElementById('year').value = ref.year || '';
  document.getElementById('type').value = ref.type;
  document.getElementById('url').value = ref.url || '';

  formTitle.textContent = 'Editar Referència';
  submitText.textContent = 'Guardar canvis';
  document.querySelector('#submitBtn .material-symbols-outlined').textContent = 'save';
  cancelBtn.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function isValidUrl(string) {
  try {
    new URL(string);
    return true;
  } catch (_) {
    return false;
  }
}

function updateCounter() {
  counter.textContent = references.length;
}

function handleSearch(e) {
  renderReferences(e.target.value);
}

function toggleProfileDropdown() {
  profileDropdown.classList.toggle('hidden');
}

async function handleLogout() {
  if (!confirm('Estàs segur que vols tancar la sessió?')) return;

  try {
    await apiFetch('logout.php', { method: 'POST' });
    currentUser = null;
    references = [];
    editingId = null;

    mainApp.classList.add('hidden');
    authModal.classList.remove('hidden');
    profileDropdown.classList.add('hidden');

    showToast('Sessió tancada correctament', 'success');
  } catch (err) {
    showToast('Error al tancar sessió', 'error');
  }
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <div class="flex items-center gap-3">
      <span class="material-symbols-outlined text-${type === 'success' ? 'primary' : 'error'}">
        ${type === 'success' ? 'check_circle' : 'error'}
      </span>
      <span class="text-white font-medium">${message}</span>
    </div>
  `;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s ease-out';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Animación fadeOut
if (!document.getElementById('toast-styles')) {
  const style = document.createElement('style');
  style.id = 'toast-styles';
  style.textContent = `
    @keyframes fadeOut {
      from { opacity: 1; transform: translateX(0); }
      to { opacity: 0; transform: translateX(20px); }
    }
  `;
  document.head.appendChild(style);
}