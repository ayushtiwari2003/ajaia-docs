'use strict';
const fs = require('fs');
const path = require('path');
const { Store, textToHtml } = require('./store');

const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
let store;
const getStore = () => (store = store || new Store());

function send(res, status, body, type) {
  const data = type ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': type || 'application/json' });
  res.end(data);
}
const err = (res, status, message) => send(res, status, { error: message });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > 1024 * 1024) { reject(new Error('Body too large (max 1 MB)')); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (_) { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  const db = getStore();
  try {
    if (!p.startsWith('/api/')) { // static frontend
      const file = p === '/' ? 'index.html' : p.slice(1);
      if (!['index.html', 'styles.css', 'app.js'].includes(file)) return err(res, 404, 'Not found');
      return send(res, 200, fs.readFileSync(path.join(PUBLIC, file), 'utf8'),
        TYPES[path.extname(file)]);
    }

    const userId = req.headers['x-user-id'] || url.searchParams.get('user');
    const user = db.user(userId);
    if (p === '/api/users' && req.method === 'GET') return send(res, 200, { users: db.db.users });
    if (!user) return err(res, 401, 'Unknown user. Pick a seeded user (x-user-id header).');

    if (p === '/api/documents' && req.method === 'GET')
      return send(res, 200, { documents: db.listFor(user.id) });

    if (p === '/api/documents' && req.method === 'POST') {
      const b = await readBody(req);
      const doc = db.create(user.id, b.title, b.content);
      return send(res, 201, { document: { ...doc, access: 'owner' } });
    }

    if (p === '/api/upload' && req.method === 'POST') {
      const b = await readBody(req);
      const name = String(b.filename || '');
      const ext = path.extname(name).toLowerCase();
      if (!['.txt', '.md'].includes(ext))
        return err(res, 400, 'Only .txt and .md files are supported.');
      if (typeof b.content !== 'string' || !b.content.trim())
        return err(res, 400, 'File is empty.');
      if (b.content.length > 500000) return err(res, 400, 'File too large (max 500 KB of text).');
      const title = path.basename(name, ext).replace(/[-_]+/g, ' ').trim() || 'Uploaded document';
      const doc = db.create(user.id, title, textToHtml(b.content, ext === '.md'));
      return send(res, 201, { document: { ...doc, access: 'owner' } });
    }

    const m = p.match(/^\/api\/documents\/([\w-]+)(\/share)?$/);
    if (m) {
      const doc = db.doc(m[1]);
      if (!doc) return err(res, 404, 'Document not found.');
      const access = db.access(doc, user.id);
      if (!access) return err(res, 403, 'You do not have access to this document.');

      if (!m[2] && req.method === 'GET')
        return send(res, 200, { document: { ...doc, access,
          ownerName: (db.user(doc.ownerId) || {}).name } });

      if (!m[2] && req.method === 'PUT') {
        if (access === 'viewer') return err(res, 403, 'Viewers cannot edit this document.');
        const b = await readBody(req);
        if (b.title !== undefined && !String(b.title).trim())
          return err(res, 400, 'Title cannot be empty.');
        return send(res, 200, { document: { ...db.update(doc, b), access } });
      }

      if (!m[2] && req.method === 'DELETE') {
        if (access !== 'owner') return err(res, 403, 'Only the owner can delete this document.');
        db.remove(doc);
        return send(res, 200, { ok: true });
      }

      if (m[2] && req.method === 'POST') {
        if (access !== 'owner') return err(res, 403, 'Only the owner can change sharing.');
        const b = await readBody(req);
        const target = db.user(b.userId) ||
          db.db.users.find(u => u.email === String(b.email || '').toLowerCase());
        if (!target) return err(res, 400, 'No seeded user with that email. Try priya@ajaia.demo or rahul@ajaia.demo.');
        if (target.id === doc.ownerId) return err(res, 400, 'The owner already has full access.');
        if (!['viewer', 'editor', null].includes(b.role ?? null))
          return err(res, 400, 'Role must be viewer, editor, or null to revoke.');
        return send(res, 200, { document: { ...db.share(doc, target.id, b.role || null), access } });
      }
    }
    return err(res, 404, 'Not found');
  } catch (e) {
    return err(res, 400, e.message || 'Bad request');
  }
}

module.exports = { handler };
