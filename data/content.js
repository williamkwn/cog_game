/* ==========================================================================
   病房長者訓練系統 — 核心內容設定檔（純繁體中文 / 精簡四大模組版）
   同事可使用同資料夾內的「editor.html（內容設定助手）」輕鬆修改並匯出覆蓋本檔案。
   ========================================================================== */

window.WARD_TRAINING_DATA = {
  "settings": {
    "hospitalTitle": "九龍醫院職業治療部",
    "appSubtitle": "病房長者訓練系統",
    "wardLocation": "九龍醫院",
    "wardLocationDetail": "",
    "defaultFontScale": 1,
    "defaultSpeechRate": 0.9,
    "autoRead": false,
    "soundEffects": true
  },
  "realityOrientation": [
    {
      "id": "ro-age",
      "type": "open",
      "question": "你今年幾多歲？",
      "hint": "請長者講出自己現時的歲數或出生年份，治療師可從旁溫和引導。",
      "image": "",
      "revealImage": ""
    },
    {
      "id": "ro-birthday",
      "type": "open",
      "question": "你的生日日期是幾月幾日？",
      "hint": "可引導長者講出新曆或農曆生日，以及過往慶祝生日的開心回憶。",
      "image": "media/images/ro/birthday-peach.jpg",
      "revealImage": ""
    },
    {
      "id": "ro-place",
      "type": "location",
      "question": "這裏是什麼地方？",
      "hint": "可提醒長者望一望病房環境或制服，再點擊「顯示答案」出示醫院相片核對。",
      "image": "",
      "revealImage": "media/images/ro/kowloon-hospital.jpg"
    },
    {
      "id": "ro-year",
      "type": "year",
      "question": "今年的年份是？",
      "hint": "系統會自動以平板現時年份與生肖作為參考答案。",
      "image": "",
      "revealImage": ""
    },
    {
      "id": "ro-season",
      "type": "season",
      "question": "現在是什麼季節？",
      "hint": "讓長者感受天氣冷暖並點選春、夏、秋、冬其中一項。",
      "image": "",
      "revealImage": ""
    },
    {
      "id": "ro-date",
      "type": "date",
      "question": "今天是幾月幾日？",
      "hint": "系統會自動讀取今日的月份與日期。",
      "image": "",
      "revealImage": ""
    },
    {
      "id": "ro-weekday",
      "type": "weekday",
      "question": "今天是星期幾？",
      "hint": "讓長者直接點選下方星期一至星期日按鈕。",
      "image": "",
      "revealImage": ""
    },
    {
      "id": "ro-time",
      "type": "time",
      "question": "現在是幾多點鐘？",
      "hint": "可先讓長者判斷是「上午」、「下午」或「晚上」，再按「顯示現時時間」核對。",
      "image": "",
      "revealImage": ""
    }
  ],
  "naming": {
    "categories": [
      {
        "id": "animals",
        "title": "動物",
        "prompt": "請問圖片（及聲音）是哪一種動物？",
        "items": [
          {
            "id": "ani-1",
            "image": "media/images/naming/animal-cat.jpg",
            "audio": "media/audio/animal-cat.mp3",
            "options": ["狗", "雞", "貓", "老虎", "鴨"],
            "answer": "貓"
          },
          {
            "id": "ani-2",
            "image": "media/images/naming/animal-dog.jpg",
            "audio": "media/audio/animal-dog.mp3",
            "options": ["狗", "雞", "貓", "老虎", "鴨"],
            "answer": "狗"
          },
          {
            "id": "ani-3",
            "image": "media/images/naming/animal-duck.jpg",
            "audio": "media/audio/animal-duck.mp3",
            "options": ["狗", "雞", "貓", "老虎", "鴨"],
            "answer": "鴨"
          },
          {
            "id": "ani-4",
            "image": "media/images/naming/animal-chicken.jpg",
            "audio": "media/audio/animal-chicken.mp3",
            "options": ["狗", "雞", "貓", "老虎", "鴨"],
            "answer": "雞"
          },
          {
            "id": "ani-5",
            "image": "media/images/naming/animal-tiger.jpg",
            "audio": "media/audio/animal-tiger.mp3",
            "options": ["狗", "雞", "貓", "老虎", "鴨"],
            "answer": "老虎"
          }
        ]
      },
      {
        "id": "transport",
        "title": "交通工具",
        "prompt": "請問圖片是哪一種交通工具？",
        "items": [
          {
            "id": "trn-1",
            "image": "media/images/naming/transport-taxi.jpg",
            "audio": "",
            "options": ["的士", "飛機", "渡輪", "巴士", "電車"],
            "answer": "的士"
          },
          {
            "id": "trn-2",
            "image": "media/images/naming/transport-bus.jpg",
            "audio": "",
            "options": ["的士", "飛機", "渡輪", "巴士", "電車"],
            "answer": "巴士"
          },
          {
            "id": "trn-3",
            "image": "media/images/naming/transport-plane.jpg",
            "audio": "",
            "options": ["的士", "飛機", "渡輪", "巴士", "電車"],
            "answer": "飛機"
          },
          {
            "id": "trn-4",
            "image": "media/images/naming/transport-ferry.jpg",
            "audio": "",
            "options": ["的士", "飛機", "渡輪", "巴士", "電車"],
            "answer": "渡輪"
          },
          {
            "id": "trn-5",
            "image": "media/images/naming/transport-tram.jpg",
            "audio": "",
            "options": ["的士", "飛機", "渡輪", "巴士", "電車"],
            "answer": "電車"
          }
        ]
      },
      {
        "id": "landmarks",
        "title": "香港地標",
        "prompt": "請問圖片是香港哪一個著名地點？",
        "items": [
          {
            "id": "lmk-1",
            "image": "media/images/naming/landmark-buddha.jpg",
            "audio": "",
            "options": ["天壇大佛", "山頂凌霄閣", "尖沙咀鐘樓", "金紫荊廣場", "維多利亞港"],
            "answer": "天壇大佛"
          },
          {
            "id": "lmk-2",
            "image": "media/images/naming/landmark-peak.jpg",
            "audio": "",
            "options": ["天壇大佛", "山頂凌霄閣", "尖沙咀鐘樓", "金紫荊廣場", "維多利亞港"],
            "answer": "山頂凌霄閣"
          },
          {
            "id": "lmk-3",
            "image": "media/images/naming/landmark-clocktower.jpg",
            "audio": "",
            "options": ["天壇大佛", "山頂凌霄閣", "尖沙咀鐘樓", "金紫荊廣場", "維多利亞港"],
            "answer": "尖沙咀鐘樓"
          },
          {
            "id": "lmk-4",
            "image": "media/images/naming/landmark-bauhinia.jpg",
            "audio": "",
            "options": ["天壇大佛", "山頂凌霄閣", "尖沙咀鐘樓", "金紫荊廣場", "維多利亞港"],
            "answer": "金紫荊廣場"
          },
          {
            "id": "lmk-5",
            "image": "media/images/naming/landmark-harbour.jpg",
            "audio": "",
            "options": ["天壇大佛", "山頂凌霄閣", "尖沙咀鐘樓", "金紫荊廣場", "維多利亞港"],
            "answer": "維多利亞港"
          }
        ]
      }
    ]
  },
  "calculation": {
    "currencies": {
      "coin1":   { "value": 1,   "label": "1 元硬幣",   "type": "coin", "image": "media/images/money/coin-1.png" },
      "coin2":   { "value": 2,   "label": "2 元硬幣",   "type": "coin", "image": "media/images/money/coin-2.png" },
      "coin5":   { "value": 5,   "label": "5 元硬幣",   "type": "coin", "image": "media/images/money/coin-5.png" },
      "coin10":  { "value": 10,  "label": "10 元硬幣",  "type": "coin", "image": "media/images/money/coin-10.png" },
      "note10":  { "value": 10,  "label": "10 元紙幣",  "type": "note", "image": "media/images/money/note-10.jpg" },
      "note20":  { "value": 20,  "label": "20 元紙幣",  "type": "note", "image": "media/images/money/note-20.jpg" },
      "note50":  { "value": 50,  "label": "50 元紙幣",  "type": "note", "image": "media/images/money/note-50.jpg" },
      "note100": { "value": 100, "label": "100 元紙幣", "type": "note", "image": "media/images/money/note-100.jpg" }
    },
    "questions": [
      { "id": "calc-1",  "items": ["coin1", "coin1"],   "options": [1, 2, 5],      "answer": 2 },
      { "id": "calc-2",  "items": ["coin2", "coin1"],   "options": [2, 3, 4],      "answer": 3 },
      { "id": "calc-3",  "items": ["coin2", "coin2"],   "options": [2, 3, 4],      "answer": 4 },
      { "id": "calc-4",  "items": ["coin2", "coin5"],   "options": [4, 6, 7],      "answer": 7 },
      { "id": "calc-5",  "items": ["coin5", "coin1"],   "options": [4, 6, 7],      "answer": 6 },
      { "id": "calc-6",  "items": ["coin5", "coin5"],   "options": [7, 10, 15],    "answer": 10 },
      { "id": "calc-7",  "items": ["coin5", "coin10"],  "options": [7, 10, 15],    "answer": 15 },
      { "id": "calc-8",  "items": ["note50", "note10"], "options": [60, 70, 100],  "answer": 60 },
      { "id": "calc-9",  "items": ["note50", "note20"], "options": [50, 70, 100],  "answer": 70 },
      { "id": "calc-10", "items": ["note20", "note100"],"options": [100, 110, 120],"answer": 120 }
    ]
  },
  "language": {
    "sets": [
      {
        "id": "lang-set-1",
        "title": "成語填充（第一組）",
        "items": [
          {
            "id": "idiom-1",
            "full": "指鹿為馬",
            "blankIndex": 3,
            "meaning": "比喻故意顛倒黑白、混淆是非。"
          },
          {
            "id": "idiom-2",
            "full": "一言九鼎",
            "blankIndex": 0,
            "meaning": "形容說話很有分量，一講出口大家都信服。"
          },
          {
            "id": "idiom-3",
            "full": "名列前茅",
            "blankIndex": 2,
            "meaning": "形容成績或者表現排在最前面。"
          },
          {
            "id": "idiom-4",
            "full": "按部就班",
            "blankIndex": 3,
            "meaning": "形容做事依照一定步驟同次序，有條不紊。"
          }
        ]
      },
      {
        "id": "lang-set-2",
        "title": "成語填充（第二組）",
        "items": [
          {
            "id": "idiom-5",
            "full": "杯弓蛇影",
            "blankIndex": 1,
            "meaning": "比喻因為多疑而自己嚇自己，疑神疑鬼。"
          },
          {
            "id": "idiom-6",
            "full": "披星戴月",
            "blankIndex": 1,
            "meaning": "形容早出晚歸，十分勤勞奔波。"
          },
          {
            "id": "idiom-7",
            "full": "破釜沉舟",
            "blankIndex": 2,
            "meaning": "比喻下定決心，不留後路，全力以赴。"
          },
          {
            "id": "idiom-8",
            "full": "未雨綢繆",
            "blankIndex": 0,
            "meaning": "比喻事前做好準備，防患於未然。"
          }
        ]
      }
    ]
  },
  "memory": {
    "presetSequences": [
      { "id": "mem-1", "label": "第一關（3 位數字）", "digits": "742" },
      { "id": "mem-2", "label": "第二關（4 位數字）", "digits": "6891" },
      { "id": "mem-3", "label": "第三關（5 位數字）", "digits": "53624" },
      { "id": "mem-4", "label": "第四關（6 位數字）", "digits": "251394" },
      { "id": "mem-5", "label": "第五關（7 位數字）", "digits": "8942601" }
    ]
  },
  "reminiscence": {
    "categories": [
      {
        "id": "items",
        "title": "懷舊物品",
        "items": [
          {
            "id": "rem-item-1",
            "title": "大哥大（水壺電話）",
            "image": "media/images/reminiscence/item-01-brick-phone.jpg",
            "prompts": [
              "你以前有冇見過或者用過呢種「大哥大」手提電話？",
              "當年拎住一部出街係咪好重、好威水？邊啲人多數會用？",
              "以前未有手提電話嗰陣，聯絡屋企人或者朋友係點搵人嘅？"
            ]
          },
          {
            "id": "rem-item-2",
            "title": "舊式鐵葉電風扇",
            "image": "media/images/reminiscence/item-02-vintage-fan.jpg",
            "prompts": [
              "屋企以前有冇用過呢類鐵造嘅電風扇？吹起上嚟係咪好涼又特別襟用？",
              "以前香港夏天未普及冷氣嗰陣，大家點樣消暑？",
              "細個有冇對住把風扇講嘢聽回音，或者成家人坐埋一齊吹風扇？"
            ]
          },
          {
            "id": "rem-item-3",
            "title": "傳呼機（Call 機）",
            "image": "media/images/reminiscence/item-03-pager.jpg",
            "prompts": [
              "你或者家人以前有冇掛過「Call 機」喺腰間？仲記唔記得點樣去覆機？",
              "以前係咪要搵街邊電話亭入一蚊銀打去傳呼台聽留言？",
              "有冇聽過或者用過「Call 機密碼」（例如 1314、520）？"
            ]
          },
          {
            "id": "rem-item-4",
            "title": "公雞碗（雞公碗）",
            "image": "media/images/reminiscence/item-04-rooster-bowl.jpg",
            "prompts": [
              "屋企以前係咪都有一套呢種公雞碗？用佢嚟食飯定飲湯最多？",
              "見到呢隻碗會唔會諗起以前食大排檔、雲吞麵或者屋企住家飯嘅味道？",
              "你最拿手或者最鍾意食邊幾味屋企小菜？"
            ]
          }
        ]
      },
      {
        "id": "toys",
        "title": "懷舊玩具",
        "items": [
          {
            "id": "rem-toy-1",
            "title": "挑竹籤（執竹籤）",
            "image": "media/images/reminiscence/toy-01-pickup-sticks.jpg",
            "prompts": [
              "細個有冇同兄弟姊妹或者街坊朋友玩過「挑竹籤」？",
              "仲記唔記得點玩？邊隻顏色嘅竹籤最高分？",
              "玩嗰陣最緊要係唔好郁到隔離啲籤，你以前玩得叻唔叻？"
            ]
          },
          {
            "id": "rem-toy-2",
            "title": "西瓜波",
            "image": "media/images/reminiscence/toy-02-watermelon-ball.jpg",
            "prompts": [
              "士多門口吊住一串串紅白間條嘅「西瓜波」，你以前有冇買過嚟玩？",
              "以前通常喺公園、屋邨走廊定沙灘踢西瓜波、拍波？",
              "當年買一個西瓜波大概幾多錢？"
            ]
          },
          {
            "id": "rem-toy-3",
            "title": "鐵皮上鏈機械人",
            "image": "media/images/reminiscence/toy-03-tin-robot.jpg",
            "prompts": [
              "見唔見過呢種扭上鏈就會行路嘅鐵皮機械人？",
              "以前香港係玩具王國，你或者親友有冇做過玩具廠或者穿膠花？",
              "你細個最寶貝、最開心收到嘅一件玩具係乜嘢？"
            ]
          },
          {
            "id": "rem-toy-4",
            "title": "東南西北（摺紙遊戲）",
            "image": "media/images/reminiscence/toy-04-paper-fortune.jpg",
            "prompts": [
              "仲記唔記得點摺「東南西北」？細個係咪成日用紙摺嚟同同學仔玩？",
              "入面多數會寫啲乜嘢字（例如皇帝、乞兒、唱歌、跳樓）？",
              "除咗東南西北，以前仲會用紙摺咩玩意（例如紙飛機、紙船、紙鶴）？"
            ]
          },
          {
            "id": "rem-toy-5",
            "title": "挑花繩",
            "image": "media/images/reminiscence/toy-05-cats-cradle.jpg",
            "prompts": [
              "一條紅繩或者橡筋圈就可以兩個人輪流「挑花繩」，你以前有冇玩過？",
              "仲記唔記得挑出過邊啲花款（例如星星、漁網、吊床、降落傘）？",
              "以前冇電話冇平板，放學後最鍾意同朋友仔喺街邊玩咩遊戲？"
            ]
          }
        ]
      },
      {
        "id": "snacks",
        "title": "懷舊小食",
        "items": [
          {
            "id": "rem-snack-1",
            "title": "紅豆砵仔糕",
            "image": "media/images/reminiscence/snack-01-put-chai-ko.jpg",
            "prompts": [
              "你鍾意食黃糖定白糖砵仔糕？鍾唔鍾意多啲紅豆？",
              "以前用兩支竹籤「篤」住個砵仔糕喺街邊行住食，仲記唔記得幾錢一個？",
              "以前經過小販檔聞到蒸糕嘅香味係咪特別開心？"
            ]
          },
          {
            "id": "rem-snack-2",
            "title": "雞蛋仔與格仔餅",
            "image": "media/images/reminiscence/snack-02-egg-waffle.jpg",
            "prompts": [
              "雞蛋仔同格仔餅，你鍾意邊樣多啲？格仔餅要唔要落牛油、花生醬、煉奶同砂糖？",
              "以前炭爐燒出嚟嘅雞蛋仔係咪特別香脆？",
              "你以前多數同邊個一齊買呢啲街頭小食當下午茶？"
            ]
          },
          {
            "id": "rem-snack-3",
            "title": "花占餅（肚臍餅）",
            "image": "media/images/reminiscence/snack-03-iced-gem.jpg",
            "prompts": [
              "以前食花占餅，你係先咬咗上面粒彩色糖霜，定成粒放入口食？",
              "以前係咪去士多或者餅店一磅磅咁秤嚟買，仲裝喺大玻璃樽入面？",
              "除咗花占餅，以前士多仲有邊款餅乾或者糖果係你最鍾意食？"
            ]
          },
          {
            "id": "rem-snack-4",
            "title": "叮叮糖",
            "image": "media/images/reminiscence/snack-04-ding-ding-candy.jpg",
            "prompts": [
              "聽唔聽過小販用鐵鑿「叮叮叮」敲打賣「叮叮糖」嘅聲音？",
              "以前一聽到「叮叮」聲係咪即刻衝出街買？食落去係咪好香薑味又黐牙？",
              "仲記唔記得其他街邊叫賣聲（例如飛機欖、豆腐花、炒栗子）？"
            ]
          }
        ]
      }
    ]
  },
  "cogGame": {
    "title": "反應力訓練活動",
    "description": "3D 立體認知刺激與反應力遊戲（花園向日葵、海底小丑魚、星空火箭），配合干擾物抑制練習。",
    "entry": "cog-game/index.html"
  }
};
