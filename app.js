import { attachEditorAssist } from './editor-assist.js';
import { list, exercise, solution, runSolution } from './practice-engine.js';

const $ = (selector) => document.querySelector(selector);
const el = (tag, className, value) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
};

const state = { bank: [], exercise: null, mode: 'book', round: 0, loading: 0, running: false, drafts: new Map(), passed: new Set() };
const editor = $('#code');
const input = $('#stdin');
const gutter = $('#gutter');
const results = $('#result-content');
const runState = $('#run-state');
const navigation = $('#question-list');
const assist = attachEditorAssist(editor, $('#editor-settings'), $('#java-suggestions'), $('#editor-measure'));
const sidebar = $('#question-sidebar');
const listToggle = $('#toggle-list');
const LIST_STATE = 'algorithm-practice:question-list-collapsed';

function setListCollapsed(collapsed) {
  sidebar.hidden = collapsed;
  sidebar.parentElement.classList.toggle('list-collapsed', collapsed);
  listToggle.setAttribute('aria-expanded', String(!collapsed));
  listToggle.textContent = collapsed ? '목록 펼치기' : '목록 접기';
}

try { setListCollapsed(localStorage.getItem(LIST_STATE) === 'true'); }
catch { /* The list starts expanded if browser storage is unavailable. */ }

listToggle.addEventListener('click', () => {
  setListCollapsed(!sidebar.hidden);
  try { localStorage.setItem(LIST_STATE, String(sidebar.hidden)); }
  catch { /* The current view still works without browser storage. */ }
});

const key = () => `${state.exercise.id}:${state.mode}:${state.round}`;
const passedKey = (id) => `${id}:${state.mode}`;

function notice(text) {
  const target = $('#app-error');
  target.hidden = !text;
  target.textContent = text;
}

function status(text, kind = '') {
  runState.textContent = text;
  runState.dataset.kind = kind;
}

function updateControls() {
  const busy = state.running || Boolean(state.loading);
  for (const node of document.querySelectorAll('#run, #grade, #reset, #next-blank, #shuffle, .modes button, .question')) node.disabled = busy || !state.exercise;
  $('#next-blank').disabled = busy || !state.exercise || state.exercise.rounds < 2;
  editor.readOnly = busy;
  if (busy) assist.dismiss();
  input.readOnly = busy;
}

function updateGutter() {
  const count = editor.value.split('\n').length;
  gutter.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
  gutter.scrollTop = editor.scrollTop;
}

function saveDraft() {
  if (state.exercise && !state.loading) state.drafts.set(key(), { code: editor.value, input: input.value });
}

function selectBlank() {
  const match = /\/\/ \[빈칸 \d+\][^\n]*/.exec(editor.value);
  editor.setSelectionRange(match?.index ?? 0, match ? match.index + match[0].length : 0);
}

function resetResult() {
  status('');
  results.replaceChildren(el('p', 'placeholder', '코드를 작성한 뒤 실행 버튼을 누르세요.'));
}

function navState() {
  $('#bank-count').textContent = `${state.bank.length}문제`;
  for (const row of navigation.querySelectorAll('button')) {
    row.setAttribute('aria-current', String(row.dataset.id === state.exercise?.id));
    const item = state.bank.find((q) => q.id === row.dataset.id);
    const done = state.passed.has(passedKey(item.id));
    row.lastElementChild.textContent = `${item.title}${done ? ' ✓' : ''}`;
  }
}

function loadEditor(restore = true) {
  assist.dismiss();
  const problem = state.exercise;
  const draft = restore ? state.drafts.get(key()) : null;
  editor.value = draft?.code ?? problem.starter;
  input.value = draft?.input ?? problem.example.input;
  editor.scrollTop = 0;
  editor.scrollLeft = 0;
  updateGutter();
  selectBlank();
  resetResult();
}

async function showExercise(id, mode, round = 0) {
  if (state.running || state.loading) return;
  saveDraft();
  state.loading = 1;
  updateControls();
  notice('');
  try {
    const problem = exercise(id, mode, round);
    state.exercise = problem;
    state.mode = mode;
    state.round = round;
    $('#exercise-content').hidden = false;
    $('#pages').textContent = `교재 ${problem.pages}쪽`;
    $('#textbook').href = `https://algorithm-practice-java.tangypuppy2.chatgpt.site/reader.html?id=${encodeURIComponent(problem.id)}`;
    $('#exercise-title').textContent = problem.title;
    $('#problem-variant').textContent = mode === 'book' ? '교재 예제 기반' : '시험 대비 변형';
    $('#instruction').textContent = problem.instruction;
    $('#sample-input').textContent = problem.example.input || '입력 없음';
    $('#sample-output').textContent = problem.example.expected;
    $('#hint-box').open = false;
    $('#hint').textContent = problem.hint;
    $('#solution-box').open = false;
    $('#solution').textContent = '';
    $('#filename').textContent = `${problem.className}.java`;
    $('#blank-count').textContent = `빈칸 유형 ${round + 1} / ${problem.rounds}`;
    for (const button of document.querySelectorAll('.modes button')) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    loadEditor();
    navState();
  } catch (error) {
    notice(error.message);
  } finally {
    state.loading = 0;
    updateControls();
  }
}

function resultReason(part) {
  return { 'timeout': '시간 제한으로 실행을 멈췄습니다. 반복문의 종료 조건이나 입력을 확인해 보세요.',
    'output-limit': '출력량 제한으로 실행을 멈췄습니다.',
    'start-failed': 'Java를 시작할 수 없습니다. JDK가 설치되어 있는지 확인해 주세요.' }[part.failure] || '';
}

function preValue(title, value) {
  const container = el('div');
  const pre = el('pre', 'result-pre', value || '출력 없음');
  pre.tabIndex = 0;
  container.append(el('p', 'result-label', title), pre);
  return container;
}

function renderRun(data) {
  results.replaceChildren();
  if (data.phase === 'compile') {
    status('컴파일 실패', 'error');
    results.append(el('pre', 'result-pre error-result', [resultReason(data), data.stderr || data.stdout].filter(Boolean).join('\n')));
    return;
  }
  const cases = data.results;
  const errors = cases.some((c) => c.exitCode !== 0 || c.failure);
  const matched = cases.filter((c) => c.passed === true).length;
  const badge = data.graded ? `${matched} / ${cases.length} 통과` : (cases[0].passed === null ? '실행 완료' : cases[0].passed ? '출력 일치' : '출력 불일치');
  const allPassed = !errors && (data.graded ? matched === cases.length : cases[0].passed === true);
  status(errors ? '실행 오류' : badge, errors ? 'error' : allPassed ? 'ok' : '');
  if (data.graded && allPassed) {
    state.passed.add(passedKey(state.exercise.id));
    navState();
  }

  const tabs = el('div', 'result-tabs');
  const contents = el('div');
  const renderCase = (index) => {
    const part = cases[index];
    contents.replaceChildren();
    if (data.graded) contents.append(el('pre', 'result-case-input', `입력 ${part.input ? `\n${part.input.trimEnd()}` : '없음'}`));
    const columns = el('div', 'result-columns');
    columns.append(preValue('실제 출력', part.stdout));
    if (part.expected !== null) columns.append(preValue('예상 출력', part.expected));
    contents.append(columns);
    const error = [resultReason(part), part.stderr].filter(Boolean).join('\n');
    if (error) contents.append(el('pre', 'result-pre error-result', error));
    if (part.expected === null && !error) contents.append(el('p', 'result-message', '직접 입력한 값으로 실행했습니다. 채점은 준비된 입력을 사용합니다.'));
    for (const [i, button] of [...tabs.children].entries()) button.setAttribute('aria-pressed', String(i === index));
  };
  if (cases.length > 1) {
    cases.forEach((part, i) => {
      const button = el('button', '', `${i === 0 ? '예시' : `추가 ${i}`} ${part.passed ? '✓' : '×'}`);
      button.type = 'button';
      button.addEventListener('click', () => renderCase(i));
      tabs.append(button);
    });
    results.append(tabs);
  }
  results.append(contents);
  const firstProblem = cases.findIndex((part) => part.passed === false);
  renderCase(Math.max(0, firstProblem));
}

async function run(graded) {
  if (state.running || state.loading || !state.exercise) return;
  if (!editor.value.trim()) { status('코드를 입력해 주세요.', 'error'); return; }
  state.running = true;
  updateControls();
  status(graded ? '채점 중' : '실행 중');
  results.replaceChildren(el('p', 'placeholder', 'Java 코드를 컴파일하고 있습니다.'));
  try {
    const data = await runSolution({ id: state.exercise.id, mode: state.mode, code: editor.value, input: input.value, graded },
      (message) => results.replaceChildren(el('p', 'placeholder', message)));
    renderRun(data);
  } catch (error) {
    status('요청 실패', 'error');
    results.replaceChildren(el('p', 'result-message', error.message));
  } finally {
    state.running = false;
    updateControls();
  }
}

$('#solution-box').addEventListener('toggle', async (event) => {
  if (!event.currentTarget.open || !state.exercise || $('#solution').textContent) return;
  const { id } = state.exercise;
  const mode = state.mode;
  const output = $('#solution');
  output.textContent = '풀이를 불러오는 중입니다.';
  try {
    const data = solution(id, mode);
    if (state.exercise.id === id && state.mode === mode) output.textContent = data.code;
  } catch {
    if (state.exercise.id === id && state.mode === mode) output.textContent = '풀이를 불러올 수 없습니다.';
  }
});

editor.addEventListener('input', updateGutter);
editor.addEventListener('scroll', () => { gutter.scrollTop = editor.scrollTop; });
editor.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); run(false); }
});
for (const button of document.querySelectorAll('.modes button')) button.addEventListener('click', () => {
  if (button.dataset.mode !== state.mode) showExercise(state.exercise.id, button.dataset.mode);
});
$('#reset').addEventListener('click', () => {
  state.drafts.delete(key());
  loadEditor(false);
  $('#hint-box').open = false;
  $('#solution-box').open = false;
  editor.focus();
});
$('#next-blank').addEventListener('click', () => showExercise(state.exercise.id, state.mode, (state.round + 1) % state.exercise.rounds));
$('#shuffle').addEventListener('click', () => {
  const others = state.bank.filter((q) => q.id !== state.exercise?.id);
  if (others.length) showExercise(others[Math.floor(Math.random() * others.length)].id, state.mode);
});
$('#run').addEventListener('click', () => run(false));
$('#grade').addEventListener('click', () => run(true));

try {
  state.bank = list();
  navigation.replaceChildren(...state.bank.map((q) => {
    const button = el('button', 'question');
    button.type = 'button';
    button.dataset.id = q.id;
    button.append(el('span', 'page', q.pages), el('span', '', q.title));
    button.addEventListener('click', () => showExercise(q.id, state.mode));
    return button;
  }));
  await showExercise('triangle-rb', 'book');
} catch (error) {
  navigation.replaceChildren();
  notice(error.message);
}
