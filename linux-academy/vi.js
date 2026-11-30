// A small modal vi. Keys are characters; Esc is "\u001b", Enter is "\n".

export function createVi(text) {
  const raw = String(text || '').replace(/\n$/, '');
  const lines = raw === '' ? [''] : raw.split('\n');
  return {
    lines,
    row: 0,
    col: 0,
    mode: 'normal',
    cmd: '',
    search: '',
    yank: [''],
    undo: [],
    message: '',
    dirty: false,
    pending: '',
  };
}

export function viText(state) {
  return state.lines.join('\n') + '\n';
}

export function viRender(state) {
  return {
    lines: state.lines.slice(),
    row: state.row,
    col: state.col,
    mode: state.mode,
    command: state.mode === 'command' ? ':' + state.cmd : state.mode === 'search' ? '/' + state.cmd : '',
    message: state.message,
    dirty: state.dirty,
  };
}

function clamp(state) {
  if (state.row < 0) state.row = 0;
  if (state.row >= state.lines.length) state.row = state.lines.length - 1;
  const len = state.lines[state.row].length;
  const max = state.mode === 'insert' ? len : Math.max(0, len - 1);
  if (state.col < 0) state.col = 0;
  if (state.col > max) state.col = max;
  if (len === 0) state.col = 0;
}

function snapshot(state) {
  state.undo.push({ lines: state.lines.slice(), row: state.row, col: state.col });
  if (state.undo.length > 80) state.undo.shift();
}

function line(state) { return state.lines[state.row]; }

export function viKeys(text, keys) {
  const state = createVi(text);
  let save = false;
  let quit = false;
  for (const key of keys) {
    const res = viKey(state, key);
    if (res.save) save = true;
    if (res.quit) quit = true;
    if (res.discard) save = false;
  }
  return { content: viText(state), save, quit, state };
}

export function viKey(state, key) {
  const out = { save: false, quit: false, discard: false };
  if (key === 'ArrowLeft') key = 'h';
  if (key === 'ArrowRight') key = 'l';
  if (key === 'ArrowDown') key = 'j';
  if (key === 'ArrowUp') key = 'k';
  if (state.mode === 'insert') return insertKey(state, key, out);
  if (state.mode === 'command' || state.mode === 'search') return commandKey(state, key, out);
  return normalKey(state, key, out);
}

function insertKey(state, key, out) {
  if (key === '\u001b') {
    state.mode = 'normal';
    if (state.col > 0) state.col--;
    clamp(state);
    state.message = '';
    return out;
  }
  snapshot(state);
  state.dirty = true;
  if (key === '\n' || key === 'Enter') {
    const cur = line(state);
    const left = cur.slice(0, state.col);
    const right = cur.slice(state.col);
    state.lines.splice(state.row, 1, left, right);
    state.row++;
    state.col = 0;
    return out;
  }
  if (key === 'Backspace') {
    if (state.col > 0) {
      const cur = line(state);
      state.lines[state.row] = cur.slice(0, state.col - 1) + cur.slice(state.col);
      state.col--;
    } else if (state.row > 0) {
      const cur = line(state);
      state.row--;
      state.col = line(state).length;
      state.lines[state.row] += cur;
      state.lines.splice(state.row + 1, 1);
    }
    return out;
  }
  if (key.length === 1) {
    const cur = line(state);
    state.lines[state.row] = cur.slice(0, state.col) + key + cur.slice(state.col);
    state.col++;
  }
  return out;
}

function commandKey(state, key, out) {
  if (key === '\u001b') {
    state.mode = 'normal';
    state.cmd = '';
    state.message = '';
    return out;
  }
  if (key === 'Backspace') {
    state.cmd = state.cmd.slice(0, -1);
    return out;
  }
  if (key !== '\n' && key !== 'Enter') {
    if (key.length === 1) state.cmd += key;
    return out;
  }
  if (state.mode === 'search') {
    state.search = state.cmd;
    state.mode = 'normal';
    state.cmd = '';
    findNext(state, 1, true);
    return out;
  }
  const cmd = state.cmd.trim();
  state.cmd = '';
  state.mode = 'normal';
  return runEx(state, cmd, out);
}

function runEx(state, cmd, out) {
  if (cmd === 'w') {
    out.save = true;
    state.dirty = false;
    state.message = 'written';
    return out;
  }
  if (cmd === 'q') {
    if (state.dirty) { state.message = 'No write since last change (:q! overrides)'; return out; }
    out.quit = true;
    return out;
  }
  if (cmd === 'q!') {
    out.quit = true;
    out.discard = true;
    return out;
  }
  if (cmd === 'wq' || cmd === 'x') {
    out.save = true;
    out.quit = true;
    state.dirty = false;
    state.message = 'written';
    return out;
  }
  const sub = cmd.match(/^%?s\/(.*)\/(.*)\/([g]*)$/);
  if (sub) {
    snapshot(state);
    const flags = sub[3].includes('g') ? 'g' : '';
    let re;
    try { re = new RegExp(sub[1], flags); } catch (e) { state.message = 'bad pattern'; return out; }
    const all = cmd.startsWith('%');
    const rows = all ? state.lines.map((_, i) => i) : [state.row];
    let n = 0;
    for (const r of rows) {
      const next = state.lines[r].replace(re, sub[2]);
      if (next !== state.lines[r]) n++;
      state.lines[r] = next;
    }
    state.dirty = n > 0 || state.dirty;
    state.message = n + ' substitution' + (n === 1 ? '' : 's');
    clamp(state);
    return out;
  }
  state.message = 'Not an editor command: ' + cmd;
  return out;
}

function findNext(state, dir, includeHere) {
  if (!state.search) { state.message = 'No previous search'; return; }
  let re;
  try { re = new RegExp(state.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
  catch (e) { state.message = 'bad pattern'; return; }
  const start = includeHere ? 0 : 1;
  for (let step = start; step <= state.lines.length; step++) {
    const r = (state.row + dir * step + state.lines.length * 4) % state.lines.length;
    const at = state.lines[r].search(re);
    if (at >= 0 && !(step === 0 && at < state.col)) {
      state.row = r;
      state.col = at;
      state.message = '/' + state.search;
      return;
    }
  }
  state.message = 'Pattern not found: ' + state.search;
}

function normalKey(state, key, out) {
  if (key === '\u001b') { state.pending = ''; return out; }
  if (state.pending === 'g') {
    state.pending = '';
    if (key === 'g') { state.row = 0; state.col = 0; return out; }
  }
  if (state.pending === 'd') {
    state.pending = '';
    if (key === 'd') {
      snapshot(state);
      state.yank = [line(state)];
      state.lines.splice(state.row, 1);
      if (!state.lines.length) state.lines.push('');
      if (state.row >= state.lines.length) state.row = state.lines.length - 1;
      state.col = 0;
      state.dirty = true;
      return out;
    }
  }
  if (state.pending === 'y') {
    state.pending = '';
    if (key === 'y') { state.yank = [line(state)]; state.message = 'yanked'; return out; }
  }
  if (key === 'g' || key === 'd' || key === 'y') { state.pending = key; return out; }
  if (key === 'i') { state.mode = 'insert'; state.message = '-- INSERT --'; return out; }
  if (key === 'a') { state.mode = 'insert'; state.col = Math.min(line(state).length, state.col + 1); state.message = '-- INSERT --'; return out; }
  if (key === 'A') { state.mode = 'insert'; state.col = line(state).length; state.message = '-- INSERT --'; return out; }
  if (key === 'I') { state.mode = 'insert'; state.col = 0; state.message = '-- INSERT --'; return out; }
  if (key === 'o' || key === 'O') {
    snapshot(state);
    const at = key === 'o' ? state.row + 1 : state.row;
    state.lines.splice(at, 0, '');
    state.row = at;
    state.col = 0;
    state.mode = 'insert';
    state.dirty = true;
    state.message = '-- INSERT --';
    return out;
  }
  if (key === 'h') { state.col--; clamp(state); return out; }
  if (key === 'l') { state.col++; clamp(state); return out; }
  if (key === 'j') { state.row++; clamp(state); return out; }
  if (key === 'k') { state.row--; clamp(state); return out; }
  if (key === '0') { state.col = 0; return out; }
  if (key === '$') { state.col = Math.max(0, line(state).length - 1); return out; }
  if (key === 'G') { state.row = state.lines.length - 1; state.col = 0; return out; }
  if (key === 'w') {
    const cur = line(state);
    let i = state.col + 1;
    while (i < cur.length && /\s/.test(cur[i])) i++;
    if (i >= cur.length && state.row < state.lines.length - 1) { state.row++; state.col = 0; }
    else state.col = Math.min(i, Math.max(0, cur.length - 1));
    return out;
  }
  if (key === 'b') {
    if (state.col === 0 && state.row > 0) { state.row--; state.col = Math.max(0, line(state).length - 1); return out; }
    let i = Math.max(0, state.col - 1);
    const cur = line(state);
    while (i > 0 && /\s/.test(cur[i])) i--;
    while (i > 0 && !/\s/.test(cur[i - 1])) i--;
    state.col = i;
    return out;
  }
  if (key === 'x') {
    snapshot(state);
    const cur = line(state);
    if (!cur.length) return out;
    state.lines[state.row] = cur.slice(0, state.col) + cur.slice(state.col + 1);
    state.dirty = true;
    clamp(state);
    return out;
  }
  if (key === 'p') {
    snapshot(state);
    const chunk = state.yank.length ? state.yank : [''];
    if (chunk.length === 1 && state.yank !== undefined) {
      const cur = line(state);
      const at = Math.min(cur.length, state.col + 1);
      state.lines[state.row] = cur.slice(0, at) + chunk[0] + cur.slice(at);
      state.col = at;
    }
    state.dirty = true;
    return out;
  }
  if (key === 'u') {
    const prev = state.undo.pop();
    if (!prev) { state.message = 'Already at oldest change'; return out; }
    state.lines = prev.lines;
    state.row = prev.row;
    state.col = prev.col;
    state.message = 'undo';
    return out;
  }
  if (key === '/') { state.mode = 'search'; state.cmd = ''; return out; }
  if (key === 'n') { findNext(state, 1, false); return out; }
  if (key === 'N') { findNext(state, -1, false); return out; }
  if (key === ':') { state.mode = 'command'; state.cmd = ''; state.message = ''; return out; }
  return out;
}
