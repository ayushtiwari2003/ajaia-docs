'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const USERS = [
  { id: 'ayush', name: 'Ayush Kumar Tiwari', email: 'ayush@ajaia.demo' },
  { id: 'priya', name: 'Priya Sharma', email: 'priya@ajaia.demo' },
  { id: 'rahul', name: 'Rahul Verma', email: 'rahul@ajaia.demo' },
];

function seed() {
  const now = new Date().toISOString();
  return {
    users: USERS,
    documents: [
      {
        id: 'doc-welcome', title: 'Welcome to Ajaia Docs',
        content: '<h1>Welcome to Ajaia Docs</h1><p>This is a <b>lightweight collaborative editor</b> built for the Ajaia Full Stack Product Engineer assignment.</p><p>Try it:</p><ul><li>Create and rename documents</li><li>Format with <b>bold</b>, <i>italic</i>, <u>underline</u>, headings and lists</li><li>Upload a .txt or .md file to turn it into a document</li><li>Share this document with Priya or Rahul, then switch user (top right) to see it under <b>Shared with me</b></li></ul>',
        ownerId: 'ayush', shares: [{ userId: 'priya', role: 'editor' }],
        createdAt: now, updatedAt: now,
      },
      {
        id: 'doc-product-notes', title: 'Product notes (shared with Ayush)',
        content: '<h2>Product notes</h2><p>Priya owns this document and shared it with Ayush as a <b>viewer</b>, so Ayush can read but not edit it. Switch to Priya to edit or change sharing.</p>',
        ownerId: 'priya', shares: [{ userId: 'ayush', role: 'viewer' }],
        createdAt: now, updatedAt: now,
      },
    ],
  };
}

class Store {
  constructor(file) {
    this.file = file || process.env.DATA_FILE ||
      (process.env.VERCEL ? '/tmp/ajaia-db.json'
        : path.join(__dirname, '..', 'data', 'db.json'));
    this.db = this.load();
  }
  load() {
    try {
      const db = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (db && Array.isArray(db.documents) && Array.isArray(db.users)) return db;
    } catch (_) { /* first run */ }
    const db = seed();
    this.db = db; this.save();
    return db;
  }
  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.db, null, 2));
    } catch (_) { /* read-only FS: keep in-memory copy */ }
  }
  user(id) { return this.db.users.find(u => u.id === id) || null; }
  doc(id) { return this.db.documents.find(d => d.id === id) || null; }
  access(doc, userId) {
    if (!doc || !userId) return null;
    if (doc.ownerId === userId) return 'owner';
    const s = doc.shares.find(s => s.userId === userId);
    return s ? s.role : null; // 'editor' | 'viewer'
  }
  listFor(userId) {
    return this.db.documents
      .filter(d => this.access(d, userId))
      .map(d => ({ ...d, access: this.access(d, userId),
        ownerName: (this.user(d.ownerId) || {}).name || d.ownerId }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  create(ownerId, title, content) {
    const now = new Date().toISOString();
    const doc = {
      id: 'doc-' + crypto.randomUUID().slice(0, 8),
      title: cleanTitle(title), content: String(content || '<p></p>'),
      ownerId, shares: [], createdAt: now, updatedAt: now,
    };
    this.db.documents.push(doc); this.save();
    return doc;
  }
  update(doc, patch) {
    if (patch.title !== undefined) doc.title = cleanTitle(patch.title);
    if (patch.content !== undefined) doc.content = String(patch.content);
    doc.updatedAt = new Date().toISOString(); this.save();
    return doc;
  }
  remove(doc) {
    this.db.documents = this.db.documents.filter(d => d.id !== doc.id);
    this.save();
  }
  share(doc, userId, role) {
    doc.shares = doc.shares.filter(s => s.userId !== userId);
    if (role) doc.shares.push({ userId, role });
    doc.updatedAt = new Date().toISOString(); this.save();
    return doc;
  }
}

function cleanTitle(t) {
  const s = String(t || '').trim().slice(0, 120);
  return s || 'Untitled document';
}

/** Convert uploaded .txt/.md text into simple, safe HTML. */
function textToHtml(text, isMarkdown) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = s => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  const out = []; let list = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of String(text).replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) { closeList(); continue; }
    if (isMarkdown) {
      const h = line.match(/^(#{1,3})\s+(.*)/);
      if (h) { closeList(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
      const ul = line.match(/^[-*]\s+(.*)/);
      if (ul) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(ul[1])}</li>`); continue; }
      const ol = line.match(/^\d+[.)]\s+(.*)/);
      if (ol) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(ol[1])}</li>`); continue; }
    }
    closeList(); out.push(`<p>${inline(line)}</p>`);
  }
  closeList();
  return out.join('') || '<p></p>';
}

module.exports = { Store, USERS, seed, cleanTitle, textToHtml };
