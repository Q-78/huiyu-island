#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
function huiyu_ready() {
 /usr/bin/curl --max-time 2 -fsS --noproxy '*' http://127.0.0.1:41726/api/status 2>/dev/null | /usr/bin/grep -q 'huiyu-local-v1'
}
if ! huiyu_ready; then
 if ! node -e 'require("node:sqlite")' 2>/dev/null; then
  echo '本机缺少支持 SQLite 的 Node.js。已改用独立版。'
  /usr/bin/open "洄屿.html"
  exit 0
 fi
 mkdir -p data
 # 只注册到当前登录会话。退出账号后任务消失，不写登录项。
 if ! /bin/launchctl submit -l local.huiyu.island.41726 -o "$PWD/data/session.log" -e "$PWD/data/session-errors.log" -- "$(command -v node)" "$PWD/server.cjs"; then
  echo '无法加入当前会话，改用普通后台进程。'
  /usr/bin/nohup node server.cjs </dev/null >>data/service.log 2>&1 &!
 fi
 for i in {1..60}; do
   huiyu_ready && break
   sleep 0.25
 done
fi
if huiyu_ready; then
 if [[ "${1:-}" != "--no-open" ]]; then
  /usr/bin/open "http://127.0.0.1:41726/"
 fi
 echo '洄屿正在本机运行。可以关掉此窗口。'
else
 echo '本机服务未就绪，请查看 data 内的日志。已改用独立版。'
 /usr/bin/open "洄屿.html"
fi
