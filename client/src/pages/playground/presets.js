// Example requests and reference data for the API playground.

export const METHODS = [
  { name: 'GET', purpose: 'Read a resource or a list', body: false, safe: true, idempotent: true, status: 200, statusText: 'OK' },
  { name: 'HEAD', purpose: 'Same as GET, but headers only', body: false, safe: true, idempotent: true, status: 200, statusText: 'OK' },
  { name: 'POST', purpose: 'Create something new / run an action', body: true, safe: false, idempotent: false, status: 201, statusText: 'Created' },
  { name: 'PUT', purpose: 'Replace a whole resource', body: true, safe: false, idempotent: true, status: 200, statusText: 'OK' },
  { name: 'PATCH', purpose: 'Change some fields of a resource', body: true, safe: false, idempotent: false, status: 200, statusText: 'OK' },
  { name: 'DELETE', purpose: 'Remove a resource', body: false, safe: false, idempotent: true, status: 204, statusText: 'No Content' },
  { name: 'OPTIONS', purpose: 'Ask which methods a URL allows', body: false, safe: true, idempotent: true, status: 204, statusText: 'No Content' },
];

export const PRESETS = [
  {
    title: 'Sandbox to-do list',
    hint: 'Your own practice data, kept in server memory. Safe to change.',
    items: [
      { id: 'list', method: 'GET', path: '/playground/items', label: 'List items', note: 'GET reads data. Try adding ?done=false or ?q=book to the URL to filter with query parameters. The X-Total-Count header holds the count.' },
      { id: 'one', method: 'GET', path: '/playground/items/1', label: 'Get one item', note: 'The id in the URL (a route parameter, req.params.id in Express) picks a single resource.' },
      { id: 'create', method: 'POST', path: '/playground/items', label: 'Create an item', body: { title: 'Order trophies for the hackathon', done: false }, note: 'POST creates a new resource. The server answers 201 Created and a Location header pointing to the new item. Send it twice and you get two items: POST is not idempotent.' },
      { id: 'replace', method: 'PUT', path: '/playground/items/1', label: 'Replace an item', body: { title: 'Book the main auditorium', done: true }, note: 'PUT replaces the whole item. Leave out "done" and it goes back to false. Sending the same PUT again changes nothing more: PUT is idempotent.' },
      { id: 'patch', method: 'PATCH', path: '/playground/items/2', label: 'Update one field', body: { done: false }, note: 'PATCH changes only the fields you send. The title stays as it was.' },
      { id: 'delete', method: 'DELETE', path: '/playground/items/2', label: 'Delete an item', note: 'DELETE removes the item and answers 204 No Content (an empty body). Send it again and you get 404: the item is already gone.' },
      { id: 'head', method: 'HEAD', path: '/playground/items', label: 'Headers only', note: 'HEAD runs the GET handler but the server sends back only the headers. Useful to check whether something exists, or its size, without downloading it.' },
      { id: 'options', method: 'OPTIONS', path: '/playground/items/1', label: 'Allowed methods', note: 'OPTIONS asks the server what you can do with a URL. Look for the Allow header in the response headers.' },
      { id: 'reset', method: 'POST', path: '/playground/reset', label: 'Reset the sandbox', note: 'POST is also used for actions that are not plain CRUD, like this reset.' },
    ],
  },
  {
    title: 'Echo',
    hint: 'Shows exactly what the server received.',
    items: [
      { id: 'echo-get', method: 'GET', path: '/playground/echo?club=coding&page=2', label: 'Query string', note: 'Everything after ? is the query string. Express parses it into req.query.' },
      { id: 'echo-post', method: 'POST', path: '/playground/echo', label: 'JSON body', body: { name: 'Priya', interests: ['debate', 'coding'], year: 2 }, note: 'The JSON body arrives as req.body after the express.json() middleware parses it. Custom request headers (X-Demo-Header) show up too.' },
      { id: 'echo-delete', method: 'DELETE', path: '/playground/echo', label: 'Any method', note: 'The same URL can answer every method. Express routes by method + path (router.all here).' },
    ],
  },
  {
    title: 'Real ClubHub API',
    hint: 'Live data, read-only examples.',
    items: [
      { id: 'clubs', method: 'GET', path: '/clubs?category=Technical', label: 'Technical clubs', note: 'The same endpoint the Clubs page uses, filtered with a query parameter.' },
      { id: 'events', method: 'GET', path: '/events?when=upcoming', label: 'Upcoming events', note: 'Events come back sorted by date, with registration counts added by the server.' },
      { id: 'stats', method: 'GET', path: '/stats', label: 'Dashboard numbers', note: 'These numbers depend on who is signed in, which is why the dashboard looks different for each role.' },
      { id: 'notifs', method: 'GET', path: '/notifications', label: 'My notifications', note: 'Only ever returns the signed-in user\'s own notifications.' },
      { id: 'search', method: 'GET', path: '/search?q=code', label: 'Search', note: 'The top-bar search calls this as you type.' },
    ],
  },
  {
    title: 'Errors and status codes',
    hint: 'What the API does when something is wrong.',
    items: [
      { id: 'e404', method: 'GET', path: '/playground/items/999', label: '404 Not Found', note: 'Asking for something that does not exist.' },
      { id: 'e400', method: 'POST', path: '/playground/items', label: '400 Bad Request', body: { title: '', done: 'maybe' }, note: 'Invalid input. The response lists what is wrong with each field under "details".' },
      { id: 'e403', method: 'GET', path: '/users', label: '403 Forbidden', note: 'Only admins may list user accounts. Signed in as an admin you get 200; anyone else gets 403.' },
      { id: 'e404b', method: 'GET', path: '/does-not-exist', label: 'Unknown route', note: 'Requests that match no route fall through to the notFound middleware.' },
    ],
  },
];

// a minimal Express handler for each method, shown in the "Express route" tab
const SERVER = {
  GET: `// read: list or one item
router.get('/items', (req, res) => {
  res.json(items);                       // 200 OK
});

router.get('/items/:id', (req, res) => {
  const item = items.get(Number(req.params.id));
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});`,
  HEAD: `// Express answers HEAD with the GET handler,
// then drops the body and keeps the headers.
router.get('/items', (req, res) => {
  res.set('X-Total-Count', String(items.size)).json([...items.values()]);
});`,
  POST: `// create
router.post('/items', (req, res) => {
  const { title, done = false } = req.body;  // parsed by express.json()
  if (!title) return res.status(400).json({ error: 'title is required' });
  const item = { id: nextId++, title, done };
  items.set(item.id, item);
  res.status(201)                          // 201 Created
     .location(\`/api/playground/items/\${item.id}\`)
     .json(item);
});`,
  PUT: `// replace the whole item
router.put('/items/:id', (req, res) => {
  const item = items.get(Number(req.params.id));
  if (!item) return res.status(404).json({ error: 'Not found' });
  const { title, done = false } = req.body;  // missing fields go back to defaults
  Object.assign(item, { title, done });
  res.json(item);
});`,
  PATCH: `// change only the fields that were sent
router.patch('/items/:id', (req, res) => {
  const item = items.get(Number(req.params.id));
  if (!item) return res.status(404).json({ error: 'Not found' });
  if (req.body.title !== undefined) item.title = req.body.title;
  if (req.body.done !== undefined) item.done = req.body.done;
  res.json(item);
});`,
  DELETE: `// remove
router.delete('/items/:id', (req, res) => {
  if (!items.delete(Number(req.params.id))) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.status(204).end();                   // 204 No Content
});`,
  OPTIONS: `// tell the client which methods this URL supports
router.options('/items/:id', (req, res) => {
  res.set('Allow', 'GET, HEAD, PUT, PATCH, DELETE, OPTIONS')
     .status(204)
     .end();
});`,
};

export function serverCode(method) {
  return SERVER[method] || '';
}
