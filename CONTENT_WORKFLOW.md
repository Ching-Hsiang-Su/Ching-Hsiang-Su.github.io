# 作品更新流程

網站的作品資料集中在 `portfolio.json`。照片頁與影片頁會自動讀取這份檔案，因此新增作品時不需要編輯各分類的 HTML。

## 檔案分工

- `portfolio.json`：作品名稱、年份、類型、照片檔名、原始比例所需的寬高與 YouTube ID。
- `scripts/process_images.py`：使用 macOS 的 `sips` 與 `cwebp` 產生三種尺寸的 WebP，並輸出含大圖實際寬高的作品 JSON。
- `scripts/migrate_portfolio_photos.py`：從第 1 版資料轉換連號作品的工具，日常更新可直接編輯第 2 版資料。
- `blog.json`：網誌頁面顯示的 Medium 文章資料。
- `scripts/update_blog.py`：發布前讀取 Medium RSS 並更新 `blog.json`。
- `images/portfolio/<分類>/`：網站使用的大圖。
- `images/portfolio/<分類>/medium/`：高解析螢幕與較寬版面使用的中尺寸圖片。
- `images/portfolio/<分類>/thumbs/`：手機與作品列表優先使用的縮圖。

目前的照片分類代號為：

| 頁面 | 分類代號 |
| --- | --- |
| 藝文攝影 | `art` |
| 活動紀錄 | `event` |
| 美食棚拍 | `food` |
| 風景攝影 | `landscape` |

## 新增一組照片作品

1. 在 `incoming/` 內建立暫存資料夾，放入已選好的原始照片。
2. 先把檔名排成想顯示的順序，例如 `01.jpg`、`02.jpg`、`03.jpg`。腳本會按檔名中的數字自然排序。
3. 在專案根目錄執行圖片處理腳本。以下範例會把照片加入活動紀錄：

   ```bash
   python3 scripts/process_images.py incoming/新作品 event
   ```

4. 腳本會從現有檔名接續取號，完成後印出含 `photos` 的作品 JSON。調整 `id`、`year`、`type`、`title`，再把它加入 `portfolio.json` 對應分類的 `projects` 陣列。若要替既有作品補照片，只需將新的 `photos` 項目插入該作品想要的位置。
5. 啟動本機預覽：

   ```bash
   python3 -m http.server 8765
   ```

6. 開啟 `http://localhost:8765/`，檢查電腦版、手機版、深色模式、淺色模式，以及圖片放大功能。

圖片輸出預設值如下：

- 大圖最長邊 1600px，WebP 品質 85，供燈箱放大查看。
- 中尺寸寬度 1200px，WebP 品質 82，供高解析螢幕使用。
- 縮圖寬度 720px，WebP 品質 78，供手機與作品列表使用。
- 原始照片不會被修改。
- 如果預計輸出的檔名已存在，腳本會停止，避免意外覆寫。

可先預演而不產生檔案：

```bash
python3 scripts/process_images.py incoming/新作品 event --dry-run
```

確認需要覆寫既有圖片時才使用：

```bash
python3 scripts/process_images.py incoming/新作品 event --start 57 --overwrite
```

各照片分類在 `portfolio.json` 設定了 `imageDirectory`、`mediumDirectory` 與 `thumbnailDirectory`。每張照片的三種尺寸都使用同一個檔名，頁面依 720w 與 1200w 挑選預覽圖，燈箱使用大圖。若覆寫大圖，請同步更新該筆 `w` 與 `h`。

## `portfolio.json` 照片欄位

一組照片作品的基本格式：

```json
{
  "id": "project-slug",
  "year": "2026",
  "type": "活動紀錄",
  "title": "顯示在頁面上的作品名稱",
  "photos": [
    { "file": "event-57.webp", "w": 1600, "h": 1067, "alt": "講者在活動現場回答觀眾提問" },
    { "file": "event-58.webp", "w": 1067, "h": 1600 }
  ]
}
```

- `id`：不重複的英文代號，使用小寫字母、數字與連字號。
- `year`：拍攝年份；沒有年份時可省略。
- `type`：作品類型；沒有年份時也可改用 `meta` 填入完整分類文字。
- `title`：頁面與燈箱顯示的作品名稱。
- `galleryLabel`：選填，可為預設替代文字與照片連結提供較短的作品名稱。
- `photos`：依顯示順序列出的照片。`file` 是檔名，`w` 和 `h` 是大圖的實際像素寬高，`alt` 是選填的照片替代文字。省略 `alt` 時，頁面會用作品名稱與該張的順序產生替代文字。

移動 `projects` 項目可重排作品，移動 `photos` 項目可重排照片。兩種操作都沿用既有檔名。活動紀錄每組預設顯示前六張，可按「顯示全部」展開，其餘照片也可直接從燈箱查看。

如需從第 1 版 JSON 備份重新產生第 2 版資料，可在專案根目錄執行下列指令。腳本會核對各尺寸的檔案並讀取大圖寬高，預設將結果印到標準輸出。

```bash
python3 scripts/migrate_portfolio_photos.py /path/to/portfolio-v1.json
```

## 新增影片作品

在 `portfolio.json` 的 `categories.video.videos` 陣列加入：

```json
{
  "youtubeId": "影片網址中的 ID",
  "title": "影片標題"
}
```

例如 `https://www.youtube.com/watch?v=AWyDeMMhLkU` 的 YouTube ID 是 `AWyDeMMhLkU`。影片會依陣列順序顯示 YouTube 縮圖，訪客按下播放後才載入播放器。

## 更新網誌文章

網誌頁面只讀取專案內的 `blog.json`，瀏覽者開啟網站時不需要等待 RSS 或第三方轉接服務。每次在 Medium 發布或修改文章後，在專案根目錄執行：

```bash
python3 scripts/update_blog.py
```

腳本會下載 Medium RSS、保留最新 6 篇文章，並更新標題、發布日期、首圖、摘要與連結。若下載或解析失敗，既有的 `blog.json` 會保留，不會被空資料覆蓋。

## 發布前檢查

```bash
python3 -m json.tool portfolio.json > /dev/null
python3 -m json.tool blog.json > /dev/null
node --check assets/js/main.js
node --check assets/js/theme.js
git status --short
```

接著確認：

- 每張圖片都能顯示並放大。
- 作品名稱、年份、分類與照片順序正確。
- 每個 `photos` 項目都能在三個尺寸找到同名檔案，`w` 與 `h` 符合大圖尺寸。
- 活動紀錄可用鍵盤展開，燈箱可用方向鍵跨作品切換，並顯示當前作品的標題和年份。
- 手機單欄保留照片比例。影片縮圖在播放前顯示，按下播放後能載入播放器。
- 沒有把 `incoming/` 的原始大檔提交到網站。
