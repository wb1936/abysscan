// Detonation HTTP routes (docs/SPEC.md 4.2, 15.4). `handle` returns true when it answered the request, so server.mjs can
// dispatch to it before its own routes. Multipart is parsed here without dependencies; the upload cap is enforced while streaming.
import { JobError, createJobController } from './jobs.mjs';

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
const MULTIPART_SLACK_BYTES = 64 * 1024;
const MAX_PARTS = 8;
const MAX_PART_HEADER_BYTES = 8 * 1024;
const ROUTE_RE = /^\/api\/jobs\/(j-[0-9a-f]{16})(?:\/(events)|\/artifacts\/([^/]+))?$/;
const ARTIFACT_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const ARTIFACT_TYPES = {
  png: 'image/png', svg: 'image/svg+xml', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8',
};
const API_CSP = "default-src 'none'; frame-ancestors 'none'";
const ARTIFACT_CSP = "default-src 'none'; style-src 'unsafe-inline'; sandbox; frame-ancestors 'none'";
const LOOPBACK_PEERS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const securityHeaders = (csp = API_CSP) => ({
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': csp,
});

function sendJson(response, status, value, headers = {}) {
  const body = JSON.stringify(value);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), ...securityHeaders(), ...headers });
  response.end(body);
}

// Replies sent before the request body is read close the connection so the rest of the upload is dropped.
const sendEarly = (response, status, error, headers = {}) => sendJson(response, status, { error }, { Connection: 'close', ...headers });

function originAllowed(request, publicOrigin, required) {
  const origin = request.headers.origin;
  if (origin === undefined) return !required;
  if (publicOrigin && origin === publicOrigin) return true;
  const host = request.headers.host;
  return typeof host === 'string' && /^127\.0\.0\.1:\d+$/.test(host) && origin === `http://${host}`;
}

// Behind Caddy the peer is loopback and the last X-Forwarded-For entry is the address Caddy saw.
function clientIp(request) {
  const peer = request.socket.remoteAddress ?? '';
  if (!LOOPBACK_PEERS.has(peer)) return peer;
  return String(request.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim() || peer;
}

function bearerToken(request) {
  return /^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1] ?? null;
}

// Resolves with the body, or null once it passes `cap` (the rest is dropped) or the client goes away.
const readBody = (request, cap) => new Promise((resolve, reject) => {
  const declared = Number(request.headers['content-length']);
  if (declared > cap) { resolve(null); return; }
  const chunks = [];
  let size = 0;
  let over = false;
  request.on('data', chunk => {
    if (over) return;
    size += chunk.length;
    if (size > cap) { over = true; chunks.length = 0; resolve(null); } else chunks.push(chunk);
  });
  request.on('end', () => resolve(over ? null : Buffer.concat(chunks)));
  request.on('error', reject);
  request.on('close', () => resolve(null));
});

/** Parts `{name, filename, data}` of a multipart/form-data body, or null when it is malformed. */
export function parseMultipart(body, boundary) {
  const delimiter = Buffer.from(`--${boundary}`);
  const parts = [];
  let position = body.indexOf(delimiter);
  while (position !== -1 && parts.length < MAX_PARTS) {
    position += delimiter.length;
    const marker = body.toString('latin1', position, position + 2);
    if (marker === '--') return parts;
    if (marker !== '\r\n') return null;
    const headerEnd = body.indexOf('\r\n\r\n', position + 2);
    if (headerEnd === -1 || headerEnd - position > MAX_PART_HEADER_BYTES) return null;
    const next = body.indexOf(`\r\n--${boundary}`, headerEnd + 4);
    if (next === -1) return null;
    const disposition = /^content-disposition:\s*form-data;(.*)$/im.exec(body.toString('latin1', position + 2, headerEnd))?.[1] ?? '';
    parts.push({
      name: /(?:^|[;\s])name="([^"]*)"/.exec(disposition)?.[1],
      filename: /(?:^|[;\s])filename="([^"]*)"/.exec(disposition)?.[1],
      data: body.subarray(headerEnd + 4, next),
    });
    position = next + 2;
  }
  return null;
}

/**
 * `controller` defaults to a job controller built on first use from `env`; with DETONATION_ENABLED=true it is built
 * and started at once. `maxUploadBytes` is injectable for tests.
 */
export function createDetonationRoutes({ env = process.env, controller: provided, maxUploadBytes = MAX_UPLOAD_BYTES, publicOrigin: fixedOrigin, ...controllerOptions } = {}) {
  let controller = provided;
  const streams = new Set();
  const getController = () => (controller ??= createJobController({ env, ...controllerOptions }));
  if (!provided && env.DETONATION_ENABLED === 'true') getController().start().catch(error => console.error(`Detonation controller failed to start: ${error?.name ?? 'Error'}`));

  async function createJob(request, response) {
    const jobs = getController();
    const ip = clientIp(request);
    const refusal = jobs.admit(ip);
    if (refusal) { sendEarly(response, refusal.status, refusal.message); return; }
    const type = String(request.headers['content-type'] ?? '');
    const boundary = /^multipart\/form-data\s*;.*boundary=(?:"([^"]{1,70})"|([^;\s]{1,70}))/i.exec(type);
    if (!boundary) { sendEarly(response, 400, 'Expected a multipart/form-data upload.'); return; }
    const body = await readBody(request, maxUploadBytes + MULTIPART_SLACK_BYTES);
    if (body === null) { sendEarly(response, 413, 'The file is over 100 MB.'); return; }
    const parts = parseMultipart(body, boundary[1] ?? boundary[2]);
    const file = parts?.find(part => part.name === 'file' && part.filename !== undefined);
    const consent = parts?.find(part => part.name === 'consent');
    if (!file || file.data.length === 0) { sendJson(response, 400, { error: 'Send one non-empty file in the "file" field.' }); return; }
    if (consent?.data.toString('utf8') !== 'true') { sendJson(response, 400, { error: 'Consent is required.' }); return; }
    if (file.data.length > maxUploadBytes) { sendJson(response, 413, { error: 'The file is over 100 MB.' }); return; }
    try {
      sendJson(response, 202, jobs.submit({ file: file.data, claimedName: file.filename, ip }));
    } catch (error) {
      if (!(error instanceof JobError)) throw error;
      sendJson(response, error.status, { error: error.message });
    }
  }

  function streamEvents(request, response, job) {
    response.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', ...securityHeaders() });
    const last = Number.parseInt(request.headers['last-event-id'] ?? '', 10);
    streams.add(response);
    const unsubscribe = getController().subscribe(job, last > 0 ? last : 0, record => {
      if (record === null) response.end();
      else response.write(`id: ${record.id}\nevent: ${record.event}\ndata: ${JSON.stringify(record.data)}\n\n`);
    });
    response.on('close', () => { streams.delete(response); unsubscribe(); });
  }

  function sendArtifact(response, job, name) {
    const extension = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
    const data = ARTIFACT_NAME_RE.test(name) && name.includes('.') ? getController().artifact(job, name) : null;
    if (!data || !(extension in ARTIFACT_TYPES)) { sendJson(response, 404, { error: 'Not found.' }); return; }
    response.writeHead(200, {
      'Content-Type': ARTIFACT_TYPES[extension], 'Content-Length': data.length, ...securityHeaders(ARTIFACT_CSP),
      'Content-Disposition': extension === 'png' ? 'inline' : `attachment; filename="${name}"`,
    });
    response.end(data);
  }

  async function handle(request, response, pathname, { publicOrigin = fixedOrigin, buildId } = {}) {
    const match = ROUTE_RE.exec(pathname);
    const route = pathname === '/api/jobs' ? 'create' : match ? 'job' : pathname === '/api/ocean' ? 'ocean' : pathname === '/api/health' && env.DETONATION_ENABLED === 'true' ? 'health' : null;
    if (!route) return false;
    const post = route === 'create';
    if (!originAllowed(request, publicOrigin, post)) { sendEarly(response, 403, 'Trusted application origin required.'); return true; }
    if (request.method !== (post ? 'POST' : 'GET')) { sendEarly(response, 405, 'Method not allowed.', { Allow: post ? 'POST' : 'GET' }); return true; }
    if (post) { await createJob(request, response); return true; }
    if (route === 'ocean') { sendJson(response, 200, getController().oceanView()); return true; }
    if (route === 'health') { sendJson(response, 200, { ok: true, buildId, ...getController().health() }); return true; }
    const jobs = getController();
    const token = bearerToken(request);
    const job = jobs.getJob(match[1]);
    if (!job || !token || !jobs.authorise(job, token)) { sendJson(response, 401, { error: 'A valid job token is required.' }, { 'WWW-Authenticate': 'Bearer' }); return true; }
    if (match[2]) streamEvents(request, response, job);
    else if (match[3] !== undefined) sendArtifact(response, job, match[3]);
    else sendJson(response, 200, jobs.status(job));
    return true;
  }

  return {
    handle,
    get controller() { return getController(); },
    stop() {
      controller?.stop();
      for (const response of streams) response.end();
    },
  };
}
