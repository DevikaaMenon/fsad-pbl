import { Fragment, useState } from 'react';
import PropTypes from 'prop-types';
import { useOutletContext } from 'react-router-dom';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader } from '../../components/Bits.jsx';
import { METHODS, PRESETS, serverCode } from './presets.js';

const BASE = import.meta.env.VITE_API_URL || '/api';
const WITH_BODY = ['POST', 'PUT', 'PATCH'];

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// colour JSON: keys, strings, numbers, booleans/null (input is escaped first)
function highlight(json) {
  return escapeHtml(json).replace(
    /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
    (m, str, colon, bool, num) => {
      if (str) return colon ? `<span class="tok-key">${str}</span>${colon}` : `<span class="tok-str">${str}</span>`;
      if (bool) return `<span class="tok-bool">${bool}</span>`;
      return `<span class="tok-num">${num}</span>`;
    }
  );
}

function fetchSnippet(method, path, body) {
  const lines = [`const res = await fetch('${BASE}${path}', {`, `  method: '${method}',`, "  credentials: 'include', // sends the login cookie"];
  if (WITH_BODY.includes(method) && body.trim()) {
    lines.push("  headers: { 'Content-Type': 'application/json' },");
    lines.push(`  body: JSON.stringify(${body.trim().replace(/\n/g, '\n  ')}),`);
  }
  lines.push('});');
  lines.push(method === 'HEAD' || method === 'OPTIONS' || method === 'DELETE'
    ? 'console.log(res.status, [...res.headers]);'
    : 'const data = await res.json();\nconsole.log(res.status, data);');
  return lines.join('\n');
}

function curlSnippet(method, path, body) {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const parts = [`curl -i -X ${method} "${origin}${BASE}${path}"`, '  -b "clubhub_token=<your login cookie>"'];
  if (WITH_BODY.includes(method) && body.trim()) {
    parts.push('  -H "Content-Type: application/json"');
    parts.push(`  -d '${JSON.stringify(JSON.parse(body))}'`);
  }
  return parts.join(' \\\n');
}

function statusClass(status) {
  return `status status-${String(status)[0]}`;
}

function MethodReference({ current }) {
  return (
    <Card title="HTTP methods at a glance" flush>
      <div className="tablewrap">
        <table className="table method-table">
          <thead>
            <tr><th>Method</th><th>Used to</th><th>Body</th><th>Safe</th><th>Idempotent</th><th>Typical success</th></tr>
          </thead>
          <tbody>
            {METHODS.map((m) => (
              <tr key={m.name} className={m.name === current ? 'current' : undefined}>
                <td><span className={`method method-${m.name}`}>{m.name}</span></td>
                <td>{m.purpose}</td>
                <td>{m.body ? <span className="yes">Yes</span> : <span className="no">No</span>}</td>
                <td>{m.safe ? <span className="yes">Yes</span> : <span className="no">No</span>}</td>
                <td>{m.idempotent ? <span className="yes">Yes</span> : <span className="no">No</span>}</td>
                <td><span className={statusClass(m.status)}>{m.status} {m.statusText}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="footnote" style={{ padding: '0 20px 16px' }}>
        <strong>Safe</strong> = never changes data on the server. <strong>Idempotent</strong> = sending it twice leaves
        the server in the same state as sending it once (PUT the same item twice: still one item; POST twice: two items).
      </p>
    </Card>
  );
}
MethodReference.propTypes = { current: PropTypes.string.isRequired };

export default function Playground() {
  const { user } = useOutletContext();
  const [presetId, setPresetId] = useState(PRESETS[0].items[0].id);
  const [method, setMethod] = useState(PRESETS[0].items[0].method);
  const [path, setPath] = useState(PRESETS[0].items[0].path);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [bodyError, setBodyError] = useState('');
  const [respTab, setRespTab] = useState('body');
  const [codeTab, setCodeTab] = useState('fetch');
  const [history, setHistory] = useState([]);

  const allPresets = PRESETS.flatMap((g) => g.items);
  const preset = allPresets.find((p) => p.id === presetId);
  const hasBody = WITH_BODY.includes(method);

  function pick(p) {
    setPresetId(p.id);
    setMethod(p.method);
    setPath(p.path);
    setBody(p.body ? JSON.stringify(p.body, null, 2) : '');
    setBodyError('');
  }

  function edited() {
    setPresetId(null);
  }

  async function send(e) {
    e?.preventDefault();
    let payload;
    if (hasBody && body.trim()) {
      try {
        payload = JSON.stringify(JSON.parse(body));
      } catch {
        setBodyError('The body is not valid JSON. Check quotes and commas.');
        return;
      }
    }
    setBodyError('');
    setSending(true);
    const clean = `/${path.replace(/^\/+/, '')}`;
    const started = performance.now();
    try {
      const res = await fetch(BASE + clean, {
        method,
        credentials: 'include',
        headers: payload ? { 'Content-Type': 'application/json', 'X-Demo-Header': 'clubhub-playground' } : { 'X-Demo-Header': 'clubhub-playground' },
        body: payload,
      });
      const ms = Math.round(performance.now() - started);
      const text = method === 'HEAD' ? '' : await res.text();
      let pretty = text;
      let isJson = false;
      try { pretty = JSON.stringify(JSON.parse(text), null, 2); isJson = true; } catch { /* not JSON */ }
      const headers = [...res.headers.entries()].sort(([a], [b]) => a.localeCompare(b));
      const entry = { method, path: clean, status: res.status, statusText: res.statusText, ms, size: new Blob([text]).size, headers, pretty, isJson, at: Date.now() };
      setResult(entry);
      setRespTab(text ? 'body' : 'headers');
      setHistory((h) => [entry, ...h].slice(0, 10));
    } catch (err) {
      setResult({ method, path: clean, status: 0, statusText: 'Network error', ms: Math.round(performance.now() - started), size: 0, headers: [], pretty: err.message, isJson: false, at: Date.now() });
    } finally {
      setSending(false);
    }
  }

  let code = '';
  try {
    code = codeTab === 'fetch' ? fetchSnippet(method, `/${path.replace(/^\/+/, '')}`, body)
      : codeTab === 'curl' ? curlSnippet(method, `/${path.replace(/^\/+/, '')}`, body)
        : serverCode(method);
  } catch {
    code = '// Fix the JSON body to see this snippet';
  }

  return (
    <>
      <PageHeader title="API playground" subtitle="Send real HTTP requests to the ClubHub REST API and see exactly what comes back">
        <span className="pill pill-brand"><Icon name="shield" size={13} /> Signed in as {user.name}. Requests use your permissions</span>
      </PageHeader>

      <div className="play">
        <aside className="play-presets" aria-label="Example requests">
          {PRESETS.map((group) => (
            <div key={group.title} className="preset-group">
              <h3>{group.title}</h3>
              {group.hint && <p>{group.hint}</p>}
              {group.items.map((p) => (
                <button key={p.id} type="button" className={`preset${p.id === presetId ? ' on' : ''}`} onClick={() => pick(p)}>
                  <span className={`method method-${p.method}`}>{p.method}</span>
                  <span className="preset-label"><strong>{p.label}</strong><span>{p.path}</span></span>
                </button>
              ))}
            </div>
          ))}
        </aside>

        <div className="stackcol">
          <form className="card" onSubmit={send}>
            <div className="reqbar">
              <select
                className={`reqbar-method method-${method}`}
                value={method}
                onChange={(e) => { setMethod(e.target.value); edited(); }}
                aria-label="HTTP method"
              >
                {METHODS.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
              </select>
              <label className="reqbar-url">
                <span>{BASE}</span>
                <input value={path} onChange={(e) => { setPath(e.target.value); edited(); }} aria-label="Path" spellCheck={false} />
              </label>
              <button type="submit" className="btn btn-primary" disabled={sending}>
                {sending ? 'Sending…' : <>Send <Icon name="arrow" size={16} /></>}
              </button>
            </div>
            {preset?.note && <p className="explain"><strong>{preset.label}.</strong> {preset.note}</p>}
            <div className="card-head" style={{ borderTop: preset?.note ? 0 : '1px solid var(--line)' }}>
              <h2>Request body <span className="muted" style={{ fontWeight: 400, fontSize: '0.82rem' }}>JSON</span></h2>
              {!hasBody && <span className="countline">{method} requests don&apos;t send a body</span>}
            </div>
            <textarea
              className="code-area"
              value={hasBody ? body : ''}
              onChange={(e) => { setBody(e.target.value); edited(); }}
              placeholder={hasBody ? '{\n  "title": "Something to do"\n}' : `No body for ${method}`}
              disabled={!hasBody}
              spellCheck={false}
              aria-label="Request body"
            />
            {bodyError && <p className="alert" style={{ margin: 16 }}>{bodyError}</p>}
          </form>

          <Card
            title={(
              <div className="resp-meta">
                <h2>Response</h2>
                {result && (
                  <>
                    <span className={statusClass(result.status)}>{result.status} {result.statusText}</span>
                    <span><Icon name="clock" size={13} /> {result.ms} ms</span>
                    <span>{result.size} B</span>
                  </>
                )}
              </div>
            )}
            actions={result && (
              <div className="subtabs" role="tablist">
                <button type="button" role="tab" aria-selected={respTab === 'body'} className={`subtab${respTab === 'body' ? ' on' : ''}`} onClick={() => setRespTab('body')}>Body</button>
                <button type="button" role="tab" aria-selected={respTab === 'headers'} className={`subtab${respTab === 'headers' ? ' on' : ''}`} onClick={() => setRespTab('headers')}>Headers ({result.headers.length})</button>
              </div>
            )}
            flush
          >
            {!result ? (
              <p className="card-empty">Pick an example on the left or write your own request, then press <strong>Send</strong>.</p>
            ) : respTab === 'headers' ? (
              <dl className="headers">
                {result.headers.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
              </dl>
            ) : result.pretty ? (
              result.isJson
                // eslint-disable-next-line react/no-danger
                ? <pre className="codeblock" dangerouslySetInnerHTML={{ __html: highlight(result.pretty) }} />
                : <pre className="codeblock">{result.pretty}</pre>
            ) : (
              <p className="card-empty">No response body ({result.method === 'HEAD' ? 'HEAD returns headers only' : `status ${result.status}`}). See the Headers tab.</p>
            )}
          </Card>

          <Card
            title="Code"
            actions={(
              <div className="subtabs" role="tablist">
                {[['fetch', 'JavaScript fetch'], ['curl', 'curl'], ['server', 'Express route']].map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={codeTab === id} className={`subtab${codeTab === id ? ' on' : ''}`} onClick={() => setCodeTab(id)}>{label}</button>
                ))}
              </div>
            )}
            flush
          >
            <pre className="codeblock">{code}</pre>
          </Card>

          <MethodReference current={method} />

          {history.length > 0 && (
            <Card title="History" actions={<button type="button" className="textbtn" onClick={() => setHistory([])}>Clear</button>} flush>
              <div className="history">
                {history.map((h) => (
                  <button key={h.at} type="button" onClick={() => { setMethod(h.method); setPath(h.path.slice(1)); setResult(h); edited(); }}>
                    <span className={`method method-${h.method}`}>{h.method}</span>
                    <span className="path">{h.path}</span>
                    <span className={statusClass(h.status)}>{h.status}</span>
                    <span className="muted">{h.ms} ms</span>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
