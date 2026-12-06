// Drives the ocean show (ocean-show.mjs) from a threat search instead of a sandbox job: the clam seals the threat's name in,
// opens to its fish, the research and the scene writing stand in for the checks and the analysis, and the dive and the creature
// follow the depth and family the web check found. It polls GET /api/threats/status and turns each stage into the events the
// show already reads. No file exists: nothing is uploaded, downloaded or run.
import { DEPTH_INFO } from './state.mjs';

const POLL_MS = 1500;
// A build takes a minute or two. A poll that fails (a restart, a bad connection) is retried; a build the server forgot (a restart
// loses its in-memory job, so the status reads idle) is started once more; one that outlasts the deadline is given up on.
const MAX_POLL_FAILURES = 8;
const IDLE_POLLS_BEFORE_RESTART = 4;
const DEADLINE_MS = 8 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const DEPTHS = ['sunlight', 'twilight', 'midnight', 'abyss', 'trench'];
// The fish a threat is born as, by the family of its harm (species with swim art, ui/job/creatures.mjs).
const SPECIES = {
  deception: 'flounder', intrusion: 'snake-eel', 'network-abuse': 'mackerel', 'trusted-source': 'remora',
  'theft-surveillance': 'barracuda', 'extortion-destruction': 'lionfish',
};
const FAMILY_WORDS = {
  deception: 'deception', intrusion: 'intrusion', 'network-abuse': 'coordinated abuse', 'trusted-source': 'trusted-source compromise',
  'theft-surveillance': 'theft and surveillance', 'extortion-destruction': 'extortion and destruction', unknown: 'an unclassified attack',
};
const KIND_WORDS = { malware: 'a malware family', exploit: 'an exploit', hack: 'a hack', unknown: 'a documented threat' };

const pause = (ms, signal) => new Promise(resolve => {
  if (signal?.aborted) { resolve(); return; }
  let timer;
  const finish = () => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', finish);
    resolve();
  };
  timer = setTimeout(finish, ms);
  signal?.addEventListener('abort', finish, { once: true });
  if (signal?.aborted) finish();
});

// Bound both fetch and body parsing. The inner AbortController cancels native fetch; Promise.race also bounds test/custom
// fetch implementations that ignore AbortSignal. The show-owned signal wins immediately when the visitor closes the show.
function boundedRequest(signal, timeoutMs, request) {
  if (signal?.aborted) return Promise.reject(signal.reason ?? new Error('Request aborted.'));
  const controller = new AbortController();
  let timer;
  let onAbort;
  const pending = [];
  if (signal) pending.push(new Promise((_, reject) => {
    onAbort = () => {
      controller.abort(signal.reason);
      reject(signal.reason ?? new Error('Request aborted.'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) onAbort();
  }));
  pending.push(new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Request timed out.'));
    }, Math.max(1, timeoutMs));
  }));
  const work = Promise.resolve().then(() => {
    if (controller.signal.aborted) throw signal?.reason ?? new Error('Request aborted.');
    return request(controller.signal);
  });
  return Promise.race([work, ...pending]).finally(() => {
    clearTimeout(timer);
    if (onAbort) signal.removeEventListener('abort', onAbort);
  });
}

export function threatSource({ threatId, fetchImpl = fetch, pollMs = POLL_MS, deadlineMs = DEADLINE_MS, requestTimeoutMs = REQUEST_TIMEOUT_MS }) {
  let id = 0;
  return {
    jobId: threatId,
    async stream(onEvent, signal) {
      const emit = (event, data) => onEvent({ id: ++id, event, data });
      const seen = new Set();
      let typed = null; // the show keeps this object as state.typed: its .threat follows the latest status
      let analysing = false;
      let failures = 0;
      let idle = 0;
      let restarted = false;
      const started = Date.now();
      const fail = message => { emit('error', { message }); emit('stage', { stage: 'failed' }); };
      while (!signal?.aborted) {
        const remaining = deadlineMs - (Date.now() - started);
        if (remaining <= 0) {
          if (!typed) throw new Error('status deadline exceeded');
          fail('This is taking too long. Try again later.');
          return;
        }
        let status = null;
        let gone = false;
        try {
          const { response, body } = await boundedRequest(signal, Math.min(requestTimeoutMs, remaining), async requestSignal => {
            const response = await fetchImpl(`/api/threats/status?id=${encodeURIComponent(threatId)}`, {
              cache: 'no-store', credentials: 'same-origin', signal: requestSignal,
            });
            return { response, body: response.ok ? await response.json() : null };
          });
          if (signal?.aborted) return;
          gone = response.status === 404;
          status = response.ok ? body : null;
        } catch {
          if (signal?.aborted) return;
        }
        if (gone) {
          if (!typed) throw new Error('status 404');
          fail('This simulation is no longer available. Search again.');
          return;
        }
        if (!status) {
          failures += 1;
          if (Date.now() - started >= deadlineMs) {
            if (!typed) throw new Error('status deadline exceeded');
            fail('This is taking too long. Try again later.');
            return;
          }
          if (failures >= MAX_POLL_FAILURES) {
            if (!typed) throw new Error('status unavailable');
            fail('The connection to the server was lost. Search again in a minute.');
            return;
          }
          await pause(pollMs * 2, signal);
          continue;
        }
        failures = 0;
        if (Date.now() - started > deadlineMs && status.stage !== 'ready') { fail('This is taking too long. Try again later.'); return; }
        if (status.stage === 'idle' && typed) {
          idle += 1;
          if (idle >= IDLE_POLLS_BEFORE_RESTART) {
            idle = 0;
            if (restarted) { fail('The build was interrupted. Search again to restart it.'); return; }
            restarted = true;
            const remaining = deadlineMs - (Date.now() - started);
            if (signal?.aborted) return;
            if (remaining <= 0) { fail('This is taking too long. Try again later.'); return; }
            try {
              const again = await boundedRequest(signal, Math.min(requestTimeoutMs, remaining), requestSignal => fetchImpl('/api/threats/create', {
                method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ threatId }),
                credentials: 'same-origin', cache: 'no-store', signal: requestSignal,
              }));
              if (signal?.aborted) return;
              if (again.status !== 202 && again.status !== 200) { fail('The build was interrupted. Search again to restart it.'); return; }
            } catch {
              if (signal?.aborted) return;
              // The next status poll will show whether the retry was accepted.
            }
          }
        } else idle = 0;
        if (typed) typed.threat = status;
        else {
          typed = { species: SPECIES[status.family] ?? 'sole', detectedType: 'threat', claimedExtension: '', replayId: status.run, threat: status };
          emit('stage', { stage: 'received' });
          emit('typed', typed);
          emit('stage', { stage: 'typed' });
          emit('stage', { stage: 'detonating' });
        }
        // Each source the research finds comes out of the clam as a bubble.
        for (const source of status.sources ?? []) {
          if (seen.has(source.url)) continue;
          seen.add(source.url);
          emit('evidence', { id: `s${seen.size}`, source: 'research', kind: 'source', detail: `Reported by ${source.publisher || 'a source'}${source.reportedAt ? ` (${source.reportedAt})` : ''}` });
        }
        if (!analysing && ['writing', 'ready'].includes(status.stage)) {
          analysing = true;
          emit('stage', { stage: 'analysing', attempt: 1 });
        }
        if (status.stage === 'ready') {
          const depth = DEPTHS.includes(status.depth) ? status.depth : null;
          const finding = { id: status.findingId, family: status.family, creature: status.creature?.name, evidenceIds: [], ...(depth ? { depth } : {}) };
          emit('finding', finding);
          emit('verdict', { depth: depth ?? undefined, family: status.family, findings: [finding], signals: [] });
          emit('stage', { stage: 'done' });
          emit('threat', status);
          return;
        }
        if (['failed', 'cancelled'].includes(status.stage)) {
          emit('error', { message: status.message || 'The simulation could not be built.' });
          emit('stage', { stage: 'failed' });
          return;
        }
        await pause(pollMs, signal);
      }
    },
    async fetchJob() { return { status: 'running' }; },
    async fetchArtifact() { throw new Error('A threat has no artifacts.'); },
  };
}

// The show's words for a threat (openOceanShow({ story })).
export function threatStory(threat) {
  const name = threat.name;
  const depthName = depth => DEPTH_INFO[depth]?.name ?? 'the deep';
  return {
    anchor: 'threat-search',
    play: 'Play it on Windows ▶',
    catch: { title: `The octopus takes ${name}`, text: 'Nothing is downloaded or run: the octopus carries only the name, down to the giant clam.' },
    sealed: { title: 'Sealed in the clam', text: `Inside, ${name} is checked against public reporting.` },
    reveal: () => ({
      title: `${name} is ${KIND_WORDS[threat.kind] ?? KIND_WORDS.unknown}`,
      text: [
        threat.summary || `${name}${threat.date ? ` (${threat.date})` : ''}.`,
        `Its harm: ${FAMILY_WORDS[threat.family] ?? FAMILY_WORDS.unknown}. Every threat is born an innocent fish; what it did decides where it ends up.`,
      ],
    }),
    run: () => ({ title: 'Researching how it worked', detail: 'Parallel Search reads public reporting: how it got in, what ran and what the victim saw, what it took or destroyed, and how it was stopped. Government advisories and security vendors come first.' }),
    count: n => `${n} ${n === 1 ? 'source' : 'sources'} so far.`,
    analyse: state => ({
      title: 'Writing the scene',
      text: ['The configured model writes a fictional Windows training scene from the research. Steps without sources are removed. The scene is checked and can be revised up to five times.'],
      lines: [
        [`read ${state.evidence.length} ${state.evidence.length === 1 ? 'source' : 'sources'}`],
        ...(state.typed?.threat?.missing ?? []).map(stage => [`not in the reporting: ${stage}`, 'twilight']),
        ['every step cites a source ✓'],
      ],
    }),
    dive: () => (DEPTHS.includes(threat.depth) ? `Public reporting puts its harm in the ${depthName(threat.depth)}.` : 'Its depth is how much harm it did.'),
    verdict: state => ({
      title: `${name}: ${depthName(state.depth)}`,
      badge: `${depthName(state.depth)} · ${DEPTH_INFO[state.depth]?.meaning ?? ''}`,
      text: ['The simulation is ready. Illustration based on public reporting, not observed malware.'],
    }),
    done: state => {
      const missing = state.typed?.threat?.missing ?? [];
      const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} or ${missing.at(-1)}` : missing[0];
      return {
        title: 'Your simulation is ready',
        text: [
          `${name} plays on a simulated Windows desktop. Everything in it is fictional: the people, the company and the websites.`,
          ...(missing.length ? [`Public reporting doesn't cover ${list}, so the scene leaves ${missing.length > 1 ? 'them' : 'it'} out.`] : []),
        ],
      };
    },
    // Shown in place of the Play button where this site does not serve the training desktops.
    noDesktop: "The training desktops aren't served on this site, so the scene can't be played here.",
    waiting: state => (state.rank >= 4 ? 'Writing the scene… this takes a minute or two.' : state.rank >= 2 ? 'Researching… this takes a minute or two.' : 'Waiting…'),
    failed: state => state.error || 'The simulation could not be built.',
  };
}
