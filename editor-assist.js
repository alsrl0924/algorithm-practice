const INDENT = '    ';
const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
const PREFS = 'algorithm-practice:editor-options';
const DEFAULTS = { completion: true, indent: true, pairs: true };
const IDENTIFIER = '[\\p{ID_Start}_$][\\p{ID_Continue}$]*';
const WORD_END = new RegExp(`${IDENTIFIER}$`, 'u');
const WORD_TAIL = /^[\p{ID_Continue}$]+/u;
const RECEIVER = new RegExp(`(${IDENTIFIER}(?:\\s*\\[[^\\]\\n]+\\])?(?:\\.${IDENTIFIER})*)\\s*\\.\\s*$`, 'u');
const DECLARATION = new RegExp(`\\b(${IDENTIFIER})((?:\\s*\\[\\s*\\])*)\\s+(${IDENTIFIER})\\s*(?=[=;,()])`, 'gu');
const CLASS_PREFIX = new RegExp(`\\bclass\\s+(${IDENTIFIER})[^{}]*\\{([^{}]*)`, 'gu');
const NON_TYPES = new Set(['class', 'else', 'new', 'return', 'throw', 'case', 'import', 'package']);

const item = (name, kind, takesArguments = false, method = false) => ({ name, kind, takesArguments, method });
const methods = (names, withArguments = []) => [
  ...names.map((name) => item(name, '메서드', false, true)),
  ...withArguments.map((name) => item(name, '메서드', true, true)),
];
const words = 'boolean break byte case catch char class continue default do double else false final float for if int long new null private public return short static switch this true try void while'
  .split(' ').map((word) => item(word, '키워드'));
const libraryTypes = 'System Scanner String Integer Double Character Math Arrays StringBuilder Object'
  .split(' ').map((name) => item(name, '클래스'));
const members = new Map([
  ['System', [item('out', '필드'), item('err', '필드'), item('in', '필드'), ...methods([], ['arraycopy'])]],
  ['PrintStream', methods([], ['println', 'print', 'printf'])],
  ['Scanner', methods(['nextInt', 'nextDouble', 'next', 'nextLine', 'nextLong', 'hasNext', 'hasNextInt', 'close'])],
  ['String', methods(['length', 'isEmpty', 'toCharArray', 'trim'], ['charAt', 'substring', 'equals', 'indexOf'])],
  ['StringBuilder', methods(['toString', 'length'], ['append', 'charAt', 'insert'])],
  ['Arrays', methods([], ['toString', 'copyOf', 'equals', 'fill', 'sort'])],
  ['Math', methods([], ['max', 'min', 'abs', 'sqrt', 'pow', 'round'])],
  ['Integer', methods([], ['parseInt', 'valueOf', 'toString'])],
  ['Double', methods([], ['parseDouble', 'valueOf', 'toString'])],
]);

function lex(source, cursor) {
  const tokens = /(?<line>\/\/[^\n]*)|\/\*[\s\S]*?(?<blockEnd>\*\/|$)|"(?:\\[^\n]|[^"\\\n])*(?<stringEnd>"|(?=\n)|$)|'(?:\\[^\n]|[^'\\\n])*(?<charEnd>'|(?=\n)|$)/gu;
  let excluded = false;
  const code = source.replace(tokens, (token, _line, blockEnd, stringEnd, charEnd, index) => {
    const end = index + token.length;
    if (cursor > index && (cursor < end || (cursor === end && !(blockEnd || stringEnd || charEnd)))) excluded = true;
    return token.replace(/[^\n]/g, ' ');
  });
  return { code, excluded };
}

function declarations(code) {
  return [...code.matchAll(DECLARATION)].flatMap((match) => {
    const [, type, brackets, name] = match;
    if (NON_TYPES.has(type)) return [];
    const isMethod = /^\s*\(/.test(code.slice(match.index + match[0].length));
    return [{ ...item(name, isMethod ? '메서드' : '변수', isMethod, isMethod), type: type + brackets.replace(/\s/g, '') }];
  });
}

function memberOptions(receiver, code, known) {
  if (receiver === 'System.out' || receiver === 'System.err') return members.get('PrintStream');
  const name = receiver.replace(/\s*\[.*$/u, '');
  let type = known.find((entry) => entry.name === name && !entry.method)?.type ?? name;
  if (name !== receiver) type = type.replace(/\[\]$/, '');
  if (type.endsWith('[]')) return [item('length', '배열 길이')];
  if (members.has(type)) return members.get(type);
  const ownClass = [...code.matchAll(CLASS_PREFIX)].find((match) => match[1] === type);
  if (!ownClass) return [];
  return declarations(ownClass[2]).filter((entry) => !entry.method).map((entry) => item(entry.name, '필드'));
}

export function completeJava(source, cursor, manual = false) {
  const { code, excluded } = lex(source, cursor);
  if (excluded) return null;
  const before = code.slice(0, cursor);
  const prefix = before.match(WORD_END)?.[0] ?? '';
  const start = cursor - prefix.length;
  const end = cursor + (code.slice(cursor).match(WORD_TAIL)?.[0].length ?? 0);
  const receiver = before.slice(0, start).match(RECEIVER)?.[1];
  if (!receiver && !manual && prefix.length < 2) return null;
  const known = declarations(code);
  const candidates = receiver ? memberOptions(receiver, code, known) : [...known, ...libraryTypes, ...words];
  const seen = new Set();
  const options = candidates.filter((entry) => {
    if (!entry.name.startsWith(prefix) || (!manual && entry.name === prefix && !entry.method) || seen.has(entry.name)) return false;
    seen.add(entry.name);
    return true;
  }).slice(0, 9);
  return options.length ? { start, end, options } : null;
}

const lineStart = (source, at) => at === 0 ? 0 : source.lastIndexOf('\n', at - 1) + 1;
const leadingSpace = (line) => line.match(/^[\t ]*/)[0];

export function newLineEdit(source, start, end) {
  const from = lineStart(source, start);
  const current = source.slice(from, start);
  const indent = leadingSpace(current);
  const { code, excluded } = lex(source, start);
  const before = code.slice(from, start).trim();
  const opensBlock = before.endsWith('{');
  const singleStatement = /^(?:(?:else\s+)?if|for|while)\s*\(.*\)$|^(?:else|do)$/.test(before);
  const nextIndent = indent + (!excluded && (opensBlock || singleStatement) ? INDENT : '');
  const first = '\n' + nextIndent;
  const rest = opensBlock && !excluded && /^[\t ]*\}/.test(source.slice(end)) ? '\n' + indent : '';
  const nextEnd = rest ? end + leadingSpace(source.slice(end)).length : end;
  return { start, end: nextEnd, text: first + rest, cursor: start + first.length };
}

function blockIndent(source, start, end, outdent) {
  const left = lineStart(source, start);
  const right = source.indexOf('\n', end > start && source[end - 1] === '\n' ? end - 1 : end);
  const last = right === -1 ? source.length : right;
  const lines = source.slice(left, last).split('\n');
  const prefix = outdent ? '' : INDENT;
  const removed = (line) => outdent ? line.match(/^(?: {1,4}|\t)/)?.[0].length ?? 0 : 0;
  const changed = lines.map((line) => prefix + line.slice(removed(line))).join('\n');
  const newStart = Math.max(left, start + prefix.length - removed(lines[0]));
  const newEnd = Math.max(newStart, end + changed.length - (last - left));
  return { start: left, end: last, text: changed, cursor: newStart, selectionEnd: newEnd };
}

function outerIndent(source, at) {
  const { code, excluded } = lex(source, at);
  if (excluded) return null;
  let depth = 0;
  for (let i = at - 1; i >= 0; i--) {
    if (code[i] === '}') depth++;
    if (code[i] === '{') {
      if (depth === 0) return leadingSpace(source.slice(lineStart(source, i), i));
      depth--;
    }
  }
  return null;
}

export function attachEditorAssist(editor, settings, popup, measure) {
  const options = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS) ?? '{}');
    for (const name of Object.keys(DEFAULTS)) if (typeof saved?.[name] === 'boolean') options[name] = saved[name];
  } catch { /* Editing still works when settings storage is unavailable. */ }
  let suggestion = null;
  let selected = 0;
  let inserting = false;
  let releaseTab = false;

  function dismiss() {
    suggestion = null;
    popup.hidden = true;
    editor.removeAttribute('aria-activedescendant');
  }

  for (const toggle of settings.querySelectorAll('[data-option]')) {
    const name = toggle.dataset.option;
    toggle.checked = options[name];
    toggle.addEventListener('change', () => {
      options[name] = toggle.checked;
      editor.setAttribute('aria-autocomplete', options.completion ? 'list' : 'none');
      dismiss();
      try { localStorage.setItem(PREFS, JSON.stringify(options)); } catch { /* Keep the current page preference. */ }
    });
  }
  editor.setAttribute('aria-autocomplete', options.completion ? 'list' : 'none');

  function replace({ start, end, text, cursor = start + text.length, selectionEnd = cursor }) {
    inserting = true;
    editor.setSelectionRange(start, end);
    // Native text insertion preserves browser undo when supported.
    const native = document.execCommand?.(text ? 'insertText' : 'delete', false, text);
    if (!native) {
      editor.setRangeText(text, start, end, 'end');
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    editor.setSelectionRange(cursor, selectionEnd);
    inserting = false;
  }

  function positionPopup() {
    const at = editor.selectionStart;
    const source = editor.value;
    const frame = editor.parentElement.getBoundingClientRect();
    const rect = editor.getBoundingClientRect();
    const style = getComputedStyle(editor);
    const lineHeight = parseFloat(style.lineHeight);
    const row = source.slice(0, at).split('\n').length - 1;
    const top = rect.top - frame.top + parseFloat(style.paddingTop) + row * lineHeight - editor.scrollTop;
    if (top + lineHeight < 0 || top > frame.height) { dismiss(); return; }
    measure.textContent = source.slice(lineStart(source, at), at);
    const left = rect.left - frame.left + parseFloat(style.paddingLeft) + measure.getBoundingClientRect().width - editor.scrollLeft;
    const height = popup.offsetHeight;
    const below = top + lineHeight;
    popup.style.left = `${Math.max(8, Math.min(left, frame.width - popup.offsetWidth - 8))}px`;
    popup.style.top = `${Math.max(4, below + height <= frame.height ? below : top - height)}px`;
  }

  function select(index) {
    selected = index;
    for (const [i, element] of [...popup.children].entries()) element.setAttribute('aria-selected', String(i === index));
    const active = popup.children[index];
    editor.setAttribute('aria-activedescendant', active.id);
    if (active.offsetTop < popup.scrollTop) popup.scrollTop = active.offsetTop;
    else if (active.offsetTop + active.offsetHeight > popup.scrollTop + popup.clientHeight) popup.scrollTop = active.offsetTop + active.offsetHeight - popup.clientHeight;
  }

  function refresh(manual = false) {
    if (!options.completion || editor.readOnly || editor.selectionStart !== editor.selectionEnd) { dismiss(); return; }
    suggestion = completeJava(editor.value, editor.selectionStart, manual);
    if (!suggestion) { dismiss(); return; }
    popup.replaceChildren(...suggestion.options.map((entry, i) => {
      const row = document.createElement('li');
      row.id = `java-option-${i}`;
      row.role = 'option';
      row.dataset.index = i;
      const label = document.createElement('span');
      label.textContent = entry.method ? `${entry.name}(${entry.takesArguments ? '…' : ''})` : entry.name;
      const kind = document.createElement('span');
      kind.textContent = entry.kind;
      row.append(label, kind);
      return row;
    }));
    popup.hidden = false;
    select(0);
    positionPopup();
  }

  function accept(index) {
    const { start, end, options: items } = suggestion;
    const entry = items[index];
    const addParens = entry.method && !/^\s*\(/.test(editor.value.slice(end));
    const text = entry.name + (addParens ? '()' : '');
    dismiss();
    replace({ start, end, text, cursor: start + text.length - Number(addParens && entry.takesArguments) });
  }

  popup.addEventListener('pointerdown', (event) => {
    const row = event.target.closest('[data-index]');
    if (!row || !suggestion) return;
    event.preventDefault();
    accept(Number(row.dataset.index));
  });
  editor.addEventListener('input', (event) => { if (!inserting && !event.isComposing) refresh(); });
  editor.addEventListener('compositionstart', dismiss);
  editor.addEventListener('compositionend', () => refresh());
  editor.addEventListener('blur', dismiss);
  editor.addEventListener('click', dismiss);
  editor.addEventListener('scroll', () => { if (suggestion) positionPopup(); });
  editor.addEventListener('keydown', (event) => {
    if (editor.readOnly || event.isComposing || event.keyCode === 229) return;
    const { key: pressed, ctrlKey, metaKey, altKey, shiftKey } = event;
    if (pressed === 'Escape') {
      releaseTab = !suggestion;
      dismiss();
      return;
    }
    if (pressed === 'Tab' && releaseTab) { releaseTab = false; return; }
    releaseTab = false;
    if ((ctrlKey || metaKey) && event.code === 'Space' && options.completion) {
      event.preventDefault();
      refresh(true);
      return;
    }
    if (ctrlKey || metaKey || altKey) { dismiss(); return; }
    if (suggestion && (pressed === 'ArrowUp' || pressed === 'ArrowDown')) {
      event.preventDefault();
      const length = suggestion.options.length;
      select((selected + (pressed === 'ArrowDown' ? 1 : length - 1)) % length);
      return;
    }
    if (suggestion && (pressed === 'Enter' || (pressed === 'Tab' && !shiftKey))) {
      event.preventDefault();
      accept(selected);
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(pressed)) dismiss();

    const { value: source, selectionStart: start, selectionEnd: end } = editor;
    const before = source.slice(lineStart(source, start), start);
    let edit;
    if (pressed === 'Enter' && options.indent) {
      edit = newLineEdit(source, start, end);
    } else if (pressed === 'Tab' && (!shiftKey || /^\s+$/.test(before) || end > start)) {
      edit = shiftKey || end > start ? blockIndent(source, start, end, shiftKey) :
        { start, end, text: ' '.repeat(INDENT.length - (before.length % INDENT.length)) };
    } else if (options.pairs && pressed === 'Backspace' && start === end && start > 0 && source[start] && PAIRS[source[start - 1]] === source[start]) {
      edit = { start: start - 1, end: start + 1, text: '' };
    } else if (options.pairs && start === end && source[start] === pressed && Object.values(PAIRS).includes(pressed)) {
      event.preventDefault();
      dismiss();
      editor.setSelectionRange(start + 1, start + 1);
      return;
    } else if (options.pairs && Object.hasOwn(PAIRS, pressed) && !lex(source, start).excluded) {
      edit = { start, end, text: pressed + source.slice(start, end) + PAIRS[pressed], cursor: start + 1, selectionEnd: end + 1 };
    } else if (options.indent && pressed === '}' && start === end && !before.trim()) {
      const indent = outerIndent(source, start);
      if (indent !== null) edit = { start: lineStart(source, start), end, text: indent + '}' };
    }
    if (!edit) return;
    event.preventDefault();
    dismiss();
    replace(edit);
  });
  return { dismiss };
}
