#!/bin/bash
cd "$(dirname "$0")"
WEB_PORT=5173

echo "=========================================================="
echo "  KanjiSensei — 2.185 Hán tự N5 -> N1 & Quản lý tài khoản"
echo "  Web App + API DB: http://127.0.0.1:$WEB_PORT"
echo "  Tài khoản Quản trị mặc định: admin / Admin@2026"
echo "=========================================================="

(sleep 1.4 && open "http://127.0.0.1:$WEB_PORT") &
npm run dev
