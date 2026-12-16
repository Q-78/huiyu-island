#!/bin/zsh
cd "${0:A:h}" || exit 1
if [[ -f data/isle.pid ]]; then
 pid=$(cat data/isle.pid)
 if [[ "$pid" == <-> ]] && [[ "$pid" -gt 1 ]] && /usr/bin/curl --max-time 3 -fsS --noproxy '*' http://127.0.0.1:41726/api/status | /usr/bin/grep -q "\"name\":\"huiyu-local-v1\",\"pid\":$pid," && /bin/ps -p "$pid" -o command= | /usr/bin/grep -Eq 'node .*server\.cjs'; then
  if /bin/launchctl list local.huiyu.island.41726 2>/dev/null | /usr/bin/grep -Eq "\"PID\" = $pid;"; then
   /bin/launchctl remove local.huiyu.island.41726
  else
   /bin/kill -TERM "$pid"
  fi
  echo '洄屿服务正在停止。存档保留，重启时将自动补算。'
  exit
 fi
fi
echo '未找到这一份洄屿正在运行的服务。'
