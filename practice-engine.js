import { bank, cleanCode, makeBlank } from './bank.js';

const questions = new Map(bank.map((question) => [question.id, question]));
const normalizeOutput = (value) => value.replace(/\r\n/g, '\n').replace(/\n$/, '');
const normalizeInput = (value) => value.replace(/\r\n/g, '\n').trim();
const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)));

export const list = () => bank.map(({ id, pages, title }) => ({ id, pages, title }));

export function exercise(id, mode, round) {
  const { title, pages, className, pdfPage, [mode]: lesson } = questions.get(id);
  return { id, title, pages, className, pdfPage, instruction: lesson.instruction,
    hint: lesson.hint, example: lesson.cases[0], rounds: lesson.rounds.length, starter: makeBlank(lesson, round) };
}

export const solution = (id, mode) => ({ code: cleanCode(questions.get(id)[mode].code) });

class RunnerError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

let worker;
let nextId = 0;
let pending;

function dispose() {
  worker?.terminate();
  worker = null;
}

function finish(error, value) {
  if (!pending) return;
  const task = pending;
  pending = null;
  clearTimeout(task.timer);
  if (error) { dispose(); task.reject(error); }
  else task.resolve(value);
}

function call(operation, args, deadline, progress) {
  return new Promise((resolve, reject) => {
    if (pending) { reject(new Error('현재 실행이 끝난 뒤 다시 시도해 주세요.')); return; }
    const id = ++nextId;
    const timer = setTimeout(() => finish(new RunnerError('timeout', pending?.stage || 'Java 작업 시간이 초과되었습니다.')), deadline);
    pending = { id, timer, resolve, reject, progress };
    try { worker.postMessage({ id, operation, args }); }
    catch (error) { finish(error); }
  });
}

function startWorker() {
  worker = new Worker(new URL('./java-worker.js', import.meta.url));
  worker.addEventListener('message', ({ data }) => {
    if (data.id !== pending?.id) return;
    if (data.progress) { pending.stage = data.progress; pending.progress?.(data.progress); }
    else if (data.error) finish(new RunnerError('worker-error', data.error));
    else finish(null, data.value);
  });
  worker.addEventListener('error', (event) => {
    event.preventDefault();
    finish(new RunnerError('worker-error', event.message || 'Java 실행 환경에 연결할 수 없습니다.'));
  });
}

export async function runSolution({ id, mode, code, input, graded }, progress) {
  const question = questions.get(id);
  const { cases } = question[mode];
  if (code.length > 40_000 || input.length > 10_000) throw new Error('코드 또는 입력이 너무 깁니다.');
  if (!worker) {
    progress('브라우저에 Java를 준비하고 있습니다. 첫 실행은 시간이 걸릴 수 있습니다.');
    startWorker();
    try { await call('init', [], 90_000, progress); }
    catch (error) { throw new Error(`Java 실행 환경을 불러오지 못했습니다. 연결을 확인하고 재시도해 주세요. (${error.message})`); }
  }
  progress('Java 코드를 컴파일하고 있습니다.');
  try {
    const diagnostics = await call('compile', [question.className, code], 35_000);
    if (diagnostics) return { phase: 'compile', stderr: diagnostics };
  } catch (error) {
    return { phase: 'compile', failure: error.code, stderr: error.message };
  }

  const examples = graded ? cases : [{ input, expected: cases.find((item) => normalizeInput(item.input) === normalizeInput(input))?.expected ?? null }];
  const results = [];
  for (const sample of examples) {
    progress(graded ? `예시와 추가 입력을 확인하고 있습니다. (${results.length + 1}/${examples.length})` : 'Java 코드를 실행하고 있습니다.');
    let result;
    try {
      const [status, out, err] = (await call('run', [sample.input], 5_000)).split('\n');
      result = { exitCode: status === 'ok' ? 0 : 1, stdout: decode(out), stderr: decode(err), failure: status === 'output-limit' ? status : '' };
    } catch (error) {
      result = { exitCode: 1, failure: error.code, stdout: '', stderr: error.code === 'timeout' ? '' : error.message };
    }
    const passed = sample.expected === null ? null : result.exitCode === 0 && normalizeOutput(result.stdout) === normalizeOutput(sample.expected);
    results.push({ ...sample, ...result, passed });
    if (result.exitCode !== 0) break;
  }
  return { phase: 'run', graded, results };
}
