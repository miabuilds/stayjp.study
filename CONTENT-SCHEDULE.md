# 固定內容更新流程

2026-10-16 定案（Mia）。對用戶公開的承諾寫在 changelog.html「固定更新時間表」，改節奏要同步改那裡、articles-ui.js 的 `.art-weekly` 文案、App 通知文案。

| 項目 | 節奏 | 上架方式 |
|---|---|---|
| 文章 | 每週一 08:00（台灣）2 篇：入門 N5/N4 一篇＋進階 N3/N2 一篇 | `articles.js` 的 `publish_at` |
| AI 跟讀句 | 每月 1 號 08:00 加 30 句（N5–N1 各 6），每月一個生活主題 | `speak.html` 的排程欄位（見檔內 S() 定義） |
| YouTube 跟讀 | 每月 15 號 08:00 加 4 支（2026-11-27 Mia 定案） | `yt-shadow.html` SAMPLES 的 `pub` 欄位（時間沒到不顯示，`?ytpreview=1` 可預覽） |
| 通知 | 每週一 09:30（裝置當地）App 本機通知 | stayjp-app `scheduleArticleNotice`，不用每月動 |
| 社群 | 每篇文章一則鉤子文（官方帳號 brand，配封面、連結放留言） | stayjp-autopost `scheduled_posts.json` |
| 更新紀錄 | 每週一一筆「本週新文章」、每月 1 號一筆「跟讀句」 | changelog.html `.tl-item[data-pub]`（時間到才顯示） |

## 外語（韓/越/印/泰/英）跟著翻新內容（2026-11-26 Mia 改回來）

11/24 曾定「新內容不翻外語」，11/26 改回：新文章（含難度改寫版）、跟讀句、新功能的介面字都要有外語。
每月批次產完中文後多跑一步（用本機訂閱，不花 API 額度）：

```
for l in ko vi id th; do
  L10N_BACKEND=cli node scripts/gen-l10n.mjs articles $l
  L10N_BACKEND=cli node scripts/gen-l10n.mjs ui $l
  node scripts/gen-l10n.mjs build $l
done
```

- 先看缺多少、不翻：前面加 `L10N_DRY=1`。
- 英文：文章的 `title_en` / `trans_en` 等欄位在產文章時就要一起產；`ui en` 的待翻清單目前混了雜項，先不要整批跑。
- 單字表有增刪或換位置時要重產外語單字包（按位置疊層，不重產外語用戶會看到錯位的意思）。
- 各語言實際人數看 GA 事件 `uilang_<語言>`（i18n.js `gaLang`）。

## 每月批次（每月 25 日前後，Mac 會跳提醒）

產「下個月」所有週一的文章＋下個月 1 號的跟讀句，**先給 Mia 看過說 OK，再 merge push**（排程到時間自動上架，不用再部署）。

1. **文章**：照 memory `stayjp-article-publish.md` 管線（gen-articles.mjs → kuromoji 核讀音 → merge-articles.mjs → overrides.json → tts collect/generate → **`npm run tts:google && npm run tts:google:upload`（Premium 自然語音 Leda/Charon，缺檔會退回標準聲但 Premium 用戶會聽到換聲音）** → tokenize-articles → gen-article-timings → Openverse CC0 封面＋CREDITS.md → `node scripts/validate-articles.mjs`）。先列出既有標題避免撞題；主題挑當月季節/在日生活。API key 用 `.env` 的 `PROJECT_ANTHROPIC_KEY`（新創組織 4de38567…，跑前驗組織）。
2. **跟讀句**：30 句寫進 speak.html（帶上架日期），kuromoji 整句核 kana → tts collect/generate → `npm run tts:google && npm run tts:google:upload` → `node scripts/tts/gen-speak-ruby.mjs`（`ALIGN_LOG=1` 逐句看對位結果）。
2b. **YouTube 跟讀 4 支**（下個月 15 號上架）：從下面候選佇列挑 4 支 → `node scripts/yt-seed.mjs probe <id>` 確認 `manual:true`、`embeddable:true` → `node scripts/yt-seed-own.mjs <id>`（**一支一支跑、中間隔 90 秒**，連發會 429）→ 全部種完再跑 `node scripts/yt-ruby.mjs <id...>`（補逐詞注音，seed 會洗掉，要最後跑）→ SAMPLES 加條目帶 `pub:'YYYY-MM-15T08:00:00+08:00'`，頻道沒中文軌的 tag 寫「日英字幕」。**多語系**：新影片標題 `t`（和新的 `tag` 字樣）要手動加進 `scripts/out/l10n/ui-extra.json`（一行一個），gen-l10n 才抓得到——SAMPLES 在 `<script>` 裡，靜態掃描掃不到，不登記外語用戶會看到中文標題。之後跟第 6 步一起翻。**英文**不要整批跑 `ui en`：把新標題的英譯直接寫進 `scripts/out/l10n/en/ui.json`，再跑 `node scripts/gen-l10n.mjs build en`（會併進 ui-map.js）。字幕是寫進 Firestore 快取，種了就生效，不用等 merge。⚠️ worktree 沒裝 functions/node_modules，種字幕腳本到主 checkout 跑（只寫 Firestore，不動檔案）。
   - **候選佇列**（用掉就刪）：Aki 先生剩 8 支 `Awbqrh7Qygo AF9BvWygLTI ubMTZjpVBPg Nnjo3TIsJBU XtyYeTm1diw zvPzsu9rCbc CIbLWyayXI8 gVdBH4zWMXI`（撐到 2027-02；gVdBH4zWMXI 頻道沒中文軌，字幕已種，放最後、tag 寫日英字幕）。之後要找新頻道：官方頻道＋可嵌入＋人工日文字幕，自動字幕（asr）一律不收。
3. **更新紀錄**：在 changelog.html `<!-- SCHEDULED-ENTRIES -->` 下面加條目，`data-pub="YYYY-MM-DDT08:00:00+08:00"`；內容規模數字（文章數、跟讀句數）順手更新。
4. **社群**：每篇文章一則寫進 stayjp-autopost `scheduled_posts.json`（account `brand`、`at`=epoch 秒、`images`=`https://stayjp.study/images/articles/<id>.jpg`、`reply`=`https://stayjp.study/app.html?open=article:<id>&utm_source=threads&utm_medium=social&utm_campaign=weekly_article`）。文案要用內容當鉤子（文化落差／反直覺），**不要寫成「本週更新公告」**（10/9 成效：公告類最冷）；短、像 Mia 隨手打、不寫她本人日文程度/簽證/住日本。時間建議週一 12:30 一篇、週一 20:30 一篇。
5. **驗證**：localhost `?artpreview=1` 截圖看文章＋跟讀頁；validate-articles 全過；音檔、ruby、tokens/timings 覆蓋。
6. **外語**：照上面「外語跟著翻新內容」那段跑四語翻譯＋build。
7. **給 Mia 審**：列表（日期、等級、日文標題、中文、一句摘要、社群文案），她 OK 後 merge → push main → curl 確認線上檔案已更新。

## 檢查點

- 下次文章日顯示：changelog.html `#nextDrop`、文章清單 `.art-weekly` 都是自動算「下一個週一」，不用手改。
- 如果某週沒內容（批次沒做），頁面仍會寫「下次 X/X」→ 會對用戶失信。批次延誤就先在 25 日提醒時處理。
