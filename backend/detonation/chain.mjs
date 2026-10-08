// The M4b compatibility chain for one item (docs/SPEC.md 6.6): identify → unwrap → Wine (runc, flag-gated) → emulate → static → generic.
// Each step that runs is its own container with its own 30 s wall clock (`run` goes through `runContainer`, so the 6.3 flags and the isolation
// check apply to every one); the job's 180 s cap bounds the sum, so a step that no longer fits is skipped and listed as such.
// Returns what stages.mjs `detonate` returns: `{containers, evidence, coverage, children}` plus the facts the job pipeline needs.
import { mapRunnerLine, parseRunnerLine } from './runner-result.mjs';
import { mapIdentify, identifyDetail } from './identify.mjs';
import { mapGeneric, mapStatic } from './static.mjs';
import { mapUnwrap } from './unwrap.mjs';
import { mapWine } from './wine.mjs';

const PE_TYPES = new Set(['exe', 'dll']);
const WINE_ONLY_TYPES = new Set(['msi', 'bat', 'vbs', 'js-wsh', 'hta']);
const WINE_KIND = { exe: 'exe', dll: 'dll', msi: 'msi', bat: 'bat', vbs: 'wsh', 'js-wsh': 'wsh', hta: 'hta' };
const WINE_EXTENSION = { exe: 'exe', dll: 'dll', msi: 'msi', bat: 'bat', vbs: 'vbs', 'js-wsh': 'js', hta: 'hta' };
const EXPORT_NAME = /^[A-Za-z0-9_@#?$.-]{1,64}$/; // wine_run.py checks the same pattern
const MAX_EXPORTS = 3;
const STEP_MS = 35_000; // a container's 30 s wall clock plus create, inspect and kill around it
const WINE_STDOUT_BYTES = 4.5 * 1024 * 1024; // three PNGs of up to 1 MB as base64, plus the evidence JSON
const UNPACK_STDOUT_BYTES = 4 * 1024 * 1024; // up to 50 entries with 32 KB of head each, as base64
const PARSER_HEAD_BYTES = 4 * 1024;
const ASAR_JSON_AT = 16;
const SAFE_EXTENSION = /^[a-z0-9]{1,8}$/;

/** True for the head of an Electron `.asar` archive: a 4-byte pickle size of 4, then the pickled JSON header that starts `{"files":`. */
export function isAsar(head) {
  return Buffer.isBuffer(head) && head.length >= ASAR_JSON_AT + 9 && head.readUInt32LE(0) === 4 && head.toString('latin1', ASAR_JSON_AT, ASAR_JSON_AT + 9) === '{"files":';
}

/**
 * What the chain does with an item, from its detected type and size tier: `pe` (exe, dll), `pe-static` (a PE over 10 MB: identify and static only),
 * `msi`, `wine-script` (bat, vbs, js for wscript, hta), `asar` or `generic`. A part of a PyInstaller bundle or an Electron app (`inspectOnly`) is
 * always `generic`: it is read, never run.
 */
export function chainFamily(typed, head) {
  if (typed.inspectOnly) return 'generic';
  const full = typed.sizeTier !== 'static';
  if (PE_TYPES.has(typed.detectedType)) return full ? 'pe' : 'pe-static';
  if (WINE_ONLY_TYPES.has(typed.detectedType) && full) return typed.detectedType === 'msi' ? 'msi' : 'wine-script';
  if (typed.detectedType === 'unknown' && full && isAsar(head)) return 'asar';
  return 'generic';
}

const stepOf = (step, status, detail) => ({ step, status, detail });

/**
 * `run(ctx, role, spec)` starts a verified container; `receiptRecord(result)` is the receipt record of a finished one; `wineApproved` is
 * DETONATION_WINE_RUNC=true. The returned function takes the item's job context.
 */
export function createChain({ run, receiptRecord, wineApproved }) {
  return async function detonateChain(ctx) {
    const typed = ctx.typed;
    const family = chainFamily(typed, ctx.item?.head ?? ctx.head);
    const from = ctx.item?.from;
    const itemIndex = ctx.itemIndex ?? 0;
    const out = { containers: [], evidence: [], steps: [], children: [], artifacts: {}, label: 'Inspected', path: 'inspect', identify: '', parse: undefined };
    const pe = family === 'pe' || family === 'pe-static';
    const extension = WINE_EXTENSION[typed.detectedType] ?? (SAFE_EXTENSION.test(typed.claimedExtension) ? typed.claimedExtension : 'bin');
    let detonateAttempt = 0;
    let primary = null; // the item's first container: its runsc log is the one parseTrace reads
    let ran = false;
    const at = () => ctx.clock().toISOString();
    const fits = () => !(typeof ctx.timeLeftMs === 'function' && ctx.timeLeftMs() < STEP_MS);
    const stopped = (reason, detail) => out.evidence.push({ source: 'static', kind: 'emulation-stopped', detail, at: at(), reason });
    const skipForBudget = (step, label) => {
      out.steps.push(stepOf(step, 'skipped', `${label}: skipped (job time budget).`));
      stopped('job-budget', `${label} was not run: the job time budget was used.`);
    };

    // A container of the detonate image. The first one of the item is the one whose runsc log parseTrace reads.
    const detonate = async (kind, command, extra = {}) => {
      detonateAttempt += 1;
      const result = await run(ctx, 'detonate', { attempt: detonateAttempt, wallClockMs: ctx.caps.detonate, command: [kind, ...command], ...extra });
      const record = receiptRecord(result);
      out.containers.push(record);
      if (!primary) {
        primary = { id: JSON.parse(result.inspectJson)[0].Id, record, runnable: false, kind };
        ctx.detonation = primary; // a child's context is a copy of its parent's: always set a fresh one
      }
      const line = parseRunnerLine(result.stdout);
      if (!line && record.exit.reason === null) stopped('runner-no-result', 'The runner printed no result.');
      return { line, record };
    };
    const fromArgs = from ? ['--from', from] : [];
    // The first container's limits are reported by parseTrace (stages.mjs), which reads its exit record.
    const limitItems = record => (record === primary?.record ? []
      : record.exit.reason === 'oom' ? [{ source: 'limits', kind: 'oom', detail: 'A step was killed for using more than 512 MB.', at: at() }]
        : record.exit.reason === 'time' ? [{ source: 'limits', kind: 'time', detail: 'A step was stopped at the wall-clock limit.', at: at() }] : []);

    // Strings, entropy, binwalk and YARA for any file; also the model-written parser's input for a format nobody knows.
    const generic = async () => {
      if (detonateAttempt > 0 && !fits()) {
        skipForBudget('generic', 'Generic analysis');
        return;
      }
      const { line, record } = await detonate('generic', ['--ext', 'bin', ...fromArgs]);
      out.evidence.push(...limitItems(record));
      if (!line?.generic) {
        out.steps.push(stepOf('generic', 'failed', 'The generic tools printed no result.'));
        return;
      }
      const mapped = mapGeneric(line.generic, { at: at() });
      out.evidence.push(...mapped.evidence);
      out.steps.push(stepOf('generic', 'done', mapped.detail));
      const head = typeof line.generic.head === 'string' && /^[A-Za-z0-9+/]*={0,2}$/.test(line.generic.head) ? Buffer.from(line.generic.head, 'base64') : null;
      if (typed.detectedType === 'unknown' && head?.length) out.parse = { bytes: head.subarray(0, PARSER_HEAD_BYTES) };
    };
    if (family === 'wine-script' || family === 'generic') await generic();

    // --- identify and unwrap ---------------------------------------------------------------------------------------------------
    let identified = null;
    if (pe) {
      const budget = ctx.budget ?? {};
      const depthStop = ctx.unwrapDepthExceeded === true;
      const { line, record } = await detonate('identify', ['--ext', extension, '--max-entries', String(depthStop ? 0 : budget.entries ?? 50), '--max-bytes', String(depthStop ? 0 : budget.bytes ?? 50 * 1024 * 1024), ...fromArgs], { outputCapBytes: UNPACK_STDOUT_BYTES });
      out.evidence.push(...limitItems(record));
      if (!line) {
        out.steps.push(stepOf('unwrap', 'failed', 'The identify tool printed no result.'));
      } else {
        identified = line;
        out.identify = identifyDetail(line.identify);
        out.evidence.push(...mapIdentify(line.identify, line.dotnet, { at: at() }));
        if (line.unwrap && depthStop) {
          out.steps.push(stepOf('unwrap', 'skipped', 'Not unwrapped: nested more than 3 levels deep.'));
          stopped('unpack-depth', 'Not unwrapped: nested more than 3 levels deep.');
        } else if (line.unwrap) {
          const mapped = mapUnwrap(line.unwrap, { at: at() });
          out.children.push(...mapped.children);
          out.evidence.push(...mapped.evidence);
          out.steps.push(mapped.step);
        } else {
          out.steps.push(stepOf('unwrap', 'done', 'Not a packer or installer: nothing to unwrap.'));
        }
      }
    } else if (family === 'msi' || family === 'asar') {
      const method = family === 'msi' ? 'msi' : 'asar';
      const budget = ctx.budget ?? {};
      const { line, record } = await detonate('unwrap', ['--method', method, '--ext', extension, '--max-entries', String(ctx.unwrapDepthExceeded ? 0 : budget.entries ?? 50), '--max-bytes', String(ctx.unwrapDepthExceeded ? 0 : budget.bytes ?? 50 * 1024 * 1024), ...fromArgs], { outputCapBytes: UNPACK_STDOUT_BYTES });
      out.evidence.push(...limitItems(record));
      if (!line) {
        out.steps.push(stepOf('unwrap', 'failed', 'The unwrap tool printed no result.'));
      } else {
        const mapped = mapUnwrap(line.unpack, { at: at() });
        out.children.push(...mapped.children);
        out.evidence.push(...mapped.evidence);
        out.steps.push(mapped.step);
      }
    }

    const unpackedUpx = identified?.unwrap?.format === 'upx' && out.children.length > 0;
    const dotnet = identified?.identify?.dotnet === true;

    // --- run under Wine --------------------------------------------------------------------------------------------------------
    let wineCompleted = false;
    const wineKind = WINE_KIND[typed.detectedType];
    if (family === 'pe-static') out.steps.push(stepOf('wine', 'skipped', 'Wine: skipped (the file is over 10 MB: static analysis only).'));
    if (family === 'pe' || family === 'wine-script' || family === 'msi') {
      let skip = null;
      if (unpackedUpx) skip = 'Wine: skipped (analysed through the unpacked program).';
      else if (dotnet) skip = 'Wine: skipped (a .NET assembly needs Wine Mono, which is not installed).';
      else if (!wineApproved) skip = 'Wine: skipped (not approved)';
      if (skip) {
        out.steps.push(stepOf('wine', 'skipped', skip));
      } else if (!fits()) {
        skipForBudget('wine', 'Wine');
      } else {
        const exports = (identified?.identify?.exports ?? []).filter(name => typeof name === 'string' && EXPORT_NAME.test(name)).slice(0, MAX_EXPORTS);
        const result = await run(ctx, 'wine', {
          wallClockMs: ctx.caps.detonate, outputCapBytes: WINE_STDOUT_BYTES,
          command: ['--kind', wineKind, '--file', '/in/sample', '--ext', extension, ...(from ? ['--source', from] : []), ...(wineKind === 'dll' && exports.length ? ['--export', exports.join(',')] : [])],
        });
        const record = receiptRecord(result);
        out.containers.push(record);
        const line = parseRunnerLine(result.stdout);
        out.evidence.push(...limitItems(record));
        if (!line?.wine) {
          out.steps.push(stepOf('wine', 'failed', 'Wine printed no result.'));
          if (record.exit.reason === null) stopped('runner-no-result', 'Wine printed no result.');
        } else {
          const mapped = mapWine(line.wine, { at: at(), item: itemIndex });
          out.evidence.push(...mapped.evidence);
          Object.assign(out.artifacts, mapped.artifacts);
          out.steps.push(stepOf('wine', mapped.status, mapped.detail));
          wineCompleted = mapped.completed;
          if (!mapped.couldNotRun) { ran = true; out.label = 'Ran under Wine'; out.path = 'wine'; }
        }
      }
    }

    // --- emulate ---------------------------------------------------------------------------------------------------------------
    if (pe) {
      if (unpackedUpx) out.steps.push(stepOf('emulate', 'skipped', 'Emulation: skipped (analysed through the unpacked program).'));
      else if (dotnet) out.steps.push(stepOf('emulate', 'skipped', 'Emulation: skipped (a .NET assembly is read statically and not run).'));
      else if (family === 'pe-static') out.steps.push(stepOf('emulate', 'skipped', 'Emulation: skipped (the file is over 10 MB: static analysis only).'));
      else if (wineCompleted) out.steps.push(stepOf('emulate', 'skipped', 'Emulation: not needed (Wine ran the program to its end).'));
      else if (!fits()) skipForBudget('emulate', 'Emulation');
      else {
        const { line, record } = await detonate('exe', ['--ext', 'exe', ...fromArgs]);
        out.evidence.push(...limitItems(record));
        const mapped = mapRunnerLine('exe', line, { at: at(), sampleUrl: 'file:///tmp/dt/sample.exe' });
        out.evidence.push(...mapped.evidence);
        out.steps.push(...mapped.steps);
        if (line) { ran = true; if (out.path !== 'wine') { out.label = 'Emulated'; out.path = 'emulate'; } }
      }
    } else if (family === 'wine-script' || family === 'msi') {
      out.steps.push(stepOf('emulate', 'skipped', 'Emulation: no emulator is shipped for this type.'));
    }

    // --- static (capa and YARA) ------------------------------------------------------------------------------------------------
    if (pe) {
      if (unpackedUpx) out.steps.push(stepOf('static', 'skipped', 'Static: skipped (analysed through the unpacked program).'));
      else if (!fits()) skipForBudget('static', 'Static analysis');
      else {
        const { line, record } = await detonate('static', ['--ext', extension, '--format', 'pe', ...fromArgs]);
        out.evidence.push(...limitItems(record));
        if (!line?.static) {
          out.steps.push(stepOf('static', 'failed', 'The static tools printed no result.'));
        } else {
          const mapped = mapStatic(line.static, { at: at() });
          out.evidence.push(...mapped.evidence);
          out.steps.push(stepOf('static', mapped.status, mapped.detail));
        }
      }
    }

    if (family === 'msi' || family === 'asar') await generic();

    primary.runnable = ran;
    return out;
  };
}
