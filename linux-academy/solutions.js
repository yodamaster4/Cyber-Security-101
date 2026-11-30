// Intended command lists for the headless completion test.
// Not referenced by the academy page.

export const SOLUTIONS = {
  orientation: [
    'whoami',
    'pwd',
    'man ls',
    'ls',
    'cd cases',
    'cat briefing.txt',
  ],
  'hidden-files': [
    'ls -a',
    'file .secret',
    'cat .secret',
  ],
  pipes: [
    'cut -d, -f1 roster.csv | sort | uniq',
    'wc -l roster.csv',
  ],
  'read-log': [
    'head -n 5 /var/log/syslog',
    'tail -n 5 /var/log/syslog',
    'wc -l /var/log/syslog',
    'less /var/log/syslog',
  ],
  'brute-force': [
    'grep "Failed password" /var/log/auth.log',
    'echo 203.0.113.66 > /home/analyst/attacker.txt',
  ],
  'shell-vars': [
    'IP=203.0.113.80',
    'export IP',
    'echo $IP',
    'echo ${HOME}',
    'echo $USER',
    'n=$(grep "$IP" /var/log/auth.log | wc -l)',
    'echo "$n $IP" > /home/analyst/summary.txt',
    'env',
  ],
  'awk-talkers': [
    "awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -nr",
    "awk '$4 >= 400 {print $1, $3, $4}' /var/log/nginx/access.log > /home/analyst/errors.txt",
    'echo 198.51.100.10 > /home/analyst/top.txt',
  ],
  'ip-census': [
    "awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' /var/log/nginx/access.log > /home/analyst/census.txt",
    'echo 203.0.113.10 > /home/analyst/top-ip.txt',
  ],
  'triage-script': [
    "echo 'for f in /var/log/auth.log; do if grep -q Failed \"$f\"; then echo \"$f\" > /home/analyst/alert.txt; fi; done' > triage.sh",
    'chmod +x triage.sh',
    './triage.sh',
  ],
  'planted-cron': [
    'ls /etc/cron.d',
    'cat /etc/cron.d/sysupdate',
    'cat /tmp/.cache/update.sh',
    'sudo rm /etc/cron.d/sysupdate',
    'sudo rm /tmp/.cache/update.sh',
  ],
  'private-key': [
    'ls -a',
    'ls -l .ssh',
    'chmod 600 .ssh/id_rsa',
  ],
  permissions: [
    'ls -l www',
    'chmod 644 www/index.html',
    'chmod 755 www/app.sh',
    'chmod 755 dropbox',
  ],
  'find-bulk': [
    'find /var/tmp -user www-data -size +10k',
    'find /var/tmp -type f -mtime -1',
    'find /home/analyst/loose -type f -perm -002 -exec chmod o-w {} \\;',
  ],
  'sed-redact': [
    "sed -n '/PASSWORD/p' app.conf",
    "sed -i 's/DB_PASSWORD=.*/DB_PASSWORD=REDACTED/g' app.conf",
    "sed -i 's/API_TOKEN=.*/API_TOKEN=REDACTED/g' app.conf",
    "sed -i '5,7d' app.conf",
  ],
  'encoded-drop': [
    'base64 -d payload.b64 > payload.txt',
    'sha256sum -c SHA256SUMS',
  ],
  'suid-hunt': [
    'find /usr -type f -perm -4000',
    'sudo rm /usr/local/bin/.updater',
  ],
  'false-link': [
    'stat /usr/local/bin/backup',
    'find /usr/local -type l',
    'sudo rm /usr/local/bin/backup',
  ],
  'rogue-process': [
    'ps',
    'sudo kill 1337',
  ],
  'ioc-sweep': [
    'cat intel.txt',
    'grep -r -n 198.51.100.77 /var/log > /home/analyst/iocs.txt',
    'grep -r -i -n evilhost /var/log >> /home/analyst/iocs.txt',
  ],
  ownership: [
    'ls -l /srv/case',
    'sudo chown analyst:analyst /srv/case/report.txt /srv/case/notes.txt',
  ],
  'lock-sshd': [
    'cat /etc/ssh/sshd_config',
    'sudo nano /etc/ssh/sshd_config',
    { save: true, content: '# academy sshd\nPort 22\nPermitRootLogin no\nPasswordAuthentication yes\n' },
  ],
  'vi-gate': [
    'vi gate.conf',
    { vi: ':%s/yes/no/g\n:wq\n' },
  ],
  'compromised-home': [
    'ls -a',
    'cat .bashrc',
    'cat .ssh/authorized_keys',
    'rm .config/.hidden/payload.sh',
    "echo \"alias ll='ls -la'\" > .bashrc",
    'echo "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGoodKey analyst@laptop" > .ssh/authorized_keys',
  ],
  nightowl: [
    'grep "Failed password" /var/log/auth.log',
    'ps',
    'sudo kill 2468',
    'cat /etc/cron.d/nightowl',
    'sudo rm /etc/cron.d/nightowl',
    'sudo rm /tmp/.cache/miner',
    'sudo chmod 600 /home/deploy/.ssh/id_rsa',
    'find /usr -type f -perm -4000',
    'sudo rm /usr/local/bin/.updater',
    'sudo rm /home/deploy/.ssh/authorized_keys',
    'echo "203.0.113.90 contained" > /home/analyst/report.txt',
  ],
};
