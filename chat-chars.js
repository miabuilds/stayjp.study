/* 角色聊天(2026-12-20):跟固定的角色聊天,每場一個小任務(三個目標)。顯示用的字都在這裡。
 * 人設、說話方式與難度在後端(functions/src/speak-chat.ts 的 CHAT_CHARS),前端只送角色代號與情境代號。
 * 圖:images/chars/<代號>-bg.webp(直式背景)、<代號>-<情境>-bg.webp(情境自己的背景,沒有就用主圖)、
 *     <代號>.jpg(頭像)、<代號>-smile/shy/wow/think.jpg(表情頭像)、<代號>-<情境>-th.jpg(情境縮圖)。
 * 每個字串是 [繁中, 英文];畫面上用 enOr(繁中, 英文) 取字(簡中自動轉、其他語言查語言包,沒有就退英文)。
 * hi = 角色介紹頁的一句招呼 [日文, 繁中, 英文],跟試聽音檔 images/chars/<代號>-hello.mp3 念的是同一句。
 * op = 這個情境的固定開場白(2026-12-23):jp 台詞、kana 整句讀音、tr [繁中, 英文] 翻譯、h 兩句「你可以這樣回」[日文, [繁中, 英文]]。
 *      預錄音檔 images/chars/open/<代號>-<情境>.mp3 念的是同一句(改了 jp 要重錄:scripts/gen-char-open-audio.mjs)。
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
        { id: "m1", op: { jp: "いらっしゃいませ。こんにちは！お飲み物は何にしますか？", kana: "いらっしゃいませ。こんにちは！おのみものはなににしますか？", tr: _T("歡迎光臨,你好!想喝點什麼呢?", "Welcome, hello! What would you like to drink?"), h: [["こんにちは。コーヒーをください。", _T("你好。請給我咖啡。", "Hello. A coffee, please.")], ["こんにちは。おすすめは何ですか？", _T("你好。有什麼推薦的嗎?", "Hello. What do you recommend?")]] }, t: _T("點一杯飲料", "Order a drink"), g: [_T("打招呼", "Say hello"), _T("點一杯喝的", "Order a drink"), _T("道謝或說再見", "Say thanks or goodbye")] },
        { id: "m2", op: { jp: "いらっしゃいませ。メニューをどうぞ。何か飲みたいものはありますか？", kana: "いらっしゃいませ。メニューをどうぞ。なにかのみたいものはありますか？", tr: _T("歡迎光臨。這是菜單,請看。有想喝的東西嗎?", "Welcome. Here is the menu. Is there anything you would like to drink?"), h: [["おすすめは何ですか？", _T("有什麼推薦的嗎?", "What do you recommend?")], ["まだわかりません。人気のメニューは何ですか？", _T("我還不知道。人氣的是哪一個?", "I'm not sure yet. What is popular?")]] }, t: _T("請她推薦", "Ask for a recommendation"), g: [_T("問她推薦什麼", "Ask what she recommends"), _T("說你喜歡的口味", "Say what flavours you like"), _T("決定要點什麼", "Decide your order")] },
        { id: "m3", op: { jp: "こんにちは。今日はお店が静かですね。お客さんは、どちらから来ましたか？", kana: "こんにちは。きょうはおみせがしずかですね。おきゃくさんは、どちらからきましたか？", tr: _T("你好。今天店裡很安靜呢。請問你是從哪裡來的?", "Hello. The café is quiet today. Where are you from?"), h: [["台湾から来ました。", _T("我從台灣來的。", "I'm from Taiwan.")], ["こんにちは。日本語を勉強しています。", _T("你好。我在學日文。", "Hello. I'm studying Japanese.")]] }, t: _T("聊聊自己", "Talk about yourself"), g: [_T("說你從哪裡來", "Say where you're from"), _T("說你為什麼學日文", "Say why you're learning Japanese"), _T("問她一個問題", "Ask her a question")] },
      ] },
    aoi: { n: "葵", yomi: "あおい", voice: "aoi", hi: ["あ、来た来た！今日の授業どうだった？ねえ、このあと一緒にお昼食べに行かない？"].concat(_T("啊,來了來了!今天的課怎麼樣?欸,等一下要不要一起去吃午餐?", "Oh, there you are! How was class today? Hey, want to grab lunch together after this?")), lv: ["N5", "N1"], c: "#7FA8D9",
      d: _T("20 歲・大學生", "20 · University student"),
      one: _T("活潑又好奇,用朋友之間的輕鬆口氣(タメ口)聊天", "Lively and curious. Chats in casual speech, the way friends do"),
      tag: _T("日常聊天・タメ口", "Everyday chat · casual speech"),
      scene: _T("下課了,校園的銀杏道上都是人。同一堂課的葵看到你,揮著手跑過來。", "Class is over and the ginkgo-lined path is full of students. Aoi from your class spots you and runs over, waving."),
      mis: [
        { id: "m1", op: { jp: "あ、同じ授業の人だよね？私、葵。よろしくね！名前、なんていうの？", kana: "あ、おなじじゅぎょうのひとだよね？わたし、あおい。よろしくね！なまえ、なんていうの？", tr: _T("啊,你是同一堂課的對吧?我是葵,請多指教!你叫什麼名字?", "Oh, you're in my class, right? I'm Aoi. Nice to meet you! What's your name?"), h: [["うん、よろしくね。葵は何を勉強してるの？", _T("嗯,請多指教。葵是念什麼的?", "Yeah, nice to meet you. What do you study, Aoi?")], ["よろしく！私は音楽が好きなんだ。", _T("請多指教!我喜歡音樂。", "Nice to meet you! I like music.")]] }, t: _T("認識新朋友", "Make a new friend"), g: [_T("自我介紹", "Introduce yourself"), _T("問她念什麼系", "Ask what she studies"), _T("說一個你的興趣", "Share one of your hobbies")] },
        { id: "m2", op: { jp: "おつかれ！やっと授業終わったね。もうすぐ週末だけど、何か予定ある？", kana: "おつかれ！やっとじゅぎょうおわったね。もうすぐしゅうまつだけど、なにかよていある？", tr: _T("辛苦啦!課終於上完了。快週末了,你有什麼計畫嗎?", "Hey! Class is finally over. The weekend's almost here. Got any plans?"), h: [["まだないよ。葵は週末、いつも何してるの？", _T("還沒有耶。葵週末都在做什麼?", "Not yet. What do you usually do on weekends?")], ["ないよ。よかったら一緒にどこか行かない？", _T("沒有喔。要不要一起去哪裡走走?", "Nope. Want to go somewhere together?")]] }, t: _T("約週末出去", "Plan the weekend"), g: [_T("問她週末都做什麼", "Ask what she does on weekends"), _T("提議一起去哪裡", "Suggest going somewhere together"), _T("約好時間", "Agree on a time")] },
        { id: "m3", op: { jp: "おつかれ！ねえ、最近なにかハマってるものある？", kana: "おつかれ！ねえ、さいきんなにかハマってるものある？", tr: _T("辛苦啦!欸,你最近有沒有迷上什麼?", "Hey! So, are you really into anything lately?"), h: [["最近、アニメをよく見てるよ。", _T("我最近常看動畫。", "I've been watching a lot of anime lately.")], ["音楽かな。葵は何が好き？", _T("音樂吧。葵喜歡什麼?", "Music, I guess. What do you like, Aoi?")]] }, t: _T("最近迷上什麼", "What you're into lately"), g: [_T("說你最近在看的動畫、劇或在聽的歌", "Mention an anime, show or song you're into"), _T("問她喜歡什麼", "Ask what she likes"), _T("對她說的話有回應", "React to what she says")] },
        { id: "r1", op: { jp: "あ、偶然！今、帰るところ？", kana: "あ、ぐうぜん！いま、かえるところ？", tr: _T("啊,好巧!你正要回家嗎?", "Oh, what a coincidence! Are you heading home?"), h: [["うん。葵、今週末はひま？", _T("嗯。葵,這個週末有空嗎?", "Yeah. Aoi, are you free this weekend?")], ["そうだよ。会えてうれしいな。", _T("對啊。能遇到妳好開心。", "Yeah. I'm glad I ran into you.")]] }, t: _T("約她去夏日祭典", "Ask her to the summer festival"),
          sc: _T("最近跟葵越來越聊得來。傍晚下課,兩個人在車站前剛好遇到。你有點在意她。", "You and Aoi have been talking a lot lately. In the evening after class you bump into her in front of the station. You kind of like her."),
          g: [_T("問她週末有沒有空", "Ask if she's free this weekend"), _T("邀她一起去祭典", "Invite her to the festival"), _T("說跟她在一起很開心", "Say you enjoy spending time with her")] },
        { id: "r2", op: { jp: "あ、来た！こっちこっち。浴衣、着てきたんだけど…どうかな？", kana: "あ、きた！こっちこっち。ゆかた、きてきたんだけど…どうかな？", tr: _T("啊,來了!這邊這邊。我穿了浴衣來…怎麼樣?", "Oh, you're here! Over here. I wore a yukata… what do you think?"), h: [["すごく似合ってるよ。", _T("非常適合妳。", "It really suits you.")], ["きれいだね。何か食べたいものある？", _T("好漂亮。有想吃的東西嗎?", "It's beautiful. Is there anything you want to eat?")]] }, t: _T("第一次約會", "First date"),
          sc: _T("祭典的晚上。葵穿著浴衣,手上拿著蘋果糖,在一整排燈籠下等你。她看起來也有點害羞。", "The night of the festival. Aoi is waiting under the lanterns in a yukata, candy apple in hand. She looks a little shy too."),
          g: [_T("稱讚她的浴衣", "Compliment her yukata"), _T("問她想吃什麼或玩什麼", "Ask what she'd like to eat or play"), _T("提議等一下一起看煙火", "Suggest watching the fireworks together")] },
        { id: "r3", op: { jp: "花火、きれいだね…。今日、一緒に来られてよかった。楽しかった？", kana: "はなび、きれいだね…。きょう、いっしょにこられてよかった。たのしかった？", tr: _T("煙火好漂亮喔…。今天能一起來真好。你玩得開心嗎?", "The fireworks are so pretty… I'm glad we came together today. Did you have fun?"), h: [["うん、葵と一緒にいると楽しいよ。", _T("嗯,跟葵在一起很開心。", "Yeah, I have fun when I'm with you.")], ["すごく楽しかった。あのね、話したいことがあるんだ。", _T("非常開心。那個,我有話想跟妳說。", "So much fun. Hey, there's something I want to tell you.")]] }, t: _T("說出心意", "Tell her how you feel"),
          sc: _T("祭典快結束了。兩個人站在河堤上,夜空開始放煙火。氣氛很好。", "The festival is winding down. The two of you stand on the riverbank as fireworks light up the sky. The mood is just right."),
          g: [_T("說跟她在一起很開心", "Say you love being with her"), _T("告訴她你喜歡她", "Tell her you like her"), _T("問她的心意", "Ask how she feels")] },
      ] },
    ren: { n: "蓮", yomi: "れん", voice: "ren", hi: ["お疲れさまです。わからないことがあったら、いつでも聞いてくださいね。"].concat(_T("辛苦了。有不懂的地方,隨時都可以問我喔。", "Good work today. If there is anything you are not sure about, ask me anytime.")), lv: ["N4", "N1"], c: "#6F8FB5",
      d: _T("27 歲・公司前輩", "27 · Senior colleague"),
      one: _T("沉穩可靠的前輩,陪你練職場上有禮貌的說法和敬語", "A calm, dependable senior. Practise polite workplace Japanese and keigo with him"),
      tag: _T("職場・敬語", "Workplace · keigo"),
      scene: _T("早上九點的辦公室,大家剛坐下來。隔壁座位的蓮前輩發現你,站起來跟你點頭打招呼。", "Nine in the morning at the office, everyone just settling in. Ren, the senior at the next desk, notices you, stands up and nods hello."),
      mis: [
        { id: "m1", op: { jp: "おはようございます。今日から入った方ですよね。私は蓮です。お名前を聞いてもいいですか？", say: "おはようございます。今日から入った方ですよね。私は、れんです。お名前を聞いてもいいですか？", kana: "おはようございます。きょうからはいったかたですよね。わたしはれんです。おなまえをきいてもいいですか？", tr: _T("早安。你是今天新來的同事吧。我是蓮。可以告訴我你的名字嗎?", "Good morning. You're the one starting today, aren't you? I'm Ren. May I ask your name?"), h: [["おはようございます。今日からお世話になります。よろしくお願いします。", _T("早安。從今天起要請您多關照了。請多指教。", "Good morning. I'm starting today. I look forward to working with you.")], ["はじめまして。よろしくお願いします。私の席はどこですか？", _T("初次見面,請多指教。請問我的座位在哪裡?", "Nice to meet you. Where is my desk?")]] }, t: _T("上班第一天", "First day at work"), g: [_T("有禮貌地自我介紹", "Introduce yourself politely"), _T("問一件工作上的事", "Ask one work question"), _T("有禮貌地道謝", "Thank him politely")] },
        { id: "m2", op: { jp: "お疲れさまです。もうすぐお昼ですね。午前中の仕事はどうでしたか？", kana: "おつかれさまです。もうすぐおひるですね。ごぜんちゅうのしごとはどうでしたか？", tr: _T("辛苦了。快中午了呢。早上的工作還順利嗎?", "Good work. It's almost lunchtime. How did your morning go?"), h: [["お疲れさまです。蓮さんはいつもお昼はどうしていますか？", _T("辛苦了。蓮前輩平常午餐都怎麼吃?", "Good work. What do you usually do for lunch, Ren?")], ["大丈夫でした。よかったら、お昼をご一緒しませんか？", _T("還順利。方便的話,要不要一起吃午餐?", "It went fine. Would you like to have lunch together?")]] }, t: _T("約前輩吃午餐", "Lunch with your senior"), g: [_T("問他平常午餐怎麼吃", "Ask how he usually has lunch"), _T("邀他一起吃", "Suggest eating together"), _T("確認時間或地點", "Confirm the time or place")] },
        { id: "m3", op: { jp: "お疲れさまです。仕事には慣れましたか？何か困っていることはありませんか？", kana: "おつかれさまです。しごとにはなれましたか？なにかこまっていることはありませんか？", tr: _T("辛苦了。工作習慣了嗎?有沒有什麼困擾的地方?", "Good work. Have you settled in? Is there anything you're having trouble with?"), h: [["すみません、少し教えていただけますか？", _T("不好意思,可以請教您一下嗎?", "Excuse me, could you help me with something?")], ["お忙しいところすみません。この資料の作り方がわかりません。", _T("百忙之中打擾了。我不知道這份資料怎麼做。", "Sorry to bother you. I don't understand how to prepare this document.")]] }, t: _T("請教工作", "Ask for help"), g: [_T("有禮貌地開口", "Politely ask for help"), _T("說明哪裡不懂", "Explain what you don't understand"), _T("確認之後道謝", "Confirm and thank him")] },
        { id: "r1", op: { jp: "あ、お疲れさまです。今日はもう終わりですか？", kana: "あ、おつかれさまです。きょうはもうおわりですか？", tr: _T("啊,辛苦了。今天已經忙完了嗎?", "Oh, good work today. Are you done for the day?"), h: [["お疲れさまです。蓮さん、このあとお時間ありますか？", _T("辛苦了。蓮前輩,等一下有時間嗎?", "Good work. Ren, do you have time after this?")], ["はい、終わりました。よかったら、一緒に晩ご飯に行きませんか？", _T("對,忙完了。方便的話,要不要一起去吃晚餐?", "Yes, I'm done. Would you like to get dinner together?")]] }, t: _T("下班後約他吃飯", "Ask him to dinner after work"),
          sc: _T("最近跟蓮前輩很聊得來。下班時間,在電梯口剛好遇到他。你有點在意他。", "You and Ren have been getting along really well lately. At the end of the day you run into him by the elevator. You kind of like him."),
          g: [_T("問他下班後有沒有空", "Ask if he's free after work"), _T("約他吃晚餐", "Invite him to dinner"), _T("聊想吃什麼", "Talk about what you'd like to eat")] },
        { id: "r2", op: { jp: "こんにちは。今日は来てくれてありがとうございます。…少し緊張しますね。水族館はよく来ますか？", kana: "こんにちは。きょうはきてくれてありがとうございます。…すこしきんちょうしますね。すいぞくかんはよくきますか？", tr: _T("你好。謝謝你今天來。…有點緊張呢。你常來水族館嗎?", "Hello. Thank you for coming today. …I'm a little nervous. Do you come to the aquarium often?"), h: [["こんにちは。今日は一緒に来られてうれしいです。", _T("你好。今天能一起來很開心。", "Hello. I'm happy we could come together today.")], ["久しぶりに来ました。私はペンギンが好きです。", _T("我很久沒來了。我喜歡企鵝。", "It's been a while. I like penguins.")]] }, t: _T("第一次約會", "First date"),
          sc: _T("週末,第一次約會。兩個人站在水族館的大水槽前面。蓮比上班的時候放鬆很多。", "The weekend, your first date. You stand together in front of the big tank at the aquarium. Ren is far more relaxed than at work."),
          g: [_T("打招呼,說今天很開心", "Greet him and say you're happy today"), _T("聊喜歡的魚或海洋生物", "Talk about a fish or sea creature you like"), _T("提議逛完之後去哪裡", "Suggest where to go afterwards")] },
        { id: "r3", op: { jp: "イルミネーション、きれいですね。今日は本当に楽しかったです。寒くないですか？", kana: "イルミネーション、きれいですね。きょうはほんとうにたのしかったです。さむくないですか？", tr: _T("燈飾好漂亮呢。今天真的很開心。你會冷嗎?", "The lights are beautiful. I really enjoyed today. Aren't you cold?"), h: [["大丈夫です。蓮さんと一緒にいると楽しいです。", _T("沒關係。跟蓮前輩在一起很開心。", "I'm fine. I enjoy being with you, Ren.")], ["私も楽しかったです。あの、伝えたいことがあります。", _T("我也很開心。那個,我有話想跟你說。", "I enjoyed it too. Um, there's something I'd like to tell you.")]] }, t: _T("說出心意", "Tell him how you feel"),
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
