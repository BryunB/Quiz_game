@echo off
REM ES Modules + fetch 는 file:// 에서 CORS 로 차단되므로 로컬 서버로 실행한다.
cd /d "%~dp0"

where py >nul 2>nul && (
  start "" http://localhost:8000/
  py -m http.server 8000
  goto :eof
)

where python >nul 2>nul && (
  start "" http://localhost:8000/
  python -m http.server 8000
  goto :eof
)

where npx >nul 2>nul && (
  start "" http://localhost:8000/
  npx --yes http-server -p 8000
  goto :eof
)

echo Python 또는 Node(npx) 가 필요합니다.
pause
