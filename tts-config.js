// 語音檔位置設定(單一真相來源)。
//  TTS_BASE = ''      → 用本站相對路徑 audio/tts/<hash>.mp3(GitHub Pages,現況,零改動)
//  TTS_BASE = 'https://media.example.com/'  → 改走 CDN / Cloudflare R2
//     (尾端要有 /;R2 端沿用相同的 audio/tts/<hash>.mp3 路徑,直接把整個 audio/tts 資料夾同步上去即可)
// 所有播放點(app.html / listening.js / articles-ui.js / verbs.html / phrases.html)都改用 window.ttsUrl()。
window.TTS_BASE = window.TTS_BASE || '';
// Premium 自然語音(2026-10-30):Google Chirp 3 HD 全站預生成(scripts/tts/gen-google.mjs),檔在 repo 外、放 Cloudflare R2
// bucket stayjp-audio → tts-g/<voice>/<hash>.mp3(hash 與主音檔相同)。對話 A/B 兩聲線。
window.TTS_G_BASE = window.TTS_G_BASE || 'https://pub-5d0eefcfb05c46cdadedb702c907cab0.r2.dev/';
window.TTS_G_VOICES = { leda: 1, charon: 1 };
// 重產過的 Premium 音檔(2026-12-14):R2 上的檔是「永久快取」,同一個網址換了內容,聽過舊檔的人還是拿到舊的。
// 修正讀音後在這裡記 hash → 版次,網址尾巴加 ?r=版次 讓大家重新抓。(方/かた:兩個聲音原本都念成ほう)
window.TTS_G_REV = { '24d7060bada9': 2 };
// 2026-12-15 全單字重聽後重錄的 548 個(原本送漢字被念成別的讀音,改送假名):同樣掛版次 2
'008ab6cb26d8 00b6b1815f60 013216091448 017641a9e02c 026f93a60e31 027a68d4fa88 03c5579ac211 03daa0d54c7b 046e308a83ce 047f4f1da478 061ea5b1e1b9 062957be362f 06ead5fe45fa 07221d0bbef7 07647edf4d62 07c6f5dc6335 080e175767f2 0ab140fa5e10 0b15dce9d7b8 0b47afe026fa 0b898e3031a0 0b8ca084f572 0c4c4485220e 0cb6933ee4f5 0cf25e77a8c5 0dccb0d1ed04 0ea293f3f177 0f3003428c75 0f413e063e68 0f7ee445381b 103d103bb211 104a020151c2 104bfc305691 108f3b383705 11ebf7d71b3c 11ec7a0521bc 123327b698c8 1277892f1abf 128a2547e997 12a2d7bc3dc8 1348182fe5a3 136c56939b09 1379c8efa4e0 13b4f441784a 13e99496f626 140152499c99 1469235344c5 147c608d8595 14dfcca9d19a 14e55de1c5bf 15394ff1896b 157c11169b97 1617c208363f 16507e31f23b 1653bb84cdbe 170d07ce2788 17814767fa0e 178b2e0f4449 17eb4ed46555 1845a4ac0387 1898e640554b 1a6b2f7d33aa 1aa67512e619 1b7df364167f 1bbf7d927109 1be202a7cf32 1c5425dae8c9 1c9641e61f74 1cdcc8ce74f9 1d20a2ecf1b3 1d518f53dbc1 1e98246de5d0 1ecc559ba6b9 1efb98c7bad0 1f1f11e895e6 20b9314c1420 2237e9c8e7cf 22514a1e751f 225371f11b55 22f2449f5622 233aa4312f5e 23761cf56b83 24c839d3db6e 25605a500016 258ec5253af8 262e637305b5 26457a8b36ae 27bc4fa6c2c8 28ffac93071b 2a0f29eb6f56 2ad1d2ce9bd9 2af1048c046b 2af8263d079b 2bb93cf123d2 2c80d00dfe2e 2cd7a1ffc133 2d45d1464bf9 2d6a1f411dfa 2efc4be69e55 2fb84bb825f8 31819d13456b 31d021338a46 32bbc1994bd2 32ef80c4ef4b 348df70c3920 34ddb262df62 34eaaab147ff 35e78f55d014 36799e42919c 369152f0a1a5 39505733e76d 3a8db38a0319 3ab39dc89798 3b0992856e7e 3b2203c61384 3c20bd41e0ee 3c4fd66f89ff 3cdf2f777a8a 3ce0ee6f3f7a 3d103879a209 3d49323d7880 3edf7389c1df 3f60a01931a0 3f7da0d51c32 3fc695c6db6b 401bce689972 41a8cdfcccf5 41ef29943856 42512f3ad561 42e32b1907d7 4380c86e35bd 44b47957999d 455e765a40d8 455f1b41c681 469e92c9cf65 46ad9f8aa324 46f07ef7f6e2 46fed4265eaf 4789faabed32 478d2f9eb192 4900e85249ef 496924422271 49b7d489a1b3 49f9f92543b9 4a3def5f7244 4a7dea04d735 4af32d4d5017 4aff6d998bd0 4b7d9f764f41 4c19e0fe560d 4c21b32bbbc4 4c3dd6d11ea4 4c80b882a732 4d44c1df53e6 4d798087022b 4e7835dcde29 4ed945ede7d9 4f2f1b4ef01c 4f3fe974a6ee 4f7a107e2c3a 4fa8cbb22da4 4fc54f2afd36 503b4668f81e 50519e773468 506e44b00491 5073ac03aa6e 511568319a1b 5187e37becde 51ab2a84a4b2 51b5e1deb339 51c75c0e1825 5245a3a6d418 53c3ce4e7077 53fcde44fbd3 54207e4a72d3 5428f38f4626 54541f7f93bb 553091be7218 556ad67f43e1 557401870d30 558f9a557e21 569ee21092cc 574fa91c00b4 575b8a4d4f0e 578f0b66d9ab 58cff80f0512 59ab9ace8a8c 59ae313bc4da 59dbc1e9e6fe 5a63d4f14910 5b0994c6a0ae 5b8252a1e93f 5bb2b839dfcc 5c7d03cf4eeb 5db513704d5a 5eab28b03cc8 5f9cd8ff8881 5fa6ab69c29e 5fea347729d2 6050ddef7f07 6051a4573112 60ee2ca19dee 61057c97ff10 6107b27daef1 6133e265479c 615105121e51 61744c6f56d2 62ed7bf36445 633f25d2e17c 63e6fc48071b 65091c632581 655ecd2146cc 65b8c8e9536a 66a70945eb59 6719bb3e3b26 674d813647d1 6779715474f2 6890848279c5 6a50eb71743d 6adf7f50a3ce 6b20e2003a73 6b4ace03db43 6c04d9fdff31 6db1e1a12c1a 6e7fd8ba81e7 6ea91e77a38f 6f0d132fc9c6 6f4be337245e 6f66b3ceaddd 6fa4daf56188 7059968849c9 70bfcfd3c388 71c881f52590 72e3d76517d2 734f3ca139fa 73b5ce27f999 74d844a40dc1 74e24482563a 74f6c230c44d 75756491afbd 760a2689115a 7654b079264c 76becbfa46bb 76cd6c464cee 77b56df8933e 77f13f14ded5 792aa44be57a 795fef7c54ef 796fd1a3194e 79ed14be68f1 7ae575edafa3 7b02c1802455 7b473f28b399 7b807520080d 7c2801d3c395 7c83c9537d49 7c91a0354aae 7cf153d38c94 7d0c70c876f2 7ea822a7fe49 7eccfd2f6100 7ef6ee1e703f 7f0f1de22d39 80771520cf92 80bd3353c701 812f45bfcf7e 8137ccf10c89 81452b5012af 81b0f37c8c4c 81cd535c2aa5 8284ffe9475f 82edd929e3cf 82fa3da8ec13 830f39995bc5 832a0034ba56 842e932ff07b 84ed9d1f7ae2 853dd5814f1f 858bd466b03e 85a7646062c9 880f8f32ddd2 8873469f4064 89a6f35279f7 89db3626278c 8aa61a0b143a 8ab500b89257 8b1e437d8293 8b488f86df4f 8b627ea36849 8c84de305e45 8c899c9c07df 8ca1c2aca421 8d508c489c28 8f042b57271e 8f1925c5a6c6 8f2c473a488e 8f35f14aa670 8f4a10bd98f2 90bfda29ce88 910642ac7d40 91fcee310b85 926f550e0ee9 92978684f6b1 930d5613d78f 93ac964c9819 9403a2a8c8b7 946eff4b4d5e 94702ac7993f 94c7484359f6 9513fca4aa3d 9591430bbedd 959e4d121406 9669f32b0a4e 96c0329291c8 97eb99a0e001 9814ca4a7e41 994609ce2b1c 996592780727 99e3b6069132 9a5f26d46f97 9aa6c25b6372 9aaa86eeea90 9b006135911e 9b2edac90849 9b9371dc3f75 9ba74641145d 9cee5ad5e470 9d0468c64c13 9d821ca1ce9a 9d9c61248029 9e181bda51b7 9ef9c676155b a03f62ab14be a08fe64c819d a0daa2bc0496 a28a671e409c a2cc0aa9ad14 a2fb60dc877b a365723c8a29 a3fa9ae53578 a44883d4d68a a4a62068b577 a4dde59c0d80 a5c63232342f a5cd560a9895 a5ebd10a38c5 a61dde09e973 a64ef5a6fde7 a6ec787ba4e0 a7f60b915c0b a7ff75090088 a8216cdc3759 a871b5e374f2 a8b547bae2cf a8f7560f87fb a977eb250ad4 a9f231e900ce aabf42c03b7c ab03839588db ac1a08053ef6 ac61f98cb663 accbd6ddb743 ad7cf343f82a ae46c067334f aec6432b38b1 af874b7c2054 b0616f95ecef b1b8c69a750e b220abc97d53 b276dfeef63b b2930cf25258 b2bb7ac5bbea b2bfccdf434d b40045031518 b425a9325c0e b4e4cefe58e1 b5621209332b b60c856bd35a b643bf39f28e b6d01ba4c2a2 b7fcb69e81ba b92fad9758da b95da0807b74 b9693bbd7fd2 b9d17a430f06 ba1cb26ca5ad ba6a92ca9ac8 bbe4f63d68c6 bc27f59511a5 bcf877fea1ec bd2265f0c505 bd487055ce67 bd5275d9aec4 bd7348821bc5 bd819d204361 bd95645cc685 bd9bb9907b0a be025d798d94 bec3c1663299 beedb717029b bfbcaefdbada bffdbbdc97bb c06725a4a284 c0beaa3ed391 c0c02347466e c12c534c48f7 c15b3f5f2e3c c3315c88b565 c4f4b1bc48f3 c56f20c847af c5802b67af62 c589928ab417 c592c2a42242 c5a1d68745b2 c5b84f1f176b c68556995c92 c6a750254f29 c6bac3f914ae c6ccb0abe1dc c795a6946dbd c7de1dceaca1 c84f763b0c4b c88caa69262f c8dc2d63c277 c8ebc9e62edd c90c25500402 c9820ab66128 ca29242a75fe cab13a5406ab cac52239f5cd cb20f68e654c cc071bf57399 cc2bd1ff4eba cc3a966fed1a cc3f502444a3 cc64850fe97d ccba7316d0fb ccee0ea92605 cd432fd8b40c cde073c95a86 cec8f6d1e9c9 cf2ea20ef646 cf4d17f99d10 cffadb34d195 d06bcee5e81a d0b4e13e9d1c d11286558f5c d1b1ac771306 d2123d3e36c9 d22c50013741 d2882768b2ef d2c7cd181d53 d2d0678c8e4f d334fd1b3780 d3987081b3d0 d57771c2539a d5b928700db1 d5e8e142b7fe d67c214a5704 d7321d4ea417 d7acb06eb543 d7ca9f5c72cb d7dda7bb5a50 d8884055a488 d8c093720ad8 d97d79086dbb da947c89145c daafbd96bf38 dadfa3a392a6 dae2ca518f52 dbe62cd58330 dbebe56b2a56 dbeeca14a0c5 dccb8a828f6c dcd564edb4c5 ddd72946068d de82af55ba3d df0fbbe793d3 df3eb6c2ad9c df83dad7435c e07895e0be2c e0c90900fc75 e202c596bd3a e21533459712 e2a68bd0aeee e2d970611589 e30bd6d71baf e37121deba2f e3dca1c45ab9 e4a4e215f957 e548b66f2e5c e624ec256938 e6f20c767e92 e70e21612e70 e72b4887e041 e86c601e6866 e958a8bda3d9 e9c623f5db7f ea2eed804b7b eaa57037b32c eacba3376dd3 eb29c2633a1a eb8afc018da6 ebab179d4915 ec38c238272d ec40085c1b97 ed40559ac192 eda17f5f02af edea78abd78d ee8631a71d7c eeae999e9ad7 ef3810ce8ff6 f06f5cd74fdb f0d8e4dc1502 f143c5aceee4 f278c9bcc666 f2cf157b4103 f481f2bfa7a3 f5a2cde1bf5a f5bc8972ebea f60f54f9a573 f722c7609777 f7406f24800a f759576bae26 f7d5a97be830 f7f737516186 f83ef440f6f6 f897d276e34e f948d74e61a7 f94d69e6a406 f9b03ffd4d5c f9b6eb58970d fa93d501299f fad0a5779f83 fb10c22a1554 fb20193f276b fb70755dca45 fb9466972616 fc43deba0c52 fc8aa4fe81a6 fd889cca32ac fdac6cc36971 fe468d192fc2 fe5737bd9994 feaedb9ca0f8 ff252c8d8123 ff8249340656 ffae41748896'.split(' ').forEach(function (h) { window.TTS_G_REV[h] = 2; });
// 2026-12-18 例句讀音修正後重錄的 18 句(民の声/ドアの角/負の側面…):版次 2
'ced6e11944d5 8b76a2b1eb4b 08e1f17bb3dc 7b5bd4cd970e 17bfa205b207 f5ec8e9478ad f4572268efdf bb1351bd77d2 a3169e85abfb dbdecfa12872 ca5e81fe2081 e9dbae79ef4b 4ea2f425e198 6b2f5c7a43e5 ddb23a2d2344 b43853004832 d6e230ff510d 8e5931887839'.split(' ').forEach(function (h) { window.TTS_G_REV[h] = 2; });
// 2026-12-18 複合詞讀音修正後重錄的 14 句(航空会社/目覚まし時計/大一番…):版次 2
'16a6251203a0 682a3ce7f3c3 13c42f5cc294 7dec00f0feca 463e451b900f 22bcfe6de030 eaf7b08faab0 83528dcbf7ec f31f55403f20 10dfb7d8bd98 04020e0912aa b21f920f8696 6a527fabe1b9 e6f9d031db8d'.split(' ').forEach(function (h) { window.TTS_G_REV[h] = 2; });
// 2026-12-18 文章朗讀讀音修正後重錄的 23 句(保証会社/海の幸/歩いて十分…):版次 2
'816509bc6636 361bb80b55b2 8ae47a64175b 069c47ae8d1f 7ae7a106ee23 8f1c1a8257bc 1512ae8f876a a2cf38fc43ad f2dc59007e7c 45640ad92db0 698498bab816 e59ee2962cf1 9451e59a86e3 23bdc69865f4 7fb10159485f 7babeb6a41b6 709d65a48f6c 7c72aedbadf1 196be79a6e6a 09694c0f1ac7 d2cd0fa7a376 ab6b28821821 31c91ccb01da'.split(' ').forEach(function (h) { window.TTS_G_REV[h] = 2; });
// 2026-12-19 「日本」統一念にほん(237 句)＋聽力題讀音修正(34 句)重錄:版次 3(有些前面已經是 2)
'0039ead5a39c 01c2616c4065 042cc0675b94 042d7f63e13d 048612a4866c 048870107e8a 04f41e528bf0 085557e6aeb2 095c30382947 09694c0f1ac7 09a0ac4a00a8 09bff615bc18 0b1545635a50 0bdf0534aa22 0c5ab830dcbf 0cdb8a39f9c3 0e1c5c12aa55 0e6e05458502 10da81321bc0 1113addce13b 1140104530d8 11cec971e98b 125810a80cd8 138466adb756 14742d326f71 1524f8c93788 16a0017ea825 17e465711289 199ceaed8e83 1a0fbb5928d9 1a586a822281 1c3721eeec2d 1cd31400651a 1cf76f41c0f1 1cf91e79f8c0 1e4bf5bf663b 1f96435fd96a 20f955ac6720 211a12f07eb6 222fe411eb8c 223e624ede83 2287f4f8b562 228f72432dd3 2300e72e11c5 23225df35ffc 23865538ed83 256fef6aa39a 26062b53f7ba 267960d61e5e 284b2f97e0c3 28a9f9673fb2 296014b1686a 2a445cf55047 2a581077daa8 2bb47b67dada 2be5db223760 2cd34ac42a6d 2d4ea8ad8761 2d9bb2eb3501 2e055e7cd715 2e3a189fcd2b 2e5d1338f760 2f700449b9ce 2ffb5437a168 3067be1bb199 314dcb9f2394 31ef8fc2d25f 33040b7a57e3 36b61901b20b 3726b279115f 385f7a8251da 391d22a34385 3afa69b268b6 3bcc4b5e0dbd 3bcf72132a37 3bd2a5b8fd19 3bd45b14c7d7 3c36daa55b3d 3c4dd9c10645 3c8eef2e6f1a 3df47316588c 3e32a11440de 3ed2a9e3b737 4066ec1481c6 40e565a0e5cf 41e6f8b02296 42124b020628 4305a4764d1d 43e649885647 45b33871ffbd 4715072f7c09 47f361b16844 482faab7f705 485c8447a9b8 48c518d23dff 4977e8344501 4abb3208833a 4b7995eac048 4be1b57361d4 4ef0341746b1 5082159cc1ae 51d71a73db8b 51faeb87fee9 5316ef0df386 5356b3042d98 5421b4238985 556fcabea67e 56e5d5e0b430 570cdec9a572 5788b503f20a 5970cde777f0 5976253b02b2 5cf13d3b6e14 5eaf734d51ac 5ef6ea4ad50b 6024734f7f84 60cf3c180a75 618ecbb45e72 61e8a7a856da 620455a5fe9e 621e7813ed3a 62579d72c6f5 630e7be52f05 64fad304059a 68cfbe7d3308 69bb8965f28a 6b917dfab6eb 6b9dd633da9a 6bb166bf0495 6e891bcfd2d3 6fcdb18196f7 725f7578130c 72b74fb5e098 7301ad693490 73b523e2142b 7441afa06437 74c676846747 7618cfbb3c4d 770e246b0f48 788326e8a5c4 791d2348b14a 798331262ec5 7b218df57681 7b7f31d39c2e 7c014cefbb19 7c509ee9935c 7c6b06a5c721 7d14ff38f109 7de821c1a4a5 80aac44c5432 818ed9e52eef 81e3ae48c46a 826a0baf5565 8275fca48f5d 82a1ffb75f89 845226119bff 84850e0cc9a3 85beb7cc005b 865e0deb8c04 86a76c9bd81c 8715f3407a79 8983708d7bde 8a38d163e6f2 8c5e0b840b84 8c760208b77b 8cfec3950c15 8f28bdb167bb 93d0c42198de 93fd1d95ad97 944d36221437 948472d9b7e0 953bc2e32728 95e65020c3a5 96b931b1c369 9aa7d5eeb2f2 9ede7bc8508a 9f494c9116cf a22b301bac4d a26188717a48 a2ba4fd6e7a3 a2fbd4aae712 a324511f0e0a a3b8f7333caf a3d0568e07d1 a43da5049897 a48112971454 a677d5072ace a75486ba93c8 a87d88ebcee9 a92911e7ea89 a975dd67389c a9fbbf584a17 aa143e546aa4 ac4acae7796b ad7a2d1cdb30 ae76a52348c5 af94ccfbd0b2 b31f5d73a7f9 b36b1a71d1c5 b4127e353bdf b4d7e80dfadd b582ef94b7b1 b6ba0a5fcaa1 bb6fa6cfc066 bb77a0623dbb c0d44dbb14aa c0f1be71df12 c114c74a8d2b c159bb1db4e7 c3c9e2a9b7f8 c46314af29ec c64603f1b9e4 c6bcdaf427b9 c70df77153af c76e1883f00d c7d8fd0e9434 c81183de329c c85fc769595c c90163a7da23 c926e3063808 c9d8bfce30a4 c9daff4ffb48 cc761cb4432d cd579c8e4a04 cde2f11a8983 d01574210374 d096b6e2b0fd d0d1376f0fd9 d3358fbb1a5b d398d5269931 d3d9efbb3cc7 d3f484357959 d41cd129d7c6 d63ec9f5d86d d748bfae5524 d750a75a2e39 db9beab9dc92 dbb8dff8fbaa dc60d3d43117 dd2d97ce9171 dfa4f38d1c2b e0d016e09517 e10ee0674b74 e19cbaa4a00f e444005bfe48 e4b36709dc83 e59ee2962cf1 e5bb5e14c3c1 e5f1f062e3ab e6306982b542 e68a1be05272 e8d921793437 ebb8f77698fa ef75d7adacc9 f08cfc99c1fb f09468343dab f3647ac37e3c f38c8fc1e183 f4453a041369 f5ec8e9478ad f65ab1503976 f681d3f53b28 f8329b7abba5 f867bf4e0178 f8ce7709f220 f9550f47b996 fabd784ba2ca fbaeabacdedd fc54e16dde51 fff4dab39893'.split(' ').forEach(function (h) { window.TTS_G_REV[h] = 3; });
// 2026-12-19 其餘區塊(造句/每日故事/生活會話…)讀音修正重錄的 42 句:版次 3
'062d9fc1a053 0bdd37846d28 184b9bedbed0 3600374c0e6f 3d5e0eb935fc 3ed037df415e 5b9c0c31b8c1 5c79c9fda0a4 69a05e2ce758 6cca079cf97d 72c43951bd41 7b9d2d424bd5 8c1d315bb4df 8df689adcfd7 9851ddddbe6c 9b0f2059f849 9d9239dc116e 9e8c2dac0138 a2dfd1f03528 a81e6c540a63 b106db64ed02 b1b75b8f685d b1ea139ea992 b51e6b6b8a7a b991f3e98fed bcd8116f512b c17fae8445cd c818d053cf6c d73b3f6484cd d8f75b103930 d9a0c8d0e883 da7b945ecc71 db140af26695 db25e73eac9c dc7860528162 dee65eadb5e4 e0ad208ba0a0 e0b2c1c6f2fb e74af21283e5 ec7dec86cd22 f0170dead70c fc0d4a2215fe'.split(' ').forEach(function (h) { window.TTS_G_REV[h] = 3; });
// Premium 還沒產檔的句子(scripts/tts/gen-g-miss.mjs 自動維護,不要手改):這些一律給標準聲。
// 沒有這張表時,選自然語音的人在文章朗讀、聽力、打字等頁面會拿到不存在的網址 → 沒聲音。
window.TTS_G_MISS = {};
/*G_MISS_BEGIN*/'33985e2d7d6e 7441afa06437 ae17cfba8984'/*G_MISS_END*/.split(' ').forEach(function (h) { if (h) window.TTS_G_MISS[h] = 1; });
window.__ttsGFile = function (v, hash) { var r = window.TTS_G_REV[hash]; return window.TTS_G_BASE + 'tts-g/' + v + '/' + hash + '.mp3' + (r ? '?r=' + r : ''); };
window.TTS_G_FREE_PER_DAY = 10;   // (2026-12-18 Mia:20 → 10)免費版每天可用 Premium 聲音聽幾個不同音檔(試聽),之後自動退回標準聲
window.ttsVoice = function () { try { return localStorage.getItem('tts_voice') || '2'; } catch (e) { return '2'; } };
window.ttsIsG = function (v) { return !!window.TTS_G_VOICES[v || window.ttsVoice()]; };
// 有沒有 Premium:app.html 有 ToolQuota(要登入狀態)可以直接問;打字、動詞、會話這些獨立頁沒載 ToolQuota,
// 以前一律當成免費版(Premium 用戶在那些頁也只有試聽額度)→ 2026-12-18 改:在主程式確認過是 Premium 時記一個三天的記號,獨立頁讀它。
// 這只決定「播哪個音檔」,不是權限(音檔本來就是公開網址);真正的付費判斷仍在 ToolQuota / 後端。
window.ttsHasPremium = function () {
  try {
    if (window.STAYJP_NATIVE && window.STAYJP_NATIVE.isNativeApp && window.STAYJP_NATIVE.isPremium) return true;
    if (window.ToolQuota) {
      var gate = window.ToolQuota.shouldGate();
      try {
        if (gate) localStorage.removeItem('tts_prem_until');
        else if (window.ToolQuota.isPremium && window.ToolQuota.isPremium()) localStorage.setItem('tts_prem_until', String(Date.now() + 3 * 864e5));
      } catch (e) {}
      return !gate;
    }
    return +(localStorage.getItem('tts_prem_until') || 0) > Date.now();
  } catch (e) { return false; }
};
function __ttsGFreeState() {
  var d = new Date(), key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  var st = null; try { st = JSON.parse(localStorage.getItem('tts_g_free') || 'null'); } catch (e) {}
  if (!st || st.d !== key) st = { d: key, h: [], n: 0 };
  return st;
}
window.ttsGFreeLeft = function () { if (window.ttsHasPremium()) return Infinity; var st = __ttsGFreeState(); return Math.max(0, window.TTS_G_FREE_PER_DAY - st.h.length); };
// 免費版:今天前 N 個不同音檔放行;額度用完第一次 → 通知 StudyPlan 跳一次提示(一天一次)
window.ttsGAllowed = function (hash) {
  if (window.ttsHasPremium()) return true;
  try {
    var st = __ttsGFreeState();
    if (st.h.indexOf(hash) >= 0) return true;
    if (st.h.length < window.TTS_G_FREE_PER_DAY) { st.h.push(hash); localStorage.setItem('tts_g_free', JSON.stringify(st)); return true; }
    if (!st.n) { st.n = 1; localStorage.setItem('tts_g_free', JSON.stringify(st)); try { if (window.StudyPlan && window.StudyPlan.voiceTrialEnded) window.StudyPlan.voiceTrialEnded(); } catch (e) {} }
  } catch (e) {}
  return false;
};
// 試聽鈕用:不看 Premium、直接拿某聲音的網址
window.ttsGSampleUrl = function (v, hash) { return window.__ttsGFile(v, hash); };
window.ttsUrl = function (hash) {
  try {
    var v = localStorage.getItem('tts_voice');
    if (v && window.TTS_G_VOICES[v]) {
      if (!window.TTS_G_MISS[hash] && window.ttsGAllowed(hash)) return window.__ttsGFile(v, hash);
    } else if (v && v !== '2' && window.__TTS_V && window.__TTS_V[v] && window.__TTS_V[v][hash]) {
      // 舊多人聲(2026-09-17 VOICEVOX 8/13,只有 N5/N4):還設著的人照舊,選單已不列
      return (window.TTS_BASE || '') + 'audio/tts-v/' + v + '/' + hash + '.mp3';
    }
  } catch (e) {}
  return (window.TTS_BASE || '') + 'audio/tts/' + hash + '.mp3';
};
// 同音不同重音(2026-10-09):先生③/宣誓⓪ 共用「せんせい」音檔會唸錯 → 這些字用漢字當 key 播自己的音檔
// (audio/tts/homophones.js → __TTS_HW,由 scripts/tts/gen-homophones.mjs 產)。單字播音一律走這支取 key。
window.wordSpeakKey = function (it) {
  if (!it) return '';
  return (window.__TTS_HW && window.__TTS_HW[it.w]) ? it.w : (it.r || it.w || '');
};
