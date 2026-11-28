#!/usr/bin/env python3
"""相容舊的搜尋建置指令，統一交由正式建置器輸出，避免舊工具覆蓋新索引。"""
from pathlib import Path
import runpy

# 讀取同目錄建置器，維持單一資料來源及場地詳細頁網址。
runpy.run_path(str(Path(__file__).with_name('build-site.py')), run_name='__main__')
