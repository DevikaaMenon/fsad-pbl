// API playground: lets users try every HTTP method without touching real data.
//   ALL  /api/playground/echo        -> reflects the request back (method, query, headers, body)
//   /api/playground/items            -> a tiny to-do list, kept in memory per user
//        GET (list), POST (create), GET/PUT/PATCH/DELETE /:id, POST /reset
const express = require('express');
const { createError } = require('../utils/http');

const router = express.Router();
const MAX_ITEMS = 50;
const ALLOW = 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS';

// userId -> { nextId, items: Map<number, item> }
const sandboxes = new Map();

function freshSandbox() {
  const now = new Date().toISOString();
  return {
    nextId: 3,
    items: new Map([
      [1, { id: 1, title: 'Book the seminar hall', done: false, createdAt: now, updatedAt: now }],
      [2, { id: 2, title: 'Print event posters', done: true, createdAt: now, updatedAt: now }],
    ]),
  };
}

function sandboxFor(req) {
  const key = String(req.user._id);
  if (!sandboxes.has(key)) sandboxes.set(key, freshSandbox());
  return sandboxes.get(key);
}

function findItem(req) {
  const id = Number(req.params.id);
  const item = Number.isInteger(id) ? sandboxFor(req).items.get(id) : undefined;
  if (!item) throw createError(404, `No item with id ${req.params.id}`);
  return item;
}

// validates a body; `partial` (PATCH) allows missing fields
function readFields(body, partial) {
  const errors = {};
  const out = {};
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw createError(400, 'Send a JSON object, e.g. { "title": "..." }');
  }
  if (body.title !== undefined || !partial) {
    if (typeof body.title !== 'string' || !body.title.trim()) errors.title = 'title is required (non-empty string)';
    else if (body.title.trim().length > 100) errors.title = 'title must be at most 100 characters';
    else out.title = body.title.trim();
  }
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') errors.done = 'done must be true or false';
    else out.done = body.done;
  } else if (!partial) {
    out.done = false; // PUT replaces the whole item, so a missing field goes back to its default
  }
  if (Object.keys(errors).length) throw createError(400, 'Validation failed', errors);
  if (partial && !Object.keys(out).length) throw createError(400, 'Nothing to update: send title and/or done');
  return out;
}

// ---- echo ----
router.all('/echo', (req, res) => {
  res.set('Allow', ALLOW);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const pickHeaders = ['content-type', 'content-length', 'accept', 'user-agent', 'x-demo-header'];
  const headers = {};
  pickHeaders.forEach((h) => { if (req.headers[h]) headers[h] = req.headers[h]; });
  res.json({
    method: req.method,
    path: req.originalUrl,
    query: req.query,
    headers,
    body: req.body && Object.keys(req.body).length ? req.body : null,
    receivedAt: new Date().toISOString(),
    note: 'This endpoint changes nothing. It shows exactly what the server received.',
  });
});

// ---- sandbox items ----
router.options(['/items', '/items/:id'], (req, res) => {
  res.set('Allow', req.params.id ? 'GET, HEAD, PUT, PATCH, DELETE, OPTIONS' : 'GET, HEAD, POST, OPTIONS').status(204).end();
});

router.get('/items', (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  let items = [...sandboxFor(req).items.values()];
  if (q) items = items.filter((i) => i.title.toLowerCase().includes(q));
  if (req.query.done === 'true' || req.query.done === 'false') items = items.filter((i) => String(i.done) === req.query.done);
  res.set('X-Total-Count', String(items.length)).json(items);
});

router.get('/items/:id', (req, res) => res.json(findItem(req)));

router.post('/items', (req, res) => {
  const box = sandboxFor(req);
  if (box.items.size >= MAX_ITEMS) throw createError(409, `The sandbox holds at most ${MAX_ITEMS} items. POST /playground/reset to start over.`);
  const fields = readFields(req.body, false);
  const now = new Date().toISOString();
  const item = { id: box.nextId, ...fields, createdAt: now, updatedAt: now };
  box.items.set(item.id, item);
  box.nextId += 1;
  res.status(201).location(`/api/playground/items/${item.id}`).json(item);
});

router.put('/items/:id', (req, res) => {
  const item = findItem(req);
  const fields = readFields(req.body, false);
  Object.assign(item, { title: fields.title, done: fields.done, updatedAt: new Date().toISOString() });
  res.json(item);
});

router.patch('/items/:id', (req, res) => {
  const item = findItem(req);
  Object.assign(item, readFields(req.body, true), { updatedAt: new Date().toISOString() });
  res.json(item);
});

router.delete('/items/:id', (req, res) => {
  const item = findItem(req);
  sandboxFor(req).items.delete(item.id);
  res.status(204).end();
});

router.post('/reset', (req, res) => {
  sandboxes.set(String(req.user._id), freshSandbox());
  res.json({ message: 'Sandbox reset to its two starter items', items: [...sandboxFor(req).items.values()] });
});

module.exports = router;
