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
  'suid-hunt': [
    'find /usr -type f -perm -4000',
    'sudo rm /usr/local/bin/.updater',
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
