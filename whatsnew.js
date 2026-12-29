// whatsnew.js — 新功能上線提示(2026-12-15 Mia:「之後有新功能上線跳通知讓大家知道」)
// 2026-12-17 改版(Mia:「弄得像 StayTW 一樣,漂亮一點、有動畫,新功能也是」):原本是首頁上方一張條列文字的小卡,
// 改成整頁介紹(intro-sheet.js):從下面滑上來、每頁上半是會動的示意、左右滑換頁,最後一頁的大按鈕直接帶去那個功能。
// 老用戶打開首頁,有他沒看過的新功能公告就滑上來最新的那一則;按了按鈕或關掉之後就不再出現。
//
// ── 之後有新功能要公告:只改下面 LIST,在最上面加一筆,然後 bump app.html 裡 whatsnew.js 的 ?v= ──
//   id    不能重複(建議 年-月-功能),「看過沒」是用它記的;改了 id 等於重新公告一次
//   date  上線日。當天起顯示,預設顯示 30 天(要改用 days: 天數,或 until: 'YYYY-MM-DD' 指定最後一天)
//   icon  icons.js 裡的圖示名(不放 emoji)
//   go    按主要按鈕要做的事(開哪個畫面);go2 + cta2 是第二顆按鈕,可以不寫
//   demos 每一頁上半要播哪段示意(intro-sheet.js 的 IntroSheet.demo 裡的名字);沒寫就是一頁、放 icon 那顆大圖示
//   tx    七語文字:tag(可不寫)最上面的小標,不寫就是「新功能」;t 標題、d 一句說明、cta 主要按鈕、cta2 第二顆按鈕;pages:[[標題, 說明], …] 跟 demos 一頁對一頁(沒寫就用 t / d 當唯一一頁)。簡中不用寫(從繁中自動轉);哪個語言沒寫就顯示繁中
//   ok    (可不寫)回 false 就不對這個人公告(例:只有中文介面有的功能)
//         ctaOn + on():on() 回 true 時主要按鈕改顯示 ctaOn(例:已經設過考試日的人看到「看我的考試計畫」),可以不寫
//
// 規則(都在下面 pick()):
//   ・一次只顯示一則(最新的);同時有好幾則沒看過,舊的直接記成看過,不會一則一則排隊跳
//   ・全新用戶(今天才第一次來)不顯示,而且把現有公告都記成看過——對他來說每個功能都是新的
//   ・首頁上面蓋著別的東西(其他面板/新手引導/付費牆)時不出,回到首頁才滑上來
//   ・保險:同一則最多滑上來 3 次(怕有的瀏覽器記不住「看過」,變成每次都跳)
// 記錄只放 localStorage stayjp_whatsnew:{ seen:{id:日期}, imp:{id:出現過幾次}, first:第一次載到這支的日期 },不進雲端同步。
const WhatsNew = (() => {
  const KEY = 'stayjp_whatsnew';
  const DEFAULT_DAYS = 30, MAX_IMP = 3;

  // ====== 公告清單(新的放最上面)======
  const LIST = [
    {
      // 單字測驗「手寫」題型(2026-12-29 Mia:「StayJP 也加手寫測驗」,StayTW 用戶回饋 #69 同一個需求)
      id: '2026-12-handwrite', date: '2026-12-29', icon: 'edit',
      go: () => { try { Quiz.start(); const b = document.querySelector('#qType button[data-v="handwrite"]'); if (b) b.click(); } catch (e) {} },
      tx: {
        'zh-TW': { t: '單字測驗可以手寫了', d: '看意思、聽發音，用手指寫出日文的寫法（漢字＋假名），再跟正確寫法並排對照。「気・駅・歩」這種跟中文不一樣的字最容易寫錯，來練練看。', cta: '寫寫看' },
        en: { t: 'Handwriting in the vocabulary quiz', d: 'See the meaning, hear the word, and write it the Japanese way (kanji + kana) with your finger. Then compare with the correct characters side by side.', cta: 'Try it' },
        ko: { t: '단어 퀴즈에서 손글씨를 쓸 수 있어요', d: '뜻을 보고 소리를 들은 뒤, 손가락으로 일본어 표기(한자＋가나)를 써 보세요. 그다음 정답과 나란히 비교할 수 있어요.', cta: '써 보기' },
        vi: { t: 'Kiểm tra từ vựng giờ có viết tay', d: 'Nhìn nghĩa, nghe âm rồi dùng ngón tay viết theo cách viết tiếng Nhật (kanji + kana). Sau đó so với chữ đúng đặt ngay bên cạnh.', cta: 'Thử ngay' },
        id: { t: 'Kuis kosakata kini bisa tulis tangan', d: 'Lihat artinya, dengar suaranya, lalu tulis dengan cara penulisan Jepang (kanji + kana) memakai jari. Setelah itu bandingkan dengan tulisan yang benar di sebelahnya.', cta: 'Coba' },
        th: { t: 'แบบทดสอบคำศัพท์เขียนด้วยมือได้แล้ว', d: 'ดูความหมาย ฟังเสียง แล้วใช้นิ้วเขียนแบบภาษาญี่ปุ่น (คันจิ + คานะ) จากนั้นเทียบกับวิธีเขียนที่ถูกต้องที่วางอยู่ข้าง ๆ', cta: 'ลองเขียน' },
      },
    },
    {
      // StayJP 的 IG(2026-12-26 Mia 看過文字)。只給繁中介面;舊版 iPhone App 殼開不了 IG 就不公告(判斷在 ig-follow.js)
      id: '2026-12-ig-follow', date: '2026-12-26', icon: 'camera',
      ok: () => { try { return /^zh/.test(lang()) && !!(window.IGFollow && IGFollow.usable()); } catch (e) { return false; } },
      go: () => { try { if (window.IGFollow) IGFollow.go('whatsnew'); } catch (e) {} },
      tx: {
        'zh-TW': { tag: '新消息', t: 'StayJP 的 IG 開張了', d: '每兩天一支短片，教一句在日本用得到的日文。點餐、問路、買東西，滑一下就學一句。', cta: '去追蹤' },
      },
    },
    {
      // 角色聊天＋首頁精簡版(2026-12-20 Mia 看過公告文字)。date 是上線日,真的上線那天要改成當天
      id: '2026-12-char-chat', date: '2026-12-21', icon: 'chat', demos: ['chars', 'today3'],
      go: () => { location.href = 'speak-chat.html'; },
      tx: {
        'zh-TW': { pages: [['跟角色聊日文', '小春、葵、蓮三位角色上線了。選一個人、選一個情境，邊聊邊完成三個小目標，聊完有點評告訴你哪句可以說得更自然。'], ['首頁也變簡單了', '一打開就是「今天做這個」，按一顆按鈕就開始。']],
          t: '跟角色聊日文', d: '小春、葵、蓮三位角色上線了，邊聊邊完成三個小目標。', cta: '去聊聊' },
        en: { pages: [['Chat with a character', 'Meet Koharu, Aoi and Ren. Pick someone and a situation, hit three small goals as you chat, then get a review showing which lines could sound more natural.'], ['A simpler home screen', 'Open the app and you see “Do this today”. One button and you are studying.']],
          t: 'Chat with a character', d: 'Koharu, Aoi and Ren are here. Hit three small goals as you chat.', cta: 'Start chatting' },
        ko: { pages: [['캐릭터와 일본어로 대화해요', '코하루, 아오이, 렌 세 캐릭터가 새로 왔어요. 사람과 상황을 고르고, 대화하면서 작은 목표 세 가지를 달성해 보세요. 대화가 끝나면 어떤 문장을 더 자연스럽게 말할 수 있는지 알려 줘요.'], ['홈 화면도 더 간단해졌어요', '앱을 열면 바로 “오늘은 이것부터”가 보여요. 버튼 하나만 누르면 시작돼요.']],
          t: '캐릭터와 일본어로 대화해요', d: '코하루, 아오이, 렌이 새로 왔어요. 대화하면서 작은 목표 세 가지를 달성해 보세요.', cta: '대화하러 가기' },
        vi: { pages: [['Trò chuyện tiếng Nhật với nhân vật', 'Ba nhân vật Koharu, Aoi và Ren đã có mặt. Chọn một người, chọn một tình huống, vừa trò chuyện vừa hoàn thành ba mục tiêu nhỏ. Kết thúc sẽ có nhận xét cho bạn biết câu nào có thể nói tự nhiên hơn.'], ['Trang chủ cũng gọn hơn', 'Mở ứng dụng là thấy ngay “Hôm nay làm cái này”. Bấm một nút là bắt đầu học.']],
          t: 'Trò chuyện tiếng Nhật với nhân vật', d: 'Koharu, Aoi và Ren đã có mặt. Vừa trò chuyện vừa hoàn thành ba mục tiêu nhỏ.', cta: 'Trò chuyện ngay' },
        id: { pages: [['Ngobrol bahasa Jepang dengan karakter', 'Tiga karakter baru sudah hadir: Koharu, Aoi, dan Ren. Pilih satu orang, pilih satu situasi, lalu selesaikan tiga target kecil sambil ngobrol. Setelah selesai ada ulasan yang menunjukkan kalimat mana yang bisa dibuat lebih alami.'], ['Beranda juga lebih simpel', 'Begitu dibuka, langsung muncul “Kerjakan ini hari ini”. Tekan satu tombol dan kamu langsung belajar.']],
          t: 'Ngobrol bahasa Jepang dengan karakter', d: 'Koharu, Aoi, dan Ren sudah hadir. Selesaikan tiga target kecil sambil ngobrol.', cta: 'Mulai ngobrol' },
        th: { pages: [['คุยภาษาญี่ปุ่นกับตัวละคร', 'ตัวละครใหม่สามคนมาแล้ว: โคฮารุ อาโออิ และเร็น เลือกหนึ่งคน เลือกหนึ่งสถานการณ์ แล้วคุยไปพร้อมกับทำเป้าหมายเล็ก ๆ สามข้อ คุยจบมีสรุปบอกว่าประโยคไหนพูดให้เป็นธรรมชาติขึ้นได้'], ['หน้าแรกก็เรียบง่ายขึ้น', 'เปิดแอปมาก็เจอ “วันนี้ทำสิ่งนี้” ทันที กดปุ่มเดียวก็เริ่มเรียนได้เลย']],
          t: 'คุยภาษาญี่ปุ่นกับตัวละคร', d: 'โคฮารุ อาโออิ และเร็นมาแล้ว คุยไปพร้อมกับทำเป้าหมายเล็ก ๆ สามข้อ', cta: 'ไปคุยกัน' },
      },
    },
    {
      // 改名公告(2026-12-19 Mia:「日本再留計劃 文字都拿掉、改 StayJP」「通知大家有改名跟更新」)。App 新版上架後的「請更新」另外由 app-update.js 提醒
      id: '2026-12-rename-stayjp', date: '2026-12-20', icon: 'sparkle', demos: ['rename'],
      go: () => {},
      tx: {
        'zh-TW': { pages: [['我們改名叫 StayJP 了', '原本的「日本再留計劃」，現在統一叫 StayJP，圖示也換成探頭的狸太郎。\n你的帳號、學習紀錄和訂閱都不受影響，什麼都不用做。手機 App 更新到新版後，桌面上的名字和圖示也會跟著換。']],
          tag: '公告', t: '我們改名叫 StayJP 了', d: '原本的「日本再留計劃」，現在統一叫 StayJP，圖示也換成探頭的狸太郎。', cta: '知道了' },
        en: { pages: [['StayJP has a new look', 'We have a new icon, and the app now goes by one name everywhere: StayJP.\nYour account, progress and subscription stay exactly as they are. The icon on your home screen changes once you update the app.']],
          tag: 'News', t: 'StayJP has a new look', d: 'A new icon, and one name everywhere: StayJP.', cta: 'Got it' },
        ko: { pages: [['StayJP가 새 모습으로 바뀌었어요', '아이콘이 새로워졌고, 이제 이름은 어디서나 StayJP예요.\n계정, 학습 기록, 구독은 그대로예요. 앱을 업데이트하면 홈 화면 아이콘도 바뀌어요.']],
          tag: '소식', t: 'StayJP가 새 모습으로 바뀌었어요', d: '새 아이콘, 그리고 어디서나 같은 이름 StayJP.', cta: '확인' },
        vi: { pages: [['StayJP có diện mạo mới', 'Chúng tôi có biểu tượng mới, và từ nay ứng dụng dùng một tên duy nhất: StayJP.\nTài khoản, tiến độ học và gói đăng ký của bạn vẫn giữ nguyên. Biểu tượng trên màn hình chính sẽ đổi sau khi bạn cập nhật ứng dụng.']],
          tag: 'Tin mới', t: 'StayJP có diện mạo mới', d: 'Biểu tượng mới, và một tên duy nhất: StayJP.', cta: 'Đã hiểu' },
        id: { pages: [['StayJP punya tampilan baru', 'Kami punya ikon baru, dan sekarang aplikasinya memakai satu nama di mana pun: StayJP.\nAkun, progres belajar, dan langgananmu tetap sama. Ikon di layar utama berubah setelah kamu memperbarui aplikasi.']],
          tag: 'Kabar', t: 'StayJP punya tampilan baru', d: 'Ikon baru, dan satu nama di mana pun: StayJP.', cta: 'Oke' },
        th: { pages: [['StayJP โฉมใหม่', 'เรามีไอคอนใหม่ และตอนนี้แอปใช้ชื่อเดียวทุกที่: StayJP\nบัญชี ความคืบหน้า และการสมัครสมาชิกของคุณยังเหมือนเดิม ไอคอนบนหน้าจอโฮมจะเปลี่ยนหลังจากอัปเดตแอป']],
          tag: 'ข่าวสาร', t: 'StayJP โฉมใหม่', d: 'ไอคอนใหม่ และชื่อเดียวทุกที่: StayJP', cta: 'รับทราบ' },
      },
    },
    {
      // 換朗讀聲音(voice-pick.js)。同一天的小改動(YouTube 跟讀電腦版上下排、面板改推文章)併在第二頁
      id: '2026-12-voice-pick', date: '2026-12-19',   // 故意排隔天:12/18 當天先讓歌曲那則跳完,不要一天蓋掉另一則
      icon: 'volume', demos: ['voice'],
      go: () => { try { if (window.VoicePick) VoicePick.open(); } catch (e) {} },
      tx: {
        'zh-TW': { pages: [['哪裡都能換朗讀聲音', '播放單字或例句時，畫面左邊會滑出「聲音」小標籤，點一下就能換聲音、試聽。自然語音是 Premium 功能，免費版每天可以試聽 10 句。'], ['另外兩個小改動', '電腦上的 YouTube 跟讀改成影片在上、練習在下，一個畫面看得到全部。首頁面板的加碼項目改成「讀一篇文章」。'], ['生活會話換新介面', '場景改成一格一格，點進去整頁滑上來：按中間的大按鈕整段對話連續播放，下面一排就能換句、調語速、跟讀。另外修正了幾個例句的標音（ある種の、興味深くて、知識を得る…）。']],
          t: '哪裡都能換朗讀聲音', d: '播放單字或例句時，畫面左邊會滑出「聲音」小標籤，點一下就能換聲音、試聽。自然語音是 Premium 功能，免費版每天可以試聽 10 句。', cta: '換聲音看看' },
        en: { pages: [['Change the voice from anywhere', 'When a word or sentence plays, a small “Voice” tab slides in on the left. Tap it to switch voices and preview them. Natural voices are a Premium feature; the free plan includes 10 clips a day.'], ['Two smaller changes', 'On desktop, YouTube shadowing now shows the video on top with practice below, all on one screen. The extra item on the home panel now suggests an article.'], ['A new look for Everyday Phrases', 'Scenes are now tiles; tap one and the conversation slides up. The big button plays the whole dialogue, and the bar below lets you step through lines, change speed and shadow. A few furigana mistakes in example sentences were also fixed.']],
          t: 'Change the voice from anywhere', d: 'When a word or sentence plays, a small “Voice” tab slides in on the left. Tap it to switch voices and preview them. Natural voices are a Premium feature; the free plan includes 10 clips a day.', cta: 'Try it' },
        ko: { pages: [['어디서든 낭독 음성을 바꿀 수 있어요', '단어나 예문이 재생되면 화면 왼쪽에 “Voice” 탭이 나타나요. 눌러서 음성을 바꾸고 미리 들어 볼 수 있어요. 자연 음성은 Premium 기능이고, 무료는 하루 10문장까지 들어 볼 수 있어요.']],
          t: '어디서든 낭독 음성을 바꿀 수 있어요', d: '단어나 예문이 재생되면 화면 왼쪽에 “Voice” 탭이 나타나요. 눌러서 음성을 바꾸고 미리 들어 볼 수 있어요. 자연 음성은 Premium 기능이고, 무료는 하루 10문장까지 들어 볼 수 있어요.', cta: '바꿔 보기' },
        vi: { pages: [['Đổi giọng đọc ở bất cứ đâu', 'Khi một từ hay câu được phát, tab “Voice” sẽ trượt ra ở mép trái. Chạm vào để đổi giọng và nghe thử. Giọng tự nhiên là tính năng Premium; bản miễn phí được nghe thử 10 câu mỗi ngày.']],
          t: 'Đổi giọng đọc ở bất cứ đâu', d: 'Khi một từ hay câu được phát, tab “Voice” sẽ trượt ra ở mép trái. Chạm vào để đổi giọng và nghe thử. Giọng tự nhiên là tính năng Premium; bản miễn phí được nghe thử 10 câu mỗi ngày.', cta: 'Thử ngay' },
        id: { pages: [['Ganti suara dari mana saja', 'Saat kata atau kalimat diputar, tab “Voice” muncul di sisi kiri. Ketuk untuk mengganti suara dan mencobanya. Suara natural adalah fitur Premium; versi gratis bisa mencoba 10 kalimat per hari.']],
          t: 'Ganti suara dari mana saja', d: 'Saat kata atau kalimat diputar, tab “Voice” muncul di sisi kiri. Ketuk untuk mengganti suara dan mencobanya. Suara natural adalah fitur Premium; versi gratis bisa mencoba 10 kalimat per hari.', cta: 'Coba' },
        th: { pages: [['เปลี่ยนเสียงอ่านได้จากทุกหน้า', 'เมื่อเล่นเสียงคำศัพท์หรือประโยค จะมีแท็บ “Voice” เลื่อนออกมาทางซ้าย แตะเพื่อเปลี่ยนเสียงและลองฟังได้ เสียงธรรมชาติเป็นฟีเจอร์ Premium เวอร์ชันฟรีลองฟังได้วันละ 10 ประโยค']],
          t: 'เปลี่ยนเสียงอ่านได้จากทุกหน้า', d: 'เมื่อเล่นเสียงคำศัพท์หรือประโยค จะมีแท็บ “Voice” เลื่อนออกมาทางซ้าย แตะเพื่อเปลี่ยนเสียงและลองฟังได้ เสียงธรรมชาติเป็นฟีเจอร์ Premium เวอร์ชันฟรีลองฟังได้วันละ 10 ประโยค', cta: 'ลองเลย' },
      },
    },
    {
      // 歌曲逐句拆解只有中文介面有(說明是中文寫的),YouTube 跟讀被藏起來的環境也不公告
      id: '2026-12-song-breakdown', date: '2026-12-18', icon: 'headphones',
      ok: () => { try { return /^zh/.test(lang()) && !document.documentElement.classList.contains('no-yt'); } catch (e) { return false; } },
      go: () => { location.href = 'yt-shadow.html?v=tLQLa6lM3Us'; },
      tx: {
        'zh-TW': { pages: [['用日文歌學日文', 'YouTube 跟讀裡的 31 首歌，每句歌詞下面多了「這句拆解」：這句的重點單字和文法，直接攤開給你看。'], ['喜歡的字連歌詞一起存', '按單字旁邊的＋，單字會連同那句歌詞存進「我的單字本」，之後複習和翻卡都會出現。'], ['聲音問題修好了', '完整版「自然語音」有些句子按了沒聲音，已經修好；念錯的 57 句也重錄了。還有哪句怪怪的，用「回報問題」跟我們說。']],
          t: '歌曲跟讀多了「這句拆解」',
          d: 'YouTube 跟讀裡的 31 首歌，每句歌詞下面直接列出重點單字和文法；按＋就把單字連同那句歌詞存進單字本、排進複習。',
          cta: '去聽一首' },
      },
    },
    {
      // 修正公告(2026-12-18 Mia:「現在有更新或修復,user 打開 app 時要跳顯示」)。中文介面併在上面那則的第三頁,這則給其他語言
      id: '2026-12-audio-fix', date: '2026-12-18', icon: 'headphones', days: 14,
      ok: () => { try { return !/^zh/.test(lang()); } catch (e) { return false; } },
      go: () => {},
      tx: {
        'zh-TW': { t: '聲音問題修好了', d: '完整版「自然語音」有些句子按了沒聲音，已經修好；念錯的 57 句也重錄了。還有哪句怪怪的，用「回報問題」跟我們說。', cta: '知道了' },
        en: { t: 'Audio fixed', d: 'Some sentences had no sound with the Premium natural voice. That is fixed, and 57 mispronounced sentences were re-recorded. If anything still sounds off, tell us through “Report a problem”.', cta: 'Got it' },
        ko: { t: '소리 문제를 고쳤어요', d: 'Premium 자연 음성에서 일부 문장이 재생되지 않던 문제를 고쳤고, 잘못 읽던 57개 문장도 다시 녹음했어요. 아직 이상한 문장이 있으면 “Report a problem”로 알려 주세요.', cta: '확인' },
        vi: { t: 'Đã sửa lỗi âm thanh', d: 'Một số câu không phát được với giọng tự nhiên Premium, nay đã sửa xong; 57 câu đọc sai cũng đã được thu lại. Nếu còn câu nào nghe lạ, hãy báo cho chúng tôi qua “Report a problem”.', cta: 'Đã hiểu' },
        id: { t: 'Masalah suara sudah diperbaiki', d: 'Beberapa kalimat tidak bersuara dengan suara natural Premium. Itu sudah diperbaiki, dan 57 kalimat yang salah baca sudah direkam ulang. Kalau masih ada yang aneh, beri tahu kami lewat “Report a problem”.', cta: 'Oke' },
        th: { t: 'แก้ปัญหาเสียงแล้ว', d: 'บางประโยคไม่มีเสียงเมื่อใช้เสียงธรรมชาติ Premium ตอนนี้แก้แล้ว และอัดเสียง 57 ประโยคที่อ่านผิดใหม่แล้ว ถ้ายังมีประโยคไหนฟังแปลก ๆ แจ้งเราได้ที่ “Report a problem”', cta: 'รับทราบ' },
      },
    },
    {
      id: '2026-12-exam-plan-mock-weak', date: '2026-12-15', icon: 'calendar', demos: ['plan', 'weak'],
      go: goExamPlan, go2: () => { if (window.MockExam && MockExam.start) MockExam.start(); },
      on: () => { try { return !!(window.ExamPlan && ExamPlan.state().kind === 'ok'); } catch (e) { return false; } },
      tx: {
        'zh-TW': { pages: [['考試計畫上線了', '設好 JLPT 考試日和目標級別，首頁會幫你排每天要背幾個單字、幾個文法。'], ['模擬考弱點分析', '模擬考考完，看得到各題型的錯誤率和最弱的三類（Premium）。']],
          t: '考試計畫、模擬考弱點分析上線了',
          d: '設好 JLPT 考試日和目標級別，首頁會幫你排每天要背幾個單字、幾個文法。模擬考考完也看得到各題型錯誤率和最弱的三類（Premium）。',
          cta: '設定考試日', ctaOn: '看我的考試計畫', cta2: '去考模擬考' },
        en: { pages: [['Your exam plan is here', 'Set your JLPT date and target level, and the home screen works out how many words and grammar points to learn each day.'], ['Mock-exam weak spots', 'After a mock exam you can see your error rate by question type and your three weakest areas (Premium).']],
          t: 'Exam plan and mock-exam weak spots are here',
          d: 'Set your JLPT date and target level, and the home screen works out how many words and grammar points to learn each day. After a mock exam you can also see your error rate by question type and your three weakest areas (Premium).',
          cta: 'Set exam date', ctaOn: 'See my exam plan', cta2: 'Take a mock exam' },
        ko: { pages: [['시험 계획이 생겼어요', 'JLPT 시험일과 목표 레벨을 설정하면 하루에 외울 단어와 문법 개수를 홈에서 계산해 드려요.'], ['모의고사 약점 분석', '모의고사를 마치면 유형별 오답률과 가장 약한 유형 세 가지를 볼 수 있어요(Premium).']],
          t: '시험 계획과 모의고사 약점 분석이 생겼어요',
          d: 'JLPT 시험일과 목표 레벨을 설정하면 하루에 외울 단어와 문법 개수를 홈에서 계산해 드려요. 모의고사를 마치면 유형별 오답률과 가장 약한 유형 세 가지도 볼 수 있어요(Premium).',
          cta: '시험일 설정', ctaOn: '내 시험 계획 보기', cta2: '모의고사 보기' },
        vi: { pages: [['Đã có Kế hoạch ôn thi', 'Đặt ngày thi JLPT và cấp độ mục tiêu, trang chủ sẽ tính mỗi ngày bạn cần học bao nhiêu từ và mẫu ngữ pháp.'], ['Phân tích điểm yếu', 'Sau khi làm đề thi thử, bạn xem được tỷ lệ sai theo từng dạng câu hỏi và ba dạng yếu nhất (Premium).']],
          t: 'Đã có Kế hoạch ôn thi và Phân tích điểm yếu',
          d: 'Đặt ngày thi JLPT và cấp độ mục tiêu, trang chủ sẽ tính mỗi ngày bạn cần học bao nhiêu từ và mẫu ngữ pháp. Sau khi làm đề thi thử, bạn còn xem được tỷ lệ sai theo từng dạng câu hỏi và ba dạng yếu nhất (Premium).',
          cta: 'Đặt ngày thi', ctaOn: 'Xem kế hoạch của tôi', cta2: 'Làm đề thi thử' },
        id: { pages: [['Rencana ujian sudah hadir', 'Atur tanggal ujian JLPT dan level target, lalu beranda akan menghitung berapa kata dan tata bahasa yang perlu dipelajari tiap hari.'], ['Analisis kelemahan tryout', 'Setelah tryout, kamu bisa melihat tingkat kesalahan per jenis soal dan tiga jenis soal terlemahmu (Premium).']],
          t: 'Rencana ujian dan analisis kelemahan tryout sudah hadir',
          d: 'Atur tanggal ujian JLPT dan level target, lalu beranda akan menghitung berapa kata dan tata bahasa yang perlu dipelajari tiap hari. Setelah tryout, kamu juga bisa melihat tingkat kesalahan per jenis soal dan tiga jenis soal terlemahmu (Premium).',
          cta: 'Atur tanggal ujian', ctaOn: 'Lihat rencana ujian', cta2: 'Kerjakan tryout' },
        th: { pages: [['มีแผนเตรียมสอบแล้ว', 'ตั้งวันสอบ JLPT และระดับเป้าหมาย แล้วหน้าแรกจะคำนวณให้ว่าต้องท่องคำศัพท์และไวยากรณ์วันละเท่าไร'], ['วิเคราะห์จุดอ่อน', 'หลังทำข้อสอบจำลอง ดูอัตราการตอบผิดแยกตามประเภทข้อสอบ และ 3 ประเภทที่อ่อนที่สุดได้ (Premium)']],
          t: 'มีแผนเตรียมสอบและวิเคราะห์จุดอ่อนแล้ว',
          d: 'ตั้งวันสอบ JLPT และระดับเป้าหมาย แล้วหน้าแรกจะคำนวณให้ว่าต้องท่องคำศัพท์และไวยากรณ์วันละเท่าไร หลังทำข้อสอบจำลองยังดูอัตราการตอบผิดแยกตามประเภทข้อสอบ และ 3 ประเภทที่อ่อนที่สุดได้ด้วย (Premium)',
          cta: 'ตั้งวันสอบ', ctaOn: 'ดูแผนเตรียมสอบ', cta2: 'ทำข้อสอบจำลอง' },
      },
    },
  ];
  // 「新功能」小標 + 關閉鈕的無障礙名稱
  const UI = {
    'zh-TW': { tag: '新功能', close: '關閉', next: '下一步' }, en: { tag: 'What’s new', close: 'Close', next: 'Next' }, ko: { tag: '새 기능', close: '닫기', next: '다음' },
    vi: { tag: 'Có gì mới', close: 'Đóng', next: 'Tiếp' }, id: { tag: 'Yang baru', close: 'Tutup', next: 'Lanjut' }, th: { tag: 'มีอะไรใหม่', close: 'ปิด', next: 'ถัดไป' },
  };

  // 考試計畫:已經排好(首頁有那張卡)就捲過去閃一下;還沒設就開「我的 → 設定」的考試日
  function goExamPlan() {
    const c = document.querySelector('.ep-card');
    if (c && c.offsetParent) {
      try { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { c.scrollIntoView(); }
      const old = c.style.boxShadow; c.style.transition = 'box-shadow .3s'; c.style.boxShadow = '0 0 0 2px var(--ac)';
      setTimeout(() => { c.style.boxShadow = old; }, 1800);
      return;
    }
    if (window.Stats && Stats.openExam) Stats.openExam();
  }

  // ====== 這個站的接法 ======
  function lang() { try { return (typeof I18n !== 'undefined' && I18n.getLang) ? I18n.getLang() : (localStorage.getItem('ui_lang') || 'zh-TW'); } catch (e) { return 'zh-TW'; } }
  function loc(map) {   // 取目前語言那份;簡中 = 繁中轉字;沒寫的語言退回繁中
    const l = lang(), zh = map['zh-TW'] || {};
    if (l === 'zh-CN' && !map[l]) { const o = {}; Object.keys(zh).forEach(k => { let s = zh[k]; try { if (typeof cvt === 'function') s = cvt(s); } catch (e) {} o[k] = s; }); return o; }
    return Object.assign({}, zh, map[l] || {});
  }
  // 老用戶 = 今天以前就有學習紀錄,或這支檔今天以前就在他的裝置上跑過。今天才第一次來的人不算
  function oldUser(t, first) {
    try { if (Object.keys(JSON.parse(localStorage.getItem('study_log') || '{}') || {}).some(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < t)) return true; } catch (e) {}
    return !!first && first < t;
  }
  function ga(ev, p) { try { if (typeof gtag === 'function') gtag('event', ev, p || {}); } catch (e) {} }
  // ====== 「看過沒」的紀錄(跟 StayKR / BirdSpeak 的 whatsnew.js 同一套規則;那兩站還是小卡)======
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const p = s.split('-').map(Number); return ymd(new Date(p[0], p[1] - 1, p[2] + n)); };
  const esc = x => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const live = (x, t) => x.date <= t && t <= (x.until || addDays(x.date, x.days || DEFAULT_DAYS));
  function load() {
    let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!v || typeof v !== 'object') v = {};
    return { seen: v.seen || {}, imp: v.imp || {}, first: v.first || '' };
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return localStorage.getItem(KEY) != null; } catch (e) { return false; } }

  let cur = '', closed = false, timer = 0;
  // 這次要顯示哪一則(沒有就回 null)。首頁每次重畫都會問一次,所以同一次開啟要回同一則
  function pick() {
    if (closed) return null;
    const t = today(), s = load();
    if (!s.first) { s.first = t; if (!save(s)) return null; }   // 存不進去(無痕/儲存被關)就不顯示,不然會每次都跳
    if (cur) { const x = LIST.find(y => y.id === cur); return (x && live(x, t) && !s.seen[cur]) ? x : null; }
    const fresh = LIST.filter(x => x && x.id && x.date && live(x, t) && !s.seen[x.id] && (!x.ok || x.ok())).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (!fresh.length) return null;
    if (!oldUser(t, s.first)) { fresh.forEach(x => { s.seen[x.id] = 'new'; }); save(s); return null; }
    const x = fresh[0];
    fresh.slice(1).forEach(y => { s.seen[y.id] = 'older'; });   // 一次只講最新的
    if ((s.imp[x.id] || 0) >= MAX_IMP) { s.seen[x.id] = 'max'; save(s); return null; }
    if (!save(s)) return null;
    cur = x.id;
    return x;
  }
  function markSeen(id) { const s = load(); if (s.seen[id]) return; s.seen[id] = today(); save(s); }

  // 首頁現在是不是露在最上面(上面沒有蓋面板/新手引導/付費牆/其他視窗)
  function homeOnTop() {
    if (document.hidden) return false;
    if (window.IntroSheet && IntroSheet.isOpen()) return false;
    const h = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * 0.4);
    return !!(h && h.closest && h.closest('.hub'));
  }
  // 滑上來。isDemo = 預覽(不寫任何紀錄、不送 GA)
  function show(x, isDemo) {
    if (!window.IntroSheet || IntroSheet.isOpen()) return false;
    let tx, ui, on = false;
    try { tx = loc(x.tx); ui = loc(UI); on = !!(x.on && tx.ctaOn && x.on()); } catch (e) { return false; }
    if (!tx.t || !tx.cta || typeof x.go !== 'function') return false;
    const D = IntroSheet.demo, demos = x.demos || [];
    const src = (Array.isArray(tx.pages) && tx.pages.length) ? tx.pages : [[tx.t, tx.d]];
    const pages = src.map((p, i) => ({ demo: (demos[i] && D[demos[i]]) ? D[demos[i]]() : D.spark(x.icon), h: p[0], b: p[1] }));
    const two = !!(tx.cta2 && typeof x.go2 === 'function');
    const ok = IntroSheet.open({
      id: 'whnSheet', title: tx.tag || ui.tag, pages: pages, next: ui.next, done: on ? tx.ctaOn : tx.cta, close: ui.close,
      cta2: two ? { label: tx.cta2, fn: x.go2 } : null,
      onDone: x.go,
      onClose: (how) => {
        if (isDemo) return;
        markSeen(x.id); closed = true;
        if (how === 'x') ga('whatsnew_close', { id: x.id }); else ga('whatsnew_go', { id: x.id, btn: how === 'cta2' ? 2 : 1 });
      },
    });
    if (ok && !isDemo) {
      const s = load(); s.imp[x.id] = (s.imp[x.id] || 0) + 1; save(s);
      ga('whatsnew_show', { id: x.id });
    }
    return ok;
  }
  function maybeShow() {
    if (timer || closed || !window.IntroSheet) return;
    let x = null; try { x = pick(); } catch (e) { return; }
    if (!x) return;
    timer = setTimeout(() => { timer = 0; try { if (homeOnTop() && !load().seen[x.id]) show(x, false); } catch (e) {} }, 900);   // 首頁被蓋著就先不出,下次首頁重畫再試
  }
  // 首頁在畫的時候呼叫。以前回一張小卡的 HTML,現在不畫卡片,只負責觸發整頁介紹
  function card() { try { maybeShow(); } catch (e) {} return ''; }
  function close() { if (window.IntroSheet && document.getElementById('whnSheet')) IntroSheet.close('x'); }
  // 預覽用(寫新公告時自己看、版面檢查用):不管看過沒、過期沒、是不是新用戶,直接滑上來,不寫任何紀錄。
  // 在瀏覽器 console 打 WhatsNew.preview();不給 id 就是清單第一則
  function preview(id) { const x = LIST.find(y => y.id === id) || LIST[0]; return x ? show(x, true) : false; }
  // 首頁「內容有沒有變」的簽章以前要算這張卡;現在不佔首頁版面,固定回空字串
  function sig() { return ''; }

  return { card, close, preview, sig, LIST, KEY };
})();
if (typeof window !== 'undefined') window.WhatsNew = WhatsNew;   // const 不會自己掛到 window
