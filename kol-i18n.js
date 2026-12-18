// 合作夥伴成效頁(kol.html)的多語字典。2026-12-16 Mia:之後會找海外 KOL,成效頁要有日、韓、英等語言。
// 這頁不走全站的 translate-layer(那套沒有日文,而且要重產對照表);字都在這裡,改字只改這支。
// 語言決定順序:網址 ?lang= → 這頁上次選的(localStorage kol_lang) → 瀏覽器語言 → 繁中。
// 新增一句:每個語言都要補;漏了會退回英文,再退回繁中。{x} 是會被換掉的變數。
(function () {
  var LANGS = [
    ['zh-TW', '繁體中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어'],
    ['vi', 'Tiếng Việt'], ['id', 'Bahasa Indonesia'], ['th', 'ไทย']
  ];
  var D = {
    'zh-TW': {
      brand: '合作夥伴成效', loading: '查詢中…', title: '推薦碼 {c}',
      e_incomplete_t: '連結不完整', e_incomplete: '這個查詢連結缺少參數，請使用我們提供的完整連結。',
      e_invalid_t: '查詢失敗', e_invalid: '連結無效或已停用，請向我們確認。',
      e_net_t: '連線失敗', e_net: '網路連線失敗，請稍後重新整理。',
      sub: '一組碼所有 App 通用', sub_rate: '・分潤 {r}%', rate_chip: '分潤 {r}%',
      claim: '現在可以領', month: '本月分潤', wait: '30 天內待確認', total: '累計分潤',
      cta: '我要領款', need: '滿 {a} 就可以領，還差 {b}。', payflow: '先看領款流程',
      apps: '各 App', cum: '累計數字',
      clicks: '點擊', signups: '註冊', rate: '註冊率', orders: '成交', comm: '分潤',
      copy: '複製連結', copied: '已複製', copyfail: '請長按再試',
      note_new: '剛申請的推薦碼大約 2 小時內在所有 App 開通，開通後這裡會開始顯示數字。',
      note_link: '每個 App 用自己的連結。讀者從連結進來會自動帶上你的碼，年費和買斷都是 9 折。註冊率＝註冊人數 ÷ 點擊次數。',
      camp: '限時活動', camp_on: '進行中', camp_soon: '即將開始',
      detail: '逐筆明細', month_n: '本月 {n} 筆', payouts: '撥款紀錄', n_times: '{n} 次',
      how: '分潤怎麼算', how_tag: '規則說明',
      r1: '只算讀者第一次真的付款，免費試用和之後的續訂不算。退費的那筆不計入。',
      r2: '分潤以扣掉平台手續費後的金額計算，App 內購與網頁的比例不同；金額為預估，實際以結算為準。',
      r3: '所有 App 的分潤一起領：過了 30 天退款期，就會算進可領金額，不用分開申請。',
      r4: '可領金額滿 NT$1,000 就能按「我要領款」；每月結算，次月 15 日前匯到你填的收款帳戶（台灣銀行帳戶；住在台灣以外的用 PayPal）。',
      r5: '領款要線上簽署佣金協議並填收款帳戶。單次領款建議 NT$20,000 以內，超過依法須預扣 10% 所得稅，可以分次跨月領。',
      r6: '點擊：同一人 30 分鐘內只算一次，從 2026 年 10 月點擊統計上線後開始累計；在那之前就加入的夥伴，註冊率會偏高。',
      r7: '註冊：用你的連結或推薦碼註冊帳號的人數。各 App 的點擊與註冊每天更新，可能比實際晚一點。',
      from: '起始日', to: '結束日', query: '查詢', querying: '查詢中…',
      range_hint: '選好日期，查這段期間所有 App 的成交筆數與分潤金額。',
      e_dates: '請選擇起訖日期。', e_order: '起始日不能晚於結束日。', e_query: '查詢失敗，請稍後再試。', e_conn: '連線失敗，請稍後再試。',
      sum: '成交 <b>{n}</b> 筆 · 分潤 <b class="money">{a}</b>', per_app: '{app} {n} 筆 {a}',
      foot: '退費會標「已退費」不計入；金額為預估，實際以結算為準。',
      p_lifetime: '買斷', p_yearly_early_bird: '早鳥年費', p_yearly: '年費', p_monthly: '月費', p_group4_yearly: '揪團年費', p_group4_lifetime: '揪團買斷',
      p_adjustment: '額外項目', p_adjust_default: '調整',
      s_web: '網頁', s_paypal: '網頁·PayPal', s_app: 'App 內購',
      st_void: '已退費', st_paid: '已付款', st_locked: '可領', st_pending: '鎖定中',
      paid_on: '{d} 已匯款', pay_n: '{n} 筆分潤', pay_claw: '・已扣退款 {a}',
      pay_pre: '其中 {n} 筆（{a}）撥款時還在 30 天退款期內，已提前支付；之後若有用戶退款，會在下次撥款時扣除，不需要另外退回。',
      l_stayjp: '日文', l_staykr: '韓文', l_staytw: '華語', l_pollytalk: '英文', l_stayth: '泰文', l_ajolito: '西班牙文', l_igelchen: '德文', l_coquelet: '法文', l_ruarua: '越南文', l_polpetto: '義大利文',
      c_yearly: '年費', c_lifetime: '買斷', c_left_on: '剩 {n} 天', c_left_soon: '還有 {n} 天', c_tz: '（台灣時間）',
      c_note: '活動價所有人都看得到；透過你的連結成交一樣計分潤。',
      pay_foreign: ''
    },
    en: {
      brand: 'Partner dashboard', loading: 'Loading…', title: 'Code {c}',
      e_incomplete_t: 'Incomplete link', e_incomplete: 'This link is missing some parameters. Please use the full link we sent you.',
      e_invalid_t: 'Could not load', e_invalid: 'This link is invalid or has been turned off. Please check with us.',
      e_net_t: 'Connection failed', e_net: 'Network error. Please refresh in a moment.',
      sub: 'One code for every app', sub_rate: ' · {r}% commission', rate_chip: '{r}% commission',
      claim: 'Available to withdraw', month: 'This month', wait: 'Pending (30 days)', total: 'All time',
      cta: 'Request payout', need: 'You can withdraw from {a}. {b} to go.', payflow: 'See how payout works',
      apps: 'Apps', cum: 'All-time numbers',
      clicks: 'Clicks', signups: 'Sign-ups', rate: 'Sign-up rate', orders: 'Sales', comm: 'Commission',
      copy: 'Copy link', copied: 'Copied', copyfail: 'Press and hold to copy',
      note_new: 'A new code goes live in every app within about 2 hours. Numbers will start to appear here after that.',
      note_link: 'Each app has its own link. Readers who come through your link get your code applied automatically, with 10% off yearly and lifetime plans. Sign-up rate = sign-ups ÷ clicks.',
      camp: 'Limited-time sale', camp_on: 'Live now', camp_soon: 'Coming soon',
      detail: 'Sales details', month_n: '{n} this month', payouts: 'Payout history', n_times: '{n}',
      how: 'How commission works', how_tag: 'Rules',
      r1: 'Only a reader’s first real payment counts. Free trials and later renewals do not. Refunded orders are not counted.',
      r2: 'Commission is calculated on the amount after platform fees, so in-app purchases and web purchases differ. Amounts shown are estimates; the settled amount is final.',
      r3: 'Commission from all apps is paid together. Once the 30-day refund period has passed, an order is added to your available balance.',
      r4: 'When your available balance reaches NT$1,000 you can request a payout. We settle monthly and pay by the 15th of the following month (Taiwan bank account, or PayPal if you live outside Taiwan).',
      r5: 'To get paid you sign a commission agreement online and enter your payout account. We suggest keeping each payout under NT$20,000; above that, Taiwan law requires 10% tax to be withheld.',
      r6: 'Clicks: the same person is counted once per 30 minutes. Click tracking started in October 2026, so the sign-up rate looks higher for partners who joined before then.',
      r7: 'Sign-ups: people who created an account through your link or code. Clicks and sign-ups for each app update daily and may lag slightly.',
      from: 'From', to: 'To', query: 'Search', querying: 'Loading…',
      range_hint: 'Pick dates to see sales and commission across all apps for that period.',
      e_dates: 'Please choose both dates.', e_order: 'The start date cannot be after the end date.', e_query: 'Could not load. Please try again later.', e_conn: 'Connection failed. Please try again later.',
      sum: '<b>{n}</b> sales · commission <b class="money">{a}</b>', per_app: '{app} {n} · {a}',
      foot: 'Refunded orders are marked and not counted. Amounts are estimates; the settled amount is final.',
      p_lifetime: 'Lifetime', p_yearly_early_bird: 'Early-bird yearly', p_yearly: 'Yearly', p_monthly: 'Monthly', p_group4_yearly: 'Group yearly', p_group4_lifetime: 'Group lifetime',
      p_adjustment: 'Adjustment', p_adjust_default: 'adjustment',
      s_web: 'Web', s_paypal: 'Web · PayPal', s_app: 'In-app',
      st_void: 'Refunded', st_paid: 'Paid out', st_locked: 'Available', st_pending: 'Pending',
      paid_on: 'Paid {d}', pay_n: '{n} orders', pay_claw: ' · {a} refund deducted',
      pay_pre: '{n} of these ({a}) were still inside the 30-day refund period and were paid early. If any of them is refunded later, it will be deducted from your next payout. You do not need to send anything back.',
      l_stayjp: 'Japanese', l_staykr: 'Korean', l_staytw: 'Mandarin', l_pollytalk: 'English', l_stayth: 'Thai', l_ajolito: 'Spanish', l_igelchen: 'German', l_coquelet: 'French', l_ruarua: 'Vietnamese', l_polpetto: 'Italian',
      c_yearly: 'Yearly', c_lifetime: 'Lifetime', c_left_on: '{n} days left', c_left_soon: 'starts in {n} days', c_tz: '(Taiwan time)',
      c_note: 'Everyone sees the sale price. Sales through your link still earn commission.',
      pay_foreign: 'The payout form is in Chinese for now. Partners outside Taiwan are paid by PayPal. If you need help, contact us and we will walk you through it.'
    },
    ja: {
      brand: 'パートナー成果', loading: '読み込み中…', title: '紹介コード {c}',
      e_incomplete_t: 'リンクが不完全です', e_incomplete: 'リンクに必要な情報が足りません。お送りした完全なリンクをご利用ください。',
      e_invalid_t: '読み込めませんでした', e_invalid: 'リンクが無効、または停止されています。お手数ですがお問い合わせください。',
      e_net_t: '接続できませんでした', e_net: '通信エラーです。しばらくしてから再読み込みしてください。',
      sub: '1つのコードで全アプリ共通', sub_rate: '・報酬 {r}%', rate_chip: '報酬 {r}%',
      claim: '今すぐ受け取れる金額', month: '今月の報酬', wait: '確定待ち（30日以内）', total: '累計報酬',
      cta: '支払いを申請する', need: '{a} から受け取れます。あと {b} です。', payflow: '受け取りの流れを見る',
      apps: 'アプリ別', cum: '累計',
      clicks: 'クリック', signups: '登録', rate: '登録率', orders: '成約', comm: '報酬',
      copy: 'リンクをコピー', copied: 'コピーしました', copyfail: '長押しでコピー',
      note_new: '新しいコードは約2時間以内に全アプリで有効になり、その後ここに数字が表示されます。',
      note_link: 'アプリごとに専用リンクがあります。リンクから来た方にはコードが自動で適用され、年額プランと買い切りプランが10%オフになります。登録率＝登録数 ÷ クリック数。',
      camp: '期間限定セール', camp_on: '開催中', camp_soon: 'まもなく開始',
      detail: '成約の明細', month_n: '今月 {n} 件', payouts: '支払い履歴', n_times: '{n} 回',
      how: '報酬の計算方法', how_tag: 'ルール',
      r1: '対象は、紹介した方の最初の実際の支払いのみです。無料トライアルやその後の更新は対象外です。返金された注文は含まれません。',
      r2: '報酬はプラットフォーム手数料を引いた金額から計算するため、アプリ内課金とウェブ決済で割合が異なります。表示は見込み額で、確定額は精算時の金額です。',
      r3: '全アプリの報酬はまとめて受け取れます。30日の返金期間を過ぎると、受け取れる金額に加算されます。',
      r4: '受け取れる金額が NT$1,000 以上になると申請できます。毎月締めで、翌月15日までにお支払いします（台湾の銀行口座、台湾以外にお住まいの方は PayPal）。',
      r5: '受け取りには、オンラインでの契約書への署名と振込先の入力が必要です。1回の受け取りは NT$20,000 以内をおすすめします。超える場合は台湾の法律により10%が源泉徴収されます。',
      r6: 'クリック：同じ人は30分に1回だけ数えます。クリックの計測は2026年10月に始まったため、それ以前から参加している方は登録率が高めに出ます。',
      r7: '登録：あなたのリンクまたはコードでアカウントを作成した人数です。各アプリのクリックと登録は1日1回更新され、少し遅れることがあります。',
      from: '開始日', to: '終了日', query: '検索', querying: '読み込み中…',
      range_hint: '期間を選ぶと、その間の全アプリの成約件数と報酬を確認できます。',
      e_dates: '開始日と終了日を選んでください。', e_order: '開始日は終了日より前にしてください。', e_query: '読み込めませんでした。しばらくしてからお試しください。', e_conn: '接続できませんでした。しばらくしてからお試しください。',
      sum: '成約 <b>{n}</b> 件 · 報酬 <b class="money">{a}</b>', per_app: '{app} {n} 件 {a}',
      foot: '返金された注文は「返金済み」と表示され、含まれません。金額は見込みで、確定額は精算時の金額です。',
      p_lifetime: '買い切り', p_yearly_early_bird: '早割年額', p_yearly: '年額', p_monthly: '月額', p_group4_yearly: 'グループ年額', p_group4_lifetime: 'グループ買い切り',
      p_adjustment: '調整', p_adjust_default: '調整',
      s_web: 'ウェブ', s_paypal: 'ウェブ・PayPal', s_app: 'アプリ内課金',
      st_void: '返金済み', st_paid: '支払い済み', st_locked: '受け取り可', st_pending: '確定待ち',
      paid_on: '{d} 支払い済み', pay_n: '{n} 件', pay_claw: '・返金分 {a} を差し引き済み',
      pay_pre: 'このうち {n} 件（{a}）は30日の返金期間中でしたが、先にお支払いしました。後で返金があった場合は次回のお支払いから差し引きます。返金の手続きは不要です。',
      l_stayjp: '日本語', l_staykr: '韓国語', l_staytw: '中国語', l_pollytalk: '英語', l_stayth: 'タイ語', l_ajolito: 'スペイン語', l_igelchen: 'ドイツ語', l_coquelet: 'フランス語', l_ruarua: 'ベトナム語', l_polpetto: 'イタリア語',
      c_yearly: '年額', c_lifetime: '買い切り', c_left_on: '残り {n} 日', c_left_soon: 'あと {n} 日で開始', c_tz: '（台湾時間）',
      c_note: 'セール価格はどなたにも表示されます。あなたのリンク経由の成約には通常どおり報酬が付きます。',
      pay_foreign: '申請フォームは現在中国語のみです。台湾以外にお住まいの方には PayPal でお支払いします。ご不明な点はお問い合わせください。手順をご案内します。'
    },
    ko: {
      brand: '파트너 성과', loading: '불러오는 중…', title: '추천 코드 {c}',
      e_incomplete_t: '링크가 완전하지 않습니다', e_incomplete: '링크에 필요한 정보가 빠져 있습니다. 보내 드린 전체 링크를 사용해 주세요.',
      e_invalid_t: '불러오지 못했습니다', e_invalid: '링크가 유효하지 않거나 중지되었습니다. 저희에게 문의해 주세요.',
      e_net_t: '연결 실패', e_net: '네트워크 오류입니다. 잠시 후 새로고침해 주세요.',
      sub: '코드 하나로 모든 앱 공통', sub_rate: ' · 수수료 {r}%', rate_chip: '수수료 {r}%',
      claim: '지금 받을 수 있는 금액', month: '이번 달 수수료', wait: '확정 대기 (30일 이내)', total: '누적 수수료',
      cta: '정산 신청하기', need: '{a}부터 받을 수 있습니다. {b} 남았습니다.', payflow: '정산 절차 보기',
      apps: '앱별', cum: '누적',
      clicks: '클릭', signups: '가입', rate: '가입률', orders: '결제', comm: '수수료',
      copy: '링크 복사', copied: '복사됨', copyfail: '길게 눌러 복사',
      note_new: '새 코드는 약 2시간 안에 모든 앱에서 활성화되며, 그 뒤에 이곳에 숫자가 표시됩니다.',
      note_link: '앱마다 전용 링크가 있습니다. 링크로 들어온 분에게는 코드가 자동 적용되어 연간 플랜과 평생 플랜이 10% 할인됩니다. 가입률 = 가입 수 ÷ 클릭 수.',
      camp: '기간 한정 세일', camp_on: '진행 중', camp_soon: '곧 시작',
      detail: '결제 내역', month_n: '이번 달 {n}건', payouts: '정산 내역', n_times: '{n}회',
      how: '수수료 계산 방법', how_tag: '규칙',
      r1: '추천받은 분의 첫 번째 실제 결제만 집계합니다. 무료 체험과 이후 갱신은 포함되지 않습니다. 환불된 주문은 제외됩니다.',
      r2: '수수료는 플랫폼 수수료를 뺀 금액을 기준으로 계산하므로 인앱 결제와 웹 결제의 비율이 다릅니다. 표시 금액은 예상치이며 실제 금액은 정산 기준입니다.',
      r3: '모든 앱의 수수료는 한 번에 받습니다. 30일 환불 기간이 지나면 받을 수 있는 금액에 더해집니다.',
      r4: '받을 수 있는 금액이 NT$1,000 이상이면 신청할 수 있습니다. 매월 정산하여 다음 달 15일까지 지급합니다(대만 은행 계좌, 대만 외 거주자는 PayPal).',
      r5: '정산을 받으려면 온라인으로 계약서에 서명하고 수취 계좌를 입력해야 합니다. 1회 정산은 NT$20,000 이내를 권장합니다. 초과하면 대만 법에 따라 10%가 원천징수됩니다.',
      r6: '클릭: 같은 사람은 30분에 한 번만 집계합니다. 클릭 집계는 2026년 10월에 시작되어, 그 전에 참여한 파트너는 가입률이 높게 나옵니다.',
      r7: '가입: 내 링크나 코드로 계정을 만든 사람 수입니다. 앱별 클릭과 가입은 하루에 한 번 갱신되어 조금 늦을 수 있습니다.',
      from: '시작일', to: '종료일', query: '조회', querying: '불러오는 중…',
      range_hint: '기간을 선택하면 그 기간의 모든 앱 결제 건수와 수수료를 볼 수 있습니다.',
      e_dates: '시작일과 종료일을 선택해 주세요.', e_order: '시작일은 종료일보다 늦을 수 없습니다.', e_query: '불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', e_conn: '연결에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      sum: '결제 <b>{n}</b>건 · 수수료 <b class="money">{a}</b>', per_app: '{app} {n}건 {a}',
      foot: '환불된 주문은 「환불됨」으로 표시되며 제외됩니다. 금액은 예상치이며 실제 금액은 정산 기준입니다.',
      p_lifetime: '평생', p_yearly_early_bird: '얼리버드 연간', p_yearly: '연간', p_monthly: '월간', p_group4_yearly: '그룹 연간', p_group4_lifetime: '그룹 평생',
      p_adjustment: '조정', p_adjust_default: '조정',
      s_web: '웹', s_paypal: '웹 · PayPal', s_app: '인앱 결제',
      st_void: '환불됨', st_paid: '지급 완료', st_locked: '수령 가능', st_pending: '확정 대기',
      paid_on: '{d} 지급 완료', pay_n: '{n}건', pay_claw: ' · 환불 {a} 차감',
      pay_pre: '이 중 {n}건({a})은 30일 환불 기간 중이었지만 먼저 지급했습니다. 이후 환불이 발생하면 다음 정산에서 차감하며, 따로 돌려주실 필요는 없습니다.',
      l_stayjp: '일본어', l_staykr: '한국어', l_staytw: '중국어', l_pollytalk: '영어', l_stayth: '태국어', l_ajolito: '스페인어', l_igelchen: '독일어', l_coquelet: '프랑스어', l_ruarua: '베트남어', l_polpetto: '이탈리아어',
      c_yearly: '연간', c_lifetime: '평생', c_left_on: '{n}일 남음', c_left_soon: '{n}일 후 시작', c_tz: '(대만 시간)',
      c_note: '세일 가격은 누구에게나 표시됩니다. 내 링크를 통한 결제에는 평소처럼 수수료가 지급됩니다.',
      pay_foreign: '정산 신청서는 현재 중국어로만 제공됩니다. 대만 외 거주 파트너에게는 PayPal로 지급합니다. 도움이 필요하면 문의해 주세요. 절차를 안내해 드립니다.'
    },
    vi: {
      brand: 'Kết quả đối tác', loading: 'Đang tải…', title: 'Mã giới thiệu {c}',
      e_incomplete_t: 'Liên kết chưa đầy đủ', e_incomplete: 'Liên kết này thiếu thông tin. Vui lòng dùng liên kết đầy đủ mà chúng tôi đã gửi.',
      e_invalid_t: 'Không tải được', e_invalid: 'Liên kết không hợp lệ hoặc đã bị tắt. Vui lòng liên hệ với chúng tôi.',
      e_net_t: 'Lỗi kết nối', e_net: 'Lỗi mạng. Vui lòng tải lại sau ít phút.',
      sub: 'Một mã dùng cho mọi ứng dụng', sub_rate: ' · hoa hồng {r}%', rate_chip: 'hoa hồng {r}%',
      claim: 'Có thể rút ngay', month: 'Tháng này', wait: 'Chờ xác nhận (30 ngày)', total: 'Tổng cộng',
      cta: 'Yêu cầu thanh toán', need: 'Bạn có thể rút từ {a}. Còn thiếu {b}.', payflow: 'Xem quy trình thanh toán',
      apps: 'Từng ứng dụng', cum: 'Số liệu tích lũy',
      clicks: 'Lượt nhấp', signups: 'Đăng ký', rate: 'Tỷ lệ đăng ký', orders: 'Đơn', comm: 'Hoa hồng',
      copy: 'Sao chép link', copied: 'Đã sao chép', copyfail: 'Nhấn giữ để sao chép',
      note_new: 'Mã mới sẽ có hiệu lực trên mọi ứng dụng trong khoảng 2 giờ. Sau đó số liệu sẽ hiển thị ở đây.',
      note_link: 'Mỗi ứng dụng có liên kết riêng. Người vào từ liên kết của bạn sẽ tự động được áp mã và giảm 10% cho gói năm và gói trọn đời. Tỷ lệ đăng ký = số đăng ký ÷ số lượt nhấp.',
      camp: 'Khuyến mãi có thời hạn', camp_on: 'Đang diễn ra', camp_soon: 'Sắp bắt đầu',
      detail: 'Chi tiết từng đơn', month_n: 'Tháng này {n} đơn', payouts: 'Lịch sử thanh toán', n_times: '{n} lần',
      how: 'Cách tính hoa hồng', how_tag: 'Quy tắc',
      r1: 'Chỉ tính lần thanh toán thật đầu tiên của người được giới thiệu. Dùng thử miễn phí và các lần gia hạn sau không được tính. Đơn đã hoàn tiền không được tính.',
      r2: 'Hoa hồng được tính trên số tiền sau khi trừ phí nền tảng, nên mua trong ứng dụng và mua trên web có tỷ lệ khác nhau. Số tiền hiển thị là ước tính; số tiền quyết toán mới là chính thức.',
      r3: 'Hoa hồng của mọi ứng dụng được trả chung. Sau 30 ngày hoàn tiền, đơn sẽ được cộng vào số tiền có thể rút.',
      r4: 'Khi số tiền có thể rút đạt NT$1,000, bạn có thể yêu cầu thanh toán. Chúng tôi quyết toán hằng tháng và trả trước ngày 15 tháng sau (tài khoản ngân hàng Đài Loan, hoặc PayPal nếu bạn sống ngoài Đài Loan).',
      r5: 'Để nhận tiền, bạn ký thỏa thuận hoa hồng trực tuyến và nhập tài khoản nhận tiền. Nên giữ mỗi lần rút dưới NT$20,000; vượt mức này, luật Đài Loan yêu cầu khấu trừ 10% thuế.',
      r6: 'Lượt nhấp: cùng một người chỉ tính một lần trong 30 phút. Việc đếm lượt nhấp bắt đầu từ tháng 10/2026, nên tỷ lệ đăng ký của đối tác tham gia trước đó sẽ cao hơn thực tế.',
      r7: 'Đăng ký: số người tạo tài khoản qua liên kết hoặc mã của bạn. Lượt nhấp và đăng ký của từng ứng dụng cập nhật mỗi ngày, có thể chậm một chút.',
      from: 'Từ ngày', to: 'Đến ngày', query: 'Xem', querying: 'Đang tải…',
      range_hint: 'Chọn ngày để xem số đơn và hoa hồng của mọi ứng dụng trong khoảng thời gian đó.',
      e_dates: 'Vui lòng chọn cả hai ngày.', e_order: 'Ngày bắt đầu không được sau ngày kết thúc.', e_query: 'Không tải được. Vui lòng thử lại sau.', e_conn: 'Lỗi kết nối. Vui lòng thử lại sau.',
      sum: '<b>{n}</b> đơn · hoa hồng <b class="money">{a}</b>', per_app: '{app} {n} đơn {a}',
      foot: 'Đơn đã hoàn tiền được đánh dấu và không được tính. Số tiền là ước tính; số tiền quyết toán mới là chính thức.',
      p_lifetime: 'Trọn đời', p_yearly_early_bird: 'Gói năm ưu đãi sớm', p_yearly: 'Gói năm', p_monthly: 'Gói tháng', p_group4_yearly: 'Gói năm nhóm', p_group4_lifetime: 'Trọn đời nhóm',
      p_adjustment: 'Điều chỉnh', p_adjust_default: 'điều chỉnh',
      s_web: 'Web', s_paypal: 'Web · PayPal', s_app: 'Trong ứng dụng',
      st_void: 'Đã hoàn tiền', st_paid: 'Đã trả', st_locked: 'Có thể rút', st_pending: 'Chờ xác nhận',
      paid_on: 'Đã trả ngày {d}', pay_n: '{n} đơn', pay_claw: ' · đã trừ hoàn tiền {a}',
      pay_pre: 'Trong đó {n} đơn ({a}) vẫn còn trong 30 ngày hoàn tiền nhưng đã được trả trước. Nếu sau này có hoàn tiền, khoản đó sẽ được trừ vào lần thanh toán sau. Bạn không cần gửi lại.',
      l_stayjp: 'Tiếng Nhật', l_staykr: 'Tiếng Hàn', l_staytw: 'Tiếng Trung', l_pollytalk: 'Tiếng Anh', l_stayth: 'Tiếng Thái', l_ajolito: 'Tiếng Tây Ban Nha', l_igelchen: 'Tiếng Đức', l_coquelet: 'Tiếng Pháp', l_ruarua: 'Tiếng Việt', l_polpetto: 'Tiếng Ý',
      c_yearly: 'Gói năm', c_lifetime: 'Trọn đời', c_left_on: 'còn {n} ngày', c_left_soon: 'bắt đầu sau {n} ngày', c_tz: '(giờ Đài Loan)',
      c_note: 'Mọi người đều thấy giá khuyến mãi. Đơn qua liên kết của bạn vẫn được tính hoa hồng.',
      pay_foreign: 'Biểu mẫu thanh toán hiện chỉ có tiếng Trung. Đối tác ngoài Đài Loan được trả qua PayPal. Nếu cần hỗ trợ, hãy liên hệ, chúng tôi sẽ hướng dẫn từng bước.'
    },
    id: {
      brand: 'Hasil mitra', loading: 'Memuat…', title: 'Kode referral {c}',
      e_incomplete_t: 'Tautan tidak lengkap', e_incomplete: 'Tautan ini kekurangan informasi. Gunakan tautan lengkap yang kami kirimkan.',
      e_invalid_t: 'Gagal memuat', e_invalid: 'Tautan tidak valid atau sudah dinonaktifkan. Silakan hubungi kami.',
      e_net_t: 'Koneksi gagal', e_net: 'Kesalahan jaringan. Muat ulang sebentar lagi.',
      sub: 'Satu kode untuk semua aplikasi', sub_rate: ' · komisi {r}%', rate_chip: 'komisi {r}%',
      claim: 'Bisa ditarik sekarang', month: 'Bulan ini', wait: 'Menunggu (30 hari)', total: 'Total',
      cta: 'Ajukan pencairan', need: 'Bisa ditarik mulai {a}. Kurang {b} lagi.', payflow: 'Lihat cara pencairan',
      apps: 'Per aplikasi', cum: 'Angka kumulatif',
      clicks: 'Klik', signups: 'Daftar', rate: 'Rasio daftar', orders: 'Transaksi', comm: 'Komisi',
      copy: 'Salin tautan', copied: 'Tersalin', copyfail: 'Tekan lama untuk menyalin',
      note_new: 'Kode baru aktif di semua aplikasi dalam waktu sekitar 2 jam. Setelah itu angka akan muncul di sini.',
      note_link: 'Setiap aplikasi punya tautan sendiri. Pembaca yang masuk lewat tautan Anda otomatis memakai kode Anda dan mendapat diskon 10% untuk paket tahunan dan seumur hidup. Rasio daftar = jumlah daftar ÷ jumlah klik.',
      camp: 'Promo terbatas', camp_on: 'Sedang berlangsung', camp_soon: 'Segera dimulai',
      detail: 'Rincian transaksi', month_n: '{n} bulan ini', payouts: 'Riwayat pencairan', n_times: '{n} kali',
      how: 'Cara menghitung komisi', how_tag: 'Aturan',
      r1: 'Hanya pembayaran nyata pertama dari pembaca yang dihitung. Uji coba gratis dan perpanjangan berikutnya tidak dihitung. Pesanan yang dikembalikan dananya tidak dihitung.',
      r2: 'Komisi dihitung dari jumlah setelah dipotong biaya platform, sehingga pembelian di aplikasi dan di web berbeda. Angka yang tampil adalah perkiraan; jumlah saat penyelesaian adalah yang final.',
      r3: 'Komisi dari semua aplikasi dibayar sekaligus. Setelah masa pengembalian dana 30 hari lewat, pesanan masuk ke saldo yang bisa ditarik.',
      r4: 'Saat saldo yang bisa ditarik mencapai NT$1,000, Anda bisa mengajukan pencairan. Kami menyelesaikan tiap bulan dan membayar sebelum tanggal 15 bulan berikutnya (rekening bank Taiwan, atau PayPal jika Anda tinggal di luar Taiwan).',
      r5: 'Untuk menerima pembayaran, Anda menandatangani perjanjian komisi secara daring dan mengisi rekening penerima. Sebaiknya tiap pencairan di bawah NT$20,000; di atas itu, hukum Taiwan mewajibkan pemotongan pajak 10%.',
      r6: 'Klik: orang yang sama dihitung sekali per 30 menit. Penghitungan klik dimulai Oktober 2026, sehingga rasio daftar mitra yang bergabung sebelumnya tampak lebih tinggi.',
      r7: 'Daftar: jumlah orang yang membuat akun lewat tautan atau kode Anda. Klik dan pendaftaran tiap aplikasi diperbarui setiap hari dan bisa sedikit terlambat.',
      from: 'Dari', to: 'Sampai', query: 'Cari', querying: 'Memuat…',
      range_hint: 'Pilih tanggal untuk melihat transaksi dan komisi semua aplikasi pada periode itu.',
      e_dates: 'Pilih kedua tanggal.', e_order: 'Tanggal mulai tidak boleh setelah tanggal akhir.', e_query: 'Gagal memuat. Coba lagi nanti.', e_conn: 'Koneksi gagal. Coba lagi nanti.',
      sum: '<b>{n}</b> transaksi · komisi <b class="money">{a}</b>', per_app: '{app} {n} · {a}',
      foot: 'Pesanan yang dikembalikan dananya ditandai dan tidak dihitung. Angka adalah perkiraan; jumlah saat penyelesaian adalah yang final.',
      p_lifetime: 'Seumur hidup', p_yearly_early_bird: 'Tahunan early bird', p_yearly: 'Tahunan', p_monthly: 'Bulanan', p_group4_yearly: 'Tahunan grup', p_group4_lifetime: 'Seumur hidup grup',
      p_adjustment: 'Penyesuaian', p_adjust_default: 'penyesuaian',
      s_web: 'Web', s_paypal: 'Web · PayPal', s_app: 'Dalam aplikasi',
      st_void: 'Dana dikembalikan', st_paid: 'Sudah dibayar', st_locked: 'Bisa ditarik', st_pending: 'Menunggu',
      paid_on: 'Dibayar {d}', pay_n: '{n} pesanan', pay_claw: ' · dipotong pengembalian {a}',
      pay_pre: '{n} di antaranya ({a}) masih dalam masa pengembalian dana 30 hari tetapi sudah dibayar lebih dulu. Jika nanti ada pengembalian dana, jumlahnya dipotong dari pencairan berikutnya. Anda tidak perlu mengirim balik.',
      l_stayjp: 'Jepang', l_staykr: 'Korea', l_staytw: 'Mandarin', l_pollytalk: 'Inggris', l_stayth: 'Thai', l_ajolito: 'Spanyol', l_igelchen: 'Jerman', l_coquelet: 'Prancis', l_ruarua: 'Vietnam', l_polpetto: 'Italia',
      c_yearly: 'Tahunan', c_lifetime: 'Seumur hidup', c_left_on: 'sisa {n} hari', c_left_soon: 'mulai {n} hari lagi', c_tz: '(waktu Taiwan)',
      c_note: 'Semua orang melihat harga promo. Transaksi lewat tautan Anda tetap mendapat komisi.',
      pay_foreign: 'Formulir pencairan saat ini hanya dalam bahasa Mandarin. Mitra di luar Taiwan dibayar lewat PayPal. Jika butuh bantuan, hubungi kami dan kami akan memandu Anda.'
    },
    th: {
      brand: 'ผลงานพาร์ตเนอร์', loading: 'กำลังโหลด…', title: 'รหัสแนะนำ {c}',
      e_incomplete_t: 'ลิงก์ไม่สมบูรณ์', e_incomplete: 'ลิงก์นี้ขาดข้อมูลบางส่วน กรุณาใช้ลิงก์เต็มที่เราส่งให้',
      e_invalid_t: 'โหลดไม่สำเร็จ', e_invalid: 'ลิงก์ไม่ถูกต้องหรือถูกปิดใช้งานแล้ว กรุณาติดต่อเรา',
      e_net_t: 'เชื่อมต่อไม่สำเร็จ', e_net: 'เครือข่ายมีปัญหา กรุณารีเฟรชอีกครั้งในอีกสักครู่',
      sub: 'รหัสเดียวใช้ได้ทุกแอป', sub_rate: ' · ค่าคอมมิชชัน {r}%', rate_chip: 'ค่าคอมมิชชัน {r}%',
      claim: 'ถอนได้ตอนนี้', month: 'เดือนนี้', wait: 'รอยืนยัน (30 วัน)', total: 'สะสมทั้งหมด',
      cta: 'ขอรับเงิน', need: 'ถอนได้เมื่อครบ {a} ขาดอีก {b}', payflow: 'ดูขั้นตอนการรับเงิน',
      apps: 'แยกตามแอป', cum: 'ตัวเลขสะสม',
      clicks: 'คลิก', signups: 'สมัคร', rate: 'อัตราสมัคร', orders: 'ยอดขาย', comm: 'ค่าคอมมิชชัน',
      copy: 'คัดลอกลิงก์', copied: 'คัดลอกแล้ว', copyfail: 'กดค้างเพื่อคัดลอก',
      note_new: 'รหัสใหม่จะใช้ได้ในทุกแอปภายในประมาณ 2 ชั่วโมง หลังจากนั้นตัวเลขจะเริ่มแสดงที่นี่',
      note_link: 'แต่ละแอปมีลิงก์ของตัวเอง ผู้อ่านที่เข้ามาจากลิงก์ของคุณจะได้รับรหัสของคุณอัตโนมัติ และได้ส่วนลด 10% สำหรับแพ็กเกจรายปีและแบบซื้อขาด อัตราสมัคร = จำนวนสมัคร ÷ จำนวนคลิก',
      camp: 'โปรโมชันจำกัดเวลา', camp_on: 'กำลังจัดอยู่', camp_soon: 'เร็ว ๆ นี้',
      detail: 'รายละเอียดแต่ละรายการ', month_n: 'เดือนนี้ {n} รายการ', payouts: 'ประวัติการจ่ายเงิน', n_times: '{n} ครั้ง',
      how: 'วิธีคิดค่าคอมมิชชัน', how_tag: 'กติกา',
      r1: 'นับเฉพาะการชำระเงินจริงครั้งแรกของผู้อ่าน การทดลองใช้ฟรีและการต่ออายุภายหลังไม่นับ รายการที่คืนเงินไม่นับ',
      r2: 'ค่าคอมมิชชันคิดจากยอดหลังหักค่าธรรมเนียมแพลตฟอร์ม การซื้อในแอปกับบนเว็บจึงต่างกัน ตัวเลขที่แสดงเป็นค่าประมาณ ยอดจริงยึดตามตอนสรุปยอด',
      r3: 'ค่าคอมมิชชันจากทุกแอปจ่ายรวมกัน เมื่อพ้นช่วงคืนเงิน 30 วัน รายการจะถูกนับรวมในยอดที่ถอนได้',
      r4: 'เมื่อยอดที่ถอนได้ถึง NT$1,000 คุณสามารถขอรับเงินได้ เราสรุปยอดทุกเดือนและจ่ายภายในวันที่ 15 ของเดือนถัดไป (บัญชีธนาคารไต้หวัน หรือ PayPal หากอยู่นอกไต้หวัน)',
      r5: 'การรับเงินต้องลงนามข้อตกลงค่าคอมมิชชันออนไลน์และกรอกบัญชีรับเงิน แนะนำให้ถอนครั้งละไม่เกิน NT$20,000 หากเกิน กฎหมายไต้หวันกำหนดให้หักภาษี ณ ที่จ่าย 10%',
      r6: 'คลิก: คนเดียวกันนับหนึ่งครั้งต่อ 30 นาที การนับคลิกเริ่มเดือนตุลาคม 2026 พาร์ตเนอร์ที่เข้าร่วมก่อนหน้านั้นจึงมีอัตราสมัครสูงกว่าความจริง',
      r7: 'สมัคร: จำนวนคนที่สร้างบัญชีผ่านลิงก์หรือรหัสของคุณ คลิกและการสมัครของแต่ละแอปอัปเดตวันละครั้ง อาจช้ากว่าจริงเล็กน้อย',
      from: 'ตั้งแต่', to: 'ถึง', query: 'ค้นหา', querying: 'กำลังโหลด…',
      range_hint: 'เลือกวันที่เพื่อดูยอดขายและค่าคอมมิชชันของทุกแอปในช่วงนั้น',
      e_dates: 'กรุณาเลือกวันที่ทั้งสองช่อง', e_order: 'วันเริ่มต้นต้องไม่หลังวันสิ้นสุด', e_query: 'โหลดไม่สำเร็จ กรุณาลองใหม่ภายหลัง', e_conn: 'เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่ภายหลัง',
      sum: '<b>{n}</b> รายการ · ค่าคอมมิชชัน <b class="money">{a}</b>', per_app: '{app} {n} รายการ {a}',
      foot: 'รายการที่คืนเงินจะถูกระบุไว้และไม่นับ ตัวเลขเป็นค่าประมาณ ยอดจริงยึดตามตอนสรุปยอด',
      p_lifetime: 'ซื้อขาด', p_yearly_early_bird: 'รายปีราคาพิเศษ', p_yearly: 'รายปี', p_monthly: 'รายเดือน', p_group4_yearly: 'รายปีแบบกลุ่ม', p_group4_lifetime: 'ซื้อขาดแบบกลุ่ม',
      p_adjustment: 'ปรับยอด', p_adjust_default: 'ปรับยอด',
      s_web: 'เว็บ', s_paypal: 'เว็บ · PayPal', s_app: 'ซื้อในแอป',
      st_void: 'คืนเงินแล้ว', st_paid: 'จ่ายแล้ว', st_locked: 'ถอนได้', st_pending: 'รอยืนยัน',
      paid_on: 'จ่ายแล้ว {d}', pay_n: '{n} รายการ', pay_claw: ' · หักเงินคืน {a}',
      pay_pre: 'ในจำนวนนี้ {n} รายการ ({a}) ยังอยู่ในช่วงคืนเงิน 30 วันแต่เราจ่ายให้ก่อน หากภายหลังมีการคืนเงิน จะหักจากการจ่ายครั้งถัดไป คุณไม่ต้องโอนคืน',
      l_stayjp: 'ภาษาญี่ปุ่น', l_staykr: 'ภาษาเกาหลี', l_staytw: 'ภาษาจีน', l_pollytalk: 'ภาษาอังกฤษ', l_stayth: 'ภาษาไทย', l_ajolito: 'ภาษาสเปน', l_igelchen: 'ภาษาเยอรมัน', l_coquelet: 'ภาษาฝรั่งเศส', l_ruarua: 'ภาษาเวียดนาม', l_polpetto: 'ภาษาอิตาลี',
      c_yearly: 'รายปี', c_lifetime: 'ซื้อขาด', c_left_on: 'เหลือ {n} วัน', c_left_soon: 'เริ่มในอีก {n} วัน', c_tz: '(เวลาไต้หวัน)',
      c_note: 'ทุกคนเห็นราคาโปรโมชัน ยอดขายผ่านลิงก์ของคุณยังได้ค่าคอมมิชชันตามปกติ',
      pay_foreign: 'แบบฟอร์มขอรับเงินตอนนี้มีเฉพาะภาษาจีน พาร์ตเนอร์นอกไต้หวันรับเงินผ่าน PayPal หากต้องการความช่วยเหลือ ติดต่อเราได้ เราจะแนะนำทีละขั้นตอน'
    }
  };

  function pick() {
    var codes = LANGS.map(function (x) { return x[0]; });
    var norm = function (raw) {
      var l = String(raw || '').toLowerCase();
      if (!l) return '';
      if (l.indexOf('zh') === 0) return 'zh-TW';
      if (l.indexOf('in') === 0) return 'id';   // 舊 Android 把印尼文報成 in
      var two = l.slice(0, 2);
      return codes.indexOf(two) >= 0 ? two : '';
    };
    var q = ''; try { q = new URLSearchParams(location.search).get('lang') || ''; } catch (e) {}
    var a = norm(q); if (a) return a;
    try { var s = norm(localStorage.getItem('kol_lang')); if (s) return s; } catch (e) {}
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) { var n = norm(list[i]); if (n) return n; }
    return 'zh-TW';
  }
  var lang = pick();
  function t(key, vars) {
    var s = (D[lang] && D[lang][key]);
    if (s == null || (s === '' && lang !== 'zh-TW' && key !== 'pay_foreign')) s = D.en[key];
    if (s == null) s = D['zh-TW'][key];
    if (s == null) return key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }
  function set(code) {
    try { localStorage.setItem('kol_lang', code); } catch (e) {}
    try { var u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.toString()); } catch (e) { location.reload(); }
  }
  // 其他頁(申請頁 partner.html)的字放在自己的檔案,用 add() 併進來,共用同一套語言判斷
  function add(more) { for (var l in more) { D[l] = D[l] || {}; for (var k in more[l]) D[l][k] = more[l][k]; } }
  // 把頁面上寫了 data-t="key" 的元素填成目前語言(data-t-attr 指定要填的屬性,例如 placeholder)
  function fill(root) {
    (root || document).querySelectorAll('[data-t]').forEach(function (el) {
      var a = el.getAttribute('data-t-attr'), v = t(el.getAttribute('data-t'));
      if (a) el.setAttribute(a, v); else el.innerHTML = v;
    });
  }
  window.KolI18n = { lang: lang, langs: LANGS, t: t, set: set, add: add, fill: fill };
})();
