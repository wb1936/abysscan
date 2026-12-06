// A stuck request or a slow download must not keep server.close() waiting: on the VM that ran into systemd's 30 s stop timeout
// (SIGKILL, then 30 s of 502s). close() cuts what is still open after a short grace.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import http from 'node:http';
import { createAppServer } from '../server.mjs';

test('close() finishes within a few seconds although a request never completes and a download is never read', async () => {
  const server = createAppServer({ templateShellsEnabled: false });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const stuck = net.connect(port, '127.0.0.1');
  stuck.on('error', () => {});
  stuck.write('GET /api/health HTTP/1.1\r\nHost: 127.0.0.1\r\n'); // the headers never finish
  const slow = http.get({ port, host: '127.0.0.1', path: '/ui/job/ocean-show.mjs' }, res => res.pause());
  slow.on('error', () => {});
  await new Promise(resolve => setTimeout(resolve, 300));
  const started = Date.now();
  await new Promise(resolve => server.close(resolve));
  const took = Date.now() - started;
  stuck.destroy();
  slow.destroy();
  assert.ok(took < 8000, `close() took ${took} ms`);
});
