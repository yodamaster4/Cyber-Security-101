// In-memory Linux shell for Linux Command Academy.
// No DOM. Safe to import from the page and from the Node completion test.

import { runAwk } from './awk.js';
import { viKeys } from './vi.js';
import { sha256, md5, b64encode, b64decode } from './hash.js';

export const MT = Date.UTC(2026, 10, 29, 12, 0, 0);

export const GROUPS = {
  0: 'root',
  33: 'www-data',
  1000: 'analyst',
  1001: 'deploy',
};

export const USERS = {
  root: { name: 'root', uid: 0, gid: 0, groups: [0], home: '/root' },
  analyst: { name: 'analyst', uid: 1000, gid: 1000, groups: [1000], home: '/home/analyst' },
  deploy: { name: 'deploy', uid: 1001, gid: 1001, groups: [1001], home: '/home/deploy' },
  'www-data': { name: 'www-data', uid: 33, gid: 33, groups: [33], home: '/var/www' },
};

export const ANALYST = USERS.analyst;

export const BASE_PROCS = [
  { pid: 1, uid: 0, stat: 'Ss', cmd: '/sbin/init' },
  { pid: 210, uid: 0, stat: 'Ss', cmd: 'sshd: /usr/sbin/sshd' },
  { pid: 880, uid: 1000, stat: 'S', cmd: '-bash' },
];

export const COMMAND_NAMES = [
  'pwd', 'ls', 'cd', 'cat', 'less', 'head', 'tail', 'touch', 'mkdir', 'rm',
  'cp', 'mv', 'echo', 'grep', 'find', 'chmod', 'chown', 'whoami', 'id', 'sudo',
  'ps', 'kill', 'history', 'clear', 'man', 'help', 'file', 'wc', 'sort', 'uniq', 'cut',
  'nano', 'vi', 'vim', 'sed', 'awk', 'tee', 'export', 'env',
  'let', 'test', 'source', 'bash', 'sh', 'read',
  'xargs', 'diff', 'base64', 'md5sum', 'sha256sum', 'strings', 'tr', 'stat', 'ln', 'which',
  'netstat', 'ss', 'crontab', 'last', 'who', 'df', 'du', 'tar', 'chgrp', 'umask', 'useradd', 'passwd', 'journalctl',
];

const MAN = {
  pwd: 'pwd\n  Print the working directory.\n',
  ls: 'ls [-l] [-a] [path...]\n  List directory contents, one name per line.\n  -l  long listing (permissions, owner, size)\n  -a  include hidden names that start with .\n  -la or -al  both.\n',
  cd: 'cd [path]\n  Change directory. With no path, go home.\n  cd ~   home    cd -   previous directory    cd ..   parent\n',
  cat: 'cat file...\n  Print file contents.\n',
  less: 'less file\n  Page through a file.\n  space or f  next page     b  previous page\n  j or down   one line      k or up  one line back\n  g  top      G  bottom     /text search    n next    N previous    q quit\n  On a phone, use the buttons on the pager.\n',
  head: 'head [-n N] file\n  Print the first N lines (default 10).\n',
  tail: 'tail [-n N] file\n  Print the last N lines (default 10).\n',
  touch: 'touch file...\n  Create an empty file, or update the time on an existing one.\n  New files are mode 644, owned by you.\n',
  mkdir: 'mkdir [-p] dir...\n  Create a directory (mode 755).\n  -p  also create missing parents, and ignore if it already exists.\n',
  rm: 'rm [-r] [-f] path...\n  Remove files. Directories need -r.\n  -f  do not complain about missing files.\n  Refuses to remove /.\n',
  cp: 'cp [-r] source dest\n  Copy a file. -r copies a directory.\n  If dest is a directory, copy into it.\n',
  mv: 'mv source dest\n  Move or rename. If dest is a directory, move into it.\n',
  echo: 'echo [-n] text\n  Print text. Use > file to write, >> file to append.\n  Example: echo hello > notes.txt\n',
  grep: 'grep [-r] [-i] [-n] [-F] [-l] [-v] pattern [file...]\n  Print lines that match. With no file, read the pipe.\n  -r  recurse into directories\n  -i  ignore case\n  -n  show line numbers\n  -F  fixed string, not a regular expression\n  -l  print only file names\n  -v  lines that do not match\n  A pattern is a regular expression unless you pass -F.\n  Dots match any character; use -F when hunting IP addresses.\n',
  find: 'find [path] [-name pat] [-type f|d] [-perm mode] [-user u] [-size n] [-mtime n] [-exec cmd {} \\\\;]\n  Search for files. -name uses a glob (* and ?). * matches hidden names.\n  -perm 644     mode is exactly 644\n  -perm -4000   SUID bit is set (the usual hunt)\n  -perm /4000   any of those bits are set\n  -user name    owner\n  -size +10k    larger than 10 KiB. Suffix c bytes, k KiB, M MiB. No suffix is 512-byte blocks.\n                +N larger, -N smaller, N exact.\n  -mtime -1     changed less than 1 day ago. +N older than N days.\n  -exec cmd {} \\\\;   run cmd once per file. {} is the path. + batches every path into one command.\n  Example: find /usr -type f -perm -4000\n  Example: find . -type f -perm -002 -exec chmod o-w {} \\\\;\n',
  chmod: 'chmod MODE path...\n  MODE is octal (600, 644, 755) or symbolic (u+x, go-w, a=r).\n  600  owner read/write (private keys)\n  644  owner write, everyone read (normal files)\n  755  owner write, everyone read/execute (directories and scripts)\n  You can chmod your own files. Root can chmod anything. Try sudo.\n',
  chown: 'chown USER[:GROUP] path...\n  Change owner. Only root can do this: sudo chown analyst:analyst file\n',
  whoami: 'whoami\n  Print the effective user name. sudo whoami prints root.\n',
  id: 'id\n  Print uid, gid, and groups.\n',
  sudo: 'sudo [-u user] command\n  Run one command as root. This lab does not ask for a password.\n  The redirect is done by your shell, not by sudo:\n    sudo echo hi > /etc/file     fails if you cannot write /etc/file\n    echo hi | sudo tee /etc/file writes the file as root\n    sudo rm /etc/file            works\n',
  nano: 'nano file\n  Open the lab editor. Change the text, then Save and Exit.\n  Ctrl-O or the Save button writes the file. Ctrl-X or Exit leaves.\n  Exit without Save discards your edits.\n  Root-owned files need sudo nano file.\n',
  vi: 'vi file\n  Modal editor. Starts in normal mode.\n  i a A I o   enter insert mode     Esc  back to normal\n  h j k l or arrows    w b word    0 $  start and end of line    gg G  top and bottom\n  x delete char    dd delete line    yy yank    p paste    u undo\n  /text then n or N     :w write    :q quit    :q! discard    :wq or :x write and quit\n  :%s/old/new/g replace on every line\n  Phone: Esc and : buttons, then type. vim is the same editor.\n',
  vim: 'vim file\n  Same as vi: the lab editor, not modal vi.\n',
  sed: 'sed [-n] [-i] SCRIPT file\n  Stream editor.\n  s/pat/repl/     replace the first match on each line. pat is a regular expression.\n  s/pat/repl/g    replace every match. & in repl is the matched text.\n  -n and p        -n prints nothing unless a p command or s///p says so.\n  d               delete the line.\n  -i              edit the file in place.\n  Addresses: 2p, 5,7d, /error/d, 1,/end/s/a/b/.\n  Example: sed -i \'s/PermitRootLogin yes/PermitRootLogin no/\' sshd_config\n',
  awk: 'awk [-F sep] [-v name=value] \'program\' file\n  $1..$NF fields, $0 the line, NR NF FS OFS.\n  Patterns, if/else, while, for, for (k in array), functions, return.\n  printf, length, substr, split, tolower, toupper. BEGIN and END blocks.\n  Example: awk \'{c[$1]++} END {for (ip in c) print c[ip], ip}\' access.log\n',
  tee: 'tee [-a] file\n  Copy stdin to the screen and to a file. -a appends.\n  echo hi | sudo tee /etc/motd writes a root-owned file.\n',
  export: 'export NAME[=value]\n  Mark a variable to show up in env. export IP=203.0.113.10 sets and exports it.\n',
  env: 'env\n  Print exported variables, including HOME, USER, and PATH.\n',
  ps: 'ps [aux]\n  List processes. This lab shows every process, like ps aux.\n',
  kill: 'kill [-9] pid\n  Stop a process you own. Killing a root process needs sudo.\n  Pid 1 cannot be killed.\n',
  history: 'history\n  Show commands you have typed. Up and down arrows recall them.\n',
  clear: 'clear\n  Clear the terminal screen. Your files do not change.\n',
  man: 'man command\n  Show the short manual for a command. help is the same thing.\n',
  help: 'help [command]\n  List commands, or show one manual.\n',
  file: 'file path...\n  Guess what a file is (directory, text, shell script, empty).\n',
  wc: 'wc [-l] [-w] [-c] [file...]\n  Count lines, words, and bytes. -l is lines only.\n',
  sort: 'sort [-r] [-n] [-u] [file]\n  Sort lines. -n numeric, -r reverse, -u unique.\n',
  uniq: 'uniq [-c]\n  Collapse adjacent duplicate lines. Sort first if you need global uniques.\n  -c  prefix each line with a count.\n',
  cut: 'cut -d DELIM -f FIELDS [file]\n  Keep selected columns. Fields are 1-based: -f1 or -f1,3 or -f1-3.\n  Example: cut -d, -f1 roster.csv\n',
  let: 'let EXPR\n  Arithmetic. let n=n+1    let n++    echo $((n+1))\n',
  test: 'test EXPR    or    [ EXPR ]\n  -f -d -e -x -L -s -z -n    = != -eq -ne -lt -le -gt -ge\n  [ ! EXPR ]   [ A -a B ]   [ A -o B ]\n',
  source: 'source file    or    . file\n  Run a script in this shell. bash file and ./file run a copy of the variables.\n  ./file needs execute permission (chmod +x).\n',
  bash: 'bash file    bash -c \'commands\'\n  Run a script. sh is the same command here.\n  sudo sh -c \'echo hi > /etc/file\' applies the redirect as root.\n',
  sh: 'sh file    sh -c \'commands\'\n  Same as bash in this lab.\n',
  read: 'read NAME\n  Read one line from the pipe into a variable.\n',
  xargs: 'xargs [-n N] command\n  Turn stdin words into arguments.\n',
  diff: 'diff file1 file2\n  Show lines that differ.\n',
  base64: 'base64 file    base64 -d file\n  Encode or decode.\n',
  md5sum: 'md5sum file    md5sum -c LIST\n  MD5 checksum. -c reads "hash  filename" lines and prints OK or FAILED.\n',
  sha256sum: 'sha256sum file    sha256sum -c LIST\n  SHA-256 checksum. Same -c form as md5sum.\n',
  strings: 'strings file\n  Print runs of printable characters (at least 4).\n',
  tr: 'tr SET1 SET2    tr -d SET\n  Translate or delete characters. a-z is a range.\n',
  stat: 'stat path\n  Show type, mode, owner, size, and symlink target.\n',
  ln: 'ln -s TARGET LINK\n  Create a symbolic link.\n',
  which: 'which command\n  Print the lab path of a command.\n',
  netstat: 'netstat    ss\n  Simulated listening sockets.\n',
  ss: 'ss    ss -l\n  Simulated sockets. Same table as netstat.\n',
  crontab: 'crontab -l\n  Show this user\'s crontab (/var/spool/cron/crontabs/$USER).\n',
  last: 'last\n  Recent logins from /var/log/wtmp, or a short built-in list.\n',
  who: 'who\n  Who is logged in.\n',
  df: 'df\n  Disk summary for this lab machine.\n',
  du: 'du [-s] path\n  Sum file sizes under a directory.\n',
  tar: 'tar cf ARCHIVE files...    tar tf ARCHIVE    tar xf ARCHIVE\n  Pack and unpack a lab tar (text files).\n',
  chgrp: 'chgrp GROUP path\n  Change group. Root can change any file: sudo chgrp analysts file\n',
  umask: 'umask [mode]\n  Show or set the mask for new files. 022 makes files 644 and directories 755.\n',
  useradd: 'useradd [-m] name\n  Simulated. Root only. -m creates a home directory.\n',
  passwd: 'passwd [user]\n  Simulated. Root sets a new password marker. No prompt.\n',
  journalctl: 'journalctl [-u unit] [-n N]\n  Read /var/log/journal/system.log. -u keeps one unit.\n',
};

export function buildFs(entries) {
  const fs = { type: 'dir', mode: 0o755, uid: 0, gid: 0, mtime: MT, children: {} };
  for (const entry of entries) addEntry(fs, entry);
  return fs;
}

function addEntry(root, entry) {
  const parts = entry.path.split('/').filter(Boolean);
  let node = root;
  for (let i = 0; i < parts.length; i++) {
    const name = parts[i];
    const last = i === parts.length - 1;
    if (!node.children[name]) {
      if (!last || entry.type === 'dir') {
        node.children[name] = {
          type: 'dir',
          mode: last ? entry.mode : 0o755,
          uid: last ? entry.uid : 0,
          gid: last ? entry.gid : 0,
          mtime: last && entry.mtime != null ? entry.mtime : MT,
          children: {},
        };
      } else if (entry.type === 'link') {
        node.children[name] = {
          type: 'link',
          target: entry.target || '',
          mode: 0o777,
          uid: entry.uid,
          gid: entry.gid,
          mtime: entry.mtime != null ? entry.mtime : MT,
        };
      } else {
        node.children[name] = {
          type: 'file',
          mode: entry.mode,
          uid: entry.uid,
          gid: entry.gid,
          mtime: entry.mtime != null ? entry.mtime : MT,
          content: entry.content || '',
        };
      }
    } else if (last) {
      node.children[name].mode = entry.mode;
      node.children[name].uid = entry.uid;
      node.children[name].gid = entry.gid;
      node.children[name].mtime = entry.mtime != null ? entry.mtime : MT;
      if (entry.type === 'file') {
        node.children[name].type = 'file';
        node.children[name].content = entry.content || '';
        delete node.children[name].children;
      }
    }
    node = node.children[name];
    if (!node || node.type !== 'dir' && !last) return;
  }
}

export const LAB_NOW = Date.UTC(2026, 10, 30, 12, 0, 0);

export function createSession(opts) {
  const user = structuredClone(opts.user || ANALYST);
  const cwd = opts.cwd || user.home || '/home/analyst';
  return {
    fs: structuredClone(opts.fs),
    cwd,
    user,
    users: structuredClone(opts.users || USERS),
    groups: Object.assign({}, opts.groups || GROUPS),
    procs: structuredClone(opts.procs || BASE_PROCS),
    history: [],
    transcript: [],
    revealed: {},
    oldCwd: null,
    functions: {},
    status: 0,
    umask: 0o022,
    shadow: {},
    now: opts.now || LAB_NOW,
    vars: {
      HOME: user.home,
      USER: user.name,
      LOGNAME: user.name,
      PATH: '/usr/local/bin:/usr/bin:/bin',
      PWD: cwd,
    },
    exported: { HOME: true, USER: true, LOGNAME: true, PATH: true, PWD: true },
  };
}

export function modeString(mode, type) {
  const tri = (n) => `${n & 4 ? 'r' : '-'}${n & 2 ? 'w' : '-'}${n & 1 ? 'x' : '-'}`;
  let u = tri((mode >> 6) & 7);
  let g = tri((mode >> 3) & 7);
  let o = tri(mode & 7);
  if (mode & 0o4000) u = u.slice(0, 2) + ((mode & 0o100) ? 's' : 'S');
  if (mode & 0o2000) g = g.slice(0, 2) + ((mode & 0o010) ? 's' : 'S');
  if (mode & 0o1000) o = o.slice(0, 2) + ((mode & 0o001) ? 't' : 'T');
  const kind = type === 'dir' ? 'd' : type === 'link' ? 'l' : '-';
  return kind + u + g + o;
}

export function resolvePath(cwd, input, home) {
  let p = input;
  if (p === '~' || p.startsWith('~/')) p = home + p.slice(1);
  if (!p.startsWith('/')) p = (cwd.endsWith('/') ? cwd.slice(0, -1) : cwd) + '/' + p;
  const parts = [];
  for (const part of p.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return '/' + parts.join('/');
}

export function peek(session, path) {
  const abs = resolvePath('/', path, '/');
  let node = session.fs;
  if (abs === '/') return node;
  for (const part of abs.split('/').filter(Boolean)) {
    if (!node || node.type !== 'dir' || !node.children[part]) return null;
    node = node.children[part];
  }
  return node;
}

export function userName(session, uid) {
  const found = Object.values(session.users).find((u) => u.uid === uid);
  return found ? found.name : String(uid);
}

export function groupName(session, gid) {
  return session.groups[gid] || session.groups[String(gid)] || String(gid);
}

function bitsFor(session, node) {
  if (session.user.uid === 0) return 7;
  if (node.uid === session.user.uid) return (node.mode >> 6) & 7;
  if (session.user.groups.includes(node.gid)) return (node.mode >> 3) & 7;
  return node.mode & 7;
}

function can(session, node, flag) {
  const need = flag === 'r' ? 4 : flag === 'w' ? 2 : 1;
  return (bitsFor(session, node) & need) !== 0;
}

function lstat(session, abs) {
  const parts = abs.split('/').filter(Boolean);
  let node = session.fs;
  let parent = null;
  if (session.user.uid !== 0 && !can(session, node, 'x')) return { error: 'Permission denied' };
  for (let i = 0; i < parts.length; i++) {
    if (node.type === 'link') {
      const jumped = followLink(session, node, '/' + parts.slice(0, i).join('/'));
      if (jumped.error) return jumped;
      node = jumped.node;
    }
    if (node.type !== 'dir') return { error: 'Not a directory' };
    if (session.user.uid !== 0 && !can(session, node, 'x')) return { error: 'Permission denied' };
    parent = node;
    const name = parts[i];
    const child = node.children[name];
    if (!child) return { error: 'No such file or directory', parent, name, missing: true };
    node = child;
  }
  return { node, parent, name: parts[parts.length - 1] || '', abs: '/' + parts.join('/') };
}

function followLink(session, node, base, depth = 0) {
  if (!node || node.type !== 'link') return { node };
  if (depth > 8) return { error: 'Too many levels of symbolic links' };
  const next = node.target.startsWith('/') ? node.target : resolvePath(base || '/', node.target, session.user.home);
  const got = lstat(session, next);
  if (got.error || !got.node) return got.error ? got : { error: 'No such file or directory' };
  if (got.node.type === 'link') return followLink(session, got.node, parentAbs(next), depth + 1);
  return got;
}

function lookup(session, abs) {
  const got = lstat(session, abs);
  if (got.error || !got.node || got.node.type !== 'link') return got;
  const followed = followLink(session, got.node, parentAbs(got.abs || abs));
  if (followed.error || !followed.node) return followed.error ? followed : { error: 'No such file or directory' };
  return followed;
}

function revealPath(session, abs) {
  const parts = abs.split('/').filter(Boolean);
  let cur = '';
  for (const part of parts) {
    const parent = cur || '/';
    if (part.startsWith('.')) session.revealed[parent] = true;
    cur += '/' + part;
  }
}

function parentAbs(abs) {
  if (abs === '/') return '/';
  const i = abs.lastIndexOf('/');
  return i <= 0 ? '/' : abs.slice(0, i);
}

function baseName(abs) {
  if (abs === '/') return '/';
  return abs.slice(abs.lastIndexOf('/') + 1);
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
}

function suggest(name) {
  let best = null;
  let bestD = 3;
  for (const cmd of COMMAND_NAMES) {
    const d = editDistance(name, cmd);
    if (d < bestD) {
      best = cmd;
      bestD = d;
    }
  }
  return best;
}

function closeParen(s, i) {
  let depth = 1;
  let q = null;
  let j = i + 2;
  while (j < s.length) {
    const c = s[j];
    if (q) {
      if (c === '\\' && q === '"' && j + 1 < s.length) {
        j += 2;
        continue;
      }
      if (c === q) q = null;
      j++;
      continue;
    }
    if (c === '\\' && j + 1 < s.length) {
      j += 2;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      j++;
      continue;
    }
    if (c === '$' && s[j + 1] === '(') {
      depth++;
      j += 2;
      continue;
    }
    if (c === '(') {
      depth++;
      j++;
      continue;
    }
    if (c === ')') {
      depth--;
      if (depth === 0) return j;
      j++;
      continue;
    }
    j++;
  }
  return -1;
}

function lex(line) {
  const tokens = [];
  let i = 0;
  let parts = [];
  let buf = '';
  let quote = null;
  let glob = false;
  const takeBuf = () => {
    if (buf.length) parts.push({ v: buf, q: quote });
    buf = '';
  };
  const flushWord = () => {
    takeBuf();
    if (parts.length) tokens.push({ t: 'word', parts: parts.slice(), glob });
    parts = [];
    glob = false;
  };
  const eatSubst = () => {
    if (line[i] === '$' && line[i + 1] === '(') {
      const end = closeParen(line, i);
      if (end < 0) return 'bash: syntax error: unclosed $(\n';
      buf += line.slice(i, end + 1);
      i = end + 1;
      return '';
    }
    if (line[i] === '`') {
      const end = line.indexOf('`', i + 1);
      if (end < 0) return 'bash: syntax error: unclosed backtick\n';
      buf += line.slice(i, end + 1);
      i = end + 1;
      return '';
    }
    return null;
  };
  while (i < line.length) {
    const c = line[i];
    if (quote) {
      if (c === quote) {
        takeBuf();
        quote = null;
        i++;
        continue;
      }
      if (quote === '"' && c === '\\' && i + 1 < line.length) {
        buf += line[i + 1];
        i += 2;
        continue;
      }
      if (quote === '"') {
        const sub = eatSubst();
        if (sub) return { error: sub };
        if (sub === '') continue;
      }
      buf += c;
      i++;
      continue;
    }
    if (c === '\\' && i + 1 < line.length) {
      buf += line[i + 1];
      i += 2;
      continue;
    }
    if (c === '"' || c === "'") {
      takeBuf();
      quote = c;
      i++;
      continue;
    }
    const sub = eatSubst();
    if (sub) return { error: sub };
    if (sub === '') continue;
    if (c === ' ' || c === '\t') {
      flushWord();
      i++;
      continue;
    }
    if (c === '#' && buf === '' && !parts.length) break;
    if (c === '|' && line[i + 1] === '|') {
      flushWord();
      tokens.push({ t: 'or' });
      i += 2;
      continue;
    }
    if (c === '|') {
      flushWord();
      tokens.push({ t: 'pipe' });
      i++;
      continue;
    }
    if (c === '&' && line[i + 1] === '&') {
      flushWord();
      tokens.push({ t: 'and' });
      i += 2;
      continue;
    }
    if (c === ';') {
      flushWord();
      tokens.push({ t: 'semi' });
      i++;
      continue;
    }
    if (c === '>' || (c === '2' && line[i + 1] === '>' && buf === '' && !parts.length)) {
      const err = c === '2';
      if (err) i++;
      flushWord();
      i++;
      if (line[i] === '>') {
        tokens.push({ t: err ? 'errAppend' : 'append' });
        i++;
      } else tokens.push({ t: err ? 'err' : 'out' });
      continue;
    }
    if (c === '*' || c === '?') glob = true;
    buf += c;
    i++;
  }
  if (quote) return { error: 'bash: syntax error: unclosed quote\n' };
  flushWord();
  return { tokens };
}

function parse(tokens) {
  const jobs = [];
  let cmds = [];
  let cur = freshCmd();
  let pending = null;
  const pushCmd = () => {
    cmds.push(cur);
    cur = freshCmd();
  };
  for (const tok of tokens) {
    if (pending) {
      if (tok.t !== 'word') return { error: "bash: syntax error near unexpected token\n" };
      if (pending === 'out') {
        cur.out = tok;
        cur.append = false;
      } else if (pending === 'append') {
        cur.out = tok;
        cur.append = true;
      } else if (pending === 'err') {
        cur.err = tok;
        cur.errAppend = false;
      } else {
        cur.err = tok;
        cur.errAppend = true;
      }
      pending = null;
      continue;
    }
    if (tok.t === 'word') {
      cur.argv.push(tok);
      continue;
    }
    if (tok.t === 'out' || tok.t === 'append' || tok.t === 'err' || tok.t === 'errAppend') {
      pending = tok.t;
      continue;
    }
    if (tok.t === 'pipe') {
      if (!cur.argv.length) return { error: "bash: syntax error near unexpected token `|'\n" };
      pushCmd();
      continue;
    }
    if (tok.t === 'and' || tok.t === 'or' || tok.t === 'semi') {
      if (!cur.argv.length) return { error: 'bash: syntax error\n' };
      pushCmd();
      jobs.push({ cmds, next: tok.t });
      cmds = [];
      continue;
    }
  }
  if (pending) return { error: "bash: syntax error near unexpected token `newline'\n" };
  if (cur.argv.length) pushCmd();
  if (cmds.length) jobs.push({ cmds, next: null });
  if (!jobs.length) return { error: 'bash: syntax error\n' };
  return { jobs };
}

function freshCmd() {
  return { argv: [], out: null, append: false, err: null, errAppend: false };
}

function globToRegExp(pattern, dotMatch) {
  let src = '^';
  for (const c of pattern) {
    if (c === '*') src += '.*';
    else if (c === '?') src += '.';
    else src += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  src += '$';
  return { re: new RegExp(src), dotMatch };
}

function matchGlob(name, pattern) {
  if (!pattern.startsWith('.') && name.startsWith('.')) return false;
  return globToRegExp(pattern, false).re.test(name);
}

function matchFindName(name, pattern) {
  return globToRegExp(pattern, true).re.test(name);
}

function expandTilde(session, text) {
  if (text === '~' || text.startsWith('~/')) return session.user.home + text.slice(1);
  return text;
}

function findArithEnd(text, start) {
  let depth = 1;
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === '(') depth++;
    if (text[i] === ')' && text[i + 1] === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function evalArith(session, expr) {
  const replaced = expr.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (name) => String(Number(lookupVar(session, name)) || 0));
  if (!/^[-+*/%()0-9\s]+$/.test(replaced)) throw new Error('bash: ' + expr + ': syntax error in expression\n');
  let i = 0;
  const s = replaced.replace(/\s+/g, '');
  function parseAdd() {
    let v = parseMul();
    while (s[i] === '+' || s[i] === '-') {
      const op = s[i++];
      const r = parseMul();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function parseMul() {
    let v = parseUnary();
    while (s[i] === '*' || s[i] === '/' || s[i] === '%') {
      const op = s[i++];
      const r = parseUnary();
      v = op === '*' ? v * r : op === '/' ? (r === 0 ? 0 : Math.trunc(v / r)) : (r === 0 ? 0 : v % r);
    }
    return v;
  }
  function parseUnary() {
    if (s[i] === '-') { i++; return -parseUnary(); }
    if (s[i] === '+') { i++; return parseUnary(); }
    if (s[i] === '(') { i++; const v = parseAdd(); if (s[i] === ')') i++; return v; }
    let n = '';
    while (/[0-9]/.test(s[i] || '')) n += s[i++];
    return Number(n || 0);
  }
  return parseAdd();
}

function lookupVar(session, name) {
  if (!session.vars || !Object.prototype.hasOwnProperty.call(session.vars, name)) return '';
  return String(session.vars[name]);
}

function expandText(session, text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '$' && text[i + 1] === '(' && text[i + 2] === '(') {
      const end = findArithEnd(text, i + 3);
      if (end < 0) throw new Error('bash: syntax error: unclosed $((\n');
      out += String(evalArith(session, text.slice(i + 3, end)));
      i = end + 1;
      continue;
    }
    if (text[i] === '$' && text[i + 1] === '?') {
      out += String(session.status ?? 0);
      i += 1;
      continue;
    }
    if (text[i] === '$' && text[i + 1] === '#') {
      out += String((session.positional || []).length);
      i += 1;
      continue;
    }
    if (text[i] === '$' && /[1-9]/.test(text[i + 1] || '')) {
      out += String((session.positional || [])[Number(text[i + 1]) - 1] ?? '');
      i += 1;
      continue;
    }
    if (text[i] === '$' && text[i + 1] === '(') {
      const end = closeParen(text, i);
      if (end < 0) throw new Error('bash: syntax error: unclosed $(\n');
      const inner = text.slice(i + 2, end);
      out += runSubstitution(session, inner).replace(/\n+$/, '');
      i = end;
      continue;
    }
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end < 0) throw new Error('bash: syntax error: unclosed backtick\n');
      out += runSubstitution(session, text.slice(i + 1, end)).replace(/\n+$/, '');
      i = end;
      continue;
    }
    if (text[i] === '$' && text[i + 1] === '{') {
      const end = text.indexOf('}', i + 2);
      if (end < 0) throw new Error('bash: syntax error: unclosed ${\n');
      out += lookupVar(session, text.slice(i + 2, end));
      i = end;
      continue;
    }
    if (text[i] === '$' && /[A-Za-z_]/.test(text[i + 1] || '')) {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j++;
      out += lookupVar(session, text.slice(i + 1, j));
      i = j - 1;
      continue;
    }
    out += text[i];
  }
  return out;
}

function runSubstitution(session, inner) {
  session._substDepth = (session._substDepth || 0) + 1;
  if (session._substDepth > 8) {
    session._substDepth--;
    return '';
  }
  const result = execute(session, inner, { record: false });
  session._substDepth--;
  return result.stdout || '';
}

function wordText(word) {
  if (word.parts) return word.parts.map((p) => p.v).join('');
  return word.v || '';
}

function expandWord(session, word, opts = {}) {
  const parts = word.parts || [{ v: word.v || '', q: word.quoted ? '"' : null }];
  const fields = [''];
  const glue = (chunk, split) => {
    if (!split) {
      fields[fields.length - 1] += chunk;
      return;
    }
    const bits = String(chunk).split(/[ \t\n]+/);
    fields[fields.length - 1] += bits[0] || '';
    for (let i = 1; i < bits.length; i++) {
      if (bits[i] !== '') fields.push(bits[i]);
    }
  };
  for (const part of parts) {
    if (part.q === "'") glue(part.v, false);
    else if (part.q === '"') glue(expandText(session, part.v), false);
    else glue(expandText(session, part.v), !opts.nosplit);
  }
  let values = fields.filter((f, idx) => f !== '' || fields.length === 1);
  if (!opts.nosplit && values.length === 1 && values[0] === '' && parts.every((p) => !p.q)) return [];
  if (parts.every((p) => !p.q)) {
    values = values.map((v) => expandTilde(session, v));
    if (word.glob) {
      const globbed = [];
      for (const v of values) {
        if (/[*?]/.test(v)) {
          const matches = expandGlob(session, v);
          globbed.push(...(matches.length ? matches : [v]));
        } else globbed.push(v);
      }
      values = globbed;
    }
  }
  return values;
}

function expandGlob(session, pattern) {
  const slash = pattern.lastIndexOf('/');
  const dirTok = slash === -1 ? '.' : pattern.slice(0, slash) || '/';
  const base = slash === -1 ? pattern : pattern.slice(slash + 1);
  const dirAbs = resolvePath(session.cwd, dirTok, session.user.home);
  const got = lookup(session, dirAbs);
  if (got.error || !got.node || got.node.type !== 'dir') return [];
  if (session.user.uid !== 0 && !can(session, got.node, 'r')) return [];
  const prefix = slash === -1 ? '' : pattern.slice(0, slash + 1);
  return Object.keys(got.node.children)
    .filter((name) => matchGlob(name, base))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => prefix + name);
}

function expandArgv(session, words) {
  const out = [];
  for (const word of words) out.push(...expandWord(session, word));
  return out;
}

function expandOneTarget(session, word) {
  if (!word) return { error: "bash: syntax error near unexpected token `newline'\n" };
  const matches = expandWord(session, word);
  if (matches.length > 1) return { error: 'bash: ambiguous redirect\n' };
  return { path: matches[0] };
}

export function runLine(session, line) {
  return execute(session, line, { record: true });
}

function redirectHint(msg) {
  if (!msg || !/Permission denied/.test(msg) || msg.includes('sudo tee')) return msg;
  return msg.replace(/\n$/, '') + "\nhint: a redirect is done by your shell, not by sudo.\n  echo text | sudo tee file\n  sudo sh -c 'echo text > file'\n";
}

function execute(session, line, opts) {
  const record = !opts || opts.record !== false;
  if (!String(line).trim()) return { stdout: '', stderr: '', code: 0, clear: false };
  if (!session._inCompound && isCompoundStart(line)) {
    if (record) session.history.push(String(line));
    const result = runCompound(session, String(line));
    return finish(session, line, result, record);
  }
  if (record) session.history.push(String(line));
  const lexed = lex(String(line));
  if (lexed.error) return finish(session, line, { stdout: '', stderr: lexed.error, code: 2, clear: false, invocations: [] }, record);
  const parsed = parse(lexed.tokens);
  if (parsed.error) return finish(session, line, { stdout: '', stderr: parsed.error, code: 2, clear: false, invocations: [] }, record);

  let stdout = '';
  let stderr = '';
  let code = 0;
  let clear = false;
  let pager = null;
  let editor = null;
  const invocations = [];
  const cwdBefore = session.cwd;

  for (let j = 0; j < parsed.jobs.length; j++) {
    if (j > 0) {
      const op = parsed.jobs[j - 1].next;
      if (op === 'and' && code !== 0) continue;
      if (op === 'or' && code === 0) continue;
    }
    const ran = runPipeline(session, parsed.jobs[j].cmds);
    stdout += ran.stdout;
    stderr += ran.stderr;
    code = ran.code;
    clear = clear || ran.clear;
    if (ran.pager) pager = ran.pager;
    if (ran.editor) editor = ran.editor;
    invocations.push(...ran.invocations);
  }

  return finish(session, line, { stdout, stderr, code, clear, invocations, cwdBefore, pager, editor }, record);
}

function finish(session, line, result, record) {
  if (record) {
    session.transcript.push({
      line: String(line),
      code: result.code,
      stdout: result.stdout,
      stderr: result.stderr,
      cwd: result.cwdBefore || session.cwd,
      cwdAfter: session.cwd,
      invocations: result.invocations || [],
    });
  }
  session.status = result.code;
  return {
    stdout: result.stdout,
    stderr: result.stderr,
    code: result.code,
    clear: !!result.clear,
    pager: result.pager || null,
    editor: result.editor || null,
  };
}

function isAssignWord(word) {
  const text = wordText(word);
  if (!/^[A-Za-z_][A-Za-z0-9_]*=/.test(text)) return false;
  if (!word.parts) return true;
  const nameLen = text.indexOf('=');
  let seen = '';
  for (const part of word.parts) {
    if (part.q && seen.length < nameLen) return false;
    seen += part.v;
  }
  return true;
}

function applyAssigns(session, pairs) {
  for (const [k, v] of pairs) {
    if (!session.vars) session.vars = {};
    session.vars[k] = v;
    if (k === 'PWD') session.cwd = v;
  }
}

function runPipeline(session, cmds) {
  let stdin = null;
  let stderr = '';
  let code = 0;
  let clear = false;
  let pager = null;
  let editor = null;
  const invocations = [];
  for (let i = 0; i < cmds.length; i++) {
    const cmd = cmds[i];
    const assignWords = [];
    let w = 0;
    while (w < cmd.argv.length && isAssignWord(cmd.argv[w])) assignWords.push(cmd.argv[w++]);
    const cmdWords = cmd.argv.slice(w);
    let pairs = [];
    try {
      pairs = assignWords.map((word) => {
        const expanded = (expandWord(session, word, { nosplit: true })[0] || '');
        const eq = expanded.indexOf('=');
        return [expanded.slice(0, eq), expanded.slice(eq + 1)];
      });
    } catch (err) {
      return { stdout: '', stderr: String(err.message || err), code: 1, clear: false, invocations };
    }
    const temporary = cmdWords.length > 0;
    const saved = temporary ? pairs.map(([k]) => [k, session.vars[k], Object.prototype.hasOwnProperty.call(session.vars, k)]) : [];
    applyAssigns(session, pairs);
    let argv = [];
    try {
      argv = expandArgv(session, cmdWords);
    } catch (err) {
      if (temporary) restoreAssigns(session, saved);
      return { stdout: '', stderr: String(err.message || err), code: 1, clear: false, invocations };
    }
    if (!argv.length) {
      if (temporary) restoreAssigns(session, saved);
      if (!pairs.length) return { stdout: '', stderr: "bash: syntax error near unexpected token `|'\n", code: 2, clear: false, invocations };
      return { stdout: '', stderr, code: 0, clear: false, invocations };
    }

    let outTarget = null;
    let errTarget = null;
    try {
      outTarget = cmd.out ? expandOneTarget(session, cmd.out) : null;
      errTarget = cmd.err ? expandOneTarget(session, cmd.err) : null;
    } catch (err) {
      if (temporary) restoreAssigns(session, saved);
      return { stdout: '', stderr: String(err.message || err), code: 1, clear: false, invocations };
    }
    if (outTarget && outTarget.error) {
      if (temporary) restoreAssigns(session, saved);
      return { stdout: '', stderr: outTarget.error, code: 1, clear: false, invocations };
    }
    if (errTarget && errTarget.error) {
      if (temporary) restoreAssigns(session, saved);
      return { stdout: '', stderr: errTarget.error, code: 1, clear: false, invocations };
    }

    let sink = null;
    let errSink = null;
    if (outTarget) {
      sink = openWrite(session, outTarget.path, cmd.append);
      if (sink.error) {
        if (temporary) restoreAssigns(session, saved);
        return { stdout: '', stderr: redirectHint(sink.error), code: 1, clear: false, invocations };
      }
    }
    if (errTarget) {
      errSink = openWrite(session, errTarget.path, cmd.errAppend);
      if (errSink.error) {
        if (temporary) restoreAssigns(session, saved);
        return { stdout: '', stderr: errSink.error, code: 1, clear: false, invocations };
      }
    }

    const res = execArgv(session, argv, stdin);
    if (temporary) restoreAssigns(session, saved);
    invocations.push({ argv, code: res.code, stdout: res.stdout, stderr: res.stderr });
    if (errSink) writeSink(session, errSink, res.stderr);
    else stderr += res.stderr;
    if (sink) writeSink(session, sink, res.stdout);
    code = res.code;
    clear = clear || !!res.clear;
    if (res.pager) pager = res.pager;
    if (res.editor) editor = res.editor;
    const passed = sink ? '' : res.stdout;
    if (i === cmds.length - 1) return { stdout: passed, stderr, code, clear, invocations, pager, editor };
    stdin = passed;
  }
  return { stdout: stdin || '', stderr, code, clear, invocations, pager, editor };
}

function restoreAssigns(session, saved) {
  for (const [k, prev, had] of saved) {
    if (had) session.vars[k] = prev;
    else delete session.vars[k];
  }
}

function openWrite(session, path, append) {
  if (path === '/dev/null') return { sink: 'null' };
  const abs = resolvePath(session.cwd, path, session.user.home);
  revealPath(session, abs);
  const existing = lookup(session, abs);
  if (!existing.error && existing.node) {
    if (existing.node.type === 'dir') return { error: `bash: ${path}: Is a directory\n` };
    if (!can(session, existing.node, 'w')) return { error: `bash: ${path}: Permission denied\n` };
    return { sink: 'file', node: existing.node, append };
  }
  if (existing.error && existing.error !== 'No such file or directory') {
    return { error: `bash: ${path}: ${existing.error}\n` };
  }
  const parentAbsPath = parentAbs(abs);
  const parent = lookup(session, parentAbsPath);
  if (parent.error || !parent.node || parent.node.type !== 'dir') return { error: `bash: ${path}: No such file or directory\n` };
  if (!can(session, parent.node, 'w')) return { error: `bash: ${path}: Permission denied\n` };
  const node = {
    type: 'file',
    mode: (0o666 & ~(session.umask ?? 0o022)),
    uid: session.user.uid,
    gid: session.user.gid,
    mtime: Date.now(),
    content: '',
  };
  parent.node.children[baseName(abs)] = node;
  parent.node.mtime = Date.now();
  return { sink: 'file', node, append: false };
}

function writeSink(session, sink, data) {
  if (!sink || sink.sink === 'null') return;
  sink.node.content = sink.append ? sink.node.content + data : data;
  sink.node.mtime = Date.now();
  session._touched = true;
}

function execArgv(session, argv, stdin) {
  if (!argv[0]) return ok('');
  if (argv[0] === 'sudo') return cmdSudo(session, argv, stdin);
  if (session.functions && session.functions[argv[0]]) return runFunction(session, argv, stdin);
  const fn = BUILTINS[argv[0]];
  if (fn) return fn(session, argv, stdin);
  if (argv[0].includes('/')) return runExecutable(session, argv, stdin);
  if (!fn) {
    const guess = suggest(argv[0]);
    const hint = guess ? `\nDid you mean ${guess}?` : '';
    return { stdout: '', stderr: `bash: ${argv[0]}: command not found${hint}\n`, code: 127 };
  }
  return fn(session, argv, stdin);
}

function cmdSudo(session, argv, stdin) {
  let args = argv.slice(1);
  let userName = 'root';
  if (args[0] === '-u') {
    if (!args[1]) return { stdout: '', stderr: 'sudo: option requires an argument -- u\n', code: 1 };
    userName = args[1];
    args = args.slice(2);
  } else if (args[0] && args[0].startsWith('-')) {
    return { stdout: '', stderr: `sudo: unknown option '${args[0]}'\nThis lab accepts: sudo command    or    sudo -u user command\n`, code: 1 };
  }
  if (!args.length) return { stdout: '', stderr: 'usage: sudo [-u user] command\n', code: 1 };
  const record = Object.values(session.users).find((u) => u.name === userName);
  if (!record) return { stdout: '', stderr: `sudo: unknown user ${userName}\n`, code: 1 };
  const saved = session.user;
  session.user = structuredClone(record);
  const res = execArgv(session, args, stdin);
  session.user = saved;
  return res;
}

function splitArgs(argv, valueFlags = new Set()) {
  const flags = new Set();
  const values = {};
  const positionals = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) {
        flags.add(a.slice(2, eq));
        values[a.slice(2, eq)] = a.slice(eq + 1);
      } else flags.add(a.slice(2));
      continue;
    }
    if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) {
        const f = a[j];
        flags.add(f);
        if (valueFlags.has(f)) {
          const rest = a.slice(j + 1);
          values[f] = rest || argv[++i];
          break;
        }
      }
      continue;
    }
    positionals.push(a);
  }
  return { flags, values, positionals };
}

function ok(stdout) {
  return { stdout, stderr: '', code: 0 };
}
function err(stderr, code = 1, stdout = '') {
  return { stdout, stderr, code };
}

function readExistingFile(session, token) {
  const abs = resolvePath(session.cwd, token, session.user.home);
  const got = lookup(session, abs);
  if (got.error || !got.node) return { error: 'No such file or directory', display: token, abs };
  if (got.node.type === 'dir') return { error: 'Is a directory', display: token, abs, node: got.node };
  if (!can(session, got.node, 'r')) return { error: 'Permission denied', display: token, abs, node: got.node };
  revealPath(session, abs);
  return { node: got.node, abs, display: token };
}

function cmdPwd(session) {
  return ok(session.cwd + '\n');
}

function cmdWhoami(session) {
  return ok(session.user.name + '\n');
}

function cmdId(session) {
  const u = session.user;
  const groups = u.groups.map((gid) => `${gid}(${groupName(session, gid)})`).join(',');
  return ok(`uid=${u.uid}(${u.name}) gid=${u.gid}(${groupName(session, u.gid)}) groups=${groups}\n`);
}

function formatTime(ms) {
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()} ${hh}:${mm}`;
}

function longLine(session, name, node) {
  const nlink = node.type === 'dir' ? 2 + Object.values(node.children || {}).filter((c) => c.type === 'dir').length : 1;
  const size = node.type === 'dir' ? 4096 : node.type === 'link' ? String(node.target || '').length : String(node.content || '').length;
  const label = node.type === 'link' ? `${name} -> ${node.target}` : name;
  return `${modeString(node.mode, node.type)} ${String(nlink).padStart(2)} ${userName(session, node.uid).padEnd(8)} ${groupName(session, node.gid).padEnd(8)} ${String(size).padStart(6)} ${formatTime(node.mtime)} ${label}`;
}

function cmdLs(session, argv) {
  const { flags, positionals } = splitArgs(argv);
  const long = flags.has('l');
  const all = flags.has('a') || flags.has('all');
  const paths = positionals.length ? positionals : ['.'];
  const outs = [];
  const errs = [];
  paths.forEach((p, index) => {
    const abs = resolvePath(session.cwd, p, session.user.home);
    const linked = lstat(session, abs);
    if (!linked.error && linked.node && linked.node.type === 'link' && long) {
      outs.push(longLine(session, baseName(abs), linked.node));
      return;
    }
    const got = lookup(session, abs);
    if (got.error || !got.node) {
      errs.push(`ls: cannot access '${p}': No such file or directory`);
      return;
    }
    revealPath(session, abs);
    if (got.node.type === 'dir') {
      if (!can(session, got.node, 'r')) {
        errs.push(`ls: cannot open directory '${p}': Permission denied`);
        return;
      }
      if (all) session.revealed[abs === '' ? '/' : abs] = true;
      const names = Object.keys(got.node.children)
        .filter((n) => all || !n.startsWith('.'))
        .sort((a, b) => a.localeCompare(b));
      let rows = names.map((n) => ({ name: n, node: got.node.children[n] }));
      if (all) {
        const parent = lookup(session, parentAbs(abs));
        rows = [{ name: '.', node: got.node }, { name: '..', node: parent.node || got.node }, ...rows];
      }
      const body = long ? rows.map((r) => longLine(session, r.name, r.node)).join('\n') : rows.map((r) => r.name).join('\n');
      const header = paths.length > 1 ? `${p}:\n` : '';
      outs.push(header + body);
    } else {
      outs.push(long ? longLine(session, p, got.node) : baseName(abs));
    }
    if (index < 0) return;
  });
  return {
    stdout: outs.filter((s) => s !== '').join('\n\n') + (outs.some((s) => s !== '') ? '\n' : ''),
    stderr: errs.join('\n') + (errs.length ? '\n' : ''),
    code: errs.length ? 2 : 0,
  };
}

function cmdCd(session, argv) {
  if (argv.length > 2) return err('bash: cd: too many arguments\n');
  let target = argv[1];
  if (!target || target === '~') target = session.user.home;
  else if (target === '-') {
    if (!session.oldCwd) return err('bash: cd: OLDPWD not set\n');
    target = session.oldCwd;
  }
  const abs = resolvePath(session.cwd, target, session.user.home);
  const got = lookup(session, abs);
  if (got.error === 'No such file or directory' || !got.node) return err(`bash: cd: ${argv[1] || target}: No such file or directory\n`);
  if (got.error === 'Permission denied') return err(`bash: cd: ${target}: Permission denied\n`);
  if (got.node.type !== 'dir') return err(`bash: cd: ${target}: Not a directory\n`);
  if (!can(session, got.node, 'x')) return err(`bash: cd: ${target}: Permission denied\n`);
  session.oldCwd = session.cwd;
  session.cwd = abs;
  if (session.vars) session.vars.PWD = abs;
  revealPath(session, abs);
  return ok('');
}

function cmdCatLike(session, argv, stdin, label) {
  const files = argv.slice(1);
  if (!files.length) {
    if (stdin === null) return err(`${label}: missing file operand\n`);
    return ok(stdin);
  }
  let stdout = '';
  const errs = [];
  for (const f of files) {
    const got = readExistingFile(session, f);
    if (got.error) errs.push(`${label}: ${f}: ${got.error}`);
    else stdout += got.node.content;
  }
  return { stdout, stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function splitLinesKeep(content) {
  if (content === '') return [];
  const lines = content.split('\n');
  if (content.endsWith('\n')) lines.pop();
  return lines;
}

function headTail(session, argv, stdin, fromEnd) {
  const label = fromEnd ? 'tail' : 'head';
  const { flags, values, positionals } = splitArgs(argv, new Set(['n']));
  let n = 10;
  if (values.n !== undefined) {
    if (!/^\d+$/.test(values.n)) return err(`${label}: invalid number of lines: '${values.n}'\n`);
    n = Number(values.n);
  } else {
    const numeric = argv.slice(1).find((a) => /^-\d+$/.test(a));
    if (numeric) n = Number(numeric.slice(1));
  }
  flags.has('n');
  let content = '';
  let name = '';
  if (!positionals.length) {
    if (stdin === null) return err(`${label}: missing file operand\n`);
    content = stdin;
  } else {
    const got = readExistingFile(session, positionals[0]);
    if (got.error) return err(`${label}: ${got.error === 'Is a directory' ? positionals[0] + ': Is a directory' : positionals[0] + ': ' + got.error}\n`);
    content = got.node.content;
    name = positionals[0];
  }
  const lines = splitLinesKeep(content);
  const slice = fromEnd ? lines.slice(Math.max(0, lines.length - n)) : lines.slice(0, n);
  return ok((slice.length ? slice.join('\n') + '\n' : '') + (name && false ? '' : ''));
}

function cmdTouch(session, argv) {
  if (argv.length < 2) return err('touch: missing file operand\n');
  const errs = [];
  for (const p of argv.slice(1)) {
    if (p.startsWith('-')) continue;
    const abs = resolvePath(session.cwd, p, session.user.home);
    const got = lookup(session, abs);
    if (!got.error && got.node) {
      if (!can(session, got.node, 'w') && session.user.uid !== 0 && got.node.uid !== session.user.uid) {
        errs.push(`touch: cannot touch '${p}': Permission denied`);
        continue;
      }
      got.node.mtime = Date.now();
      revealPath(session, abs);
      continue;
    }
    const opened = openWrite(session, p, false);
    if (opened.error) errs.push(opened.error.trim().replace(/^bash: /, 'touch: cannot touch ').replace(p, `'${p}'`));
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function cmdMkdir(session, argv) {
  const { flags, positionals } = splitArgs(argv);
  if (!positionals.length) return err('mkdir: missing operand\n');
  const errs = [];
  for (const p of positionals) {
    const abs = resolvePath(session.cwd, p, session.user.home);
    const parts = abs.split('/').filter(Boolean);
    if (!parts.length) {
      errs.push("mkdir: cannot create directory '/': File exists");
      continue;
    }
    let node = session.fs;
    let built = '';
    let failed = false;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const last = i === parts.length - 1;
      built += '/' + name;
      const child = node.children[name];
      if (!child) {
        if (!last && !flags.has('p')) {
          errs.push(`mkdir: cannot create directory '${p}': No such file or directory`);
          failed = true;
          break;
        }
        if (!can(session, node, 'w')) {
          errs.push(`mkdir: cannot create directory '${p}': Permission denied`);
          failed = true;
          break;
        }
        node.children[name] = {
          type: 'dir',
          mode: (0o777 & ~(session.umask ?? 0o022)),
          uid: session.user.uid,
          gid: session.user.gid,
          mtime: Date.now(),
          children: {},
        };
        node.mtime = Date.now();
        revealPath(session, built);
      } else if (child.type !== 'dir') {
        errs.push(`mkdir: cannot create directory '${p}': Not a directory`);
        failed = true;
        break;
      } else if (last && !flags.has('p')) {
        errs.push(`mkdir: cannot create directory '${p}': File exists`);
        failed = true;
        break;
      }
      if (!can(session, node.children[name], 'x') && i < parts.length - 1) {
        errs.push(`mkdir: cannot create directory '${p}': Permission denied`);
        failed = true;
        break;
      }
      node = node.children[name];
    }
    if (!failed) revealPath(session, abs);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function removeNode(session, abs, flags, display) {
  if (abs === '/') return `rm: it is dangerous to operate recursively on '/'`;
  const got = lstat(session, abs);
  if (got.error || !got.node) {
    if (flags.has('f')) return null;
    return `rm: cannot remove '${display}': No such file or directory`;
  }
  const parentPath = parentAbs(abs);
  const parent = lookup(session, parentPath);
  if (!parent.node || parent.node.type !== 'dir') return `rm: cannot remove '${display}': No such file or directory`;
  if (!can(session, parent.node, 'w')) return `rm: cannot remove '${display}': Permission denied`;
  const sticky = parent.node.mode & 0o1000;
  if (sticky && session.user.uid !== 0 && session.user.uid !== parent.node.uid && session.user.uid !== got.node.uid) {
    return `rm: cannot remove '${display}': Operation not permitted`;
  }
  if (got.node.type === 'dir') {
    if (!flags.has('r')) return `rm: cannot remove '${display}': Is a directory`;
    if (!can(session, got.node, 'w')) return `rm: cannot remove '${display}': Permission denied`;
    for (const name of Object.keys(got.node.children)) {
      const childAbs = (abs === '/' ? '' : abs) + '/' + name;
      const problem = removeNode(session, childAbs, flags, display + '/' + name);
      if (problem) return problem;
    }
  }
  delete parent.node.children[baseName(abs)];
  parent.node.mtime = Date.now();
  return null;
}

function cmdRm(session, argv) {
  const { flags, positionals } = splitArgs(argv);
  if (!positionals.length) return err('rm: missing operand\n');
  const errs = [];
  for (const p of positionals) {
    const abs = resolvePath(session.cwd, p, session.user.home);
    const problem = removeNode(session, abs, flags, p);
    if (problem) errs.push(problem);
    else revealPath(session, abs);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function copyNode(session, srcAbs, destAbs) {
  const src = lookup(session, srcAbs);
  if (src.error || !src.node) return 'No such file or directory';
  if (!can(session, src.node, 'r')) return 'Permission denied';
  const dest = lookup(session, destAbs);
  const parent = lookup(session, parentAbs(destAbs));
  if (parent.error || !parent.node || parent.node.type !== 'dir') return 'No such file or directory';
  if (!dest.error && dest.node && dest.node.type === 'dir') return 'INTO_DIR';
  if (!can(session, parent.node, 'w')) return 'Permission denied';
  if (!dest.error && dest.node && dest.node.type === 'file' && !can(session, dest.node, 'w')) return 'Permission denied';
  const clone = src.node.type === 'dir'
    ? structuredClone(src.node)
    : {
        type: 'file',
        mode: src.node.mode,
        uid: session.user.uid,
        gid: session.user.gid,
        mtime: Date.now(),
        content: src.node.content,
      };
  if (src.node.type === 'dir') {
    const reown = (n) => {
      n.uid = session.user.uid;
      n.gid = session.user.gid;
      n.mtime = Date.now();
      if (n.children) Object.values(n.children).forEach(reown);
    };
    reown(clone);
  }
  parent.node.children[baseName(destAbs)] = clone;
  parent.node.mtime = Date.now();
  revealPath(session, destAbs);
  return null;
}

function cmdCp(session, argv) {
  const { flags, positionals } = splitArgs(argv);
  if (positionals.length < 2) return err('cp: missing destination file operand\n');
  const destTok = positionals[positionals.length - 1];
  const sources = positionals.slice(0, -1);
  const destAbs = resolvePath(session.cwd, destTok, session.user.home);
  const destLookup = lookup(session, destAbs);
  const destIsDir = !destLookup.error && destLookup.node && destLookup.node.type === 'dir';
  if (sources.length > 1 && !destIsDir) return err(`cp: target '${destTok}' is not a directory\n`);
  const errs = [];
  for (const srcTok of sources) {
    const srcAbs = resolvePath(session.cwd, srcTok, session.user.home);
    const src = lookup(session, srcAbs);
    if (src.error || !src.node) {
      errs.push(`cp: cannot stat '${srcTok}': No such file or directory`);
      continue;
    }
    if (src.node.type === 'dir' && !flags.has('r')) {
      errs.push(`cp: -r not specified; omitting directory '${srcTok}'`);
      continue;
    }
    revealPath(session, srcAbs);
    const target = destIsDir ? (destAbs === '/' ? '' : destAbs) + '/' + baseName(srcAbs) : destAbs;
    if (target === srcAbs) {
      errs.push(`cp: '${srcTok}' and '${destTok}' are the same file`);
      continue;
    }
    const problem = copyNode(session, srcAbs, target);
    if (problem === 'INTO_DIR') {
      errs.push(`cp: cannot overwrite directory '${destTok}' with non-directory`);
    } else if (problem) errs.push(`cp: cannot create '${destTok}': ${problem}`);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function cmdMv(session, argv) {
  const { positionals } = splitArgs(argv);
  if (positionals.length < 2) return err('mv: missing destination file operand\n');
  const destTok = positionals[positionals.length - 1];
  const sources = positionals.slice(0, -1);
  const destAbs = resolvePath(session.cwd, destTok, session.user.home);
  const destLookup = lookup(session, destAbs);
  const destIsDir = !destLookup.error && destLookup.node && destLookup.node.type === 'dir';
  if (sources.length > 1 && !destIsDir) return err(`mv: target '${destTok}' is not a directory\n`);
  const errs = [];
  for (const srcTok of sources) {
    const srcAbs = resolvePath(session.cwd, srcTok, session.user.home);
    const src = lookup(session, srcAbs);
    if (src.error || !src.node) {
      errs.push(`mv: cannot stat '${srcTok}': No such file or directory`);
      continue;
    }
    const target = destIsDir ? (destAbs === '/' ? '' : destAbs) + '/' + baseName(srcAbs) : destAbs;
    if (target === srcAbs) continue;
    const problem = copyNode(session, srcAbs, target);
    if (problem) {
      errs.push(`mv: cannot move '${srcTok}' to '${destTok}': ${problem}`);
      continue;
    }
    const removed = removeNode(session, srcAbs, new Set(['r', 'f']), srcTok);
    if (removed) errs.push(removed);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function cmdEcho(session, argv) {
  let args = argv.slice(1);
  let nl = true;
  if (args[0] === '-n') {
    nl = false;
    args = args.slice(1);
  }
  return ok(args.join(' ') + (nl ? '\n' : ''));
}

function grepTest(pattern, flags) {
  if (flags.has('F')) {
    return (line) => {
      const hay = flags.has('i') ? line.toLowerCase() : line;
      const needle = flags.has('i') ? pattern.toLowerCase() : pattern;
      const hit = hay.includes(needle);
      return flags.has('v') ? !hit : hit;
    };
  }
  let re;
  try {
    re = new RegExp(pattern, flags.has('i') ? 'i' : '');
  } catch (e) {
    return { error: `grep: invalid regular expression: ${e.message}\n` };
  }
  return (line) => {
    const hit = re.test(line);
    return flags.has('v') ? !hit : hit;
  };
}

function collectGrepFiles(session, abs, recursive, acc, errs, display) {
  const got = lookup(session, abs);
  if (got.error || !got.node) {
    errs.push(`grep: ${display}: No such file or directory`);
    return;
  }
  if (got.node.type === 'file') {
    if (!can(session, got.node, 'r')) errs.push(`grep: ${display}: Permission denied`);
    else {
      revealPath(session, abs);
      acc.push({ abs, content: got.node.content });
    }
    return;
  }
  if (!recursive) {
    errs.push(`grep: ${display}: Is a directory`);
    return;
  }
  if (!can(session, got.node, 'r')) {
    errs.push(`grep: ${display}: Permission denied`);
    return;
  }
  for (const name of Object.keys(got.node.children).sort()) {
    const child = (abs === '/' ? '' : abs) + '/' + name;
    collectGrepFiles(session, child, true, acc, errs, child);
  }
}

function cmdGrep(session, argv, stdin) {
  const { flags, positionals } = splitArgs(argv);
  if (!positionals.length) return err('usage: grep [-r] [-i] [-n] [-F] [-l] [-v] pattern [file...]\n');
  const pattern = positionals[0];
  const files = positionals.slice(1);
  const test = grepTest(pattern, flags);
  if (test.error) return err(test.error);
  const recursive = flags.has('r') || flags.has('R');
  const targets = [];
  const errs = [];
  if (!files.length) {
    if (stdin === null) return err('usage: grep [-r] [-i] [-n] [-F] [-l] [-v] pattern [file...]\n');
    targets.push({ abs: null, content: stdin });
  } else {
    for (const f of files) {
      const abs = resolvePath(session.cwd, f, session.user.home);
      collectGrepFiles(session, abs, recursive, targets, errs, f);
    }
  }
  const prefix = recursive || targets.length > 1;
  const hits = [];
  let matched = false;
  for (const target of targets) {
    const lines = splitLinesKeep(target.content);
    let fileHit = false;
    lines.forEach((line, idx) => {
      if (!test(line)) return;
      matched = true;
      fileHit = true;
      if (flags.has('l')) return;
      const num = flags.has('n') ? `${idx + 1}:` : '';
      const name = prefix && target.abs ? `${target.abs}:` : '';
      hits.push(name + num + line);
    });
    if (flags.has('l') && fileHit && target.abs) hits.push(target.abs);
  }
  let code = 0;
  if (errs.length && !matched) code = 2;
  else if (!matched) code = 1;
  if (flags.has('q')) return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: matched ? 0 : code };
  return {
    stdout: hits.length ? hits.join('\n') + '\n' : '',
    stderr: errs.join('\n') + (errs.length ? '\n' : ''),
    code,
  };
}

function parsePermSpec(spec) {
  let kind = 'exact';
  let body = spec;
  if (spec.startsWith('-')) {
    kind = 'all';
    body = spec.slice(1);
  } else if (spec.startsWith('/') || spec.startsWith('+')) {
    kind = 'any';
    body = spec.slice(1);
  }
  if (!/^[0-7]{3,4}$/.test(body)) return null;
  return { kind, bits: parseInt(body, 8) };
}

function permMatches(mode, spec) {
  const parsed = parsePermSpec(spec);
  if (!parsed) return null;
  const bits = mode & 0o7777;
  if (parsed.kind === 'exact') return bits === parsed.bits;
  if (parsed.kind === 'all') return (bits & parsed.bits) === parsed.bits;
  return (bits & parsed.bits) !== 0;
}

function sizeMatch(node, spec) {
  let cmp = 'eq';
  let body = spec;
  if (spec[0] === '+' || spec[0] === '-') {
    cmp = spec[0] === '+' ? 'gt' : 'lt';
    body = spec.slice(1);
  }
  const m = /^(\d+)([ckM]?)$/.exec(body);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2];
  const bytes = unit === 'c' ? n : unit === 'k' ? n * 1024 : unit === 'M' ? n * 1024 * 1024 : n * 512;
  const size = node.type === 'dir' ? 4096 : node.content.length;
  if (cmp === 'gt') return size > bytes;
  if (cmp === 'lt') return size < bytes;
  return size === bytes;
}

function mtimeMatch(session, node, spec) {
  let cmp = 'eq';
  let body = spec;
  if (spec[0] === '+' || spec[0] === '-') {
    cmp = spec[0] === '+' ? 'gt' : 'lt';
    body = spec.slice(1);
  }
  if (!/^\d+$/.test(body)) return null;
  const age = Math.floor(((session.now || LAB_NOW) - (node.mtime || 0)) / 86400000);
  const n = Number(body);
  if (cmp === 'gt') return age > n;
  if (cmp === 'lt') return age < n;
  return age === n;
}

function userMatch(session, node, spec) {
  if (/^\d+$/.test(spec)) return node.uid === Number(spec);
  const user = Object.values(session.users).find((u) => u.name === spec);
  return !!user && node.uid === user.uid;
}

function cmdFind(session, argv) {
  let startTok = '.';
  const preds = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-name' || a === '-type' || a === '-perm' || a === '-user' || a === '-size' || a === '-mtime') {
      const val = argv[++i];
      if (val === undefined) return err(`find: missing argument to \`${a}'\n`);
      preds.push([a, val]);
    } else if (a === '-exec') {
      const cmd = [];
      i++;
      let mode = null;
      while (i < argv.length) {
        if (argv[i] === ';' || argv[i] === '+') {
          mode = argv[i];
          break;
        }
        cmd.push(argv[i]);
        i++;
      }
      if (!mode || !cmd.length) return err("find: missing argument to `-exec'\n");
      preds.push(['-exec', { cmd, mode }]);
    } else if (a.startsWith('-')) return err(`find: unknown predicate \`${a}'\n`);
    else startTok = a;
  }
  for (const [kind, val] of preds) {
    if (kind === '-type' && val !== 'f' && val !== 'd' && val !== 'l') return err(`find: Unknown argument to -type: ${val}\n`);
    if (kind === '-perm' && !parsePermSpec(val)) return err(`find: invalid mode '${val}'\n`);
    if (kind === '-size' && sizeMatch({ type: 'file', content: '' }, val) === null) return err(`find: invalid -size '${val}'\n`);
    if (kind === '-mtime' && mtimeMatch(session, { mtime: session.now }, val) === null) return err(`find: invalid -mtime '${val}'\n`);
  }
  const filters = preds.filter((p) => p[0] !== '-exec');
  const execs = preds.filter((p) => p[0] === '-exec').map((p) => p[1]);
  const startAbs = resolvePath(session.cwd, startTok, session.user.home);
  const start = lookup(session, startAbs);
  if (start.error || !start.node) return err(`find: '${startTok}': No such file or directory\n`);
  const out = [];
  const errs = [];
  const visit = (node, abs) => {
    const base = baseName(abs);
    let good = true;
    for (const [kind, val] of filters) {
      if (kind === '-name' && !matchFindName(abs === '/' ? '/' : base, val)) good = false;
      if (kind === '-type' && ((val === 'f' && node.type !== 'file') || (val === 'd' && node.type !== 'dir') || (val === 'l' && node.type !== 'link'))) good = false;
      if (kind === '-perm' && !permMatches(node.mode, val)) good = false;
      if (kind === '-user' && !userMatch(session, node, val)) good = false;
      if (kind === '-size' && !sizeMatch(node, val)) good = false;
      if (kind === '-mtime' && !mtimeMatch(session, node, val)) good = false;
    }
    if (good) out.push({ abs, node });
    if (node.type !== 'dir') return;
    if (!can(session, node, 'r')) {
      errs.push(`find: '${abs}': Permission denied`);
      return;
    }
    for (const name of Object.keys(node.children).sort((a, b) => a.localeCompare(b))) {
      visit(node.children[name], (abs === '/' ? '' : abs) + '/' + name);
    }
  };
  visit(start.node, startAbs);
  for (const spec of execs) {
    if (spec.mode === ';') {
      for (const hit of out) {
        const args = spec.cmd.map((t) => (t === '{}' ? hit.abs : t));
        const ran = execArgv(session, args, null);
        if (ran.stderr) errs.push(ran.stderr.replace(/\n$/, ''));
      }
    } else if (out.length) {
      const args = [];
      for (const t of spec.cmd) {
        if (t === '{}') args.push(...out.map((hit) => hit.abs));
        else args.push(t);
      }
      const ran = execArgv(session, args, null);
      if (ran.stderr) errs.push(ran.stderr.replace(/\n$/, ''));
    }
  }
  out.forEach((hit) => revealPath(session, hit.abs));
  const paths = out.map((hit) => hit.abs);
  return {
    stdout: paths.length ? paths.join('\n') + '\n' : '',
    stderr: errs.filter(Boolean).join('\n') + (errs.filter(Boolean).length ? '\n' : ''),
    code: errs.filter(Boolean).length ? 1 : 0,
  };
}

function applySymbolic(mode, spec) {
  if (!/^([ugoa]*)([+\-=])([rwxst]*)$/.test(spec)) return null;
  const parts = spec.split(',');
  let next = mode;
  for (const part of parts) {
    const m = part.match(/^([ugoa]*)([+\-=])([rwxst]*)$/);
    if (!m || (!m[3] && m[2] !== '=')) return null;
    const who = m[1] || 'a';
    const op = m[2];
    const perms = m[3];
    const classes = who.includes('a') || who === '' ? ['u', 'g', 'o'] : who.split('');
    for (const cls of classes) {
      const shift = cls === 'u' ? 6 : cls === 'g' ? 3 : 0;
      let bits = 0;
      if (perms.includes('r')) bits |= 4;
      if (perms.includes('w')) bits |= 2;
      if (perms.includes('x')) bits |= 1;
      const mask = 7 << shift;
      if (op === '+') next |= bits << shift;
      else if (op === '-') next &= ~(bits << shift);
      else next = (next & ~mask) | (bits << shift);
    }
    if (perms.includes('s')) {
      if (who.includes('u') || who.includes('a') || who === '') next |= 0o4000;
      if (who.includes('g') || who.includes('a') || who === '') next |= 0o2000;
      if (op === '-' && (who.includes('u') || who.includes('a') || who === '')) next &= ~0o4000;
      if (op === '-' && (who.includes('g') || who.includes('a') || who === '')) next &= ~0o2000;
    }
    if (perms.includes('t')) {
      if (op === '-') next &= ~0o1000;
      else next |= 0o1000;
    }
  }
  return next & 0o7777;
}

function parseMode(spec) {
  if (/^[0-7]{3,4}$/.test(spec)) return parseInt(spec, 8);
  if (spec.includes(',') || /[+\-=]/.test(spec)) {
    const chunks = spec.split(',');
    let mode = 0;
    for (const chunk of chunks) {
      const applied = applySymbolic(mode, chunk);
      if (applied === null) return null;
      mode = applied;
    }
    return { symbolic: true };
  }
  return null;
}

function chmodPath(session, spec, path) {
  const abs = resolvePath(session.cwd, path, session.user.home);
  const got = lookup(session, abs);
  if (got.error || !got.node) return `chmod: cannot access '${path}': No such file or directory`;
  if (session.user.uid !== 0 && got.node.uid !== session.user.uid) return `chmod: changing permissions of '${path}': Operation not permitted`;
  let mode;
  if (/^[0-7]{3,4}$/.test(spec)) mode = parseInt(spec, 8);
  else {
    const chunks = spec.split(',');
    mode = got.node.mode;
    for (const chunk of chunks) {
      const applied = applySymbolic(mode, chunk);
      if (applied === null) return `chmod: invalid mode: '${spec}'`;
      mode = applied;
    }
  }
  if (mode === null || Number.isNaN(mode)) return `chmod: invalid mode: '${spec}'`;
  got.node.mode = mode;
  got.node.mtime = Date.now();
  revealPath(session, abs);
  return null;
}

function cmdChmod(session, argv) {
  const args = argv.slice(1).filter((a) => a !== '-R');
  if (args.length < 2) return err('chmod: missing operand\n');
  const spec = args[0];
  if (!/^[0-7]{3,4}$/.test(spec) && applySymbolic(0, spec.split(',')[0]) === null && spec.split(',').some((p) => applySymbolic(0o644, p) === null)) {
    return err(`chmod: invalid mode: '${spec}'\n`);
  }
  const errs = [];
  for (const p of args.slice(1)) {
    const problem = chmodPath(session, spec, p);
    if (problem) errs.push(problem);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function cmdChown(session, argv) {
  if (argv.length < 3) return err('chown: missing operand\n');
  const spec = argv[1];
  const [userPart, groupPart] = spec.includes(':') ? spec.split(':') : [spec, null];
  const user = Object.values(session.users).find((u) => u.name === userPart);
  if (!user) return err(`chown: invalid user: '${userPart}'\n`);
  let gid = user.gid;
  if (groupPart) {
    const gidEntry = Object.entries(session.groups).find(([, name]) => name === groupPart);
    if (!gidEntry) return err(`chown: invalid group: '${groupPart}'\n`);
    gid = Number(gidEntry[0]);
  }
  const errs = [];
  for (const p of argv.slice(2)) {
    const abs = resolvePath(session.cwd, p, session.user.home);
    const got = lookup(session, abs);
    if (got.error || !got.node) {
      errs.push(`chown: cannot access '${p}': No such file or directory`);
      continue;
    }
    if (session.user.uid !== 0) {
      errs.push(`chown: changing ownership of '${p}': Operation not permitted`);
      continue;
    }
    got.node.uid = user.uid;
    got.node.gid = gid;
    got.node.mtime = Date.now();
    revealPath(session, abs);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function cmdPs(session) {
  const header = '  PID TTY      STAT USER     CMD';
  const lines = session.procs
    .slice()
    .sort((a, b) => a.pid - b.pid)
    .map((p) => `${String(p.pid).padStart(5)} ?        ${p.stat.padEnd(4)} ${userName(session, p.uid).padEnd(8)} ${p.cmd}`);
  return ok([header, ...lines].join('\n') + '\n');
}

function cmdKill(session, argv) {
  const pids = [];
  for (const a of argv.slice(1)) {
    if (a === '-9' || a === '-KILL' || a === '-15' || a === '-TERM' || a === '-s') continue;
    if (!/^\d+$/.test(a)) return err(`kill: invalid argument: ${a}\n`);
    pids.push(Number(a));
  }
  if (!pids.length) return err('usage: kill [-9] pid\n');
  const errs = [];
  for (const pid of pids) {
    const proc = session.procs.find((p) => p.pid === pid);
    if (!proc) {
      errs.push(`kill: (${pid}) - No such process`);
      continue;
    }
    if (pid === 1) {
      errs.push('kill: (1) - Operation not permitted');
      continue;
    }
    if (session.user.uid !== 0 && session.user.uid !== proc.uid) {
      errs.push(`kill: (${pid}) - Operation not permitted`);
      continue;
    }
    session.procs = session.procs.filter((p) => p.pid !== pid);
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function cmdHistory(session) {
  const body = session.history.map((h, i) => `  ${String(i + 1).padStart(3)}  ${h}`).join('\n');
  return ok(body + (body ? '\n' : ''));
}

function cmdClear() {
  return { stdout: '', stderr: '', code: 0, clear: true };
}

function cmdMan(session, argv) {
  const name = argv[1];
  if (!name) return ok('usage: man command\nCommands: ' + COMMAND_NAMES.join(', ') + '\n');
  if (!MAN[name]) {
    const guess = suggest(name);
    return err(`No manual entry for ${name}${guess ? `\nDid you mean ${guess}?` : ''}\n`);
  }
  return ok(MAN[name].endsWith('\n') ? MAN[name] : MAN[name] + '\n');
}

function cmdHelp(session, argv) {
  if (!argv[1]) {
    return ok(
      'Linux Command Academy shell\n' +
        COMMAND_NAMES.join('  ') +
        '\n\nType man <command> for a short manual. Up/down recalls history. Tab completes.\n' +
        'Pipes: cmd | cmd     Write: echo hi > file     Append: echo hi >> file\n' +
        'Variables: IP=203.0.113.10   echo $IP   echo ${HOME}   n=$(whoami)   export IP\n'
    );
  }
  return cmdMan(session, ['man', argv[1]]);
}

function describeFile(node) {
  if (node.type === 'dir') return 'directory';
  if (!node.content) return 'empty';
  if (node.content.startsWith('#!')) return 'shell script, ASCII text';
  if (node.content.includes('\0')) return 'data';
  return 'ASCII text';
}

function cmdFile(session, argv) {
  if (argv.length < 2) return err('usage: file path...\n');
  const outs = [];
  const errs = [];
  for (const p of argv.slice(1)) {
    const abs = resolvePath(session.cwd, p, session.user.home);
    const got = lookup(session, abs);
    if (got.error || !got.node) errs.push(`file: cannot open '${p}': No such file or directory`);
    else {
      if (got.node.type === 'file' && !can(session, got.node, 'r')) errs.push(`file: cannot open '${p}': Permission denied`);
      else {
        revealPath(session, abs);
        outs.push(`${p}: ${describeFile(got.node)}`);
      }
    }
  }
  return { stdout: outs.join('\n') + (outs.length ? '\n' : ''), stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}

function wcOf(text) {
  const lines = (text.match(/\n/g) || []).length;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return { lines, words, bytes: text.length };
}

function cmdWc(session, argv, stdin) {
  const { flags, positionals } = splitArgs(argv);
  const showL = !flags.size || flags.has('l');
  const showW = !flags.size || flags.has('w');
  const showC = !flags.size || flags.has('c');
  const only = flags.size > 0;
  const fmt = (counts, name) => {
    const parts = [];
    if (!only || flags.has('l')) parts.push(String(counts.lines).padStart(7));
    if (!only || flags.has('w')) parts.push(String(counts.words).padStart(7));
    if (!only || flags.has('c')) parts.push(String(counts.bytes).padStart(7));
    if (!showL && !showW && !showC) return name;
    return parts.join('') + (name ? ' ' + name : '');
  };
  showL && showW && showC;
  const items = [];
  if (!positionals.length) {
    if (stdin === null) return err('wc: missing operand\n');
    items.push({ text: stdin, name: '' });
  } else {
    for (const p of positionals) {
      const got = readExistingFile(session, p);
      if (got.error) return err(`wc: ${p}: ${got.error}\n`);
      items.push({ text: got.node.content, name: p });
    }
  }
  const lines = items.map((item) => fmt(wcOf(item.text), item.name));
  if (items.length > 1) {
    const total = items.reduce((a, item) => {
      const c = wcOf(item.text);
      a.lines += c.lines;
      a.words += c.words;
      a.bytes += c.bytes;
      return a;
    }, { lines: 0, words: 0, bytes: 0 });
    lines.push(fmt(total, 'total'));
  }
  return ok(lines.join('\n') + '\n');
}

function textFrom(session, argv, stdin, positionals, label) {
  if (!positionals.length) {
    if (stdin === null) return { error: `${label}: missing operand\n` };
    return { text: stdin };
  }
  let text = '';
  for (const p of positionals) {
    const got = readExistingFile(session, p);
    if (got.error) return { error: `${label}: ${p}: ${got.error}\n` };
    text += got.node.content;
  }
  return { text };
}

function cmdSort(session, argv, stdin) {
  const { flags, positionals } = splitArgs(argv);
  const src = textFrom(session, argv, stdin, positionals, 'sort');
  if (src.error) return err(src.error);
  let lines = splitLinesKeep(src.text);
  lines.sort((a, b) => flags.has('n') ? Number(a) - Number(b) : a.localeCompare(b));
  if (flags.has('r')) lines.reverse();
  if (flags.has('u')) lines = [...new Set(lines)];
  return ok(lines.length ? lines.join('\n') + '\n' : '');
}

function cmdUniq(session, argv, stdin) {
  const { flags, positionals } = splitArgs(argv);
  const src = textFrom(session, argv, stdin, positionals, 'uniq');
  if (src.error) return err(src.error);
  const lines = splitLinesKeep(src.text);
  const out = [];
  let i = 0;
  while (i < lines.length) {
    let j = i + 1;
    while (j < lines.length && lines[j] === lines[i]) j++;
    out.push(flags.has('c') ? `${String(j - i).padStart(7)} ${lines[i]}` : lines[i]);
    i = j;
  }
  return ok(out.length ? out.join('\n') + '\n' : '');
}

function cmdCut(session, argv, stdin) {
  const { values, positionals } = splitArgs(argv, new Set(['d', 'f']));
  if (!values.f) return err('cut: you must specify a list of fields\nTry `cut -d, -f1 file`.\n');
  const delim = values.d === undefined ? '\t' : values.d;
  if (delim.length !== 1) return err('cut: the delimiter must be a single character\n');
  const fields = [];
  for (const part of values.f.split(',')) {
    if (/^\d+$/.test(part)) fields.push(Number(part));
    else if (/^(\d+)-(\d+)$/.test(part)) {
      const [, a, b] = part.match(/^(\d+)-(\d+)$/);
      for (let n = Number(a); n <= Number(b); n++) fields.push(n);
    } else return err(`cut: invalid field list '${values.f}'\n`);
  }
  const src = textFrom(session, argv, stdin, positionals, 'cut');
  if (src.error) return err(src.error);
  const lines = splitLinesKeep(src.text).map((line) => {
    if (!line.includes(delim)) return line;
    const cols = line.split(delim);
    return fields.map((n) => cols[n - 1] ?? '').join(delim);
  });
  return ok(lines.length ? lines.join('\n') + '\n' : '');
}

function cmdLess(session, argv, stdin) {
  const res = cmdCatLike(session, argv, stdin, 'less');
  if (res.code !== 0) return res;
  return { ...res, pager: createPager(res.stdout) };
}

function cmdNano(session, argv, note) {
  if (!argv[1] || argv[1].startsWith('-')) return err(`${argv[0]}: missing filename\nUsage: ${argv[0]} file\n`);
  const abs = resolvePath(session.cwd, argv[1], session.user.home);
  const got = lookup(session, abs);
  if (!got.error && got.node && got.node.type === 'dir') return err(`${argv[0]}: ${argv[1]}: Is a directory\n`);
  if (!got.error && got.node && !can(session, got.node, 'r')) return err(`${argv[0]}: ${argv[1]}: Permission denied\n`);
  if (got.error && got.error !== 'No such file or directory') return err(`${argv[0]}: ${argv[1]}: ${got.error}\n`);
  const content = !got.error && got.node ? got.node.content : '';
  if (!got.error && got.node) revealPath(session, abs);
  return {
    stdout: '',
    stderr: note || '',
    code: 0,
    editor: { path: abs, display: argv[1], content, uid: session.user.uid, command: argv[0], modal: argv[0] !== 'nano' },
  };
}

export function saveEditor(session, editor, content) {
  if (!editor || !editor.path) return { error: 'Nothing to save\n' };
  const saved = session.user;
  const record = Object.values(session.users).find((u) => u.uid === editor.uid);
  if (record) session.user = structuredClone(record);
  const existing = lookup(session, editor.path);
  let error = '';
  if (!existing.error && existing.node) {
    if (existing.node.type !== 'file') error = `${baseName(editor.path)}: Is a directory\n`;
    else if (!can(session, existing.node, 'w')) error = `${editor.display || editor.path}: Permission denied\n`;
    else {
      existing.node.content = content;
      existing.node.mtime = session.now || Date.now();
      revealPath(session, editor.path);
    }
  } else if (existing.error === 'No such file or directory' || existing.missing) {
    const opened = openWrite(session, editor.path, false);
    if (opened.error) error = opened.error;
    else writeSink(session, opened, content);
  } else error = `${editor.display || editor.path}: ${existing.error}\n`;
  session.user = saved;
  if (error) return { error };
  session.editorSaves = (session.editorSaves || 0) + 1;
  return { ok: true };
}

export function createPager(text, pageSize = 16) {
  const lines = text === '' ? [] : String(text).split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return { lines, top: 0, pageSize, query: '', notice: '' };
}

export function pagerRender(pager) {
  const end = Math.min(pager.lines.length, pager.top + pager.pageSize);
  return {
    body: pager.lines.slice(pager.top, end).join('\n'),
    from: pager.lines.length ? pager.top + 1 : 0,
    to: end,
    total: pager.lines.length,
    end: pager.top + pager.pageSize >= pager.lines.length,
    notice: pager.notice || '',
  };
}

export function pagerCommand(pager, input) {
  const key = String(input || '');
  if (key === 'q') return { quit: true };
  if (key === 'j' || key === 'ArrowDown') {
    if (pager.top + 1 < pager.lines.length) pager.top += 1;
    pager.notice = pager.top + pager.pageSize >= pager.lines.length ? '(END)' : '';
    return { quit: false };
  }
  if (key === 'k' || key === 'ArrowUp') {
    pager.top = Math.max(0, pager.top - 1);
    pager.notice = '';
    return { quit: false };
  }
  if (key === 'g') { pager.top = 0; pager.notice = ''; return { quit: false }; }
  if (key === 'G') {
    pager.top = Math.max(0, pager.lines.length - pager.pageSize);
    pager.notice = '(END)';
    return { quit: false };
  }
  if (key === 'n' && pager.query) return pagerCommand(pager, '/' + pager.query);
  if (key === 'N' && pager.query) {
    const q = pager.query;
    let re;
    try { re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
    catch (e) { pager.notice = 'Bad pattern'; return { quit: false }; }
    for (let i = pager.top - 1; i >= 0; i--) if (re.test(pager.lines[i])) { pager.top = i; pager.notice = ''; return { quit: false }; }
    pager.notice = 'Pattern not found';
    return { quit: false };
  }
  if (key === ' ' || key === 'f' || key === 'down') {
    if (pager.top + pager.pageSize < pager.lines.length) pager.top += pager.pageSize;
    pager.notice = pager.top + pager.pageSize >= pager.lines.length ? '(END)' : '';
    return { quit: false };
  }
  if (key === 'b' || key === 'up') {
    pager.top = Math.max(0, pager.top - pager.pageSize);
    pager.notice = '';
    return { quit: false };
  }
  if (key.startsWith('/')) {
    const q = key.slice(1);
    pager.query = q;
    let re;
    try { re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
    catch (e) { pager.notice = 'Bad pattern'; return { quit: false }; }
    let found = -1;
    for (let i = pager.top + 1; i < pager.lines.length; i++) if (re.test(pager.lines[i])) { found = i; break; }
    if (found < 0) for (let i = 0; i <= pager.top && i < pager.lines.length; i++) if (re.test(pager.lines[i])) { found = i; break; }
    if (found < 0) pager.notice = 'Pattern not found';
    else { pager.top = found; pager.notice = ''; }
    return { quit: false };
  }
  pager.notice = 'space/f next, b back, /text search, q quit';
  return { quit: false };
}

function parseSedScript(script) {
  let i = 0;
  const addr = () => {
    if (script[i] === '$') { i++; return { type: 'last' }; }
    if (script[i] === '/') {
      let j = i + 1;
      let body = '';
      while (j < script.length && script[j] !== '/') {
        if (script[j] === '\\' && j + 1 < script.length) { body += script[j + 1]; j += 2; continue; }
        body += script[j++];
      }
      if (script[j] !== '/') return null;
      i = j + 1;
      return { type: 're', re: new RegExp(body) };
    }
    if (/\d/.test(script[i] || '')) {
      let n = '';
      while (/\d/.test(script[i] || '')) n += script[i++];
      return { type: 'num', n: Number(n) };
    }
    return null;
  };
  const a1 = addr();
  let a2 = null;
  if (script[i] === ',') {
    i++;
    a2 = addr();
    if (!a2) return null;
  }
  if ('dphHgGx'.includes(script[i] || '')) return { a1, a2, op: script[i] };
  if (script[i] === '{') {
    const end = script.lastIndexOf('}');
    if (end < 0) return null;
    const inner = splitSedCommands(script.slice(i + 1, end)).map(parseSedScript);
    if (inner.some((c) => !c || c.error)) return { error: 'bad group' };
    return { a1, a2, op: 'group', inner };
  }
  if (script[i] === 'y') {
    const delim = script[i + 1];
    const bits = [];
    let buf = '';
    for (let j = i + 2; j < script.length; j++) {
      if (script[j] === '\\') { buf += script[j + 1] || ''; j++; continue; }
      if (script[j] === delim) { bits.push(buf); buf = ''; if (bits.length === 2) break; }
      else buf += script[j];
    }
    if (bits.length < 2 || bits[0].length !== bits[1].length) return { error: 'bad y command' };
    return { a1, a2, op: 'y', from: bits[0], to: bits[1] };
  }
  if (script[i] !== 's') return null;
  const delim = script[i + 1];
  if (!delim) return null;
  const bits = [];
  let buf = '';
  let flags = '';
  for (let j = i + 2; j < script.length; j++) {
    if (script[j] === '\\' && j + 1 < script.length) { buf += script[j + 1]; j++; continue; }
    if (script[j] === delim) {
      bits.push(buf);
      buf = '';
      if (bits.length === 2) { flags = script.slice(j + 1); break; }
    } else buf += script[j];
  }
  if (bits.length < 2) return null;
  let re;
  try { re = sedCompile(bits[0], flags.includes('g') ? 'g' : ''); }
  catch (e) { return { error: e.message }; }
  return { a1, a2, op: 's', re, repl: bits[1], flags };
}

let sedExtended = false;
function sedCompile(body, flags) {
  let src = body;
  if (!sedExtended) {
    let out = '';
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === '\\' && i + 1 < body.length) {
        const n = body[++i];
        out += '+?|(){}'.includes(n) ? n : '\\' + n;
      } else out += '+?|(){}'.includes(c) ? '\\' + c : c;
    }
    src = out;
  }
  return new RegExp(src, flags);
}

function splitSedCommands(script) {
  const out = [];
  let i = 0;
  let start = 0;
  while (i < script.length) {
    if ((script[i] === 's' || script[i] === 'y') && script[i + 1]) {
      const delim = script[i + 1];
      i += 2;
      let seen = 0;
      while (i < script.length && seen < 2) {
        if (script[i] === '\\') { i += 2; continue; }
        if (script[i] === delim) seen++;
        i++;
      }
      continue;
    }
    if (script[i] === ';') {
      const piece = script.slice(start, i).trim();
      if (piece) out.push(piece);
      start = i + 1;
    }
    i++;
  }
  const tail = script.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function sedCycle(commands, text, quiet) {
  const lines = splitLinesKeep(text);
  const next = [];
  const shown = [];
  let hold = '';
  const ranges = commands.map(() => ({ on: false }));
  const runList = (list, ranges, patBox, lineNo, total) => {
    for (let c = 0; c < list.length; c++) {
      const cmd = list[c];
      if (!sedSelected(cmd, ranges[c], lineNo, patBox.pat, total)) continue;
      if (cmd.op === 'd') return 'delete';
      if (cmd.op === 'p') { shown.push(patBox.pat); continue; }
      if (cmd.op === 'h') { hold = patBox.pat; continue; }
      if (cmd.op === 'H') { hold = hold ? hold + '\n' + patBox.pat : patBox.pat; continue; }
      if (cmd.op === 'g') { patBox.pat = hold; continue; }
      if (cmd.op === 'G') { patBox.pat = patBox.pat + '\n' + hold; continue; }
      if (cmd.op === 'x') { const t = patBox.pat; patBox.pat = hold; hold = t; continue; }
      if (cmd.op === 'y') {
        patBox.pat = [...patBox.pat].map((ch) => {
          const at = cmd.from.indexOf(ch);
          return at >= 0 ? cmd.to[at] : ch;
        }).join('');
        continue;
      }
      if (cmd.op === 'group') {
        if (runList(cmd.inner, cmd.inner.map(() => ({ on: false })), patBox, lineNo, total) === 'delete') return 'delete';
        continue;
      }
      cmd.re.lastIndex = 0;
      const replaced = patBox.pat.replace(cmd.re, (match) => cmd.repl.replace(/&/g, match));
      const changed = replaced !== patBox.pat;
      patBox.pat = replaced;
      if (cmd.flags.includes('p') && changed) shown.push(replaced);
    }
    return '';
  };
  lines.forEach((line, idx) => {
    const box = { pat: line };
    const deleted = runList(commands, ranges, box, idx + 1, lines.length) === 'delete';
    if (deleted) return;
    next.push(box.pat);
    if (!quiet) shown.push(box.pat);
  });
  return {
    text: next.join('\n') + (next.length ? '\n' : ''),
    shown: shown.join('\n') + (shown.length ? '\n' : ''),
  };
}

function sedSelected(cmd, state, lineNo, line, total) {
  const hit = (addr) => {
    if (!addr) return false;
    if (addr.type === 'num') return lineNo === addr.n;
    if (addr.type === 'last') return lineNo === total;
    return addr.re.test(line);
  };
  if (!cmd.a1) return true;
  if (!cmd.a2) return hit(cmd.a1);
  if (!state.on && hit(cmd.a1)) state.on = true;
  const selected = state.on;
  if (state.on && hit(cmd.a2)) state.on = false;
  return selected;
}

function cmdSed(session, argv, stdin) {
  let quiet = false;
  let inplace = false;
  let extended = false;
  const scripts = [];
  const files = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-n') quiet = true;
    else if (a === '-E' || a === '-r') extended = true;
    else if (a === '-i') inplace = true;
    else if (a === '-e') scripts.push(argv[++i]);
    else if (a.startsWith('-') && a !== '-') {
      for (let j = 1; j < a.length; j++) {
        const ch = a[j];
        if (ch === 'n') quiet = true;
        else if (ch === 'i') inplace = true;
        else if (ch === 'E' || ch === 'r') extended = true;
        else if (ch === 'e') { scripts.push(a.slice(j + 1) || argv[++i]); break; }
        else return err(`sed: unknown option '${ch}'\n`);
      }
    } else if (!scripts.length) scripts.push(a);
    else files.push(a);
  }
  if (!scripts.length || scripts.some((s) => s == null)) return err('usage: sed [-n] [-i] [-e script] file\n');
  if (inplace && !files.length) return err('sed: -i needs a file\n');
  const sources = [];
  if (!files.length) {
    if (stdin === null) return err('sed: missing file\n');
    sources.push({ name: null, text: stdin, abs: null });
  } else {
    for (const f of files) {
      const got = readExistingFile(session, f);
      if (got.error) return err(`sed: ${f}: ${got.error}\n`);
      sources.push({ name: f, text: got.node.content, abs: got.abs, node: got.node });
    }
  }
  let stdout = '';
  for (const src of sources) {
    let text = src.text;
    let produced = '';
    sedExtended = extended;
    for (const script of scripts) {
      const commands = splitSedCommands(script).map(parseSedScript);
      const bad = commands.find((c) => !c || c.error);
      if (bad) return err(bad && bad.error ? `sed: ${bad.error}\n` : `sed: bad script '${script}'\n`);
      const applied = sedCycle(commands, text, quiet);
      text = applied.text;
      produced = applied.shown;
    }
    if (inplace && src.node) {
      if (!can(session, src.node, 'w')) return err(`sed: ${src.name}: Permission denied\n`);
      src.node.content = text;
      src.node.mtime = session.now || Date.now();
    }
    stdout += inplace ? '' : produced;
  }
  return ok(stdout);
}

function awkSplit(line, FS) {
  if (FS === ' ') return line.trim() ? line.trim().split(/\s+/) : [];
  return line.split(FS);
}

function parseAwk(script) {
  const rules = [];
  let i = 0;
  const s = script.trim();
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    let pattern = '';
    if (s[i] !== '{') {
      const start = i;
      while (i < s.length && s[i] !== '{') i++;
      pattern = s.slice(start, i).trim();
    }
    if (s[i] !== '{') return { error: 'missing {' };
    let depth = 0;
    const bodyStart = i + 1;
    for (; i < s.length; i++) {
      if (s[i] === '{') depth++;
      else if (s[i] === '}') {
        depth--;
        if (depth === 0) break;
      }
    }
    if (depth !== 0) return { error: 'unclosed {' };
    const body = s.slice(bodyStart, i);
    i++;
    let kind = 'main';
    let pred = pattern;
    if (pattern === 'BEGIN' || pattern === 'END') { kind = pattern; pred = ''; }
    rules.push({ kind, pred, body });
  }
  if (!rules.length) return { error: 'empty script' };
  return { rules };
}

function awkValue(token, ctx) {
  if (token === 'NR') return ctx.NR;
  if (token === 'NF') return ctx.NF;
  if (token === '$0') return ctx.line;
  if (/^\$\d+$/.test(token)) {
    const n = Number(token.slice(1));
    if (n === 0) return ctx.line;
    return ctx.fields[n - 1] ?? '';
  }
  if (/^\$NF$/.test(token)) return ctx.fields[ctx.fields.length - 1] ?? '';
  if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token);
  if ((token[0] === '"' && token.endsWith('"')) || (token[0] === "'" && token.endsWith("'"))) return token.slice(1, -1);
  return token;
}

function awkTruthy(pred, ctx) {
  if (!pred) return true;
  const or = pred.split(/\s*\|\|\s*/);
  const evalAnd = (part) => {
    const bits = part.split(/\s*&&\s*/);
    return bits.every((bit) => {
      bit = bit.trim();
      if (!bit) return false;
      let m = bit.match(/^(\$[A-Za-z0-9]+|NR|NF)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
      if (m) {
        const left = awkValue(m[1], ctx);
        const rightRaw = m[3].trim();
        const right = awkValue(rightRaw, ctx);
        const ln = Number(left);
        const rn = Number(right);
        const numeric = rightRaw !== '' && !Number.isNaN(ln) && !Number.isNaN(rn) && String(left) !== '' && !rightRaw.startsWith('"') && !rightRaw.startsWith("'");
        const L = numeric ? ln : String(left);
        const R = numeric ? rn : String(right);
        if (m[2] === '==') return L === R;
        if (m[2] === '!=') return L !== R;
        if (m[2] === '>') return L > R;
        if (m[2] === '<') return L < R;
        if (m[2] === '>=') return L >= R;
        if (m[2] === '<=') return L <= R;
      }
      m = bit.match(/^(\$[A-Za-z0-9]+|NR|NF|\$0)\s*~?\s*\/(.*)\/$/);
      if (m && bit.includes('~')) {
        try { return new RegExp(m[2]).test(String(awkValue(m[1] === '$0' ? '$0' : m[1], ctx))); }
        catch (e) { return false; }
      }
      if (/^\/.*\/$/.test(bit)) {
        try { return new RegExp(bit.slice(1, -1)).test(ctx.line); }
        catch (e) { return false; }
      }
      if (bit === 'NF' || bit === 'NR') return !!awkValue(bit, ctx);
      if (/^\$\d+$/.test(bit)) return String(awkValue(bit, ctx)) !== '';
      return false;
    });
  };
  return or.some(evalAnd);
}

function awkPrint(body, ctx) {
  const prints = [];
  const stmts = body.split(';').map((s) => s.trim()).filter(Boolean);
  for (const stmt of stmts) {
    if (stmt === 'print') prints.push(ctx.line);
    else if (stmt.startsWith('print ')) {
      const args = stmt.slice(6).split(',').map((s) => s.trim()).filter(Boolean);
      prints.push(args.map((a) => String(awkValue(a, ctx))).join(' '));
    }
  }
  return prints;
}

function cmdAwkLegacy(session, argv, stdin) {
  let FS = ' ';
  const scripts = [];
  const files = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-F') FS = argv[++i] ?? ' ';
    else if (a.startsWith('-F') && a.length > 2) FS = a.slice(2);
    else if (a === '-f') return err('awk: -f files are not supported. Pass the script as an argument.\n');
    else if (a.startsWith('-')) return err(`awk: unknown option '${a}'\n`);
    else if (!scripts.length) scripts.push(a);
    else files.push(a);
  }
  if (!scripts.length) return err('usage: awk [-F sep] \'pattern { print }\' [file]\n');
  const parsed = parseAwk(scripts[0]);
  if (parsed.error) return err(`awk: ${parsed.error}\n`);
  let text = '';
  if (!files.length) {
    if (stdin === null) return err('awk: missing file\n');
    text = stdin;
  } else {
    for (const f of files) {
      const got = readExistingFile(session, f);
      if (got.error) return err(`awk: ${f}: ${got.error}\n`);
      text += got.node.content;
    }
  }
  const lines = splitLinesKeep(text);
  const out = [];
  const runBlock = (rule, ctx) => {
    if (rule.kind !== 'main' && rule.kind !== ctx.phase) return;
    if (rule.kind === 'main' && !awkTruthy(rule.pred, ctx)) return;
    out.push(...awkPrint(rule.body, ctx));
  };
  for (const rule of parsed.rules) if (rule.kind === 'BEGIN') runBlock(rule, { phase: 'BEGIN', NR: 0, NF: 0, fields: [], line: '' });
  lines.forEach((line, idx) => {
    const fields = awkSplit(line, FS);
    const ctx = { phase: 'main', NR: idx + 1, NF: fields.length, fields, line };
    for (const rule of parsed.rules) if (rule.kind === 'main') runBlock(rule, ctx);
  });
  for (const rule of parsed.rules) if (rule.kind === 'END') runBlock(rule, { phase: 'END', NR: lines.length, NF: 0, fields: [], line: '' });
  return ok(out.length ? out.join('\n') + '\n' : '');
}

function cmdTee(session, argv, stdin) {
  const { flags, positionals } = splitArgs(argv);
  if (stdin === null && !positionals.length) return err('tee: missing operand\n');
  const data = stdin === null ? '' : stdin;
  for (const p of positionals) {
    const sink = openWrite(session, p, flags.has('a'));
    if (sink.error) return err(sink.error.replace(/^bash: /, 'tee: '));
    writeSink(session, sink, data);
  }
  return ok(data);
}

function cmdExport(session, argv) {
  if (argv.length < 2) {
    const names = Object.keys(session.exported || {}).filter((k) => session.exported[k]).sort();
    return ok(names.map((k) => `export ${k}=${session.vars[k] ?? ''}`).join('\n') + (names.length ? '\n' : ''));
  }
  for (const a of argv.slice(1)) {
    if (a.includes('=')) {
      const eq = a.indexOf('=');
      const name = a.slice(0, eq);
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return err(`export: \`${name}': not a valid identifier\n`);
      session.vars[name] = a.slice(eq + 1);
      session.exported[name] = true;
    } else {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(a)) return err(`export: \`${a}': not a valid identifier\n`);
      session.exported[a] = true;
      if (!Object.prototype.hasOwnProperty.call(session.vars, a)) session.vars[a] = '';
    }
  }
  return ok('');
}

function cmdEnv(session, argv) {
  if (argv.length > 1) return err('env: this lab prints the exported environment. Run env with no arguments.\n');
  const names = Object.keys(session.vars).filter((k) => session.exported[k]).sort();
  return ok(names.map((k) => `${k}=${session.vars[k]}`).join('\n') + (names.length ? '\n' : ''));
}

function splitClauses(src) {
  const out = [];
  let buf = '';
  let q = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      buf += c;
      if (c === '\\' && q === '"' && src[i + 1]) { buf += src[++i]; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; buf += c; continue; }
    if (c === ';' || c === '\n') {
      if (buf.trim()) out.push(buf.trim());
      buf = '';
      continue;
    }
    buf += c;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function compoundDelta(line) {
  let d = 0;
  for (const c of splitClauses(line)) {
    const w = c.trim().split(/\s+/)[0];
    if (w === 'if' || w === 'for' || w === 'while' || w === 'until') d++;
    if (w === 'fi' || w === 'done') d--;
    const opens = (c.match(/\{/g) || []).length;
    const closes = (c.match(/\}/g) || []).length;
    d += opens - closes;
  }
  return d;
}

function isCompoundStart(line) {
  const t = String(line).trim();
  return /^(if|for|while|until)(\s|$)/.test(t) || /^function\s+[A-Za-z_]/.test(t) || /^[A-Za-z_][A-Za-z0-9_]*\s*\(\)/.test(t);
}

function expandList(session, raw) {
  const lexed = lex(raw);
  if (lexed.error) return raw.split(/\s+/);
  const out = [];
  for (const tok of lexed.tokens) if (tok.t === 'word') out.push(...expandWord(session, tok));
  return out;
}

function runScript(session, text) {
  const lines = String(text).replace(/^\uFEFF/, '').split('\n');
  let buf = [];
  let depth = 0;
  let stdout = '';
  let stderr = '';
  let code = 0;
  const take = (res) => {
    stdout += res.stdout || '';
    stderr += res.stderr || '';
    code = res.code || 0;
  };
  const flush = (chunk) => {
    const joined = chunk.join('\n');
    if (!joined.trim()) return;
    take(isCompoundStart(joined) ? runCompound(session, joined) : execute(session, joined, { record: false }));
  };
  for (const line of lines) {
    const stripped = line.replace(/(^|\s)#.*$/, '').trimEnd();
    if (!stripped.trim() && depth === 0) continue;
    if (depth === 0 && !isCompoundStart(stripped)) {
      flush([stripped]);
      continue;
    }
    buf.push(stripped);
    depth += compoundDelta(stripped);
    if (depth <= 0) {
      flush(buf);
      buf = [];
      depth = 0;
    }
  }
  if (buf.length) flush(buf);
  return { stdout, stderr, code, clear: false, invocations: [] };
}

function runCompound(session, text) {
  const cs = splitClauses(text);
  let i = 0;
  let stdout = '';
  let stderr = '';
  let code = 0;
  const take = (res) => { stdout += res.stdout || ''; stderr += res.stderr || ''; code = res.code || 0; return res; };
  while (i < cs.length) {
    const c = cs[i];
    const head = c.split(/\s+/)[0];
    if (head === 'if') {
      const conds = [];
      const first = c.replace(/^if\s*/, '');
      if (first && first !== 'then') conds.push(first);
      i++;
      while (i < cs.length && cs[i] !== 'then' && !cs[i].startsWith('then')) { conds.push(cs[i]); i++; }
      let thenRest = '';
      if (i < cs.length && cs[i].startsWith('then')) { thenRest = cs[i].slice(4).trim(); i++; }
      const body = [];
      if (thenRest) body.push(thenRest);
      let elseBody = null;
      while (i < cs.length && cs[i] !== 'fi' && cs[i] !== 'else' && !cs[i].startsWith('else ') && !cs[i].startsWith('elif ')) {
        body.push(cs[i]); i++;
      }
      if (i < cs.length && (cs[i] === 'else' || cs[i].startsWith('else '))) {
        elseBody = [];
        const extra = cs[i].replace(/^else\s*/, '');
        if (extra) elseBody.push(extra);
        i++;
        while (i < cs.length && cs[i] !== 'fi') { elseBody.push(cs[i]); i++; }
      }
      if (i < cs.length && cs[i] === 'fi') i++;
      const condRes = take(execute(session, conds.join('; '), { record: false }));
      const branch = condRes.code === 0 ? body : elseBody;
      if (branch && branch.length) take(execute(session, branch.join('; '), { record: false }));
      continue;
    }
    if (head === 'while' || head === 'until') {
      const conds = [];
      const first = c.replace(/^(while|until)\s*/, '');
      if (first && first !== 'do') conds.push(first);
      i++;
      while (i < cs.length && cs[i] !== 'do' && !cs[i].startsWith('do ')) { conds.push(cs[i]); i++; }
      let doRest = '';
      if (i < cs.length && cs[i].startsWith('do')) { doRest = cs[i].slice(2).trim(); i++; }
      const body = [];
      if (doRest) body.push(doRest);
      while (i < cs.length && cs[i] !== 'done') { body.push(cs[i]); i++; }
      if (i < cs.length && cs[i] === 'done') i++;
      let guard = 0;
      while (guard++ < 5000) {
        const condRes = execute(session, conds.join('; '), { record: false });
        const okc = head === 'while' ? condRes.code === 0 : condRes.code !== 0;
        if (!okc) { code = 0; break; }
        take(execute(session, body.join('; '), { record: false }));
      }
      continue;
    }
    if (head === 'for') {
      const m = c.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+([\s\S]+)$/);
      i++;
      let doRest = '';
      if (i < cs.length && cs[i].startsWith('do')) { doRest = cs[i].slice(2).trim(); i++; }
      const body = [];
      if (doRest) body.push(doRest);
      while (i < cs.length && cs[i] !== 'done') { body.push(cs[i]); i++; }
      if (i < cs.length && cs[i] === 'done') i++;
      if (!m) { stderr += 'bash: syntax error in for\n'; code = 2; continue; }
      const saved = session.vars[m[1]];
      for (const word of expandList(session, m[2])) {
        session.vars[m[1]] = word;
        take(execute(session, body.join('; '), { record: false }));
      }
      if (saved === undefined) delete session.vars[m[1]];
      else session.vars[m[1]] = saved;
      continue;
    }
    if (head === 'function' || /^[A-Za-z_][A-Za-z0-9_]*\s*\(\)/.test(c)) {
      const name = head === 'function' ? (c.split(/\s+/)[1] || '').replace(/\(\).*/, '') : c.match(/^([A-Za-z_][A-Za-z0-9_]*)/)[1];
      const body = [];
      const inline = c.includes('{') ? c.slice(c.indexOf('{') + 1).replace(/\}\s*$/, '').trim() : '';
      if (inline) body.push(inline);
      i++;
      if (!c.includes('}')) {
        while (i < cs.length && cs[i] !== '}') { body.push(cs[i]); i++; }
        if (i < cs.length && cs[i] === '}') i++;
      }
      if (!session.functions) session.functions = {};
      session.functions[name] = body.join('\n');
      code = 0;
      continue;
    }
    take(execute(session, c, { record: false }));
    i++;
  }
  return { stdout, stderr, code, clear: false, invocations: [] };
}

function runInSubshell(session, text, stdin) {
  const child = Object.assign({}, session, {
    vars: Object.assign({}, session.vars),
    exported: Object.assign({}, session.exported),
    functions: Object.assign({}, session.functions),
    positional: [],
  });
  child.fs = session.fs;
  if (stdin != null) child._stdin = stdin;
  return runScript(child, text);
}

function runFunction(session, argv) {
  const body = session.functions[argv[0]];
  const saved = session.positional;
  session.positional = argv.slice(1);
  const result = runScript(session, body);
  session.positional = saved;
  return result;
}

function runExecutable(session, argv, stdin) {
  const abs = resolvePath(session.cwd, argv[0], session.user.home);
  const got = lstat(session, abs);
  if (got.error || !got.node) return { stdout: '', stderr: `bash: ${argv[0]}: No such file or directory\n`, code: 127 };
  if (got.node.type === 'dir') return { stdout: '', stderr: `bash: ${argv[0]}: Is a directory\n`, code: 126 };
  const file = got.node.type === 'link' ? lookup(session, abs).node : got.node;
  if (!file || file.type !== 'file') return { stdout: '', stderr: `bash: ${argv[0]}: cannot execute\n`, code: 126 };
  if (!can(session, file, 'x') && !can(session, got.node, 'x')) return { stdout: '', stderr: `bash: ${argv[0]}: Permission denied\n`, code: 126 };
  const childArgs = argv.slice(1);
  const child = Object.assign({}, session, { vars: Object.assign({}, session.vars), positional: childArgs });
  child.fs = session.fs;
  return runScript(child, file.content);
}

function cmdAwk(session, argv, stdin) {
  let FS = ' ';
  const vars = {};
  const rest = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-F') FS = argv[++i] ?? ' ';
    else if (a.startsWith('-F') && a.length > 2) FS = a.slice(2);
    else if (a === '-v') {
      const spec = argv[++i] || '';
      const eq = spec.indexOf('=');
      if (eq > 0) vars[spec.slice(0, eq)] = spec.slice(eq + 1);
    } else if (a.startsWith('-v') && a.includes('=')) {
      const spec = a.slice(2);
      const eq = spec.indexOf('=');
      vars[spec.slice(0, eq)] = spec.slice(eq + 1);
    } else if (a === '--') rest.push(...argv.slice(i + 1));
    else if (a.startsWith('-')) return err(`awk: unknown option '${a}'\n`);
    else rest.push(a);
    if (a === '--') break;
  }
  const script = rest[0];
  if (!script) return err('usage: awk [-F sep] [-v name=value] program [file]\n');
  let text = '';
  if (rest.length === 1) {
    if (stdin == null) return err('awk: missing file\n');
    text = stdin;
  } else {
    for (const f of rest.slice(1)) {
      const got = readExistingFile(session, f);
      if (got.error) return err(`awk: ${f}: ${got.error}\n`);
      text += got.node.content;
    }
  }
  try {
    const result = runAwk(script, text, { FS, vars });
    if (result.error) return err(`awk: ${result.error}\n`);
    return ok(result.text);
  } catch (e) {
    return err(`awk: ${e.message}\n`);
  }
}

function cmdLet(session, argv) {
  const expr = argv.slice(1).join('');
  const inc = expr.match(/^([A-Za-z_][A-Za-z0-9_]*)(\+\+|--)$/);
  if (inc) {
    const cur = Number(lookupVar(session, inc[1])) || 0;
    session.vars[inc[1]] = String(inc[2] === '++' ? cur + 1 : cur - 1);
    return ok('');
  }
  const eq = expr.indexOf('=');
  if (eq > 0) {
    const name = expr.slice(0, eq).trim();
    try {
      session.vars[name] = String(evalArith(session, expr.slice(eq + 1)));
    } catch (e) {
      return err(String(e.message || e));
    }
    return ok('');
  }
  return err('let: bad expression\n');
}

function testExpr(session, args) {
  const a = args[0] === '[' ? args.slice(1, args[args.length - 1] === ']' ? -1 : undefined) : args.slice(1);
  const ev = (s) => s;
  function evalTest(list) {
    if (!list.length) return false;
    if (list[0] === '!') return !evalTest(list.slice(1));
    const orAt = list.indexOf('-o');
    if (orAt > 0) return evalTest(list.slice(0, orAt)) || evalTest(list.slice(orAt + 1));
    const andAt = list.indexOf('-a');
    if (andAt > 0) return evalTest(list.slice(0, andAt)) && evalTest(list.slice(andAt + 1));
    if (list[0] === '-f' || list[0] === '-d' || list[0] === '-e' || list[0] === '-x' || list[0] === '-s' || list[0] === '-L') {
      const abs = resolvePath(session.cwd, list[1] || '', session.user.home);
      const got = list[0] === '-L' ? lstat(session, abs) : lookup(session, abs);
      if (got.error || !got.node) return false;
      if (list[0] === '-f') return got.node.type === 'file';
      if (list[0] === '-d') return got.node.type === 'dir';
      if (list[0] === '-L') return got.node.type === 'link';
      if (list[0] === '-x') return can(session, got.node, 'x');
      if (list[0] === '-s') return got.node.type === 'file' && got.node.content.length > 0;
      return true;
    }
    if (list[0] === '-z') return !list[1];
    if (list[0] === '-n') return !!list[1];
    if (list.length === 3 && ['=', '!=', '-eq', '-ne', '-lt', '-le', '-gt', '-ge'].includes(list[1])) {
      const [l, op, r] = list;
      if (op === '=') return l === r;
      if (op === '!=') return l !== r;
      const ln = Number(l); const rn = Number(r);
      if (op === '-eq') return ln === rn;
      if (op === '-ne') return ln !== rn;
      if (op === '-lt') return ln < rn;
      if (op === '-le') return ln <= rn;
      if (op === '-gt') return ln > rn;
      if (op === '-ge') return ln >= rn;
    }
    return !!list[0];
  }
  return evalTest(a.map(ev));
}

function cmdTest(session, argv) {
  if (argv[0] === '[' && argv[argv.length - 1] !== ']') return err('bash: [: missing ]\n', 2);
  const okTest = testExpr(session, argv);
  return { stdout: '', stderr: '', code: okTest ? 0 : 1 };
}

function cmdRead(session, argv, stdin) {
  const name = argv[1] || 'REPLY';
  const src = stdin == null ? session._stdin : stdin;
  if (src == null) { session.vars[name] = ''; return { stdout: '', stderr: '', code: 1 }; }
  const nl = src.indexOf('\n');
  session.vars[name] = nl < 0 ? src : src.slice(0, nl);
  return ok('');
}

function cmdSource(session, argv) {
  if (!argv[1]) return err(`${argv[0]}: missing file\n`);
  const got = readExistingFile(session, argv[1]);
  if (got.error) return err(`${argv[0]}: ${argv[1]}: ${got.error}\n`);
  return runScript(session, got.node.content);
}

function cmdBash(session, argv, stdin) {
  if (argv[1] === '-c') return runInSubshell(session, argv.slice(2).join(' '), stdin);
  if (!argv[1]) return err(`${argv[0]}: missing operand\n`);
  const got = readExistingFile(session, argv[1]);
  if (got.error) return err(`${argv[0]}: ${argv[1]}: ${got.error}\n`);
  return runInSubshell(session, got.node.content, stdin);
}

function cmdXargs(session, argv, stdin) {
  const { flags, values, positionals } = splitArgs(argv, new Set(['n', 'I']));
  if (!positionals.length) return err('xargs: missing command\n');
  const text = stdin || '';
  const words = text.trim() ? text.trim().split(/\s+/) : [];
  const n = values.n ? Number(values.n) : words.length || 1;
  let stdout = '';
  let stderr = '';
  let code = 0;
  if (!words.length) return ok('');
  for (let i = 0; i < words.length; i += n) {
    const slice = words.slice(i, i + n);
    let args = positionals.slice();
    if (values.I) args = args.map((a) => (a === values.I ? slice.join(' ') : a));
    else args = args.concat(slice);
    const res = execArgv(session, args, null);
    stdout += res.stdout || '';
    stderr += res.stderr || '';
    code = res.code || 0;
  }
  flags.has('n');
  return { stdout, stderr, code };
}

function cmdDiff(session, argv) {
  if (argv.length < 3) return err('diff: missing operand\n');
  const a = readExistingFile(session, argv[1]);
  const b = readExistingFile(session, argv[2]);
  if (a.error) return err(`diff: ${argv[1]}: ${a.error}\n`);
  if (b.error) return err(`diff: ${argv[2]}: ${b.error}\n`);
  const al = splitLinesKeep(a.node.content);
  const bl = splitLinesKeep(b.node.content);
  const out = [];
  const max = Math.max(al.length, bl.length);
  for (let i = 0; i < max; i++) {
    if (al[i] !== bl[i]) {
      if (i < al.length) out.push(`< ${al[i] ?? ''}`);
      if (i < bl.length) out.push(`> ${bl[i] ?? ''}`);
    }
  }
  return { stdout: out.length ? out.join('\n') + '\n' : '', stderr: '', code: out.length ? 1 : 0 };
}

function cmdBase64(session, argv, stdin) {
  const { flags, positionals } = splitArgs(argv);
  let text = '';
  if (positionals.length) {
    const got = readExistingFile(session, positionals[0]);
    if (got.error) return err(`base64: ${positionals[0]}: ${got.error}\n`);
    text = got.node.content;
  } else if (stdin != null) text = stdin;
  else return err('base64: missing file\n');
  const out = flags.has('d') ? b64decode(text) : b64encode(text.replace(/\n$/, ''));
  return ok(out.endsWith('\n') ? out : out + '\n');
}

function sumLines(session, argv, fn, label) {
  const check = argv.includes('-c');
  const files = argv.slice(1).filter((a) => a !== '-c');
  if (!files.length) return err(`${label}: missing file\n`);
  if (check) {
    const got = readExistingFile(session, files[0]);
    if (got.error) return err(`${label}: ${files[0]}: ${got.error}\n`);
    const lines = [];
    for (const line of splitLinesKeep(got.node.content)) {
      const m = line.match(/^([0-9a-fA-F]+)\s+(\S+)/);
      if (!m) continue;
      const file = readExistingFile(session, m[2]);
      if (file.error) { lines.push(`${m[2]}: FAILED open or read`); continue; }
      const dig = fn(file.node.content);
      lines.push(`${m[2]}: ${dig === m[1] ? 'OK' : 'FAILED'}`);
    }
    const bad = lines.some((l) => l.includes('FAILED'));
    return { stdout: lines.join('\n') + (lines.length ? '\n' : ''), stderr: '', code: bad ? 1 : 0 };
  }
  const out = [];
  for (const f of files) {
    const got = readExistingFile(session, f);
    if (got.error) return err(`${label}: ${f}: ${got.error}\n`);
    out.push(`${fn(got.node.content)}  ${f}`);
  }
  return ok(out.join('\n') + '\n');
}

function cmdStrings(session, argv) {
  if (!argv[1]) return err('strings: missing file\n');
  const got = readExistingFile(session, argv[1]);
  if (got.error) return err(`strings: ${argv[1]}: ${got.error}\n`);
  const found = got.node.content.match(/[\t\n\r\x20-\x7e]{4,}/g) || [];
  return ok(found.length ? found.join('\n') + '\n' : '');
}

function expandSet(set) {
  let out = '';
  for (let i = 0; i < set.length; i++) {
    if (set[i + 1] === '-' && set[i + 2]) {
      const a = set.charCodeAt(i);
      const b = set.charCodeAt(i + 2);
      for (let c = Math.min(a, b); c <= Math.max(a, b); c++) out += String.fromCharCode(c);
      i += 2;
    } else out += set[i];
  }
  return out;
}

function cmdTr(session, argv, stdin) {
  if (stdin == null) return err('tr: missing operand\n');
  if (argv[1] === '-d') {
    const drop = new Set(expandSet(argv[2] || ''));
    return ok([...stdin].filter((ch) => !drop.has(ch)).join(''));
  }
  if (argv[1] === '-s') {
    const squish = new Set(expandSet(argv[2] || ''));
    let out = '';
    let prev = '';
    for (const ch of stdin) {
      if (squish.has(ch) && ch === prev) continue;
      out += ch;
      prev = ch;
    }
    return ok(out);
  }
  if (!argv[2]) return err('tr: missing operand\n');
  const from = expandSet(argv[1]);
  const to = expandSet(argv[2]);
  const map = new Map();
  for (let i = 0; i < from.length; i++) map.set(from[i], to[Math.min(i, to.length - 1)] || '');
  return ok([...stdin].map((ch) => map.get(ch) || ch).join(''));
}

function cmdStat(session, argv) {
  if (!argv[1]) return err('stat: missing operand\n');
  const abs = resolvePath(session.cwd, argv[1], session.user.home);
  const got = lstat(session, abs);
  if (got.error || !got.node) return err(`stat: cannot stat '${argv[1]}': No such file or directory\n`);
  const n = got.node;
  const kind = n.type === 'dir' ? 'directory' : n.type === 'link' ? 'symbolic link' : 'regular file';
  const size = n.type === 'dir' ? 4096 : n.type === 'link' ? String(n.target || '').length : String(n.content || '').length;
  let text = `File: ${argv[1]}\nType: ${kind}\nSize: ${size}\nMode: ${modeString(n.mode, n.type)} (${(n.mode & 0o7777).toString(8)})\nUid: (${n.uid}/${userName(session, n.uid)})\nGid: (${n.gid}/${groupName(session, n.gid)})\n`;
  if (n.type === 'link') text += `Target: ${n.target}\n`;
  return ok(text);
}

function cmdLn(session, argv) {
  const sym = argv[1] === '-s' || argv[1] === '-sf';
  if (!sym) return err('ln: this lab supports symbolic links: ln -s TARGET LINK\n');
  const target = argv[2];
  const link = argv[3];
  if (!target || !link) return err('ln: missing operand\n');
  const abs = resolvePath(session.cwd, link, session.user.home);
  const parent = lookup(session, parentAbs(abs));
  if (parent.error || !parent.node || parent.node.type !== 'dir') return err(`ln: cannot create '${link}': No such file or directory\n`);
  if (!can(session, parent.node, 'w')) return err(`ln: cannot create '${link}': Permission denied\n`);
  parent.node.children[baseName(abs)] = { type: 'link', target, mode: 0o777, uid: session.user.uid, gid: session.user.gid, mtime: Date.now() };
  return ok('');
}

function cmdWhich(session, argv) {
  if (!argv[1]) return err('which: missing command\n');
  if (!BUILTINS[argv[1]] && !(session.functions && session.functions[argv[1]])) return { stdout: '', stderr: '', code: 1 };
  return ok(`/usr/bin/${argv[1]}\n`);
}

function socketTable() {
  return 'Netid State  Local Address:Port  Process\ntcp   LISTEN 0.0.0.0:22            sshd\ntcp   LISTEN 127.0.0.1:8080        python\ntcp   ESTAB  10.0.0.8:51234        ssh\n';
}

function cmdCrontab(session, argv) {
  if (argv[1] !== '-l') return err('crontab: this lab supports crontab -l\n');
  const path = `/var/spool/cron/crontabs/${session.user.name}`;
  const got = lookup(session, path);
  if (got.error || !got.node) return { stdout: '', stderr: `no crontab for ${session.user.name}\n`, code: 1 };
  return ok(got.node.content.endsWith('\n') ? got.node.content : got.node.content + '\n');
}

function cmdLast() {
  return ok('analyst  pts/0  10.0.0.8  Nov 30 09:12  still logged in\nroot     tty1   10.0.0.1  Nov 29 18:02 - 18:40 (00:38)\n');
}
function cmdWho(session) {
  return ok(`${session.user.name} pts/0  Nov 30 09:12 (10.0.0.8)\n`);
}
function cmdDf() {
  return ok('Filesystem     1K-blocks   Used Available Use% Mounted on\nlabfs             2097152 153600   1943552   8% /\n');
}
function cmdDu(session, argv) {
  const { flags, positionals } = splitArgs(argv);
  const start = positionals[0] || '.';
  const abs = resolvePath(session.cwd, start, session.user.home);
  const got = lookup(session, abs);
  if (got.error || !got.node) return err(`du: cannot access '${start}': No such file or directory\n`);
  const walk = (node) => {
    if (!node) return 0;
    if (node.type === 'file') return String(node.content || '').length;
    if (node.type !== 'dir') return 0;
    return Object.values(node.children).reduce((n, child) => n + walk(child), 0);
  };
  const bytes = walk(got.node);
  return ok(`${bytes}\t${start}\n`.replace(flags.has('s') ? /^/ : /^/, ''));
}
function cmdTar(session, argv) {
  const op = argv[1] || '';
  if (!/^[ctx]/.test(op) && !op.includes('c') && !op.includes('t') && !op.includes('x')) return err('tar: use cf, tf, or xf\n');
  const create = op.includes('c');
  const list = op.includes('t');
  const extract = op.includes('x');
  const archive = argv[2];
  if (!archive) return err('tar: missing archive\n');
  if (create) {
    const files = argv.slice(3);
    let body = '# academy-tar\n';
    for (const f of files) {
      const got = readExistingFile(session, f);
      if (got.error) return err(`tar: ${f}: ${got.error}\n`);
      body += `F ${got.abs} ${got.node.mode} ${got.node.uid} ${got.node.gid}\n`;
      body += got.node.content.replace(/\n/g, '\n');
      if (!body.endsWith('\n')) body += '\n';
      body += '.\n';
    }
    const opened = openWrite(session, archive, false);
    if (opened.error) return err(opened.error);
    writeSink(session, opened, body);
    return ok('');
  }
  const got = readExistingFile(session, archive);
  if (got.error) return err(`tar: ${archive}: ${got.error}\n`);
  const lines = got.node.content.split('\n');
  const names = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('F ')) continue;
    const parts = lines[i].split(' ');
    const path = parts[1];
    names.push(path);
    const content = [];
    i++;
    while (i < lines.length && lines[i] !== '.') { content.push(lines[i]); i++; }
    if (extract) {
      const opened = openWrite(session, path, false);
      if (!opened.error) writeSink(session, opened, content.join('\n') + (content.length ? '\n' : ''));
    }
  }
  return ok(list ? names.join('\n') + (names.length ? '\n' : '') : '');
}
function cmdChgrp(session, argv) {
  if (argv.length < 3) return err('chgrp: missing operand\n');
  const gidEntry = Object.entries(session.groups).find(([, name]) => name === argv[1]);
  if (!gidEntry) return err(`chgrp: invalid group: '${argv[1]}'\n`);
  const gid = Number(gidEntry[0]);
  const errs = [];
  for (const p of argv.slice(2)) {
    const abs = resolvePath(session.cwd, p, session.user.home);
    const got = lookup(session, abs);
    if (got.error || !got.node) { errs.push(`chgrp: cannot access '${p}': No such file or directory`); continue; }
    if (session.user.uid !== 0) { errs.push(`chgrp: changing group of '${p}': Operation not permitted`); continue; }
    got.node.gid = gid;
  }
  return { stdout: '', stderr: errs.join('\n') + (errs.length ? '\n' : ''), code: errs.length ? 1 : 0 };
}
function cmdUmask(session, argv) {
  if (!argv[1]) return ok('0' + (session.umask ?? 0o022).toString(8) + '\n');
  const mode = parseInt(argv[1], 8);
  if (!Number.isFinite(mode)) return err(`umask: invalid mode '${argv[1]}'\n`);
  session.umask = mode;
  return ok('');
}
function cmdUseradd(session, argv) {
  if (session.user.uid !== 0) return err('useradd: Permission denied\n');
  const makeHome = argv.includes('-m');
  const name = argv.filter((a) => !a.startsWith('-')).slice(1)[0];
  if (!name) return err('useradd: missing name\n');
  if (Object.values(session.users).some((u) => u.name === name)) return err(`useradd: user '${name}' already exists\n`);
  const uid = 2000 + Object.keys(session.users).length;
  session.users[name] = { name, uid, gid: uid, groups: [uid], home: `/home/${name}` };
  session.groups[uid] = name;
  const passwd = lookup(session, '/etc/passwd');
  if (passwd.node && passwd.node.type === 'file') passwd.node.content += `${name}:x:${uid}:${uid}::/home/${name}:/bin/bash\n`;
  if (makeHome) {
    const home = `/home/${name}`;
    const parent = lookup(session, '/home');
    if (parent.node) parent.node.children[name] = { type: 'dir', mode: 0o755, uid, gid: uid, mtime: Date.now(), children: {} };
    session.vars.HOME = session.vars.HOME;
    home.length;
  }
  return ok('');
}
function cmdPasswd(session, argv) {
  if (session.user.uid !== 0 && argv[1] && argv[1] !== session.user.name) return err('passwd: Permission denied\n');
  const name = argv[1] || session.user.name;
  if (!session.shadow) session.shadow = {};
  session.shadow[name] = 'changed';
  return ok(`passwd: password for ${name} updated (simulated, no prompt)\n`);
}
function cmdJournal(session, argv) {
  const { values, positionals } = splitArgs(argv, new Set(['u', 'n']));
  positionals.length;
  const got = lookup(session, '/var/log/journal/system.log');
  const text = got.node && got.node.type === 'file' ? got.node.content : 'Nov 30 12:00:00 academy sshd[210]: Server listening on 0.0.0.0 port 22.\nNov 30 12:01:00 academy cron[80]: (root) CMD (run-parts)\n';
  let lines = splitLinesKeep(text);
  if (values.u) lines = lines.filter((line) => line.includes(values.u));
  if (values.n) lines = lines.slice(-Number(values.n));
  return ok(lines.join('\n') + (lines.length ? '\n' : ''));
}

const BUILTINS = {
  pwd: cmdPwd,
  ls: cmdLs,
  cd: cmdCd,
  cat: (s, a, i) => cmdCatLike(s, a, i, 'cat'),
  less: cmdLess,
  head: (s, a, i) => headTail(s, a, i, false),
  tail: (s, a, i) => headTail(s, a, i, true),
  touch: cmdTouch,
  mkdir: cmdMkdir,
  rm: cmdRm,
  cp: cmdCp,
  mv: cmdMv,
  echo: cmdEcho,
  grep: cmdGrep,
  find: cmdFind,
  chmod: cmdChmod,
  chown: cmdChown,
  whoami: cmdWhoami,
  id: cmdId,
  sudo: cmdSudo,
  ps: cmdPs,
  kill: cmdKill,
  history: cmdHistory,
  clear: cmdClear,
  man: cmdMan,
  help: cmdHelp,
  file: cmdFile,
  wc: cmdWc,
  sort: cmdSort,
  uniq: cmdUniq,
  cut: cmdCut,
  nano: (s, a) => cmdNano(s, a, ''),
  vi: (s, a) => cmdNano(s, a, ''),
  vim: (s, a) => cmdNano(s, a, ''),
  sed: cmdSed,
  awk: cmdAwk,
  tee: cmdTee,
  export: cmdExport,
  env: cmdEnv,
  let: cmdLet,
  test: cmdTest,
  '[': cmdTest,
  source: cmdSource,
  '.': cmdSource,
  bash: cmdBash,
  sh: cmdBash,
  read: cmdRead,
  xargs: cmdXargs,
  diff: cmdDiff,
  base64: cmdBase64,
  md5sum: (s, a) => sumLines(s, a, md5, 'md5sum'),
  sha256sum: (s, a) => sumLines(s, a, sha256, 'sha256sum'),
  strings: cmdStrings,
  tr: cmdTr,
  stat: cmdStat,
  ln: cmdLn,
  which: cmdWhich,
  netstat: () => ok(socketTable()),
  ss: () => ok(socketTable()),
  crontab: cmdCrontab,
  last: () => cmdLast(),
  who: cmdWho,
  df: () => cmdDf(),
  du: cmdDu,
  tar: cmdTar,
  chgrp: cmdChgrp,
  umask: cmdUmask,
  useradd: cmdUseradd,
  passwd: cmdPasswd,
  journalctl: cmdJournal,
};

export function complete(session, line) {
  const endsSpace = /\s$/.test(line);
  const prefix = endsSpace ? '' : (line.match(/(\S*)$/) || ['', ''])[1];
  const before = endsSpace ? line : line.slice(0, line.length - prefix.length);
  const isCommand = before.trim() === '';
  let matches = [];
  if (isCommand) {
    matches = COMMAND_NAMES.filter((c) => c.startsWith(prefix)).sort();
  } else {
    matches = completePath(session, prefix);
  }
  if (!matches.length) return { line, matches: [] };
  if (matches.length === 1) {
    const suffix = matches[0].endsWith('/') ? '' : ' ';
    return { line: before + matches[0] + suffix, matches };
  }
  let common = matches[0];
  for (const m of matches) {
    let i = 0;
    while (i < common.length && m[i] === common[i]) i++;
    common = common.slice(0, i);
  }
  return { line: before + common, matches };
}

function completePath(session, token) {
  const expanded = expandTilde(session, token);
  const slash = expanded.lastIndexOf('/');
  const dirTok = slash === -1 ? '.' : expanded.slice(0, slash) || '/';
  const base = slash === -1 ? expanded : expanded.slice(slash + 1);
  const dirAbs = resolvePath(session.cwd, dirTok, session.user.home);
  const got = lookup(session, dirAbs);
  if (got.error || !got.node || got.node.type !== 'dir') return [];
  if (!can(session, got.node, 'r')) return [];
  return Object.keys(got.node.children)
    .filter((name) => name.startsWith(base) && (base.startsWith('.') || !name.startsWith('.')))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const child = got.node.children[name];
      const path = (slash === -1 ? '' : expanded.slice(0, slash + 1)) + name;
      let display = path;
      if (token.startsWith('~')) {
        const home = session.user.home;
        const abs = resolvePath(session.cwd, expanded.slice(0, slash + 1) + name, home);
        if (abs === home) display = '~';
        else if (abs.startsWith(home + '/')) display = '~' + abs.slice(home.length);
      }
      return child.type === 'dir' ? display + '/' : display;
    });
}
