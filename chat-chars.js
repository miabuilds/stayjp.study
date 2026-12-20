/* 角色聊天(2026-12-20):跟固定的角色聊天,每場一個小任務(三個目標)。顯示用的字都在這裡。
 * 人設、說話方式與難度在後端(functions/src/speak-chat.ts 的 CHAT_CHARS),前端只送角色代號與情境代號。
 * 圖:images/chars/<代號>-bg.webp(直式背景)、<代號>-<情境>-bg.webp(情境自己的背景,沒有就用主圖)、
 *     <代號>.jpg(頭像)、<代號>-smile/shy/wow/think.jpg(表情頭像)、<代號>-<情境>-th.jpg(情境縮圖)。
 * 每個字串是 [繁中, 英文];畫面上用 enOr(繁中, 英文) 取字(簡中自動轉、其他語言查語言包,沒有就退英文)。
 * hi = 角色介紹頁的一句招呼 [日文, 繁中, 英文],跟試聽音檔 images/chars/<代號>-hello.mp3 念的是同一句。
 * voice 是 ttsSpeak 的聲音代號;lv 是這位角色說話的最低/最高等級(後端同一組數字)。r 開頭的情境是戀愛情境。 */
(function () {
  // _T(繁中, 英文) 只是把兩個字包成 [繁中, 英文];寫成函式呼叫是為了讓 scripts/gen-l10n.mjs 掃得到、產出韓越印泰的翻譯
  var _T = function (zh, en) { return [zh, en]; };
  var CH_CHARS = {
    koharu: { n: "小春", yomi: "こはる", voice: "koharu", hi: ["いらっしゃいませ。お好きな席へどうぞ。今日は寒いですね、あたたかいコーヒーはいかがですか？"].concat(_T("歡迎光臨。請坐喜歡的位子。今天好冷呢,來杯熱咖啡怎麼樣?", "Welcome. Please sit wherever you like. It is cold today, how about a hot coffee?")), lv: ["N5", "N4"], c: "#C98F6B",
      d: _T("23 歲・喫茶店店員", "23 · Café clerk"),
      one: _T("溫柔有耐心,講話慢慢的,重要的字會再說一次", "Gentle and patient. Speaks slowly and repeats the key words"),
      tag: _T("新手推薦", "Great for beginners"),
      scene: _T("下午三點,巷子裡的老喫茶店。小春在吧台後面擦杯子,看到你進來,笑著抬起頭。", "Three in the afternoon at an old café down the lane. Koharu is polishing cups behind the counter. She looks up and smiles as you walk in."),
      mis: [
        { id: "m1", t: _T("點一杯飲料", "Order a drink"), g: [_T("打招呼", "Say hello"), _T("點一杯喝的", "Order a drink"), _T("道謝或說再見", "Say thanks or goodbye")] },
        { id: "m2", t: _T("請她推薦", "Ask for a recommendation"), g: [_T("問她推薦什麼", "Ask what she recommends"), _T("說你喜歡的口味", "Say what flavours you like"), _T("決定要點什麼", "Decide your order")] },
        { id: "m3", t: _T("聊聊自己", "Talk about yourself"), g: [_T("說你從哪裡來", "Say where you're from"), _T("說你為什麼學日文", "Say why you're learning Japanese"), _T("問她一個問題", "Ask her a question")] },
      ] },
    aoi: { n: "葵", yomi: "あおい", voice: "aoi", hi: ["あ、来た来た！今日の授業どうだった？ねえ、このあと一緒にお昼食べに行かない？"].concat(_T("啊,來了來了!今天的課怎麼樣?欸,等一下要不要一起去吃午餐?", "Oh, there you are! How was class today? Hey, want to grab lunch together after this?")), lv: ["N5", "N1"], c: "#7FA8D9",
      d: _T("20 歲・大學生", "20 · University student"),
      one: _T("活潑又好奇,用朋友之間的輕鬆口氣(タメ口)聊天", "Lively and curious. Chats in casual speech, the way friends do"),
      tag: _T("日常聊天・タメ口", "Everyday chat · casual speech"),
      scene: _T("下課了,校園的銀杏道上都是人。同一堂課的葵看到你,揮著手跑過來。", "Class is over and the ginkgo-lined path is full of students. Aoi from your class spots you and runs over, waving."),
      mis: [
        { id: "m1", t: _T("認識新朋友", "Make a new friend"), g: [_T("自我介紹", "Introduce yourself"), _T("問她念什麼系", "Ask what she studies"), _T("說一個你的興趣", "Share one of your hobbies")] },
        { id: "m2", t: _T("約週末出去", "Plan the weekend"), g: [_T("問她週末都做什麼", "Ask what she does on weekends"), _T("提議一起去哪裡", "Suggest going somewhere together"), _T("約好時間", "Agree on a time")] },
        { id: "m3", t: _T("最近迷上什麼", "What you're into lately"), g: [_T("說你最近在看的動畫、劇或在聽的歌", "Mention an anime, show or song you're into"), _T("問她喜歡什麼", "Ask what she likes"), _T("對她說的話有回應", "React to what she says")] },
        { id: "r1", t: _T("約她去夏日祭典", "Ask her to the summer festival"),
          sc: _T("最近跟葵越來越聊得來。傍晚下課,兩個人在車站前剛好遇到。你有點在意她。", "You and Aoi have been talking a lot lately. In the evening after class you bump into her in front of the station. You kind of like her."),
          g: [_T("問她週末有沒有空", "Ask if she's free this weekend"), _T("邀她一起去祭典", "Invite her to the festival"), _T("說跟她在一起很開心", "Say you enjoy spending time with her")] },
        { id: "r2", t: _T("第一次約會", "First date"),
          sc: _T("祭典的晚上。葵穿著浴衣,手上拿著蘋果糖,在一整排燈籠下等你。她看起來也有點害羞。", "The night of the festival. Aoi is waiting under the lanterns in a yukata, candy apple in hand. She looks a little shy too."),
          g: [_T("稱讚她的浴衣", "Compliment her yukata"), _T("問她想吃什麼或玩什麼", "Ask what she'd like to eat or play"), _T("提議等一下一起看煙火", "Suggest watching the fireworks together")] },
        { id: "r3", t: _T("說出心意", "Tell her how you feel"),
          sc: _T("祭典快結束了。兩個人站在河堤上,夜空開始放煙火。氣氛很好。", "The festival is winding down. The two of you stand on the riverbank as fireworks light up the sky. The mood is just right."),
          g: [_T("說跟她在一起很開心", "Say you love being with her"), _T("告訴她你喜歡她", "Tell her you like her"), _T("問她的心意", "Ask how she feels")] },
      ] },
    ren: { n: "蓮", yomi: "れん", voice: "ren", hi: ["お疲れさまです。わからないことがあったら、いつでも聞いてくださいね。"].concat(_T("辛苦了。有不懂的地方,隨時都可以問我喔。", "Good work today. If there is anything you are not sure about, ask me anytime.")), lv: ["N4", "N1"], c: "#6F8FB5",
      d: _T("27 歲・公司前輩", "27 · Senior colleague"),
      one: _T("沉穩可靠的前輩,陪你練職場上有禮貌的說法和敬語", "A calm, dependable senior. Practise polite workplace Japanese and keigo with him"),
      tag: _T("職場・敬語", "Workplace · keigo"),
      scene: _T("早上九點的辦公室,大家剛坐下來。隔壁座位的蓮前輩發現你,站起來跟你點頭打招呼。", "Nine in the morning at the office, everyone just settling in. Ren, the senior at the next desk, notices you, stands up and nods hello."),
      mis: [
        { id: "m1", t: _T("上班第一天", "First day at work"), g: [_T("有禮貌地自我介紹", "Introduce yourself politely"), _T("問一件工作上的事", "Ask one work question"), _T("有禮貌地道謝", "Thank him politely")] },
        { id: "m2", t: _T("約前輩吃午餐", "Lunch with your senior"), g: [_T("問他平常午餐怎麼吃", "Ask how he usually has lunch"), _T("邀他一起吃", "Suggest eating together"), _T("確認時間或地點", "Confirm the time or place")] },
        { id: "m3", t: _T("請教工作", "Ask for help"), g: [_T("有禮貌地開口", "Politely ask for help"), _T("說明哪裡不懂", "Explain what you don't understand"), _T("確認之後道謝", "Confirm and thank him")] },
        { id: "r1", t: _T("下班後約他吃飯", "Ask him to dinner after work"),
          sc: _T("最近跟蓮前輩很聊得來。下班時間,在電梯口剛好遇到他。你有點在意他。", "You and Ren have been getting along really well lately. At the end of the day you run into him by the elevator. You kind of like him."),
          g: [_T("問他下班後有沒有空", "Ask if he's free after work"), _T("約他吃晚餐", "Invite him to dinner"), _T("聊想吃什麼", "Talk about what you'd like to eat")] },
        { id: "r2", t: _T("第一次約會", "First date"),
          sc: _T("週末,第一次約會。兩個人站在水族館的大水槽前面。蓮比上班的時候放鬆很多。", "The weekend, your first date. You stand together in front of the big tank at the aquarium. Ren is far more relaxed than at work."),
          g: [_T("打招呼,說今天很開心", "Greet him and say you're happy today"), _T("聊喜歡的魚或海洋生物", "Talk about a fish or sea creature you like"), _T("提議逛完之後去哪裡", "Suggest where to go afterwards")] },
        { id: "r3", t: _T("說出心意", "Tell him how you feel"),
          sc: _T("約會結束的晚上,兩個人走在掛滿燈飾的街上。天氣很冷,氣氛很好。", "The evening after your date, the two of you walk down a street covered in winter lights. It's cold, and the mood is just right."),
          g: [_T("說跟他在一起很開心", "Say you love being with him"), _T("告訴他你喜歡他", "Tell him you like him"), _T("問他的心意", "Ask how he feels")] },
      ] },
  };
  var CH_UI = {
    title: _T("跟角色聊天", "Chat with a character"),
    sub: _T("選一個人、選一個情境,邊聊邊完成三個小目標", "Pick someone and a situation, then hit three small goals as you chat"),
    mis: _T("任務", "Mission"),
    done: _T("任務完成!", "Mission complete!"),
    fic: _T("角色都是虛構人物,由 AI 扮演", "All characters are fictional and played by AI"),
    pick: _T("選一個情境", "Pick a situation"),
    lock: _T("完成上一個情境就會打開", "Finish the previous one to unlock"),
    rom: _T("戀愛", "Romance"),
    romnote: _T("戀愛情境是虛構的對話練習", "Romance situations are fictional conversation practice"),
    you: _T("學習者", "Learner"),
    open: _T("看看她", "Meet her"), openM: _T("看看他", "Meet him"),
    hear: _T("聽聽聲音", "Hear the voice"),
    lvl: _T("說話程度", "Speaking level"),
    close: _T("關閉", "Close"),
    next: _T("聊下一個情境", "Next situation"),
    again: _T("同一個情境再聊一次", "Try this one again"),
    left: _T("還差 {n} 個目標", "{n} goal(s) to go"),
  };
  window.CH_CHARS = CH_CHARS; window.CH_UI = CH_UI;
})();
