import { createSession, runLine, complete, modeString, userName, saveEditor, pagerRender, pagerCommand } from './engine.js';
import { createVi, viKey, viRender, viText } from './vi.js';
import { MISSIONS, SANDBOX, grade, HINT_COST } from './missions.js';

const KEY = 'lca.v1';
const RANKS = [
  { xp: 0, name: 'Recruit' },
  { xp: 250, name: 'Operator' },
  { xp: 600, name: 'Analyst' },
  { xp: 1000, name: 'Hunter' },
  { xp: 1400, name: 'Responder' },
  { xp: 1800, name: 'Incident Commander' },
  { xp: 2400, name: 'Principal' },
  { xp: 3300, name: 'Faculty' },
];

const BADGES = [
  { id: 'first-command', name: 'First Command', desc: 'Ran a command', test: (s) => s.commands > 0 },
  { id: 'navigator', name: 'Navigator', desc: 'Finished Orientation', test: (s) => !!s.completed.orientation },
  { id: 'shadow', name: 'Shadow File', desc: 'Found a dotfile', test: (s) => !!s.completed['hidden-files'] },
  { id: 'plumber', name: 'Plumber', desc: 'Used a pipe', test: (s) => !!s.usedPipe },
  { id: 'scholar', name: 'Scholar', desc: 'Opened a manual', test: (s) => !!s.usedMan },
  { id: 'locksmith', name: 'Locksmith', desc: 'Locked a private key', test: (s) => !!s.completed['private-key'] },
  { id: 'suid', name: 'SUID Hunter', desc: 'Removed a planted SUID binary', test: (s) => !!s.completed['suid-hunt'] },
  { id: 'slayer', name: 'Process Slayer', desc: 'Stopped a rogue process', test: (s) => !!s.completed['rogue-process'] },
  { id: 'root', name: 'Sudo', desc: 'Ran a command as root', test: (s) => !!s.usedSudo },
  { id: 'cleaner', name: 'Janitor', desc: 'Cleaned a compromised home', test: (s) => !!s.completed['compromised-home'] },
  { id: 'perfect', name: 'Clean Sheet', desc: 'Cleared a mission with no hints', test: (s) => Object.values(s.completed).some((c) => c.hints === 0) },
  { id: 'streak3', name: 'On a Roll', desc: 'Three hint-free clears in a row', test: (s) => (s.maxNoHintStreak || 0) >= 3 },
  { id: 'commander', name: 'Incident Commander', desc: 'Closed the Night Owl case', test: (s) => !!s.completed.nightowl },
  { id: 'campaign', name: 'Campaign Clear', desc: 'Finished every mission', test: (s) => MISSIONS.every((m) => s.completed[m.id]) },
  { id: 'scripter', name: 'One-Liner', desc: 'Counted hits with a variable', test: (s) => !!s.completed['shell-vars'] },
  { id: 'editor', name: 'Editor', desc: 'Fixed sshd_config in the editor', test: (s) => !!s.completed['lock-sshd'] },
];

const KEYS = [
  { label: 'Tab', act: 'tab' },
  { label: '↑', act: 'up' },
  { label: '↓', act: 'down' },
  { label: 'Ctrl-C', act: 'cancel' },
  { label: '|', insert: ' | ' },
  { label: '/', insert: '/' },
  { label: '-', insert: '-' },
  { label: '~', insert: '~' },
  { label: '..', insert: '..' },
  { label: '>', insert: ' > ' },
];

function freshSave() {
  return {
    xp: 0,
    completed: {},
    commands: 0,
    usedPipe: false,
    usedSudo: false,
    usedMan: false,
    dayStreak: 0,
    lastDay: '',
    noHintStreak: 0,
    maxNoHintStreak: 0,
    badges: [],
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const data = JSON.parse(raw);
    return Object.assign(freshSave(), data, { completed: data.completed || {}, badges: data.badges || [] });
  } catch (e) {
    return freshSave();
  }
}

const save = loadSave();
const app = document.getElementById('app');
const ui = {
  view: 'map',
  mission: null,
  session: null,
  hints: {},
  penalty: 0,
  done: new Set(),
  celebrated: false,
  histCursor: null,
  draft: '',
  showFs: false,
  nodes: {},
};

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ }
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function prevDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;
}

function rankInfo(xp) {
  let current = RANKS[0];
  let next = RANKS[1] || null;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].xp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  return { current, next };
}

function refreshBadges() {
  const have = new Set(save.badges);
  for (const badge of BADGES) {
    if (!have.has(badge.id) && badge.test(save)) save.badges.push(badge.id);
  }
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (tag === 'button') node.type = 'button';
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function promptFor(session) {
  const sigil = session.user.uid === 0 ? '#' : '$';
  return `${session.user.name}@academy:${session.cwd}${sigil}`;
}

function hiddenCount(session, abs, node) {
  if (!node || node.type !== 'dir' || session.revealed[abs]) return 0;
  return Object.keys(node.children).filter((name) => name.startsWith('.')).length;
}

function render() {
  refreshBadges();
  if (ui.view === 'play') renderPlay();
  else if (ui.view === 'profile') renderProfile();
  else renderMap();
}

function renderMap() {
  const { current, next } = rankInfo(save.xp);
  const cleared = MISSIONS.filter((m) => save.completed[m.id]).length;
  app.replaceChildren();
  const top = el('header', 'top');
  const back = el('a', 'icon', '←');
  back.href = '../index.html';
  back.setAttribute('aria-label', 'Back to study deck');
  const title = el('h1', null, 'Linux Command Academy');
  const profile = el('button', 'icon', '★');
  profile.setAttribute('aria-label', 'Rank and badges');
  profile.onclick = () => { ui.view = 'profile'; render(); };
  top.append(back, title, profile);
  app.append(top);

  const wrap = el('main', 'wrap');
  const hero = el('section', 'hero');
  hero.append(el('h2', null, 'Type it. Fix the box.'));
  hero.append(el('p', 'mut', 'A simulated Linux shell for phone and desktop. Investigate logs, hidden files, permissions, and a full intrusion. Nothing here touches a real machine.'));
  const stats = el('div', 'card');
  const rankLine = el('div', 'row');
  const rankText = el('div', 'grow');
  rankText.append(el('div', 'mut', 'Rank'));
  rankText.append(el('div', 'stat', current.name));
  rankText.append(el('div', 'mut', `${save.xp} XP${next ? ` · ${next.xp - save.xp} to ${next.name}` : ''}`));
  const streak = el('div');
  streak.append(el('div', 'mut', 'Streak'));
  streak.append(el('div', 'stat', String(save.dayStreak || 0)));
  streak.append(el('div', 'mut', 'days'));
  rankLine.append(rankText, streak);
  const bar = el('div', 'bar');
  const fill = document.createElement('i');
  const span = next ? next.xp - current.xp : 1;
  const into = next ? save.xp - current.xp : 1;
  fill.style.width = `${Math.max(0, Math.min(100, (into / span) * 100))}%`;
  bar.append(fill);
  stats.append(rankLine, bar);
  stats.append(el('p', 'mut', `${cleared} / ${MISSIONS.length} missions · ${save.badges.length} badges · on-screen Tab, arrows, and Ctrl-C sit above the prompt`));
  hero.append(stats);
  wrap.append(hero);

  MISSIONS.forEach((mission, index) => {
    const prev = MISSIONS[index - 1];
    const done = !!save.completed[mission.id];
    const locked = !done && !!(prev && !save.completed[prev.id]);
    const row = el('div', `level ${done ? 'done' : locked ? 'locked' : 'open'}`);
    const rail = el('div', 'rail');
    rail.append(el('div', 'dot'));
    if (index < MISSIONS.length - 1) rail.append(el('div', 'line'));
    const body = el('article', 'card body');
    body.append(el('div', 'tag', `${String(index + 1).padStart(2, '0')} · ${mission.tier} · ${mission.xp} XP`));
    body.append(el('h3', null, mission.title));
    body.append(el('p', 'mut', mission.summary));
    const button = el('button', done ? 'btn sm' : 'btn sm pri', locked ? 'Locked' : done ? 'Replay' : 'Start');
    button.disabled = locked;
    button.onclick = () => openMission(mission);
    body.append(button);
    row.append(rail, body);
    wrap.append(row);
  });

  const sand = el('article', 'card');
  sand.append(el('div', 'tag', 'Always open'));
  sand.append(el('h3', null, 'Free play'));
  sand.append(el('p', 'mut', SANDBOX.summary));
  const sandBtn = el('button', 'btn', 'Open sandbox');
  sandBtn.onclick = () => openMission(SANDBOX);
  sand.append(sandBtn);
  wrap.append(sand);
  app.append(wrap);
}

function renderProfile() {
  const { current, next } = rankInfo(save.xp);
  app.replaceChildren();
  const top = el('header', 'top');
  const back = el('button', 'icon', '←');
  back.setAttribute('aria-label', 'Back to missions');
  back.onclick = () => { ui.view = 'map'; render(); };
  top.append(back, el('h1', null, 'Rank and badges'));
  app.append(top);
  const wrap = el('main', 'wrap');
  const card = el('section', 'card');
  card.append(el('div', 'mut', 'Current rank'));
  card.append(el('div', 'stat', current.name));
  card.append(el('p', null, `${save.xp} XP${next ? ` · next rank ${next.name} at ${next.xp}` : ''}`));
  card.append(el('p', 'mut', `Day streak ${save.dayStreak || 0} · hint-free streak ${save.noHintStreak || 0} · commands ${save.commands || 0}`));
  wrap.append(card);
  wrap.append(el('h2', null, 'Badges'));
  const grid = el('div', 'badges');
  const earned = new Set(save.badges);
  for (const badge of BADGES) {
    const box = el('div', earned.has(badge.id) ? 'badge on' : 'badge');
    box.append(el('strong', null, earned.has(badge.id) ? badge.name : 'Locked'));
    box.append(el('span', 'mut', badge.desc));
    grid.append(box);
  }
  wrap.append(grid);
  const reset = el('button', 'btn bad', 'Reset academy progress');
  reset.style.marginTop = '18px';
  reset.onclick = () => {
    if (!confirm('Erase academy XP, badges, and mission clears on this device? Flashcard progress is not affected.')) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    Object.assign(save, freshSave());
    ui.view = 'map';
    render();
  };
  wrap.append(reset);
  wrap.append(el('p', 'mut', 'Academy progress is stored in local storage under lca.v1. The study deck uses a different key.'));
  app.append(wrap);
}

function openMission(mission) {
  ui.view = 'play';
  ui.mission = mission;
  ui.session = createSession(mission);
  ui.hints = {};
  ui.penalty = 0;
  ui.done = new Set();
  ui.celebrated = false;
  ui.histCursor = null;
  ui.draft = '';
  ui.showFs = true;
  renderPlay();
  pushDim('Mission ready. Type help for the command list. Up and down recall history. Tab completes.');
  if (!mission.objectives.length) pushDim('Free play. Reset the machine any time. Nothing is graded.');
}

function renderPlay() {
  const mission = ui.mission;
  const session = ui.session;
  app.replaceChildren();
  const root = el('div', 'play');
  const top = el('header', 'top');
  const back = el('button', 'icon', '←');
  back.setAttribute('aria-label', 'Back to mission map');
  back.onclick = () => { ui.view = 'map'; render(); };
  top.append(back, el('h1', null, mission.title));
  const reset = el('button', 'btn sm', 'Reset');
  reset.onclick = () => openMission(mission);
  top.append(reset);
  root.append(top);

  const scroller = el('div', 'scrollbox');
  const brief = el('details', 'card brief');
  brief.open = true;
  const summary = el('summary', null, 'Briefing');
  brief.append(summary, el('p', null, mission.briefing));
  scroller.append(brief);

  const objs = el('section', 'card objs');
  objs.id = 'objs';
  scroller.append(objs);

  const win = el('section', 'card win');
  win.hidden = true;
  scroller.append(win);

  const workspace = el('div', `workspace${ui.showFs ? ' show-fs' : ''}`);
  const cwdbar = el('button', 'cwdbar');
  cwdbar.type = 'button';
  cwdbar.onclick = () => {
    ui.showFs = !ui.showFs;
    workspace.classList.toggle('show-fs', ui.showFs);
    paintFs();
  };
  workspace.append(cwdbar);

  const term = el('section', 'term');
  const out = el('div', 'out');
  out.setAttribute('aria-live', 'polite');
  const composer = el('div', 'composer');
  const keys = el('div', 'keys');
  for (const key of KEYS) {
    const button = el('button', null, key.label);
    button.type = 'button';
    button.onclick = () => onKey(key);
    keys.append(button);
  }
  const line = el('form', 'cmdline');
  const ps1 = el('span', 'prompt', promptFor(session));
  const input = el('input');
  input.id = 'cmd';
  input.setAttribute('aria-label', 'Command');
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'go';
  line.append(ps1, input);
  line.onsubmit = (event) => {
    event.preventDefault();
    submit();
  };
  composer.append(keys, line);
  term.append(out, composer);

  const fs = el('aside', 'fs');
  fs.id = 'fs';
  workspace.append(term, fs);
  scroller.append(workspace);
  root.append(scroller);
  app.append(root);

  ui.nodes = { objs, win, out, ps1, input, fs, cwdbar, workspace };
  input.addEventListener('keydown', onKeyDown);
  paintObjectives();
  paintFs();
  input.focus();
}

function paintObjectives() {
  const mission = ui.mission;
  const box = ui.nodes.objs;
  box.replaceChildren();
  if (!mission.objectives.length) {
    box.append(el('div', 'mut', 'No objectives. Experiment, then hit Reset for a clean disk.'));
    return;
  }
  const report = grade(mission, ui.session);
  const done = report.filter((item) => item.done).length;
  box.append(el('div', 'mut', `Objectives ${done} / ${report.length}`));
  for (const item of report) {
    const row = el('div', item.done ? 'obj done' : 'obj');
    row.append(el('div', 'tick', item.done ? '✓' : '○'));
    const copy = el('div', 'grow');
    copy.append(el('div', null, item.text));
    const shown = ui.hints[item.id] || 0;
    for (let i = 0; i < shown; i++) copy.append(el('div', 'hint', `Hint ${i + 1}: ${item.hints[i]}`));
    if (item.done) copy.append(el('div', 'explain', item.explain));
    else if (shown < item.hints.length) {
      const hint = el('button', 'btn sm', `Hint (−${HINT_COST} XP)`);
      hint.onclick = () => revealHint(item);
      copy.append(hint);
    }
    row.append(copy);
    box.append(row);
  }
}

function revealHint(item) {
  const shown = ui.hints[item.id] || 0;
  if (shown >= item.hints.length) return;
  ui.hints[item.id] = shown + 1;
  ui.penalty += HINT_COST;
  pushSys(`Hint −${HINT_COST} XP: ${item.hints[shown]}`);
  paintObjectives();
}

function paintFs() {
  const session = ui.session;
  const fs = ui.nodes.fs;
  const bar = ui.nodes.cwdbar;
  const node = nodeAt(session, session.cwd);
  const hidden = node ? hiddenCount(session, session.cwd, node) : 0;
  bar.replaceChildren();
  bar.append(el('b', 'grow', session.cwd));
  bar.append(el('span', 'mut', hidden ? `${hidden} hidden` : 'files'));
  fs.replaceChildren(el('div', 'mut', 'Machine — tap a path to insert it. Hidden names appear after ls -a or after you open them.'));
  fs.append(drawNode(session, session.fs, '/', 0));
}

function nodeAt(session, abs) {
  if (abs === '/') return session.fs;
  let node = session.fs;
  for (const part of abs.split('/').filter(Boolean)) {
    if (!node || node.type !== 'dir') return null;
    node = node.children[part];
  }
  return node || null;
}

function drawNode(session, node, abs, depth) {
  const wrap = el('div');
  const button = el('button', `node${abs === session.cwd ? ' cwd' : ''}`);
  button.style.paddingLeft = `${6 + depth * 12}px`;
  button.type = 'button';
  const label = abs === '/' ? '/' : abs.slice(abs.lastIndexOf('/') + 1);
  button.append(el('span', 'mode', modeString(node.mode, node.type)));
  button.append(el('span', label === '/' || node.type === 'dir' ? 'name dir' : 'name', label));
  button.append(el('span', 'own', userName(session, node.uid)));
  button.onclick = () => insertAtCursor(abs + (node.type === 'dir' && abs !== '/' ? '/' : ' '));
  wrap.append(button);
  if (node.type === 'dir') {
    const showHidden = !!session.revealed[abs];
    const names = Object.keys(node.children)
      .filter((name) => showHidden || !name.startsWith('.'))
      .sort((a, b) => a.localeCompare(b));
    for (const name of names) {
      const childAbs = (abs === '/' ? '' : abs) + '/' + name;
      wrap.append(drawNode(session, node.children[name], childAbs, depth + 1));
    }
  }
  return wrap;
}

function onKeyDown(event) {
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    recall(-1);
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    recall(1);
  } else if (event.key === 'Tab') {
    event.preventDefault();
    doTab();
  } else if (event.key === 'c' && event.ctrlKey) {
    event.preventDefault();
    cancelLine();
  }
}

function onKey(key) {
  if (key.act === 'tab') doTab();
  else if (key.act === 'up') recall(-1);
  else if (key.act === 'down') recall(1);
  else if (key.act === 'cancel') cancelLine();
  else insertAtCursor(key.insert);
}

function insertAtCursor(text) {
  const input = ui.nodes.input;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + text + input.value.slice(end);
  const pos = start + text.length;
  input.setSelectionRange(pos, pos);
  input.focus();
}

function recall(delta) {
  const history = ui.session.history;
  if (!history.length) return;
  const input = ui.nodes.input;
  if (ui.histCursor === null) {
    ui.draft = input.value;
    ui.histCursor = history.length;
  }
  ui.histCursor = Math.max(0, Math.min(history.length, ui.histCursor + delta));
  input.value = ui.histCursor === history.length ? ui.draft : history[ui.histCursor];
  input.focus();
}

function doTab() {
  const input = ui.nodes.input;
  const result = complete(ui.session, input.value);
  input.value = result.line;
  if (result.matches.length > 1) pushDim(result.matches.join('  '));
  input.focus();
}

function cancelLine() {
  ui.nodes.input.value = '';
  ui.histCursor = null;
  pushDim('^C');
  ui.nodes.input.focus();
}

function pushLine(cls, text) {
  const row = el('div', cls, text);
  ui.nodes.out.append(row);
  ui.nodes.out.scrollTop = ui.nodes.out.scrollHeight;
}

function pushDim(text) { pushLine('dim', text); }
function pushSys(text) { pushLine('sys', text); }

function pushCommand(cwd, user, command) {
  const row = el('div');
  const prompt = el('span', 'prompt', `${user.name}@academy:${cwd}${user.uid === 0 ? '#' : '$'} `);
  row.append(prompt, document.createTextNode(command));
  ui.nodes.out.append(row);
  ui.nodes.out.scrollTop = ui.nodes.out.scrollHeight;
}

function submit() {
  const input = ui.nodes.input;
  const line = input.value;
  input.value = '';
  ui.histCursor = null;
  if (!line.trim()) return;
  const cwd = ui.session.cwd;
  const user = ui.session.user;
  pushCommand(cwd, user, line);
  let result;
  try {
    result = runLine(ui.session, line);
  } catch (error) {
    pushLine('err', 'The shell hit an unexpected error: ' + error.message);
    return;
  }
  if (result.clear) ui.nodes.out.replaceChildren();
  if (result.pager) openPager(result.pager);
  else if (result.stdout) pushLine('out', result.stdout.replace(/\s+$/, ''));
  if (result.stderr) pushLine('err', result.stderr.replace(/\s+$/, ''));
  if (result.editor) (result.editor.modal ? openVi(result.editor) : openEditor(result.editor));
  noteStats(line);
  afterCommand();
  ui.nodes.ps1.textContent = promptFor(ui.session);
  paintFs();
  input.focus();
}

function noteStats(line) {
  save.commands = (save.commands || 0) + 1;
  const last = ui.session.transcript[ui.session.transcript.length - 1];
  if (line.includes('|')) save.usedPipe = true;
  if (last) {
    for (const inv of last.invocations) {
      if (inv.argv[0] === 'sudo') save.usedSudo = true;
      if (inv.argv[0] === 'man' || (inv.argv[0] === 'help' && inv.argv[1])) save.usedMan = true;
    }
  }
  refreshBadges();
  persist();
}

function afterCommand() {
  const mission = ui.mission;
  if (!mission.objectives.length) return;
  const report = grade(mission, ui.session);
  for (const item of report) {
    if (item.done && !ui.done.has(item.id)) {
      ui.done.add(item.id);
      pushSys('✓ ' + item.text);
    }
  }
  paintObjectives();
  if (report.length && report.every((item) => item.done) && !ui.celebrated) {
    ui.celebrated = true;
    celebrate();
  }
}

function openEditor(editor) {
  const overlay = el('div', 'overlay');
  const card = el('section', 'card editor');
  card.append(el('h2', null, `${editor.command} ${editor.display}`));
  if (editor.command !== 'nano') {
    card.append(el('p', 'mut', 'vi and vim open this same editor. Save writes the file. Exit without Save discards changes.'));
  }
  const area = document.createElement('textarea');
  area.value = editor.content;
  area.setAttribute('aria-label', 'File editor');
  area.spellcheck = false;
  const findRow = el('div', 'row');
  const search = document.createElement('input');
  search.placeholder = 'Find';
  search.setAttribute('aria-label', 'Find in file');
  search.autocomplete = 'off';
  const replace = document.createElement('input');
  replace.placeholder = 'Replace';
  replace.setAttribute('aria-label', 'Replace with');
  replace.autocomplete = 'off';
  const findBtn = el('button', 'btn sm', 'Find');
  const replaceBtn = el('button', 'btn sm', 'Replace');
  findBtn.onclick = () => {
    const at = area.value.toLowerCase().indexOf(search.value.toLowerCase(), area.selectionEnd || 0);
    const start = at >= 0 ? at : area.value.toLowerCase().indexOf(search.value.toLowerCase());
    if (start < 0 || !search.value) return;
    area.focus();
    area.setSelectionRange(start, start + search.value.length);
  };
  replaceBtn.onclick = () => {
    if (!search.value) return;
    const flags = 'gi';
    area.value = area.value.replace(new RegExp(search.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags), replace.value);
  };
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); findBtn.click(); }
  });
  findRow.append(search, findBtn, replace, replaceBtn);
  const row = el('div', 'row');
  const save = el('button', 'btn pri', 'Save');
  const exit = el('button', 'btn', 'Exit');
  save.onclick = () => {
    const result = saveEditor(ui.session, editor, area.value);
    if (result.error) pushLine('err', result.error.replace(/\s+$/, ''));
    else {
      pushSys('Wrote ' + editor.display);
      paintFs();
      afterCommand();
    }
  };
  exit.onclick = () => {
    overlay.remove();
    pushDim(editor.command + ': exit');
    if (ui.nodes.input) ui.nodes.input.focus();
  };
  area.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.key.toLowerCase() === 'o') {
      event.preventDefault();
      save.click();
    } else if (event.ctrlKey && event.key.toLowerCase() === 'x') {
      event.preventDefault();
      exit.click();
    } else if (event.ctrlKey && event.key.toLowerCase() === 'w') {
      event.preventDefault();
      search.focus();
    }
  });
  row.append(save, exit);
  card.append(area, findRow, el('p', 'mut', 'Ctrl-O save · Ctrl-X exit · Ctrl-W find'), row);
  overlay.append(card);
  document.body.append(overlay);
  area.focus();
}

function openVi(editor) {
  const state = createVi(editor.content);
  const overlay = el('div', 'overlay');
  overlay.tabIndex = 0;
  const card = el('section', 'card editor');
  const mode = el('div', 'tag', 'NORMAL');
  const view = el('pre', 'pager-view');
  const status = el('div', 'mut');
  const typer = document.createElement('input');
  typer.setAttribute('aria-label', 'vi input');
  typer.autocomplete = 'off';
  typer.autocapitalize = 'off';
  typer.spellcheck = false;
  function paint() {
    const shown = viRender(state);
    const lines = shown.lines.map((text, index) => {
      if (index !== shown.row) return text;
      const col = Math.min(shown.col, text.length);
      return text.slice(0, col) + '▏' + text.slice(col);
    });
    view.textContent = lines.join('\n');
    mode.textContent = shown.mode.toUpperCase();
    status.textContent = (shown.command ? shown.command + '  ' : '') + (shown.message || '');
  }
  function apply(key) {
    const res = viKey(state, key);
    if (res.save) {
      const written = saveEditor(ui.session, editor, viText(state));
      if (written.error) pushLine('err', written.error.replace(/\s+$/, ''));
      else {
        pushSys('Wrote ' + editor.display);
        paintFs();
        afterCommand();
      }
    }
    if (res.quit) {
      overlay.remove();
      pushDim(editor.command + ': quit');
      if (ui.nodes.input) ui.nodes.input.focus();
      return;
    }
    paint();
  }
  const keys = el('div', 'keys');
  for (const [label, key] of [['Esc', '\u001b'], [':', ':'], ['i', 'i'], ['h', 'h'], ['j', 'j'], ['k', 'k'], ['l', 'l']]) {
    const button = el('button', null, label);
    button.onclick = () => apply(key);
    keys.append(button);
  }
  typer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); apply('\u001b'); return; }
    if (event.key === 'Enter') { event.preventDefault(); apply('\n'); typer.value = ''; return; }
    if (event.key === 'Backspace') { event.preventDefault(); apply('Backspace'); return; }
    if (event.key.startsWith('Arrow')) { event.preventDefault(); apply(event.key); }
  });
  typer.addEventListener('input', () => {
    for (const ch of typer.value) apply(ch);
    typer.value = '';
  });
  overlay.addEventListener('keydown', (event) => {
    if (event.target === typer) return;
    if (event.key === 'Escape') { event.preventDefault(); apply('\u001b'); }
  });
  card.append(el('h2', null, editor.command + ' ' + editor.display), mode, view, status, keys, typer);
  card.append(el('p', 'mut', 'Normal mode is commands. i inserts. Esc returns. :wq writes and quits.'));
  overlay.append(card);
  document.body.append(overlay);
  paint();
  typer.focus();
}

function openPager(pager) {
  const overlay = el('div', 'overlay');
  overlay.tabIndex = 0;
  const card = el('section', 'card pager');
  const view = el('pre', 'pager-view');
  const status = el('div', 'mut');
  const search = document.createElement('input');
  search.setAttribute('aria-label', 'Search in less');
  search.placeholder = 'search';
  search.autocomplete = 'off';
  function paint() {
    const shown = pagerRender(pager);
    view.textContent = shown.body;
    status.textContent = `${shown.from}-${shown.to} / ${shown.total}${shown.end ? ' (END)' : ''}${shown.notice ? ' · ' + shown.notice : ''}`;
  }
  function act(key) {
    if (pagerCommand(pager, key).quit) {
      overlay.remove();
      pushDim('less: quit');
      if (ui.nodes.input) ui.nodes.input.focus();
      return;
    }
    paint();
  }
  const keys = el('div', 'keys');
  for (const [label, key] of [['space', ' '], ['f', 'f'], ['b', 'b'], ['j', 'j'], ['k', 'k'], ['g', 'g'], ['G', 'G'], ['n', 'n'], ['N', 'N'], ['q', 'q']]) {
    const button = el('button', null, label);
    button.onclick = () => act(key);
    keys.append(button);
  }
  const find = el('button', 'btn sm', 'Find');
  find.onclick = () => act('/' + search.value);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      act('/' + search.value);
    }
  });
  overlay.addEventListener('keydown', (event) => {
    if (event.target === search) return;
    if ([' ', 'f', 'b', 'q', 'j', 'k', 'g', 'G', 'n', 'N', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      act(event.key);
    } else if (event.key === '/') {
      event.preventDefault();
      search.focus();
    }
  });
  const row = el('div', 'row');
  row.append(search, find);
  card.append(el('h2', null, 'less'), view, status, keys, row);
  overlay.append(card);
  document.body.append(overlay);
  paint();
  overlay.focus();
}

function hintCount() {
  return Object.values(ui.hints).reduce((sum, n) => sum + n, 0);
}

function xpFor(mission) {
  return Math.max(Math.round(mission.xp * 0.25), mission.xp - ui.penalty);
}

function celebrate() {
  const mission = ui.mission;
  const already = save.completed[mission.id];
  const hints = hintCount();
  let message;
  if (!already) {
    const gained = xpFor(mission);
    save.xp += gained;
    save.completed[mission.id] = { xp: gained, hints, at: Date.now() };
    if (hints === 0) save.noHintStreak = (save.noHintStreak || 0) + 1;
    else save.noHintStreak = 0;
    save.maxNoHintStreak = Math.max(save.maxNoHintStreak || 0, save.noHintStreak || 0);
    const day = today();
    if (save.lastDay !== day) {
      save.dayStreak = save.lastDay === prevDay(day) ? (save.dayStreak || 0) + 1 : 1;
      save.lastDay = day;
    }
    refreshBadges();
    persist();
    const { current } = rankInfo(save.xp);
    message = `+${gained} XP · ${current.name}${hints ? ` · ${hints} hint${hints === 1 ? '' : 's'} used` : ' · no hints'}`;
  } else {
    message = 'Already cleared. No extra XP.';
  }
  const win = ui.nodes.win;
  win.hidden = false;
  win.replaceChildren(el('h2', null, 'Mission complete'), el('p', null, message), el('p', null, mission.debrief));
  const back = el('button', 'btn pri', 'Back to map');
  back.onclick = () => { ui.view = 'map'; render(); };
  win.append(back);
  win.scrollIntoView({ block: 'nearest' });
}

render();

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
