// App logic: Auth + Per-user gallery with trash (30-day retention)
const authForm = document.getElementById('authForm');
const formTitle = document.getElementById('formTitle');
const submitBtn = document.getElementById('submitBtn');
const toggleBtn = document.getElementById('toggleBtn');
const toggleText = document.getElementById('toggleText');
const message = document.getElementById('message');
const togglePassword = document.getElementById('togglePassword');
const rememberMe = document.getElementById('rememberMe');
const formBox = document.getElementById('formBox');

const dashboard = document.getElementById('dashboard');
const fileInput = document.getElementById('fileInput');
const dropzone = document.getElementById('dropzone');
const galleryEl = document.getElementById('gallery');
const logoutBtn = document.getElementById('logoutBtn');
const openTrashBtn = document.getElementById('openTrashBtn');

const trashModal = document.getElementById('trashModal');
const trashBody = document.getElementById('trashBody');
const closeTrash = document.getElementById('closeTrash');
const emptyTrashBtn = document.getElementById('emptyTrash');

let isLogin = false;
let currentUser = null;

// Utilities
function sanitize(input){ return String(input).replace(/[<>"'`]/g,'').trim(); }
function uid(){ return 'id_' + Math.random().toString(36).slice(2,9); }
function showMessage(msg, type='info'){ message.textContent = msg; message.style.color = type==='success'? '#00ff99':'#ff6b6b'; setTimeout(()=>{ if(message.textContent===msg) message.textContent=''; },3000); }

// Auth logic (localStorage)
authForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const email = sanitize(document.getElementById('email').value);
  const password = sanitize(document.getElementById('password').value);
  if(!validateEmail(email)){ showMessage('Invalid email format','error'); return; }
  if(password.length < 6){ showMessage('Password must be at least 6 chars','error'); return; }

  if(rememberMe.checked) localStorage.setItem('rememberedEmail', email); else localStorage.removeItem('rememberedEmail');

  if(isLogin){ handleLogin(email,password); } else { handleSignup(email,password); }
});

function handleSignup(email,password){
  if(localStorage.getItem('user_' + email)){ showMessage('Account exists. Please login','error'); return; }
  localStorage.setItem('user_' + email, JSON.stringify({ password }));
  showMessage('Account created! Now you can log in.','success');
  // switch to login
  setTimeout(()=> toggleToLogin(),500);
}

function handleLogin(email,password){
  const raw = localStorage.getItem('user_' + email);
  if(!raw){ showMessage('Account not found. Signup first','error'); return; }
  const user = JSON.parse(raw);
  if(user.password === password){
    currentUser = email;
    showMessage('Login successful','success');
    openDashboard();
  } else {
    showMessage('Incorrect password','error');
  }
}

function validateEmail(email){
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
}

// Toggle between sign up and login with fade
toggleBtn.addEventListener('click', () => {
  formBox.classList.add('fade-out');
  setTimeout(()=>{
    isLogin = !isLogin;
    formTitle.textContent = isLogin? 'Login' : 'Sign Up';
    submitBtn.textContent = isLogin? 'Login' : 'Sign Up';
    toggleText.innerHTML = isLogin? `Don't have an account? <span id="toggleBtn">Sign Up</span>` : `Already have an account? <span id="toggleBtn">Login</span>`;
    formBox.classList.remove('fade-out');
    formBox.classList.add('fade-in');
    document.getElementById('toggleBtn').addEventListener('click', toggleBtnClick);
  }, 240);
});
function toggleBtnClick(){ toggleBtn.click(); }

// Restore remembered email
window.addEventListener('load', ()=>{
  const rem = localStorage.getItem('rememberedEmail');
  if(rem){ document.getElementById('email').value = rem; rememberMe.checked = true; }
  cleanupOldTrash(); // cleanup on load
});

// Password show/hide
togglePassword.addEventListener('click', ()=>{
  const pf = document.getElementById('password');
  if(pf.type==='password'){ pf.type='text'; togglePassword.textContent='🙈'; } else { pf.type='password'; togglePassword.textContent='👁️'; }
});

// Dashboard
function openDashboard(){
  document.querySelector('.form-box').style.display = 'none';
  dashboard.style.display = 'flex';
  renderGallery();
}

// Logout
logoutBtn.addEventListener('click', ()=>{
  currentUser = null;
  dashboard.style.display = 'none';
  document.querySelector('.form-box').style.display = 'block';
  showMessage('Logged out','info');
});

// Storage helpers per-user
function galleryKey(user){ return 'gallery_' + user; }
function trashKey(user){ return 'trash_' + user; }

function getGallery(){ return JSON.parse(localStorage.getItem(galleryKey(currentUser)) || '[]'); }
function saveGallery(arr){ localStorage.setItem(galleryKey(currentUser), JSON.stringify(arr)); }
function getTrash(){ return JSON.parse(localStorage.getItem(trashKey(currentUser)) || '[]'); }
function saveTrash(arr){ localStorage.setItem(trashKey(currentUser), JSON.stringify(arr)); }

// File handling (drag & drop + input)
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
dropzone.addEventListener('dragover', (e)=>{ e.preventDefault(); dropzone.classList.add('dragover'); });
dropzone.addEventListener('dragleave', ()=>{ dropzone.classList.remove('dragover'); });
dropzone.addEventListener('drop', (e)=>{
  e.preventDefault(); dropzone.classList.remove('dragover');
  const files = Array.from(e.dataTransfer.files);
  handleFiles(files);
});
fileInput.addEventListener('change', (e)=> handleFiles(Array.from(e.target.files)));

function handleFiles(files){
  if(!currentUser){ showMessage('Please login to upload','error'); return; }
  const valid = files.filter(f=>f.type.startsWith('image/'));
  if(valid.length === 0){ showMessage('No valid images selected','error'); return; }
  valid.forEach(file => {
    if(file.size > MAX_SIZE){ showMessage(file.name + ' is too large','error'); return; }
    const reader = new FileReader();
    reader.onload = (ev)=>{
      const dataUrl = ev.target.result;
      const item = { id: uid(), dataUrl, uploadedAt: Date.now() };
      const gallery = getGallery();
      gallery.unshift(item);
      saveGallery(gallery);
      renderGallery();
    };
    reader.readAsDataURL(file);
  });
  fileInput.value = ''; // reset input
}

// Render gallery
function renderGallery(){
  const items = getGallery();
  galleryEl.innerHTML = '';
  if(items.length === 0){ galleryEl.innerHTML = '<div class="empty">No images yet. Upload to get started.</div>'; return; }
  items.forEach(it => {
    const card = document.createElement('div'); card.className = 'card';
    const img = document.createElement('img'); img.src = it.dataUrl; img.alt = 'user-image';
    const meta = document.createElement('div'); meta.className = 'meta';
    const time = document.createElement('span'); time.textContent = new Date(it.uploadedAt).toLocaleString();
    const delBtn = document.createElement('button'); delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', ()=> moveToTrash(it.id));
    meta.appendChild(time); meta.appendChild(delBtn);
    card.appendChild(img); card.appendChild(meta); galleryEl.appendChild(card);
  });
}

// Trash logic (popup modal)
openTrashBtn.addEventListener('click', ()=> openTrash());
closeTrash.addEventListener('click', ()=> closeTrashModal());
emptyTrashBtn.addEventListener('click', ()=>{
  if(!currentUser) return;
  if(confirm('Empty trash permanently?')){
    saveTrash([]);
    renderTrash();
    showMessage('Trash emptied','info');
  }
});

function moveToTrash(id){
  const gallery = getGallery();
  const idx = gallery.findIndex(x=>x.id===id);
  if(idx === -1) return;
  const [item] = gallery.splice(idx,1);
  item.deletedAt = Date.now();
  const trash = getTrash();
  trash.unshift(item);
  saveGallery(gallery);
  saveTrash(trash);
  renderGallery();
  showMessage('Moved to trash','info');
}

function openTrash(){
  renderTrash();
  trashModal.setAttribute('aria-hidden','false');
}

function closeTrashModal(){
  trashModal.setAttribute('aria-hidden','true');
}

function renderTrash(){
  const trash = getTrash().filter(Boolean);
  // auto-clean items older than 30 days
  const THIRTY = 30 * 24 * 60 * 60 * 1000;
  let changed = false;
  const cleaned = trash.filter(it => {
    if(!it.deletedAt) return true;
    if(Date.now() - it.deletedAt > THIRTY){ changed = true; return false; }
    return true;
  });
  if(changed) saveTrash(cleaned);

  trashBody.innerHTML = '';
  if(cleaned.length === 0){ trashBody.innerHTML = '<div class="empty">Trash is empty</div>'; return; }
  cleaned.forEach(it => {
    const tc = document.createElement('div'); tc.className = 'trash-card';
    const img = document.createElement('img'); img.src = it.dataUrl;
    const actions = document.createElement('div'); actions.className = 'trash-actions';
    const info = document.createElement('div'); info.style.fontSize='12px'; info.style.color='rgba(255,255,255,0.8)';
    info.textContent = 'Deleted: ' + new Date(it.deletedAt).toLocaleString();
    const restore = document.createElement('button'); restore.textContent = 'Restore'; restore.style.background='rgba(0,255,150,0.08)'; restore.style.color='#00ff99';
    const del = document.createElement('button'); del.textContent = 'Delete'; del.style.background='transparent'; del.style.color='#ff6b6b';
    restore.addEventListener('click', ()=> restoreFromTrash(it.id));
    del.addEventListener('click', ()=> permDelete(it.id));
    actions.appendChild(restore); actions.appendChild(del);
    tc.appendChild(img); tc.appendChild(info); tc.appendChild(actions); trashBody.appendChild(tc);
  });
}

function restoreFromTrash(id){
  const trash = getTrash();
  const idx = trash.findIndex(x=>x.id===id);
  if(idx === -1) return;
  const [item] = trash.splice(idx,1);
  delete item.deletedAt;
  const gallery = getGallery();
  gallery.unshift(item);
  saveGallery(gallery); saveTrash(trash);
  renderTrash(); renderGallery();
  showMessage('Restored','success');
}

function permDelete(id){
  if(!confirm('Permanently delete this image?')) return;
  const trash = getTrash();
  const idx = trash.findIndex(x=>x.id===id);
  if(idx === -1) return;
  trash.splice(idx,1); saveTrash(trash);
  renderTrash();
  showMessage('Deleted permanently','info');
}

// Cleanup function run on load to remove items older than 30 days from trash
function cleanupOldTrash(){
  // iterate over all keys and cleanup for any logged-in user data too (safety)
  for(let i=0;i<localStorage.length;i++){
    const key = localStorage.key(i);
    if(!key || !key.startsWith('trash_')) continue;
    try{
      const arr = JSON.parse(localStorage.getItem(key) || '[]');
      const THIRTY = 30 * 24 * 60 * 60 * 1000;
      const cleaned = arr.filter(it => !(it.deletedAt && (Date.now() - it.deletedAt > THIRTY)));
      if(cleaned.length !== arr.length) localStorage.setItem(key, JSON.stringify(cleaned));
    }catch(e){ /* ignore malformed */ }
  }
}

// On initial load cleanup and bind events for modal backdrop click
window.addEventListener('click', (e)=>{
  if(e.target === trashModal) closeTrashModal();
});

// Accessibility: close trash modal via close button (bind after DOM ready)
document.addEventListener('DOMContentLoaded', ()=>{
  document.getElementById('closeTrash').addEventListener('click', closeTrashModal);
});
