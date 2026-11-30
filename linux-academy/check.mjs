import { createSession, runLine, buildFs, peek, complete, saveEditor, createPager, pagerCommand, ANALYST, COMMAND_NAMES } from './engine.js';
import { viKeys } from './vi.js';
import { MISSIONS, grade } from './missions.js';
import { SOLUTIONS } from './solutions.js';
import fs from 'node:fs';
import path from 'node:path';

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed++;
    console.error('FAIL', msg);
  }
}

function play(mission, lines) {
  const session = createSession(mission);
  const results = [];
  let last = null;
  for (const step of lines) {
    if (typeof step === 'string') {
      last = runLine(session, step);
      results.push({ line: step, ...last });
    } else if (step && step.save) {
      const saved = saveEditor(session, last && last.editor, step.content);
      results.push({ line: '(save editor)', code: saved.ok ? 0 : 1, stdout: '', stderr: saved.error || '' });
    } else if (step && step.vi) {
      const played = last && last.editor ? viKeys(last.editor.content, step.vi) : null;
      if (!played || !played.save) results.push({ line: '(vi)', code: 1, stdout: '', stderr: 'vi did not write the file\n' });
      else {
        const saved = saveEditor(session, last.editor, played.content);
        results.push({ line: '(vi)', code: saved.ok ? 0 : 1, stdout: '', stderr: saved.error || '' });
      }
    } else {
      results.push({ line: String(step), code: 1, stdout: '', stderr: 'bad solution step\n' });
    }
  }
  return { session, results };
}

for (const mission of MISSIONS) {
  const lines = SOLUTIONS[mission.id];
  assert(lines && lines.length, `missing solution for ${mission.id}`);
  if (!lines) continue;
  const { session, results } = play(mission, lines);
  for (const result of results) {
    if (result.code !== 0 || result.stderr) {
      console.error(`command failed in ${mission.id}: ${result.line}`);
      console.error(JSON.stringify({ code: result.code, stdout: result.stdout, stderr: result.stderr }));
      failed++;
    }
  }
  const report = grade(mission, session);
  for (const item of report) {
    if (!item.done) {
      console.error(`objective open: ${mission.id} / ${item.id} — ${item.text}`);
      failed++;
    }
  }
  assert(report.length >= 2, `${mission.id} should have several objectives`);
  assert(report.every((item) => item.done), `${mission.id} incomplete`);
}

assert(MISSIONS.length >= 12, `expected at least 12 missions, found ${MISSIONS.length}`);
const ids = new Set(MISSIONS.map((m) => m.id));
assert(ids.size === MISSIONS.length, 'mission ids must be unique');
for (const id of Object.keys(SOLUTIONS)) assert(ids.has(id), `solution for unknown mission ${id}`);

const covered = new Set();
function noteLine(line) {
  if (typeof line !== 'string') return;
  for (const part of line.split(/[|&;]/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    covered.add(words[0]);
    if (words[0] === 'sudo') {
      let i = 1;
      if (words[1] === '-u') i = 3;
      if (words[i]) covered.add(words[i]);
    }
  }
}
for (const lines of Object.values(SOLUTIONS)) lines.forEach(noteLine);

const fsLab = buildFs([
  { path: '/home', type: 'dir', mode: 0o755, uid: 0, gid: 0 },
  { path: '/home/analyst', type: 'dir', mode: 0o755, uid: 1000, gid: 1000 },
  { path: '/home/analyst/a.txt', type: 'file', mode: 0o644, uid: 1000, gid: 1000, content: 'b\na\na\n' },
  { path: '/tmp', type: 'dir', mode: 0o1777, uid: 0, gid: 0 },
  { path: '/root', type: 'dir', mode: 0o700, uid: 0, gid: 0 },
]);
const lab = createSession({ fs: fsLab, user: ANALYST });
function run(line) {
  const result = runLine(lab, line);
  noteLine(line);
  return result;
}
assert(run('id').stdout.includes('uid=1000(analyst)'), 'id');
assert(run('help').stdout.includes('grep'), 'help');
assert(run('history').stdout.includes('id'), 'history');
assert(run('touch made.txt').code === 0 && peek(lab, '/home/analyst/made.txt'), 'touch');
assert(run('mkdir box').code === 0, 'mkdir');
assert(run('cp a.txt box/b.txt').code === 0 && peek(lab, '/home/analyst/box/b.txt').content.startsWith('b'), 'cp');
assert(run('mv box/b.txt box/c.txt').code === 0 && !peek(lab, '/home/analyst/box/b.txt'), 'mv');
assert(run('echo z >> box/c.txt').code === 0, 'append');
assert(run('sort a.txt').stdout === 'a\na\nb\n', 'sort ' + JSON.stringify(run('sort a.txt')));
const sorted = run('sort a.txt');
assert(sorted.stdout === 'a\na\nb\n', 'sort again ' + JSON.stringify(sorted));
assert(run('chmod u=rw,go= made.txt').code === 0, 'chmod symbolic');
assert((peek(lab, '/home/analyst/made.txt').mode & 0o777) === 0o600, 'symbolic mode 600');
assert(run('clear').clear === true, 'clear');
assert(run('cd /root').code !== 0, 'permission denied');
assert(complete(lab, 'ls a').line.startsWith('ls a.txt'), 'tab completion');
assert(run('sl').stderr.includes('command not found'), 'friendly command suggestion');
assert(run('echo $HOME').stdout.trim() === '/home/analyst', 'echo $HOME ' + JSON.stringify(run('echo $HOME')));
assert(run('echo ${USER}').stdout.trim() === 'analyst', 'echo ${USER}');
assert(run('NAME=lab').code === 0 && lab.vars.NAME === 'lab', 'assignment');
assert(run('echo "$NAME"').stdout.trim() === 'lab', 'expand assignment');
assert(run('n=$(whoami)').code === 0 && lab.vars.n === 'analyst', 'command substitution');
assert(run('echo `whoami`').stdout.trim() === 'analyst', 'backticks');
assert(run('export NAME').code === 0 && run('env').stdout.includes('NAME=lab'), 'export and env');
assert(run("sed -n '2p' a.txt").stdout.trim() === 'a', 'sed -n p ' + JSON.stringify(run("sed -n '2p' a.txt")));
assert(run("sed -i 's/a/z/g' a.txt").code === 0 && peek(lab, '/home/analyst/a.txt').content.includes('z'), 'sed -i g');
assert(run('echo hi | tee tee.txt').stdout === 'hi\n' && peek(lab, '/home/analyst/tee.txt').content === 'hi\n', 'tee');
const edited = run('nano tee.txt');
assert(edited.editor && saveEditor(lab, edited.editor, 'saved\n').ok && peek(lab, '/home/analyst/tee.txt').content === 'saved\n', 'nano save');
assert(run('vi tee.txt').editor && run('vi tee.txt').editor.modal, 'vi is modal');
assert(run('vim tee.txt').editor && run('vim tee.txt').editor.modal, 'vim is modal');
const awked = run("awk '{print $1}' tee.txt");
assert(awked.stdout.trim() === 'saved', 'awk field ' + JSON.stringify(awked));
const pager = createPager(Array.from({ length: 30 }, (_, i) => 'row ' + i).join('\n'));
pagerCommand(pager, 'f');
assert(pager.top === 16, 'less page down');
pagerCommand(pager, 'b');
assert(pager.top === 0, 'less page up');
pagerCommand(pager, '/row 20');
assert(pager.lines[pager.top] === 'row 20', 'less search ' + pager.lines[pager.top]);
assert(pagerCommand(pager, 'q').quit === true, 'less quit');
assert(MISSIONS.some((m) => m.id === 'orientation') && MISSIONS.some((m) => m.id === 'nightowl'), 'old mission ids kept');
assert(run('let z=4').code === 0 && lab.vars.z === '4', 'let');
assert(run('test -d /home/analyst').code === 0, 'test');
assert(run('echo echo sourced > src.sh').code === 0 && run('source src.sh').stdout.includes('sourced'), 'source');
assert(run("bash -c 'echo bashok'").stdout.includes('bashok'), 'bash');
assert(run("sh -c 'echo shok'").stdout.includes('shok'), 'sh');
assert(run('echo line | read NAME').code === 0 && lab.vars.NAME === 'line', 'read ' + lab.vars.NAME);
assert(run('echo a b | xargs echo').stdout.includes('a'), 'xargs');
run('diff a.txt tee.txt');
assert(run('base64 a.txt').stdout.trim().length > 0, 'base64');
assert(/^([0-9a-f]{32})/.test(run('md5sum a.txt').stdout), 'md5sum');
assert(/^([0-9a-f]{64})/.test(run('sha256sum a.txt').stdout), 'sha256sum');
assert(run('strings a.txt').code === 0, 'strings');
assert(run('echo ab | tr a-z A-Z').stdout.includes('AB'), 'tr');
assert(run('stat a.txt').stdout.includes('regular file'), 'stat');
assert(run('ln -s a.txt the-link').code === 0 && run('stat the-link').stdout.includes('symbolic link'), 'ln');
assert(run('which ls').stdout.includes('/usr/bin/ls'), 'which');
assert(run('netstat').stdout.includes('sshd'), 'netstat');
assert(run('ss').stdout.includes('LISTEN'), 'ss');
run('crontab -l');
assert(run('last').stdout.includes('analyst'), 'last');
assert(run('who').stdout.includes('analyst'), 'who');
assert(run('df').stdout.includes('labfs'), 'df');
assert(run('du -s /home/analyst').stdout.includes('/home/analyst'), 'du');
assert(run('tar cf /tmp/pack.tar a.txt').code === 0 && run('tar tf /tmp/pack.tar').stdout.includes('a.txt'), 'tar');
assert(run('sudo chgrp root a.txt').code === 0, 'chgrp');
assert(run('umask').stdout.includes('022'), 'umask');
assert(run('sudo useradd -m intern').code === 0, 'useradd');
assert(run('sudo passwd intern').stdout.includes('updated'), 'passwd');
assert(run('journalctl -n 1').stdout.trim().length > 0, 'journalctl');
assert(run('echo $?').stdout.trim() === '0', 'dollar question');

for (const name of COMMAND_NAMES) {
  assert(covered.has(name), `command never exercised: ${name}`);
}

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert(index.includes('linux-academy/index.html'), 'study app links to the academy');
assert(index.includes("localStorage.getItem('sd_"), 'study app storage prefix unchanged');
assert(!index.includes('lca.'), 'study app does not use academy storage keys');
for (const asset of ['index.html', 'style.css', 'app.js', 'engine.js', 'missions.js', 'awk.js', 'vi.js', 'hash.js', 'manifest.json', 'sw.js']) {
  assert(fs.existsSync(path.join(root, 'linux-academy', asset)), `missing linux-academy/${asset}`);
  assert(sw.includes(`./linux-academy/${asset}`), `root service worker missing ${asset}`);
}

console.log(failed ? `${failed} failed` : `ok — ${MISSIONS.length} missions completable, ${COMMAND_NAMES.length} commands covered`);
process.exit(failed ? 1 : 0);
