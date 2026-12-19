'use strict';
const $ = id => document.getElementById(id);
const USERS = [
  { id: 'ayush', name: 'Ayush Kumar Tiwari', email: 'ayush@ajaia.demo' },
  { id: 'priya', name: 'Priya Sharma', email: 'priya@ajaia.demo' },
  { id: 'rahul', name: 'Rahul Verma', email: 'rahul@ajaia.demo' },
];
let currentUser = localStorage.getItem('ajaia-user') || 'ayush';
let docs = [], current = null, useLocal = false, saveTimer = null;

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- local fallback (static hosting: no /api) ---------- */
const LS_KEY = 'ajaia-docs-db-v1';
function localDb() {
  try { const db = JSON.parse(localStorage.getItem(LS_KEY)); if (db) return db; } catch (_) {}
  const now = new Date().toISOString();
  const db = { documents: [
    { id: 'doc-welcome', title: 'Welcome to Ajaia Docs', ownerId: 'ayush',
      shares: [{ userId: 'priya', role: 'editor' }], createdAt: now, updatedAt: now,
      content: '<h1>Welcome to Ajaia Docs</h1><p>This is a <b>lightweight collaborative editor</b> built for the Ajaia assignment.</p><ul><li>Create and rename documents</li><li>Format with <b>bold</b>, <i>italic</i>, <u>underline</u>, headings and lists</li><li>Upload a .txt or .md file</li><li>Share with Priya or Rahul, then switch user to see <b>Shared with me</b></li></ul>' },
    { id: 'doc-product-notes', title: 'Product notes (shared with Ayush)', ownerId: 'priya',
      shares: [{ userId: 'ayush', role: 'viewer' }], createdAt: now, updatedAt: now,
      content: '<h2>Product notes</h2><p>Priya owns this and shared it with Ayush as a <b>viewer</b> — read-only for Ayush. Switch to Priya to edit.</p>' },
  ] };
  localStorage.setItem(LS_KEY, JSON.stringify(db));
  return db;
}
const localSave = db => localStorage.setItem(LS_KEY, JSON.stringify(db));
const accessOf = (d, uid) => d.ownerId === uid ? 'owner'
  : ((d.shares.find(s => s.userId === uid) || {}).role || null);
const decorate = d => ({ ...d, access: accessOf(d, currentUser),
  ownerName: (USERS.find(u => u.id === d.ownerId) || {}).name || d.ownerId });

function textToHtml(text, md) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const out = []; let list = null;
  const close = () => { if (list) { out.push('</' + list + '>'); list = null; } };
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) { close(); continue; }
    if (md) {
      const h = line.match(/^(#{1,3})\s+(.*)/);
      if (h) { close(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
      const ul = line.match(/^[-*]\s+(.*)/);
      if (ul) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(ul[1])}</li>`); continue; }
      const ol = line.match(/^\d+[.)]\s+(.*)/);
      if (ol) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(ol[1])}</li>`); continue; }
    }
    close(); out.push(`<p>${inline(line)}</p>`);
  }
  close();
  return out.join('') || '<p></p>';
}

async function localApi(method, path, body) {
  const db = localDb();
  const fail = m => { throw new Error(m); };
  if (path === '/api/documents' && method === 'GET')
    return { documents: db.documents.filter(d => accessOf(d, currentUser)).map(decorate)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) };
  if (path === '/api/documents' && method === 'POST') {
    const now = new Date().toISOString();
    const doc = { id: 'doc-' + Math.random().toString(36).slice(2, 10),
      title: (body.title || 'Untitled document').trim() || 'Untitled document',
      content: body.content || '<p></p>', ownerId: currentUser, shares: [],
      createdAt: now, updatedAt: now };
    db.documents.push(doc); localSave(db);
    return { document: decorate(doc) };
  }
  if (path === '/api/upload') {
    const ext = (body.filename.match(/\.(txt|md)$/i) || [])[0];
    if (!ext) fail('Only .txt and .md files are supported.');
    if (!body.content.trim()) fail('File is empty.');
    const title = body.filename.replace(/\.(txt|md)$/i, '').replace(/[-_]+/g, ' ');
    return localApi('POST', '/api/documents',
      { title, content: textToHtml(body.content, /\.md$/i.test(body.filename)) });
  }
  const m = path.match(/^\/api\/documents\/([\w-]+)(\/share)?$/);
  if (m) {
    const doc = db.documents.find(d => d.id === m[1]);
    if (!doc) fail('Document not found.');
    const access = accessOf(doc, currentUser);
    if (!access) fail('You do not have access to this document.');
    if (!m[2] && method === 'PUT') {
      if (access === 'viewer') fail('Viewers cannot edit this document.');
      if (body.title !== undefined) {
        if (!body.title.trim()) fail('Title cannot be empty.');
        doc.title = body.title.trim();
      }
      if (body.content !== undefined) doc.content = body.content;
      doc.updatedAt = new Date().toISOString(); localSave(db);
      return { document: decorate(doc) };
    }
    if (!m[2] && method === 'DELETE') {
      if (access !== 'owner') fail('Only the owner can delete this document.');
      db.documents = db.documents.filter(d => d.id !== doc.id); localSave(db);
      return { ok: true };
    }
    if (m[2]) {
      if (access !== 'owner') fail('Only the owner can change sharing.');
      const target = USERS.find(u => u.email === String(body.email || '').toLowerCase());
      if (!target) fail('No seeded user with that email. Try priya@ajaia.demo or rahul@ajaia.demo.');
      if (target.id === doc.ownerId) fail('The owner already has full access.');
      doc.shares = doc.shares.filter(s => s.userId !== target.id);
      if (body.role) doc.shares.push({ userId: target.id, role: body.role });
      doc.updatedAt = new Date().toISOString(); localSave(db);
      return { document: decorate(doc) };
    }
  }
  fail('Not found');
}

/* ---------- API wrapper ---------- */
async function api(method, path, body) {
  if (useLocal) return localApi(method, path, body || {});
  try {
    const r = await fetch(path, { method,
      headers: { 'Content-Type': 'application/json', 'x-user-id': currentUser },
      body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || ('Request failed (' + r.status + ')'));
    return data;
  } catch (e) {
    if (e instanceof TypeError) { // no server (static file hosting)
      useLocal = true; $('mode').textContent = 'Demo mode: saved in this browser';
      return localApi(method, path, body || {});
    }
    throw e;
  }
}

/* ---------- UI ---------- */
function renderList() {
  const q = $('search').value.toLowerCase();
  const fill = (el, items) => {
    el.innerHTML = items.length ? '' : '<li class="none">None yet</li>';
    for (const d of items) {
      const li = document.createElement('li');
      if (current && d.id === current.id) li.className = 'active';
      li.innerHTML = '<span class="t"></span><span class="s"></span>';
      li.querySelector('.t').textContent = d.title;
      li.querySelector('.s').textContent =
        (d.access === 'owner' ? 'Owned by you' : `Owner: ${d.ownerName} · ${d.access}`) +
        ' · ' + new Date(d.updatedAt).toLocaleString();
      li.onclick = () => openDoc(d);
      el.appendChild(li);
    }
  };
  const visible = docs.filter(d => d.title.toLowerCase().includes(q));
  fill($('ownedList'), visible.filter(d => d.access === 'owner'));
  fill($('sharedList'), visible.filter(d => d.access !== 'owner'));
}

function openDoc(d) {
  current = d;
  $('empty').hidden = true; $('editorWrap').hidden = false;
  $('title').value = d.title;
  $('editor').innerHTML = d.content;
  const readOnly = d.access === 'viewer';
  $('editor').contentEditable = String(!readOnly);
  $('title').disabled = readOnly;
  $('accessBadge').textContent = d.access;
  $('shareBtn').disabled = d.access !== 'owner';
  $('deleteBtn').disabled = d.access !== 'owner';
  $('saveBtn').disabled = readOnly;
  document.querySelectorAll('.toolbar [data-cmd],.toolbar [data-block]')
    .forEach(b => b.disabled = readOnly);
  $('saveState').textContent = readOnly ? 'View only' : 'Saved';
  $('meta').textContent = `Owner: ${d.ownerName || d.ownerId} · Created ${new Date(d.createdAt).toLocaleString()} · Updated ${new Date(d.updatedAt).toLocaleString()}` +
    (d.shares.length ? ' · Shared with: ' + d.shares.map(s =>
      `${(USERS.find(u => u.id === s.userId) || {}).name} (${s.role})`).join(', ') : '');
  renderList();
}

async function refresh(openId) {
  const { documents } = await api('GET', '/api/documents');
  docs = documents;
  const target = docs.find(d => d.id === (openId || (current && current.id))) || docs[0];
  if (target) openDoc(target);
  else { current = null; $('editorWrap').hidden = true; $('empty').hidden = false; renderList(); }
}

async function save() {
  if (!current || current.access === 'viewer') return;
  $('saveState').textContent = 'Saving…';
  try {
    const { document: d } = await api('PUT', '/api/documents/' + current.id,
      { title: $('title').value, content: $('editor').innerHTML });
    current = { ...d, ownerName: current.ownerName };
    $('saveState').textContent = 'Saved ' + new Date().toLocaleTimeString();
    const { documents } = await api('GET', '/api/documents');
    docs = documents; renderList();
  } catch (e) { $('saveState').textContent = 'Save failed'; toast(e.message); }
}
const autosave = () => {
  if (!current || current.access === 'viewer') return;
  $('saveState').textContent = 'Unsaved changes';
  clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200);
};

$('userSelect').innerHTML = USERS.map(u =>
  `<option value="${u.id}">${u.name}</option>`).join('');
$('userSelect').value = currentUser;
$('userSelect').onchange = async e => {
  currentUser = e.target.value;
  localStorage.setItem('ajaia-user', currentUser);
  current = null;
  await refresh();
  toast('Now acting as ' + USERS.find(u => u.id === currentUser).name);
};
$('search').oninput = renderList;
$('newDoc').onclick = async () => {
  const { document: d } = await api('POST', '/api/documents',
    { title: 'Untitled document', content: '<p>Start writing…</p>' });
  await refresh(d.id); $('title').select();
};
$('upload').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  if (!/\.(txt|md)$/i.test(file.name)) return toast('Only .txt and .md files are supported.');
  if (file.size > 500000) return toast('File too large (max 500 KB).');
  try {
    const content = await file.text();
    const { document: d } = await api('POST', '/api/upload', { filename: file.name, content });
    await refresh(d.id);
    toast('Uploaded as a new document: ' + d.title);
  } catch (err) { toast(err.message); }
};
$('editor').addEventListener('input', autosave);
$('title').addEventListener('input', autosave);
$('saveBtn').onclick = save;
document.querySelectorAll('.toolbar [data-cmd]').forEach(b =>
  b.onclick = () => { document.execCommand(b.dataset.cmd); $('editor').focus(); autosave(); });
document.querySelectorAll('.toolbar [data-block]').forEach(b =>
  b.onclick = () => { document.execCommand('formatBlock', false, b.dataset.block); $('editor').focus(); autosave(); });
$('deleteBtn').onclick = async () => {
  if (!current || !confirm('Delete "' + current.title + '"?')) return;
  await api('DELETE', '/api/documents/' + current.id);
  current = null; await refresh(); toast('Document deleted');
};

/* sharing */
function renderShares() {
  $('shareList').innerHTML = current.shares.length ? '' :
    '<p class="hint">Not shared with anyone yet.</p>';
  for (const s of current.shares) {
    const u = USERS.find(x => x.id === s.userId);
    const row = document.createElement('div'); row.className = 'share-row';
    row.innerHTML = `<span>${u.name} (${u.email}) — <b>${s.role}</b></span>`;
    const btn = document.createElement('button'); btn.textContent = 'Revoke';
    btn.onclick = async () => {
      const { document: d } = await api('POST', `/api/documents/${current.id}/share`,
        { email: u.email, role: null });
      current = { ...d, ownerName: current.ownerName };
      renderShares(); await refresh(current.id); toast('Access revoked for ' + u.name);
    };
    row.appendChild(btn); $('shareList').appendChild(row);
  }
}
$('shareBtn').onclick = () => { $('shareError').textContent = ''; renderShares(); $('shareDialog').showModal(); };
$('shareSubmit').onclick = async e => {
  e.preventDefault();
  try {
    const { document: d } = await api('POST', `/api/documents/${current.id}/share`,
      { email: $('shareEmail').value.trim(), role: $('shareRole').value });
    current = { ...d, ownerName: current.ownerName };
    $('shareEmail').value = ''; $('shareError').textContent = '';
    renderShares(); await refresh(current.id);
    toast('Sharing updated');
  } catch (err) { $('shareError').textContent = err.message; }
};

refresh().catch(e => toast(e.message));
