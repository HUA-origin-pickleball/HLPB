# HLPB 建置與發布

所有新程式碼以繁體中文註解說明。網站為 GitHub Pages 靜態網站。

## 核准資料

`site-data.json` 是文章、活動、場地的唯一建置來源。修改前確認內文與封面已核准。
不要從 `script.js`、`script-20261029.js`、`script-20261030.js` 或遠端試算表回寫資料。
歷史版本保留供追溯，正式 HTML 僅載入 `site.js` 與必要頁面的 `site-catalog.js`。

## 建置

1. Python 3.9 以上安裝 `python3 -m pip install -r tools/requirements.txt`。
2. 從 repository 根目錄執行 `node tools/generate-content.mjs`。
3. 僅更新共用版型與列表時可執行 `python3 tools/build-site.py`，不會重寫文章內文。
4. Python 路徑不同時設定 `HLPB_PYTHON`。完整建置最後自動執行共用版型建置器。
5. 執行 `python3 tools/check-site.py` 檢查靜態網址、來源與結構。

`site-catalog.js`、`search-index.json`、`sitemap.xml` 皆為產物。卡片不包含全文，全文搜尋按需載入。
分類與分頁維持原有網址。場地詳細頁保留原資料確認日期，版型更新日期不能當成查證日期。
sitemap 只有內容改變的頁面更新 lastmod。每次修改 HTML 與共用資源後，請執行建置與檢查。

## 人工與瀏覽器驗證

以 375、768、1024、1440px 檢查溢出、字級、44px 點擊範圍、固定底列與內容安全距離。
驗證搜尋、分類、分頁、場地條件組合、清除條件、返回列表、收藏、分享、規則測驗、影片及鍵盤操作。
確認分享圖片 URL 為 HTTPS、回應為圖片，圖片保留原 Logo 與球拍比例。
提交 main 後等待原 GitHub Pages workflow 成功，再檢查正式站。不得將本機測試宣稱為上線。

正式 CSS/JS 由內容指紋生成到 assets/ui，HTML 使用實際版本檔名。請保留來源 site.css、site.js，不要手改指紋檔。
