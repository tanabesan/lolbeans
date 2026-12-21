// ==UserScript==
// @name         LOL.ex ver1.04
// @namespace    http://tampermonkey.net/
// @version      1.04
// @description  LOLBeans extension
// @author       ユウキ / Yuki
// @match        https://lolbeans.io/*
// @match        https://bean.lol/*
// @match        https://obby.lol/*
// @match        https://s.lolbeans.io/*
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @connect      s.lolbeans.io
// @connect      translate.googleapis.com
// @run-at       document-start
// @updateURL    https://tanabesan.github.io/lolbeans/lolex/main.user.js
// @downloadURL  https://tanabesan.github.io/lolbeans/lolex/main.user.js
// ==/UserScript==

(function () {
    'use strict';

    const SCRIPT_VERSION = '1.04';
    const LOLEX_ABOUT_URL = 'https://tanabesan.github.io/lolbeans/lolex/about.html';   // 更新履歴・LOL.exについてのページ

    const STORAGE = {
        VIDEO:          'yt-videoId',
        PLAYLIST:       'yt-playlistId',
        TIME:           'yt-last-time',
        BACKGROUND:     'customBackgroundUrl',
        BG_LIST:        'customBackgroundList',
        BG_RANDOM:      'lolex-bg-random-each',
        BG_FOREST:      'lolex-bg-forest',
        IS_VISIBLE:     'yt-is-visible',
        LOOP:           'yt-loop',
        SHUFFLE:        'yt-shuffle',
        AIR_MOVE_AUTO:  'airMoveAutoSwitchEnabled',
        LANGUAGE:       'lolex-language',
        PRIMARY_COLOR:  'lolex-primary-color',
        SECONDARY_COLOR:'lolex-secondary-color',
        YT_COLLAPSED:   'yt-collapsed',
        VOLUME:         'yt-volume',
        BAR_VISIBLE:    'yt-card-visible',
        YT_HOTKEY:      'lolex-yt-hotkey',
        FLOAT_BTN:      'lolex-yt-float-btn',
        YT_ENABLED:     'lolex-yt-enabled',
        // ★ キー表示機能
        KEYDISPLAY_ENABLED: 'lolex-keydisplay-enabled',
        KEYDISPLAY_KEYS:    'lolex-keydisplay-keys',
        KEYDISPLAY_POS:     'lolex-keydisplay-pos',
        // ★ チャット自動翻訳
        CHAT_TR:            'lolex-chat-translate',
    };

    const DEFAULT = {
        PRIMARY:   '#FF00FF',
        SECONDARY: '#00FFFF',
        BG_URLS: [
            'https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?w=1280&q=80',
            'https://images.unsplash.com/photo-1550859492-d5da9d8e45f3?w=1280&q=80',
            'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1280&q=80',
            'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1280&q=80',
            'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=1280&q=80',
            'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=1280&q=80',
        ],
        // ★ キー表示機能のデフォルトキー一覧 (WASD + Space + マウス左右)
        KEYDISPLAY_KEYS: [
            { code: 'KeyW',      label: 'W' },
            { code: 'KeyA',      label: 'A' },
            { code: 'KeyS',      label: 'S' },
            { code: 'KeyD',      label: 'D' },
            { code: 'Space',     label: 'SPACE' },
            { code: 'MouseLeft', label: 'L' },
            { code: 'MouseRight',label: 'R' },
        ],
    };

    // ------------------------------------------------------------------------------------------------
    //  ユーティリティ
    // ------------------------------------------------------------------------------------------------
    const getStoredBool  = (key, fallback = false) => { const v = localStorage.getItem(key); return v === null ? fallback : v === 'true'; };
    const setStoredBool  = (key, value) => localStorage.setItem(key, String(Boolean(value)));
    const getStoredFloat = (key, fallback = 0) => { const v = parseFloat(localStorage.getItem(key)); return isNaN(v) ? fallback : v; };

    let player           = null;
    let isApiReady       = false;
    let saveTimeInterval = null;
    let initCompleted    = false;
    let currentVideoId   = localStorage.getItem(STORAGE.VIDEO);
    let lastTime         = getStoredFloat(STORAGE.TIME, 0);
    let _cachedLang      = null;

    // ------------------------------------------------------------------------------------------------
    //  コースデータ
    // ------------------------------------------------------------------------------------------------
    const COURSES = [
        { id: 'beacon-bay',    keyword: 'BeaconBay',          message: '🚨 Beacon Bay 🚨',         displayName: 'Beacon Bay' },
        { id: 'boulder-hill',  keyword: 'BoulderHill',        message: '🐛 Boulder Hill 🐛',       displayName: 'Boulder Hill' },
        { id: 'circus-contest',keyword: 'CircusContest',      message: '🎪 Circus Contest 🎪',     displayName: 'Circus Contest' },
        { id: 'devils-trick',  keyword: 'DevilsTrick',        message: "👿 Devil's Trick 👿",      displayName: "Devils Trick" },
        { id: 'dash-cup',      keyword: 'FastRace',           message: '🏆 Dash Cup 🏆',           displayName: 'Dash Cup' },
        { id: 'escape-tsunami',keyword: 'EscapeTsunami',      message: '🌊 Escape Tsunami 🌊',     displayName: 'Escape Tsunami' },
        { id: 'gravity-gates', keyword: 'GravityGates',       message: '🌌 Gravity Gates 🌌',      displayName: 'Gravity Gates' },
        { id: 'hammer-ville',  keyword: 'HammerVille',        message: '🍩 Hammer Ville 🍩',       displayName: 'Hammer Ville' },
        { id: 'jungle-temple', keyword: 'JungleTemple',       message: '🐍 Jungle Temple 🐍',      displayName: 'Jungle Temple' },
        { id: 'kittie-kegs',   keyword: 'KittieKegs',         message: '🐱 Kittie Kegs 🙀',        displayName: 'Kittie Kegs' },
        { id: 'lava-lake',     keyword: 'FloorIsLava',        message: '🌋 Lava Lake 🌋',          displayName: 'Lava Lake' },
        { id: 'mecha-maze',    keyword: 'MechaMaze',          message: '🤖 Mecha Maze 🤖',         displayName: 'Mecha Maze' },
        { id: 'mill-valley',   keyword: 'MillValley',         message: '🌾 Mill Valley 🍃',        displayName: 'Mill Valley' },
        { id: 'monster-manor', keyword: 'MonsterManor',       message: '🎃 Monster Manor 💀',      displayName: 'Monster Manor' },
        { id: 'neon-city',     keyword: 'NeonCity',           message: '🏢 Neon City 👾',          displayName: 'Neon City' },
        { id: 'polar-path',    keyword: 'PolarPath',          message: '🧊 Polar Path 🧊',         displayName: 'Polar Path' },
        { id: '123-red-light', keyword: 'RedLightGreenLight', message: '🦑 1-2-3 Red Light 🦑',    displayName: '1-2-3 Red Light' },
        { id: 'nasty-seals',   keyword: 'NastySeals',         message: '🦑 Nasty Seals 🦑',        displayName: 'Nasty Seals' },
        { id: 'rickety-run',   keyword: 'RicketyRun',         message: '🟦 Rickety Run 🟪',        displayName: 'Rickety Run' },
        { id: 'risky-cliffs',  keyword: 'RiskyCliffs',        message: '🎅 Risky Cliffs 🎅',       displayName: 'Risky Cliffs' },
        { id: 'shark-park',    keyword: 'SharkPark',          message: '🦈 Shark Park 🦈',         displayName: 'Shark Park' },
        { id: 'silly-slide',   keyword: 'SillySlide',         message: '🛝 Silly Slide 🛝',        displayName: 'Silly Slide' },
        { id: 'spiky-slopes',  keyword: 'SpikySlopes',        message: '🔨 Spiky Slopes 🔨',       displayName: 'Spiky Slopes' },
        { id: 'splash-dash',   keyword: 'SplashDash',         message: '🏊 Splash Dash 🏊',        displayName: 'Splash Dash' },
        { id: 'tumble-town',   keyword: 'TumbleTown',         message: '✋ Tumble Town ✋',        displayName: 'Tumble Town' },
        { id: 'tricky-traps',  keyword: 'TrickyTraps',        message: '🎁 Tricky Traps 🎁',       displayName: 'Tricky Traps' },
        { id: 'ufo-attack',    keyword: 'UFOAttack',          message: '🛸 UFO Attack 🛸',         displayName: 'UFO Attack' },
    ];

    // ------------------------------------------------------------------------------------------------
    //  言語辞書
    // ------------------------------------------------------------------------------------------------
    const LANG_DATA = {
        ja: {
            tabTitle:            `LOL.ex v${SCRIPT_VERSION}`,
            discordInvite:       'Discordサーバーに参加する',
            latestUpdates:       '最新アップデート情報',
            updateInfo:          '・クイックメニュー(Alt+Q)をアイコン中心のデザインにしました(「?」でショートカット一覧)。<br>・ペットをゲームの世界の中に出せるようにしました(自分のビーンの後ろをついてきます)。<br>・ショートカットを「Alt+頭文字」にそろえ、設定画面は矢印キーでカテゴリを切り替えられるようにしました。<br>・コース別のAir Moveの初期値をオンにしました(一覧にない新しいコースも、最初はオンになります)。',
            language:            '言語',
            airMoveAutoSwitch:   'Air Move 自動切り替え全体制御',
            enableAutoSwitch:    'Air Move 自動切り替え機能を有効化',
            autoSwitchOff:       '[OFFの場合]: コースが変わってもAir Moveの状態は変わりません (手動設定を維持)。',
            autoSwitchOn:        '[ONの場合]: コースが変わるたびに「コース別設定」に基づいてAir Moveが自動で切り替わります。',
            courseSettings:      'コース別 Air Move ON/OFF設定',
            courseSettingLabel:  'の Air Move設定:',
            on:                  'ON',
            off:                 'OFF',
            visualCustomization: '視覚カスタマイズ',
            backgroundColor:     'カスタム背景画像のURLリスト',
            apply:               'リストからランダムに適用',
            resetToDefault:      'デフォルトのリストに戻す',
            shuffleBackground:   'ランダム背景を適用 (シャッフル)',
            addFile:             'ファイルから追加',
            bgForest:            'ロビーの背景を、川の流れる森(動くドット絵・タップで反応)にする',
            bgRandomEach:        'ページを開くたびに背景を変える',
            photoLabel:          '写真',
            resetColors:         'カラーをデフォルトに戻す',
            resetColorConfirm:   'UIカラー設定をデフォルトの紫・シアンに戻します。よろしいですか？',
            backgroundNote:      '「リストを編集」で管理されている画像がランダムに適用されます。',
            primaryColor:        'UIメインカラー',
            secondaryColor:      'UIサブカラー',
            editList:            'リストを編集',
            modalTitle:          '背景URLリストの編集',
            addUrl:              '画像URLをここに入力...',
            add:                 '追加',
            save:                '保存して閉じる',
            close:               '閉じる',
            previewError:        'プレビュー不可',
            resetListConfirm:    'リストをデフォルトに戻します。よろしいですか？',
            ytSettings:          'YouTube BGMプレイヤー設定',
            loop:                'ループ再生',
            shuffle:             'プレイリストをシャッフル',
            ytNote:              'ループ/シャッフル設定は、次回の動画/プレイリスト読み込み時に適用されます。',
            ytInputPlaceholder:  'YouTube URL or ID を入力して Enter',
            ytLoadButton:        'Load',
            ytInvalidUrl:        '無効なYouTube URLまたはIDです。',
            ytHotkeyLabel:       '音楽プレイヤー表示キー',
            ytEnable:            'YouTube BGMプレイヤーを使う',
            ytHotkeyHint:        'キーを押して設定...',
            ytHotkeyNone:        '未設定',
            ytFloatBtn:          'フロートボタン',
            ytFloatBtnShow:      '表示',
            ytFloatBtnFaint:     '薄表示',
            ytFloatBtnHide:      '非表示',
            ytNowPlaying:        '再生中',
            ytNoTrack:           '--- 未読込 ---',
            ytVolume:            '音量',
            nextRound:           'Next Round...',
            bestTimes:           'ベストタイム計算',
            bestTimesCalc:       'タイムを計算',
            bestTimesSave:       '保存',
            bestTimesTotal:      '合計タイム',
            bestTimesLoading:    '取得中...',
            bestTimesError:      '取得エラー',
            playtimeBtn:         '総プレイ時間を推定',
            playtimeResult:      'プレイ時間 {h}時間',
            playtimeNoXp:        'XPが見つかりません。XPを入力してください',
            playtimePrompt:      '現在のXPを入力してください',
            bestTimesNoSession:  'sessionID不明',
            bestTimesSaving:     '生成中...',
            bestTimesNote:       'APIからベストタイムを取得して合計を計算します。同名コースは最速タイムのみ使用。',
            // ★ キー表示機能
            keyDisplaySettings:  'キー/マウス入力表示',
            keyDisplayEnable:    '入力表示を有効化',
            keyDisplayEnableNote:'ゲーム画面に押しているキー・マウスボタンをリアルタイム表示します。',
            keyDisplayKeysLabel: '表示するキー一覧',
            keyDisplayAddKey:    'キーを追加',
            keyDisplayWaiting:   'キー入力待ち... (Escで中止)',
            keyDisplayMouseHint: 'マウスの左右クリックもキーの代わりに登録できます。',
            keyDisplayResetDefault: 'デフォルトに戻す',
            keyDisplayPosition:  '表示位置',
            posBottomLeft:       '左下',
            posBottomRight:      '右下',
            posTopLeft:          '左上',
            posTopRight:         '右上',
            // ★ ゲーム演出 (v0.86)
            modsViewTitle:       '視点',
            modsFpv:             '一人称視点',
            modsMinimap:         'ミニマップ',
            modsFpvEye:          '目の高さ',
            modsFpvFwd:          '目の前後位置',
            modsFpvHideHead:     '自分の頭を隠す',
            modsFovOn:           'FOV制限を解除して指定値を使う',
            modsViewNote:        '見た目だけの機能で、自分の画面にしか反映されません。Alt+V でも切り替えできます。',
            modsFxTitle:         '画面演出・キャラ',
            modsFlipX:           '画面を左右反転',
            modsFlipY:           '画面を上下反転',
            modsRot:             '画面の回転',
            modsSpin:            'ぐるぐる回転 (度/秒)',
            modsFilter:          '色フィルター',
            modsFNone:           'なし',
            modsFGray:           '白黒',
            modsFSepia:          'セピア',
            modsFNeon:           'ネオン',
            modsFInvert:         '反転色',
            modsFCold:           '寒色',
            modsFPsyche:         'サイケ',
            modsFDrunk:          '酔っぱらい',
            modsPixel:           'ドット絵 (描画解像度)',
            modsTarget:          'キャラ拡大の対象',
            modsTargetMe:        '自分だけ',
            modsTargetAll:       '全員',
            modsHead:            '頭の大きさ',
            modsHand:            '手の大きさ',
            modsFoot:            '足の大きさ',
            modsFxReset:         '演出をリセット',
            modsFxNote:          '画面の反転・回転・色フィルターは録画には入りません(ドット絵は入ります)。',
            modsReplayTitle:     'インスタントリプレイ',
            modsReplayEnable:    '常に直近の映像を録画しておく',
            modsReplayMin:       '最低保持秒数',
            modsReplayBitrate:   '画質 (ビットレート)',
            modsReplayUI:        'ゲームのUIも映像に合成する',
            modsReplayStatus:    '状態',
            modsReplaySave:      '今すぐ保存',
            modsReplayStart:     '録画を開始',
            modsReplayStopSave:  '録画を停止して保存',
            modsReplayRecStarted:'リプレイ: 録画を開始しました',
            modsReplayNote:      'Alt+S で「さっきの映像」を動画ファイル(MP4 / WebM)で保存します。保存される長さは 最低保持秒数〜その2倍 です。常に保存がオフのときは、Alt+S / ボタンで録画の開始・停止保存ができます。音は入りません。',
            modsReplayNotRec:    'リプレイ: 録画していません',
            modsReplaySaved:     'リプレイ保存',
            // ★ 設定カテゴリ (v0.87)
            catInfo:             '情報・言語',
            catGame:             'ゲーム補助',
            catLook:             '見た目・表示',
            chatTrTitle:         'チャット自動翻訳',
            chatTrEnable:        'チャットを自動翻訳する',
            chatTrNote:          '選択中の言語(日本語 / English)以外の発言を、その言語に翻訳して発言の下に表示します。すでにその言語の発言は翻訳しません。翻訳にはGoogle翻訳を利用します。',
            catMusic:            '音楽',
            catView:             '視点・演出',
            catRec:              '録画',
            catHelp:             '使い方',
        },
        en: {
            tabTitle:            `LOL.ex v${SCRIPT_VERSION}`,
            discordInvite:       'Join Discord Server',
            latestUpdates:       'Latest Updates',
            updateInfo:          '・The Quick Menu (Alt+Q) now has an icon-based design (press “?” for the shortcut list).<br>・The pet can now live inside the game world and follow your bean.<br>・Shortcuts are unified as “Alt + initial letter”, and settings categories can be switched with the arrow keys.<br>・Per-course Air Move now defaults to ON (new courses not yet in the list also start ON).',
            language:            'Language',
            airMoveAutoSwitch:   'Air Move Auto Switch Control',
            enableAutoSwitch:    'Enable Air Move Auto Switch',
            autoSwitchOff:       '[OFF]: Air Move state remains unchanged when the course changes.',
            autoSwitchOn:        '[ON]: Air Move automatically switches based on "Course Settings" when the course changes.',
            courseSettings:      'Course Specific Air Move ON/OFF Settings',
            courseSettingLabel:  'Air Move Setting:',
            on:                  'ON',
            off:                 'OFF',
            visualCustomization: 'Visual Customization',
            backgroundColor:     'Custom Background Image URL List',
            apply:               'Apply Random from List',
            resetToDefault:      'Reset List to Default',
            shuffleBackground:   'Apply Random Background (Shuffle)',
            addFile:             'Add from file',
            bgForest:            'Use an animated pixel forest with a river as the lobby background',
            bgRandomEach:        'Change the background on every page load',
            photoLabel:          'Photo',
            resetColors:         'Reset Colors to Default',
            resetColorConfirm:   'Are you sure you want to reset UI colors to default?',
            backgroundNote:      'A random image from the managed list will be applied.',
            primaryColor:        'UI Primary Color',
            secondaryColor:      'UI Secondary Color',
            editList:            'Edit List',
            modalTitle:          'Edit Background URL List',
            addUrl:              'Enter Image URL here...',
            add:                 'Add',
            save:                'Save & Close',
            close:               'Close',
            previewError:        'Preview N/A',
            resetListConfirm:    'Are you sure you want to reset the list to default?',
            ytSettings:          'YouTube BGM Player Settings',
            loop:                'Loop Playback',
            shuffle:             'Shuffle Playlist',
            ytNote:              'Loop/Shuffle settings are applied on the next video/playlist load.',
            ytInputPlaceholder:  'Enter YouTube URL or ID then press Enter',
            ytLoadButton:        'Load',
            ytInvalidUrl:        'Invalid YouTube URL or ID.',
            ytHotkeyLabel:       'Music Player Toggle Key',
            ytEnable:            'Enable YouTube BGM player',
            ytHotkeyHint:        'Press a key to set...',
            ytHotkeyNone:        'Not set',
            ytFloatBtn:          'Float Button',
            ytFloatBtnShow:      'Show',
            ytFloatBtnFaint:     'Faint',
            ytFloatBtnHide:      'Hide',
            ytNowPlaying:        'Now Playing',
            ytNoTrack:           '--- No Track ---',
            ytVolume:            'Volume',
            nextRound:           'Next Round...',
            bestTimes:           'Best Times',
            bestTimesCalc:       'Calc Times',
            bestTimesSave:       'Save',
            bestTimesTotal:      'Total time',
            bestTimesLoading:    'Loading...',
            bestTimesError:      'Fetch Error',
            playtimeBtn:         'Estimate play time',
            playtimeResult:      'Play time {h} h',
            playtimeNoXp:        'XP not found. Please enter your XP',
            playtimePrompt:      'Enter your current XP',
            bestTimesNoSession:  'Session not found',
            bestTimesSaving:     'Generating...',
            bestTimesNote:       'Fetches best times from API. For duplicate courses, only the fastest time is used.',
            // ★ Key display feature
            keyDisplaySettings:  'Key / Mouse Input Display',
            keyDisplayEnable:    'Enable Input Display',
            keyDisplayEnableNote:'Shows the keys and mouse buttons you press in real time on screen.',
            keyDisplayKeysLabel: 'Keys to Display',
            keyDisplayAddKey:    'Add Key',
            keyDisplayWaiting:   'Waiting for input... (Esc to cancel)',
            keyDisplayMouseHint: 'You can also register left/right mouse clicks instead of a key.',
            keyDisplayResetDefault: 'Reset to Default',
            keyDisplayPosition:  'Display Position',
            posBottomLeft:       'Bottom Left',
            posBottomRight:      'Bottom Right',
            posTopLeft:          'Top Left',
            posTopRight:         'Top Right',
            // ★ Game effects (v0.86)
            modsViewTitle:       'View',
            modsFpv:             'First-person view',
            modsMinimap:         'Minimap',
            modsFpvEye:          'Eye height',
            modsFpvFwd:          'Eye forward offset',
            modsFpvHideHead:     'Hide own head',
            modsFovOn:           'Unlock FOV limit and use the value below',
            modsViewNote:        'Visual only; affects your own screen only. Alt+V also toggles it.',
            modsFxTitle:         'Screen effects & Character',
            modsFlipX:           'Flip screen horizontally',
            modsFlipY:           'Flip screen vertically',
            modsRot:             'Screen rotation',
            modsSpin:            'Spin (deg/sec)',
            modsFilter:          'Color filter',
            modsFNone:           'None',
            modsFGray:           'Grayscale',
            modsFSepia:          'Sepia',
            modsFNeon:           'Neon',
            modsFInvert:         'Invert',
            modsFCold:           'Cold',
            modsFPsyche:         'Psychedelic',
            modsFDrunk:          'Drunk',
            modsPixel:           'Pixel art (render resolution)',
            modsTarget:          'Character scaling target',
            modsTargetMe:        'Me only',
            modsTargetAll:       'Everyone',
            modsHead:            'Head size',
            modsHand:            'Hand size',
            modsFoot:            'Foot size',
            modsFxReset:         'Reset effects',
            modsFxNote:          'Flip / rotation / color filters are not included in recordings (pixel art is).',
            modsReplayTitle:     'Instant Replay',
            modsReplayEnable:    'Keep recording the most recent footage',
            modsReplayMin:       'Minimum kept length',
            modsReplayBitrate:   'Quality (bitrate)',
            modsReplayUI:        'Include game UI in the video',
            modsReplayStatus:    'Status',
            modsReplaySave:      'Save now',
            modsReplayStart:     'Start recording',
            modsReplayStopSave:  'Stop & save',
            modsReplayRecStarted:'Replay: recording started',
            modsReplayNote:      'Alt+S saves the recent footage as a video file (MP4 / WebM). Saved length is between the minimum and twice that. When always-on is off, Alt+S / the button starts and stops a manual recording. No audio.',
            modsReplayNotRec:    'Replay: not recording',
            modsReplaySaved:     'Replay saved',
            // ★ Settings categories (v0.87)
            catInfo:             'Info',
            catGame:             'Game Helpers',
            catLook:             'Appearance',
            chatTrTitle:         'Chat Auto-Translate',
            chatTrEnable:        'Auto-translate chat messages',
            chatTrNote:          'Messages written in a language other than the one selected above (English / 日本語) are translated into it and shown under the message. Messages already in that language are left alone. Uses Google Translate.',
            catMusic:            'Music',
            catView:             'View & Effects',
            catRec:              'Recording',
            catHelp:             'Guide',
        },
    };

    // ----------------------------------------------------------------
    //  DOM ユーティリティ
    // ----------------------------------------------------------------
    function el(tag, props = {}, style = {}) {
        const e = document.createElement(tag);
        Object.assign(e, props);
        Object.assign(e.style, style);
        return e;
    }
    function on(element, events, capture = false) {
        if (!element) return;
        Object.entries(events).forEach(([type, fn]) => element.addEventListener(type, fn, capture));
    }
    function append(parent, ...children) { children.forEach(c => parent.appendChild(c)); }
    const $ = id => document.getElementById(id);

    function getLang() { if (!_cachedLang) _cachedLang = localStorage.getItem(STORAGE.LANGUAGE) || 'ja'; return _cachedLang; }
    function invalidateLangCache() { _cachedLang = null; }
    function t(key) { const lang = getLang(); return (LANG_DATA[lang] && LANG_DATA[lang][key]) || LANG_DATA['ja'][key] || `[${key}]`; }

    const getPrimaryColor   = () => localStorage.getItem(STORAGE.PRIMARY_COLOR)   || DEFAULT.PRIMARY;
    const getSecondaryColor = () => localStorage.getItem(STORAGE.SECONDARY_COLOR) || DEFAULT.SECONDARY;

    function applyColorTheme(primary, secondary) {
        document.documentElement.style.setProperty('--primary-color',   primary);
        document.documentElement.style.setProperty('--secondary-color', secondary);
        applySiteTheme(primary, secondary);
    }

    function applySiteTheme(primary, secondary) {
        const styleId = 'lolex-site-theme';
        let style = document.getElementById(styleId);
        if (!style) { style = document.createElement('style'); style.id = styleId; document.head.appendChild(style); }
        const toRgb = hex => { const n = parseInt(hex.replace('#',''), 16); return [(n>>16)&255, (n>>8)&255, n&255]; };
        const alpha = (hex, a) => { const [r,g,b] = toRgb(hex); return `rgba(${r},${g},${b},${a})`; };
        style.textContent = `
            #btn-play { background: ${primary} !important; color: #000 !important; box-shadow: 4px 4px 14px ${alpha(primary, 0.55)} !important; }
            #btn-play:hover { filter: brightness(1.1); }
            #select-gamemode-value { background-color: ${secondary} !important; color: #000 !important; }
            #btn-community-level { background: ${alpha(secondary, 0.8)} !important; color: #000 !important; }
            html body .primary-btn { background-color: rgba(255,255,255,0.70) !important; color: #1a1a1a !important; border: 1px solid ${alpha(secondary, 0.55)} !important; }
            html body .primary-btn:hover { background-color: rgba(255,255,255,0.90) !important; border-color: ${secondary} !important; }
            html body .secondary-btn { background-color: rgba(255,255,255,0.62) !important; color: #1a1a1a !important; border: 1px solid ${alpha(secondary, 0.4)} !important; }
            .scoreboard .score-rows-wrapper .row.local-player { background: rgba(0,0,0,0.88) !important; border-left: 3px solid ${primary} !important; }
            .scoreboard .score-rows-wrapper .row.local-player * { color: #ffffff !important; }
            ::-webkit-scrollbar-thumb { background: ${alpha(secondary, 0.45)} !important; border-radius: 4px; }
            ::-webkit-scrollbar-thumb:hover { background: ${secondary} !important; }
        `;
    }

    function saveTime() {
        if (!player) return;
        try {
            const time = player.getCurrentTime?.(); if (typeof time === 'number' && !isNaN(time)) { localStorage.setItem(STORAGE.TIME, time); lastTime = time; }
            const vid = player.getVideoData?.().video_id; if (vid) { localStorage.setItem(STORAGE.VIDEO, vid); currentVideoId = vid; }   // 再生リストでも「いま聞いている曲」を覚える
        } catch (_) {}
    }
    // ---- 再生状態の復元まわり(再生リストの位置・勝手に再生・再生できないとき) ----
    const YT_IDS = 'yt-playlist-ids', YT_PLAYING = 'yt-was-playing';
    let ytCapturePending = false, ytPendingShuffle = false, ytErrStreak = 0, ytBlockTimer = null, ytMutedFallback = false;
    function ytReadIds() { try { const a = JSON.parse(localStorage.getItem(YT_IDS) || 'null'); return Array.isArray(a) && a.length ? a : null; } catch (_) { return null; } }
    function ytRestore(p) {
        // 前回の続き(同じ再生リスト・同じ曲・同じ秒数)に戻す。前回再生中だったときだけ自動再生する
        const pl = localStorage.getItem(STORAGE.PLAYLIST), wantPlay = getStoredBool(YT_PLAYING, false);
        const loop = getStoredBool(STORAGE.LOOP), shuffle = getStoredBool(STORAGE.SHUFFLE);
        const ids = ytReadIds();
        try {
            if (pl && ids) {
                const i = Math.max(0, ids.indexOf(currentVideoId));
                const o = { playlist: ids, index: i, startSeconds: i === ids.indexOf(currentVideoId) ? lastTime : 0 };
                wantPlay ? p.loadPlaylist(o) : p.cuePlaylist(o);
                p.setLoop(loop); ytPendingShuffle = shuffle;
            } else if (pl) {
                const o = { list: pl, listType: 'playlist', index: 0, startSeconds: 0 };
                wantPlay ? p.loadPlaylist(o) : p.cuePlaylist(o);
                p.setLoop(loop); ytCapturePending = true; ytPendingShuffle = shuffle;
            } else if (currentVideoId) {
                const o = { videoId: currentVideoId, startSeconds: lastTime };
                wantPlay ? p.loadVideoById(o) : p.cueVideoById(o);
                p.setLoop(loop);
            }
        } catch (e) { console.error('[LOL.ex] restore error:', e); return; }
        if (wantPlay) ytWatchBlocked(p);
    }
    // ブラウザの自動再生ブロックで始まらないとき: ミュートで再生を始め、最初の操作で音を戻す
    function ytWatchBlocked(p) {
        clearTimeout(ytBlockTimer);
        ytBlockTimer = setTimeout(() => {
            try {
                const st = p.getPlayerState(), Y = unsafeWindow.YT.PlayerState;
                if (st === Y.PLAYING || st === Y.BUFFERING) return;
                ytMutedFallback = true; p.mute(); p.playVideo();
                const un = () => {
                    window.removeEventListener('pointerdown', un, true); window.removeEventListener('keydown', un, true);
                    try { p.unMute(); p.setVolume(parseInt(localStorage.getItem(STORAGE.VOLUME) ?? '80', 10)); if (p.getPlayerState() !== Y.PLAYING) p.playVideo(); } catch (_) {}
                    ytMutedFallback = false;
                };
                window.addEventListener('pointerdown', un, true); window.addEventListener('keydown', un, true);
            } catch (_) {}
        }, 2500);
    }
    // ================================================================================================
    //  ★ ライブラリ: 履歴 / お気に入り / 名前付きセット(音楽プレイヤー)
    // ================================================================================================
    const YT_LIB = 'lolex-yt-lib';
    let libTab = 'hist', libSelSet = null;
    function libGet() {
        try { const o = JSON.parse(localStorage.getItem(YT_LIB) || '{}'); return { hist: o.hist || [], fav: o.fav || [], sets: o.sets || [], active: o.active || null }; }
        catch (_) { return { hist: [], fav: [], sets: [], active: null }; }
    }
    function libSave(o) { try { localStorage.setItem(YT_LIB, JSON.stringify(o)); } catch (_) {} }
    const libKey = (v, l) => (l ? 'l:' + l : 'v:' + v);
    const libCurKey = () => libKey(currentVideoId, localStorage.getItem(STORAGE.PLAYLIST) || '');
    const libUrl = (x) => (x.l ? 'https://www.youtube.com/playlist?list=' + x.l : 'https://www.youtube.com/watch?v=' + x.v);
    function libAddHist(v, l) {
        const o = libGet(), k = libKey(v, l);
        const old = o.hist.find(x => x.k === k);
        o.hist = o.hist.filter(x => x.k !== k);
        o.hist.unshift({ k, v: v || '', l: l || '', t: old ? old.t : '', ts: Date.now() });
        o.hist = o.hist.slice(0, 30);
        libSave(o);
    }
    function libFillTitle(title) {          // 曲名が分かった時点で、履歴・お気に入り・セットの同じ項目に名前を入れる
        if (!title) return;
        const k = libCurKey(), o = libGet(); let ch = false;
        [o.hist, o.fav, ...o.sets.map(s => s.items)].forEach(arr => arr.forEach(x => { if (x.k === k && !x.t) { x.t = title; ch = true; } }));
        if (ch) { libSave(o); libRender(); }
    }
    function libIsFav(k) { return libGet().fav.some(x => x.k === k); }
    function libToggleFav(item) {
        const o = libGet(), i = o.fav.findIndex(x => x.k === item.k);
        if (i >= 0) o.fav.splice(i, 1); else o.fav.unshift({ k: item.k, v: item.v, l: item.l, t: item.t || '' });
        libSave(o); libRender(); libSyncFavBtn();
    }
    function libSyncFavBtn() {
        const b = document.getElementById('yt-bar-fav'); if (!b) return;
        const on_ = libIsFav(libCurKey()) && (currentVideoId || localStorage.getItem(STORAGE.PLAYLIST));
        b.textContent = on_ ? '★' : '☆'; b.style.color = on_ ? '#ffe14d' : '';
    }
    function libCurrentItem() {
        const l = localStorage.getItem(STORAGE.PLAYLIST) || '', v = currentVideoId || '';
        if (!l && !v) return null;
        let t_ = ''; try { t_ = (player && player.getVideoData && player.getVideoData().title) || ''; } catch (_) {}
        return { k: libKey(v, l), v: l ? '' : v, l, t: t_ };
    }
    function libPlay(x, setName, idx) {
        const o = libGet(); o.active = setName ? { n: setName, i: idx } : null; libSave(o);
        loadYouTube(libUrl(x), true);
    }
    function libNextInSet() {                    // セット連続再生: 曲(または再生リスト)が終わったら次の項目へ
        const o = libGet(); if (!o.active) return false;
        const s = o.sets.find(x => x.n === o.active.n); if (!s || !s.items.length) return false;
        const i = (o.active.i + 1) % s.items.length;
        libPlay(s.items[i], s.n, i); libRender(); return true;
    }
    function libRender() {
        const box = document.getElementById('yt-lib'); if (!box) return;
        const ja = getLang() === 'ja', o = libGet();
        box.textContent = '';
        const tabs = el('div', { className: 'yt-lib-tabs' });
        [['hist', ja ? '履歴' : 'History'], ['fav', '★'], ['sets', ja ? 'セット' : 'Sets']].forEach(([id, label]) => {
            const b = el('button', { textContent: label, className: 'yt-lib-tab' + (libTab === id ? ' on' : '') });
            b.addEventListener('click', () => { libTab = id; libRender(); });
            tabs.appendChild(b);
        });
        box.appendChild(tabs);
        if (!o.sets.find(s => s.n === libSelSet)) libSelSet = o.sets.length ? (o.active && o.sets.find(s => s.n === o.active.n) ? o.active.n : o.sets[0].n) : null;
        const sel = o.sets.find(s => s.n === libSelSet) || null;
        let items = libTab === 'hist' ? o.hist : libTab === 'fav' ? o.fav : (sel ? sel.items : []);
        const bar = el('div', { className: 'yt-lib-bar' });
        // セット選択(「＋」で追加する先 / セットタブでは表示中のセット)
        const ss = el('select', { className: 'yt-lib-sel' });
        o.sets.forEach(s => { const op = el('option', { textContent: s.n, value: s.n }); if (s.n === libSelSet) op.selected = true; ss.appendChild(op); });
        if (!o.sets.length) ss.appendChild(el('option', { textContent: ja ? '(セットなし)' : '(no sets)', value: '' }));
        ss.addEventListener('change', () => { libSelSet = ss.value; libRender(); });
        bar.appendChild(ss);
        const mk = (label, title, fn) => { const b = el('button', { className: 'yt-lib-mini', textContent: label, title }); b.addEventListener('click', fn); bar.appendChild(b); };
        mk('＋', ja ? '新しいセットを作る' : 'New set', () => {
            const n = (prompt(ja ? 'セットの名前' : 'Set name', '') || '').trim(); if (!n) return;
            const o2 = libGet(); if (o2.sets.some(s => s.n === n)) { libSelSet = n; libRender(); return; }
            o2.sets.push({ n, items: [] }); libSave(o2); libSelSet = n; libTab = 'sets'; libRender();
        });
        if (sel) {
            mk('✎', ja ? '名前を変える' : 'Rename', () => {
                const n = (prompt(ja ? '新しい名前' : 'New name', sel.n) || '').trim(); if (!n || n === sel.n) return;
                const o2 = libGet(); if (o2.sets.some(s => s.n === n)) return;
                const s2 = o2.sets.find(s => s.n === sel.n); s2.n = n; if (o2.active && o2.active.n === sel.n) o2.active.n = n; libSave(o2); libSelSet = n; libRender();
            });
            mk('🗑', ja ? 'このセットを削除' : 'Delete set', () => {
                if (!confirm(ja ? `セット「${sel.n}」を削除しますか?` : `Delete set "${sel.n}"?`)) return;
                const o2 = libGet(); o2.sets = o2.sets.filter(s => s.n !== sel.n); if (o2.active && o2.active.n === sel.n) o2.active = null; libSave(o2); libSelSet = null; libRender();
            });
        }
        box.appendChild(bar);
        if (!items.length) { box.appendChild(el('div', { className: 'yt-lib-empty', textContent: libTab === 'sets' ? (ja ? (sel ? '空です。履歴や★のタブで「＋」を押すと、このセットに追加できます' : '「＋」でセットを作ってください') : (sel ? 'Empty. Use the add button on history/★ rows.' : 'Create a set with the plus button.')) : (ja ? 'まだありません' : 'Nothing yet') })); return; }
        items.forEach((x, idx) => {
            const row = el('div', { className: 'yt-lib-row' + (o.active && libTab === 'sets' && sel && o.active.n === sel.n && o.active.i === idx ? ' playing' : '') });
            const name = el('span', { className: 'yt-lib-name', textContent: (x.l ? '📃 ' : '🎵 ') + (x.t || (x.l ? x.l : x.v)), title: libUrl(x) });
            name.addEventListener('click', () => { libPlay(x, libTab === 'sets' && sel ? sel.n : null, idx); libRender(); });
            row.appendChild(name);
            const btn = (label, title, fn) => { const b = el('button', { className: 'yt-lib-mini', textContent: label, title }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); row.appendChild(b); };
            if (libTab !== 'sets') {
                btn(libIsFav(x.k) ? '★' : '☆', ja ? 'お気に入り' : 'Favorite', () => libToggleFav(x));
                if (sel) btn('➕', ja ? `「${sel.n}」に追加` : `Add to "${sel.n}"`, () => {
                    const o2 = libGet(), s2 = o2.sets.find(s => s.n === sel.n); if (!s2) return;
                    if (!s2.items.some(i => i.k === x.k)) { s2.items.push({ k: x.k, v: x.v, l: x.l, t: x.t || '' }); libSave(o2); }
                    modsToast && modsToast((ja ? '追加: ' : 'Added: ') + sel.n);
                });
            } else {
                btn('▲', ja ? '上へ' : 'Up', () => { if (idx < 1) return; const o2 = libGet(), s2 = o2.sets.find(s => s.n === sel.n); [s2.items[idx - 1], s2.items[idx]] = [s2.items[idx], s2.items[idx - 1]]; libSave(o2); libRender(); });
                btn('✕', ja ? 'セットから外す' : 'Remove', () => { const o2 = libGet(), s2 = o2.sets.find(s => s.n === sel.n); s2.items.splice(idx, 1); libSave(o2); libRender(); });
            }
            box.appendChild(row);
        });
    }

    // 再生できない動画(削除・埋め込み禁止・非公開など)は飛ばして次へ
    function onPlayerError(event) {
        console.warn('[LOL.ex] YouTube error', event && event.data);
        const code = event && event.data;
        if (![2, 5, 100, 101, 150].includes(code)) return;
        ytErrStreak++;
        if (ytErrStreak > 8) { ytErrStreak = 0; return; }   // 全部再生できないときに無限に飛ばし続けない
        try { if (player.getPlaylist?.()) setTimeout(() => { try { player.nextVideo(); } catch (_) {} }, 400); } catch (_) {}
    }

    function onPlayerReady(event) {
        try {
            event.target.unMute();
            const vol = parseInt(localStorage.getItem(STORAGE.VOLUME) ?? '80', 10);
            event.target.setVolume(vol);
            ytRestore(event.target);
            updateBarTitle();
        } catch (e) { console.error('[LOL.ex] onPlayerReady error:', e); }
    }

    function onPlayerStateChange(event) {
        clearInterval(saveTimeInterval); saveTimeInterval = null;
        try {
            const Y = unsafeWindow.YT.PlayerState;
            if ((event.data === Y.PLAYING || event.data === Y.CUED) && ytCapturePending) {
                // 再生リストの中身(曲IDの一覧)を保存しておく → 次回はこの一覧から同じ位置に即復帰できる
                ytCapturePending = false;
                try { const ids = player.getPlaylist?.(); if (ids && ids.length) localStorage.setItem(YT_IDS, JSON.stringify(ids)); } catch (_) {}
            }
            if ((event.data === Y.PLAYING || event.data === Y.CUED) && ytPendingShuffle) {
                ytPendingShuffle = false;
                try { player.setShuffle(true); } catch (_) {}
            }
            if (event.data === Y.PLAYING) { try { libFillTitle(player.getVideoData?.().title); libSyncFavBtn(); } catch (_) {} }
            if (event.data === Y.ENDED) { try { libNextInSet(); } catch (_) {} }
            if (event.data === Y.PLAYING) { ytErrStreak = 0; try { localStorage.setItem(YT_PLAYING, 'true'); } catch (_) {} }
            else if (event.data === Y.PAUSED && !ytMutedFallback) { try { localStorage.setItem(YT_PLAYING, 'false'); } catch (_) {} }
            if (event.data === unsafeWindow.YT.PlayerState.PLAYING) { saveTimeInterval = setInterval(saveTime, 2000); updateBarTitle(); updateBarPlayButton(true); }
            else if (event.data === unsafeWindow.YT.PlayerState.PAUSED) { updateBarPlayButton(false); }
            else if (event.data === unsafeWindow.YT.PlayerState.ENDED) { saveTime(); updateBarPlayButton(false); }
        } catch (e) { console.error('[LOL.ex] onPlayerStateChange error:', e); }
    }

    function updateBarTitle() {
        if (!player) return;
        try {
            const data = player.getVideoData?.() || {};
            const title = data.title || '', vidId = data.video_id || '';
            const titleEl = $('yt-card-title');
            if (titleEl) titleEl.textContent = title || t('ytNoTrack');
            const bg = $('yt-card');
            if (bg && vidId) bg.style.backgroundImage = `url('https://i.ytimg.com/vi/${vidId}/mqdefault.jpg')`;
            else if (bg) bg.style.backgroundImage = 'none';
        } catch (_) {}
    }

    function updateBarPlayButton(isPlaying) {
        const btn = $('yt-card-play');
        if (btn) btn.textContent = isPlaying ? '⏸' : '▶';
        if (isPlaying) startEqAnimation(); else stopEqAnimation();
    }

    const EQ_COLS = 14, EQ_SEGS = 7;
    const _eqTargets = new Float32Array(EQ_COLS).fill(3);
    const _eqCurrents = new Float32Array(EQ_COLS).fill(1);
    let _eqNextChange = 0, _eqAnimId = null;

    function startEqAnimation() {
        if (_eqAnimId) return;
        function frame(ts) {
            if (ts > _eqNextChange) { for (let i = 0; i < EQ_COLS; i++) _eqTargets[i] = 1 + Math.random() * (EQ_SEGS - 1); _eqNextChange = ts + 80 + Math.random() * 120; }
            for (let i = 0; i < EQ_COLS; i++) _eqCurrents[i] += (_eqTargets[i] - _eqCurrents[i]) * 0.22;
            document.querySelectorAll('.yt-eq-col').forEach((col, ci) => {
                const activeCount = Math.round(_eqCurrents[ci]);
                col.querySelectorAll('.yt-eq-seg').forEach((seg, si) => { seg.style.opacity = (EQ_SEGS - 1 - si) < activeCount ? '1' : '0'; });
            });
            _eqAnimId = requestAnimationFrame(frame);
        }
        _eqAnimId = requestAnimationFrame(frame);
    }

    function stopEqAnimation() {
        if (_eqAnimId) { cancelAnimationFrame(_eqAnimId); _eqAnimId = null; }
        document.querySelectorAll('.yt-eq-col').forEach(col => { col.querySelectorAll('.yt-eq-seg').forEach((seg, si) => { seg.style.opacity = si === EQ_SEGS - 1 ? '0.15' : '0'; }); });
    }

    function clickAirMoveRadio(enabled) {
        const radio = document.querySelector(enabled ? '#air-movement-on' : '#air-movement-off');
        if (radio && !radio.checked) radio.click();
    }

    function parseYouTubeInput(val) {
        let videoId = null, playlistId = null;
        try {
            const url = new URL(val);
            videoId    = url.searchParams.get('v') || null;
            playlistId = url.searchParams.get('list') || null;
            if (!videoId && url.hostname === 'youtu.be') videoId = url.pathname.slice(1) || null;
        } catch (_) {
            if (/^[A-Za-z0-9_-]{11}$/.test(val)) videoId = val;
            else if (/^PL[A-Za-z0-9_-]+$/.test(val)) playlistId = val;
        }
        return { videoId, playlistId };
    }

    function loadYouTube(inputVal, fromSet) {
        if (!player || typeof player.loadPlaylist !== 'function') return;
        const val = (inputVal || '').trim();
        let videoId = null, playlistId = null;
        if (val.length > 0) {
            const ids = parseYouTubeInput(val);
            if (ids.playlistId) { playlistId = ids.playlistId; videoId = ids.videoId; }
            else if (ids.videoId) { videoId = ids.videoId; }
            else { alert(t('ytInvalidUrl')); return; }
        }
        localStorage.setItem(STORAGE.VIDEO, videoId || '');
        localStorage.setItem(STORAGE.PLAYLIST, playlistId || '');
        localStorage.setItem(STORAGE.TIME, 0);
        if (!fromSet) { const o_ = libGet(); if (o_.active) { o_.active = null; libSave(o_); } }
        if (videoId || playlistId) libAddHist(playlistId ? '' : videoId, playlistId || '');
        localStorage.setItem(YT_PLAYING, 'true'); localStorage.removeItem(YT_IDS);
        lastTime = 0; currentVideoId = videoId; ytErrStreak = 0;
        const loop = getStoredBool(STORAGE.LOOP), shuffle = getStoredBool(STORAGE.SHUFFLE);
        try {
            if (playlistId) { ytCapturePending = true; ytPendingShuffle = shuffle; player.loadPlaylist({ list: playlistId, listType: 'playlist', index: 0, startSeconds: 0 }); player.setLoop(loop); player.unMute(); player.playVideo(); }
            else if (videoId) { player.loadVideoById({ videoId, startSeconds: 0 }); player.setLoop(loop); player.unMute(); player.playVideo(); }
            else { player.stopVideo(); }
        } catch (e) { console.error('[LOL.ex] loadYouTube error:', e); }
    }

    function getBackgroundList() {
        const raw = localStorage.getItem(STORAGE.BG_LIST) || '';
        const urls = raw.split('\n').map(u => u.trim()).filter(u => u.length > 0);
        return urls.length > 0 ? urls : [...DEFAULT.BG_URLS];
    }

    // ---- 自分の写真(ファイル選択)は IndexedDB に保存し、リストには 'idb:<id>' という印だけを入れる ----
    const bgDb = () => new Promise((res, rej) => {
        const rq = indexedDB.open('lolex-bg', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('imgs');
        rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
    });
    const bgTx = async (mode, fn) => { const db = await bgDb(); return new Promise((res, rej) => { const tx = db.transaction('imgs', mode), r = fn(tx.objectStore('imgs')); tx.oncomplete = () => { db.close(); res(r && r.result); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); }; }); };
    const bgPut = (id, blob) => bgTx('readwrite', st => st.put(blob, id));
    const bgGet = (id) => bgTx('readonly', st => st.get(id));
    const bgDel = (id) => bgTx('readwrite', st => st.delete(id));
    const _bgBlobUrls = new Map();
    async function bgResolve(url) {
        if (!url || !url.startsWith('idb:')) return url;
        const id = url.slice(4);
        if (_bgBlobUrls.has(id)) return _bgBlobUrls.get(id);
        const blob = await bgGet(id); if (!blob) return null;
        const u = URL.createObjectURL(blob); _bgBlobUrls.set(id, u); return u;
    }
    // 選んだ写真を長辺1920px以内のJPEGに縮小して保存し、リストに加える
    async function bgAddFiles(files) {
        const cur = localStorage.getItem(STORAGE.BG_LIST) ? getBackgroundList() : [...DEFAULT.BG_URLS];
        let added = 0;
        for (const f of files) {
            if (!f.type.startsWith('image/')) continue;
            try {
                const bmp = await createImageBitmap(f), k = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
                const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
                cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
                const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.88));
                const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
                await bgPut(id, blob); cur.push('idb:' + id); added++;
            } catch (e) { console.warn('[LOL.ex] 画像を追加できませんでした', f.name, e); }
        }
        if (added) localStorage.setItem(STORAGE.BG_LIST, cur.join('\n'));
        return added;
    }
    async function bgCleanup() {   // リストにない写真を消す
        try {
            const keep = new Set(getBackgroundList().filter(u => u.startsWith('idb:')).map(u => u.slice(4)));
            const db = await bgDb();
            const keys = await new Promise(r => { const q = db.transaction('imgs').objectStore('imgs').getAllKeys(); q.onsuccess = () => r(q.result); q.onerror = () => r([]); });
            db.close();
            for (const k of keys) if (!keep.has(k)) { await bgDel(k); const u = _bgBlobUrls.get(k); if (u) { URL.revokeObjectURL(u); _bgBlobUrls.delete(k); } }
        } catch (_) {}
    }
    const bgRandomEach = () => getStoredBool(STORAGE.BG_RANDOM, true);


    // ---------- ロビーの背景: 動く森のドット絵(画像の背景の上に重ねる) ----------
    function lolexForestBuild(cv, W) {
        const H = 180, HZ = 96, SC = W / 320, OX = W - 320; cv.width = W; cv.height = H; const g = cv.getContext('2d');
        let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + ((rnd() * (b - a + 1)) | 0);
        const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
        const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
        const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
        const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
        const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
        const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w || 1, h || 1); };
        const FOG = hex('#7fb89a'), hazy = (h, t) => rgb(mix(hex(h), FOG, t));
        const blob = (c, cx, cy, r, col) => { c.fillStyle = col; for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy + .5)); c.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); } };
        // 川の形: 奥(HZ)で細く、手前で広く、ゆるく蛇行
        const rc = (y) => { const u = Math.max(0, (y - HZ) / (H - HZ)); return W * .5 + Math.sin(u * 3.2 + .4) * W * .17 * u + W * .02; };
        const rw = (y) => { const u = Math.max(0, (y - HZ) / (H - HZ)); return 3 + Math.pow(u, 1.2) * W * .3; };
        const worldC = mk(), wg = worldC.getContext('2d');
        // ---- 奥の霧がかった明るさ ----
        const st = [hex('#07170f'), hex('#0f2e22'), hex('#1f5a44'), hex('#5ea583'), hex('#b6dcae')];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = Math.min(1, y / (HZ + 4)) * (st.length - 1), i = Math.min(st.length - 2, Math.floor(t)), f = t - i; wg.fillStyle = rgb(st[f * 16 > bayer[y & 3][x & 3] ? i + 1 : i]); wg.fillRect(x, y, 1, 1); }
        // 木の間から見える明るい奥
        [[.5 * W + 12, HZ - 14, 46, .10], [.5 * W + 12, HZ - 14, 30, .12], [.5 * W + 12, HZ - 14, 16, .18]].forEach(([cx, cy, r, a]) => { wg.fillStyle = `rgba(250,250,200,${a})`; for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy)); wg.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1); } });
        // ---- 遠い幹 ----
        for (let x = -4; x < W + 4; x += ri(7, 13)) { const w = ri(2, 4), h = ri(0, 14); wg.fillStyle = hazy('#16402f', .5); wg.fillRect(x, h, w, HZ + 8 - h); wg.fillStyle = hazy('#2a6a4a', .5); wg.fillRect(x, h, 1, HZ + 8 - h); }
        // ---- 天井の葉(光の入る隙間を3か所あける) ----
        const gaps = [W * .22, W * .5, W * .76].map((x) => x + ri(-10, 10));
        for (let x = -12; x < W + 12; x += 6) { if (gaps.some((gx) => Math.abs(gx - x) < 11)) continue; const y = ri(-6, 16), r = ri(8, 14); blob(wg, x, y, r, '#081c12'); blob(wg, x - 1, y - 1, r - 2, '#10331f'); blob(wg, x - 3, y - 3, Math.max(2, r - 7), '#1e5a30'); }
        gaps.forEach((gx) => { blob(wg, gx, 4, 13, '#8fcf8a'); blob(wg, gx, 3, 9, '#d6f0a0'); blob(wg, gx, 2, 5, '#fffbd8'); });
        // ---- 中くらいの幹 ----
        const trunk = (c, x0, w, y0, y1, dark) => { for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) { const ln = (i * 5 + y * .15) % 5; c.fillStyle = i === 0 ? (dark ? '#2c2a1c' : '#4a3a24') : i >= w - 2 ? '#07120c' : ln < 1.2 ? '#0e1b12' : ln > 3.8 ? (dark ? '#2e3a22' : '#3d3a22') : (dark ? '#16241a' : '#241f14'); c.fillRect(x0 + i, y, 1, 1); if (rnd() < .012) { c.fillStyle = '#3f7a3c'; c.fillRect(x0 + i, y, 2, 1); } } };
        for (let i = 0; i < 9; i++) { const x = ri(0, W), w = ri(4, 8); trunk(wg, x, w, ri(0, 8), HZ + 16, true); }
        // ---- 地面 ----
        const g1 = hex('#245428'), g2 = hex('#0f2a19');
        for (let y = HZ + 4; y < H; y++) for (let x = 0; x < W; x++) { const t = (y - HZ - 4) / (H - HZ - 4); wg.fillStyle = rgb(t * 14 > bayer[y & 3][x & 3] ? g2 : g1); wg.fillRect(x, y, 1, 1); }
        for (let i = 0; i < 180 * SC; i++) { const x = ri(0, W), y = ri(HZ + 6, H - 1); wg.fillStyle = rnd() < .5 ? '#3f8a3c' : '#16401f'; wg.fillRect(x, y, 1, 2); }
        // ---- 川 ----
        for (let y = HZ; y < H; y++) { const c = rc(y), hw = rw(y), u = (y - HZ) / (H - HZ);
            for (let x = Math.floor(c - hw); x <= c + hw; x++) { const e = Math.abs(x - c) / hw, k = Math.max(0, Math.min(1, u * 1.1 + (e - .5) * .25)); const base = mix(hex('#0b2f3a'), hex('#2f8f93'), k); wg.fillStyle = rgb(((x * 3 + y) % 7 === 0) ? mix(base, [10, 30, 40], .35) : base); wg.fillRect(x, y, 1, 1); }
            wg.fillStyle = '#04110b'; wg.fillRect(Math.floor(c - hw) - 1, y, 1, 1); wg.fillRect(Math.floor(c + hw) + 1, y, 1, 1);
            wg.fillStyle = '#4f8f56'; if (y % 2 === 0) { wg.fillRect(Math.floor(c - hw) - 2, y, 1, 1); wg.fillRect(Math.floor(c + hw) + 2, y, 1, 1); } }
        for (let x = -6; x < W + 6; x += 5) { const y = HZ + ri(0, 5); if (Math.abs(x - rc(y)) < rw(y) + 3) continue; const r = ri(3, 6); blob(wg, x, y, r, '#0c2a16'); blob(wg, x - 1, y - 1, r - 1, '#17492a'); blob(wg, x - 2, y - 2, Math.max(1, r - 3), '#2c7a3c'); }
        // 岸のシダ・草
        for (let i = 0; i < 70 * Math.max(.6, SC); i++) { const y = ri(HZ + 8, H - 1), side = rnd() < .5 ? -1 : 1, x = Math.round(rc(y) + side * (rw(y) + ri(2, 26))); const L = ri(3, 6) + ((y - HZ) / 25 | 0); for (let k = 0; k < L; k++) { wg.fillStyle = k % 2 ? '#3f9a46' : '#235f2c'; wg.fillRect(x + side * k, y - Math.round(k * .8 + Math.sin(k) * .6), 1, 1); wg.fillRect(x - side * k, y - Math.round(k * .8), 1, 1); } }
        // 石
        const stones = []; for (let i = 0; i < 13; i++) { const y = ri(HZ + 14, H - 8), side = [-1, 1, 0][i % 3], f = side === 0 ? (rnd() - .5) * 1.0 : side * (.78 + rnd() * .3), x = Math.round(rc(y) + f * rw(y)), r = 2 + Math.round(((y - HZ) / (H - HZ)) * 4); stones.push({ x, y, r, mid: side === 0 }); blob(wg, x, y, r, '#26352f'); blob(wg, x - 1, y - 1, Math.max(1, r - 1), '#4c6a5f'); wg.fillStyle = '#9ec2b0'; wg.fillRect(x - 1, y - r + 1, Math.max(1, r - 1), 1); if (r > 3) { wg.fillStyle = '#3f8a3c'; wg.fillRect(x - r + 1, y - r + 2, 2, 1); } }
        // 倒木(左岸)
        for (let x = 0; x < 58 * Math.max(.6, SC); x++) { const y = H - 26 + Math.round(x * .08), th = 7 - Math.round(x * .03); wg.fillStyle = '#2a1b10'; wg.fillRect(x, y, 1, th); wg.fillStyle = '#4a3320'; wg.fillRect(x, y, 1, 2); if (x % 9 === 0) { wg.fillStyle = '#3f8a3c'; wg.fillRect(x, y - 1, 3, 1); } }
        // ---- 手前(大きな幹と葉) ----
        const fgC = mk(), fg = fgC.getContext('2d');
        trunk(fg, -4, 26, 0, H, false); trunk(fg, W - 24, 26, 0, H, false);
        for (let y = 0; y < H; y += 9) { fg.fillStyle = '#3f8a3c'; fg.fillRect(ri(0, 22), y, ri(2, 5), 2); fg.fillRect(W - ri(2, 24), y + 4, ri(2, 5), 2); }
        for (let x = W - 70; x < W - 20; x++) { const t = (x - (W - 70)) / 50, y = 56 + Math.round(Math.sin(x * .08) * 1.2 - (1 - t) * 2), th = Math.round(2 + t * 3); fg.fillStyle = '#1a140c'; fg.fillRect(x, y, 1, th); fg.fillStyle = '#3d2c1a'; fg.fillRect(x, y, 1, 1); }
        [[258, 56, 5], [246, 58, 4], [270, 54, 4]].forEach(([x0, y, r]) => { const x = x0 + OX; blob(fg, x, y, r, '#0b2a16'); blob(fg, x - 1, y - 1, r - 1, '#17492a'); blob(fg, x - 2, y - 2, Math.max(1, r - 3), '#2f7a3c'); });
        const canopy = (x, y, r) => { blob(fg, x, y, r, '#05140c'); blob(fg, x - 1, y - 1, r - 2, '#0c2d19'); blob(fg, x - 3, y - 3, Math.max(2, r - 6), '#1a5230'); };
        for (let x = -10; x < W + 10; x += 9) { if (gaps.some((gx) => Math.abs(gx - x) < 12)) continue; canopy(x, ri(-8, 4), ri(11, 15)); }
        for (let i = 0; i < Math.round(22 * Math.max(.5, SC)); i++) canopy(ri(0, Math.round(W * .26)), ri(0, 50), ri(8, 14));
        for (let i = 0; i < Math.round(22 * Math.max(.5, SC)); i++) canopy(ri(W - 80, W), ri(0, 46), ri(8, 14));
        for (let i = 0; i < 16; i++) { const x = ri(0, W), y = ri(14, 30); if (gaps.some((gx) => Math.abs(gx - x) < 12)) continue; for (let k = 0; k < ri(5, 14); k++) { fg.fillStyle = k % 3 ? '#1f6a34' : '#2f8a42'; fg.fillRect(x, y + k, 1, 1); } }   // つる
        for (let i = 0; i < 26 * Math.max(.6, SC); i++) { const left = rnd() < .5, x = left ? ri(0, 60) : W - ri(0, 60), y = ri(H - 22, H - 1), L = ri(4, 9); for (let k = 0; k < L; k++) { fg.fillStyle = k % 2 ? '#2f8a3c' : '#17481f'; fg.fillRect(x + (left ? k : -k), y - Math.round(k * .7), 1, 1); fg.fillRect(x + (left ? -k * .6 : k * .6), y - Math.round(k * .8), 1, 1); } }
        // ---- 動くもの ----
        const streaks = []; for (let i = 0; i < Math.round(90 * Math.max(.6, SC)); i++) streaks.push({ p: rnd(), f: rnd() * 1.9 - .95, sp: .05 + rnd() * .05, l: rnd() < .3 });
        const sparks = []; for (let i = 0; i < 46; i++) sparks.push({ u: .2 + rnd() * .8, f: rnd() * 1.8 - .9, p: rnd() * 6.28 });
        const lvs = []; for (let i = 0; i < 7; i++) lvs.push({ u: rnd(), f: rnd() * 1.4 - .7, c: ['#d8b04a', '#8fb84a', '#c9732e'][i % 3] });
        const motes = []; for (let i = 0; i < 44; i++) { const gx = gaps[i % 3]; motes.push({ x: gx + rnd() * 60 - 10, y: rnd() * H * .8, p: rnd() * 6.28, sp: .004 + rnd() * .01 }); }
        const falling = []; for (let i = 0; i < 8; i++) falling.push({ x: rnd() * W, y: rnd() * H * .7, p: rnd() * 6, sp: 5 + rnd() * 6, c: ['#6aa83e', '#c9a43a', '#3f8a3c'][i % 3] });
        const bfly = []; ['#ffd84a', '#9fe0ff', '#ffffff'].forEach((c, i) => bfly.push({ x: W * (.25 + i * .25), y: 90 + rnd() * 30, p: rnd() * 6, sp: .5 + rnd() * .4, c }));
        const dragon = { x: W * .5, y: 118, tx: W * .5, ty: 118, next: 0 };
        let fish = null, nextFish = 4, nowT = 0;
        const rings = [], parts = [], blooms = [], robin = { t0: -99 }, frogHop = { t0: -99, dir: 1 }, FC = ['#ff7eb6', '#fff06a', '#ffffff', '#c58cff', '#ff9b5e'];
        const frogS = stones.filter((s) => !s.mid).sort((a, b) => Math.abs(a.y - 140) - Math.abs(b.y - 140))[0] || stones[0];
        const rpos = (u, f) => { const y = HZ + u * (H - HZ), c = rc(y), w = rw(y); return [c + f * w, y, w]; };
        function frame(t) {
            nowT = t; g.drawImage(worldC, 0, 0);
            // タップで咲いた花
            for (let i = blooms.length - 1; i >= 0; i--) { const b = blooms[i], age = t - b.t0; if (age > 16) { blooms.splice(i, 1); continue; } const grow = Math.min(1, age / 1.2), h = Math.round(grow * 7), sw = Math.sin(t * 1.3 + b.x) * 1.1 * grow; g.globalAlpha = age > 13 ? Math.max(0, (16 - age) / 3) : 1; px(b.x, b.y - h, 1, h + 1, '#2f8a3c'); px(b.x - 2, b.y - 2, 2, 1, '#3f9a46'); px(b.x + 1, b.y - 3, 2, 1, '#3f9a46'); if (grow > .55) { const hx = b.x + sw, hy = b.y - h; px(hx - 1, hy, 3, 1, b.c); px(hx, hy - 1, 1, 3, b.c); px(hx, hy, 1, 1, '#ffe14d'); } g.globalAlpha = 1; }
            // 霧(奥でゆっくり流れる)
            for (let k = 0; k < 4; k++) { const y = HZ - 22 + k * 8, a = .05 + .03 * Math.sin(t * .3 + k * 1.7); g.fillStyle = `rgba(190,235,205,${a.toFixed(3)})`; g.fillRect(((t * (2 + k)) % (W + 80)) - 80, y, 80 + k * 14, 5); g.fillRect(((t * (2 + k) + W * .5) % (W + 80)) - 80, y + 2, 60, 4); }
            // 川の流れ(筋が手前へ流れる)
            streaks.forEach((s) => { const u = (s.p + t * s.sp) % 1, [x, y, w] = rpos(u, s.f), len = Math.max(1, Math.round(1 + u * 9)); g.fillStyle = s.l ? `rgba(8,40,50,${(.25 + u * .25).toFixed(2)})` : `rgba(190,240,235,${(.12 + u * .3).toFixed(2)})`; g.fillRect(x | 0, y | 0, len, 1); });
            // タップの波紋
            for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i], age = t - r.t0; if (age > 1.6) { rings.splice(i, 1); continue; } if (age < 0) continue; const rr = 2 + age * 13, al = (1 - age / 1.6) * .8; g.fillStyle = `rgba(225,248,255,${al.toFixed(2)})`; for (let a = 0; a < 6.28; a += .18) g.fillRect((r.x + Math.cos(a) * rr) | 0, (r.y + Math.sin(a) * rr * .38) | 0, 1, 1); }
            // 石のまわりの白波
            stones.forEach((s, i) => { const a = (.35 + .3 * Math.sin(t * 5 + i * 2)).toFixed(2); g.fillStyle = `rgba(235,250,250,${a})`; g.fillRect(s.x - s.r, s.y + s.r, s.r * 2 + 1, 1); g.fillRect(s.x - s.r + 1, s.y + s.r + 1, Math.max(1, s.r * 2 - 1), 1); });
            // 流れる葉
            lvs.forEach((l) => { l.u = (l.u + .0009) % 1; const [x, y] = rpos(l.u, l.f + Math.sin(t * .8 + l.u * 9) * .08); px(x, y, 2, 1, l.c); px(x + 1, y + 1, 1, 1, l.c); });
            // 木漏れ日の筋
            gaps.forEach((gx, k) => { const slope = .42 + k * .04, x0 = gx + Math.sin(t * .25 + k) * 4; for (let y = 0; y < H * .95; y++) { const fade = 1 - y / (H * 1.05), a = (.24 + .08 * Math.sin(t * .5 + k * 2)) * fade, wd = 9 + k * 2 + y * .08, cx = x0 + y * slope; g.fillStyle = `rgba(255,244,170,${(a * .5).toFixed(3)})`; g.fillRect((cx - wd) | 0, y, (wd * 2) | 0, 1); g.fillStyle = `rgba(255,248,190,${a.toFixed(3)})`; g.fillRect((cx - wd * .5) | 0, y, wd | 0, 1); } });
            // 地面・幹に落ちる光だまり(木漏れ日)
            gaps.forEach((gx, k) => { const slope = .42 + k * .04, x0 = gx + Math.sin(t * .25 + k) * 4; [HZ + 18, HZ + 44, HZ + 74].forEach((yy, j) => { const cx = x0 + yy * slope, rx = 10 + j * 6, ry = 2 + j * 1.6, a = .22 + .1 * Math.sin(t * .8 + k * 2 + j); for (let dy = -ry; dy <= ry; dy++) { const hw = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + .01))); const px0 = (cx - hw) | 0, ww = hw * 2; const lc = Math.abs(cx - rc(yy)) < rw(yy); if (lc) continue; g.fillStyle = `rgba(255,240,150,${a.toFixed(2)})`; g.fillRect(px0, (yy + dy) | 0, ww, 1); g.fillStyle = `rgba(255,252,210,${(a * .6).toFixed(2)})`; g.fillRect((cx - hw * .5) | 0, (yy + dy) | 0, hw, 1); } }); });
            // 水面のきらめき(光が当たっているところ)
            sparks.forEach((s) => { const [x, y] = rpos(s.u, s.f), a = Math.max(0, Math.sin(t * 2.6 + s.p)); if (a < .25) return; g.fillStyle = `rgba(255,250,200,${a.toFixed(2)})`; g.fillRect(x | 0, y | 0, s.u > .6 ? 2 : 1, 1); if (s.u > .7 && a > .85) { g.fillRect((x - 1) | 0, y | 0, 4, 1); g.fillRect(x | 0, (y - 1) | 0, 1, 3); } });
            // 魚が跳ねる
            if (!fish && t > nextFish) { fish = { t0: t, u: .45 + rnd() * .4, f: rnd() * 1.2 - .6 }; nextFish = t + 8 + rnd() * 8; }
            if (fish) { const d = (t - fish.t0) / .9; if (d > 1.5) fish = null; else { const [x, y, w] = rpos(fish.u, fish.f); if (d < 1) { const hy = Math.sin(d * Math.PI) * (6 + fish.u * 8); px(x + d * 8, y - hy, 3, 1, '#d6ecf4'); px(x + d * 8 + 3, y - hy, 1, 1, '#8fb8c8'); px(x + d * 8 - 1, y - hy - 1, 1, 1, '#d6ecf4'); } [0, 1].forEach((k) => { const rr = (d - k * .5) * 10; if (rr > 0 && rr < 13) { g.fillStyle = `rgba(230,250,255,${(1 - rr / 13).toFixed(2)})`; g.fillRect((x + (k ? 8 : 0) - rr) | 0, y | 0, (rr * 2) | 0, 1); } }); } }
            // カエル(石の上)
            if (frogS) { const hd = (t - frogHop.t0) / .8, hopping = hd >= 0 && hd < 1; if (frogHop.t0 > 0 && hd >= 1) { rings.push({ x: frogS.x, y: frogS.y + frogS.r, t0: t }); frogHop.t0 = -99; } const fx = frogS.x - 2 + (hopping ? Math.round(Math.sin(hd * Math.PI) * 7 * frogHop.dir) : 0), fy = frogS.y - frogS.r - 2 - (hopping ? Math.round(Math.sin(hd * Math.PI) * 9) : 0), th = Math.sin(t * 3) > .6 ? 1 : 0, bl = ((t * 1.3) | 0) % 7 === 0; px(fx, fy, 5, 3, '#4aa83c'); px(fx + 1, fy - 1, 1, 1, '#4aa83c'); px(fx + 3, fy - 1, 1, 1, '#4aa83c'); px(fx + 1, fy - 1, 1, 1, bl ? '#4aa83c' : '#f2e46a'); px(fx + 3, fy - 1, 1, 1, bl ? '#4aa83c' : '#f2e46a'); px(fx + 1, fy + 2 + th, 3, 1, '#b8e0a0'); px(fx - 1, fy + 2, 1, 1, '#2f7a2c'); px(fx + 5, fy + 2, 1, 1, '#2f7a2c'); }
            // 蝶(光の筋の中を飛ぶ)
            bfly.forEach((b) => { b.p += .014 * b.sp; const x = b.x + Math.sin(b.p * 3.1) * 36 + Math.sin(b.p * 1.3) * 24, y = b.y + Math.cos(b.p * 2.3) * 14, w = 1 + Math.round(Math.abs(Math.sin(t * 9 + b.p * 5)) * 2); px(x - w, y - 1, w, 2, b.c); px(x + 1, y - 1, w, 2, b.c); px(x, y, 1, 2, '#2a2020'); });
            // トンボ(川の上を行ったり来たり)
            if (t > dragon.next) { const [x, y] = rpos(.2 + rnd() * .5, rnd() * 1.6 - .8); dragon.tx = x; dragon.ty = y - 10 - rnd() * 8; dragon.next = t + 1.5 + rnd() * 2.5; }
            dragon.x += (dragon.tx - dragon.x) * .16; dragon.y += (dragon.ty - dragon.y) * .16 + Math.sin(t * 20) * .1; { const dx = dragon.x, dy = dragon.y, dir = dragon.tx > dragon.x ? 1 : -1, wf = ((t * 28) | 0) % 2; px(dx, dy, 5, 1, '#2aa8c8'); px(dx - dir * 3, dy, 3, 1, '#5fd0e8'); px(dx + dir * 4, dy, 1, 1, '#1a5a70'); px(dx + 1, dy - 1 - wf, 3, 1, 'rgba(255,255,255,.75)'); px(dx + 1, dy + 1 + wf, 3, 1, 'rgba(255,255,255,.5)'); }
            // 舞う塵(光の中でちらちら)
            motes.forEach((m) => { m.p += .02; m.y += m.sp * 6; m.x += Math.sin(m.p) * .1; if (m.y > H * .85) m.y = 0; const a = .25 + .6 * Math.max(0, Math.sin(m.p * 1.7)); g.fillStyle = `rgba(255,248,190,${a.toFixed(2)})`; g.fillRect(m.x | 0, m.y | 0, 1, 1); });
            // 落ち葉
            falling.forEach((l) => { l.y += l.sp * .05; l.x += Math.sin(t * 1.1 + l.p) * .3; if (l.y > H) { if (l.tmp) l.dead = true; else { l.y = -4; l.x = rnd() * W; } } px(l.x, l.y, 2, 1, l.c); px(l.x + 1, l.y + 1, 1, 1, l.c); });
            for (let i = falling.length - 1; i >= 0; i--) if (falling[i].dead) falling.splice(i, 1);
            // タップで飛び散る粒
            for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i], age = t - q.t0; if (age > q.life) { parts.splice(i, 1); continue; } q.x += q.vx; q.y += q.vy; q.vy += q.gv; g.globalAlpha = Math.max(0, 1 - age / q.life); px(q.x, q.y, q.big ? 2 : 1, q.big ? 2 : 1, q.c); g.globalAlpha = 1; }
            g.drawImage(fgC, 0, 0);
            // 枝にとまるコマドリ(タップすると飛んで、戻ってくる)
            { const bx = W - 52, by = 54, fd = (t - robin.t0) / 2.8;
              if (fd >= 0 && fd < 1) { const sn = Math.sin(fd * Math.PI), x = bx - sn * 50, y = by - 6 - sn * 28 + Math.sin(fd * 50) * 1.2, fr = ((t * 14) | 0) % 3, c = '#7a5436'; px(x, y, 4, 2, c); px(x + 1, y + 1, 2, 1, '#ee6a3a'); px(x + 4, y, 1, 1, '#f2b53a'); if (fr === 0) { px(x - 1, y - 2, 1, 2, c); px(x + 4, y - 2, 1, 2, c); px(x, y - 1, 1, 1, c); } else if (fr === 1) { px(x - 2, y, 2, 1, c); px(x + 4, y + 1, 2, 1, c); } else { px(x - 1, y + 2, 1, 2, c); px(x + 4, y + 2, 1, 2, c); } }
              else { const tilt = Math.sin(t * .9) > .8 ? 1 : 0, blink = ((t * 1.7) | 0) % 9 === 0, tail = Math.sin(t * 2.2) > .7 ? 1 : 0;
                px(bx - 1, by - 5, 5, 4, '#7a5436'); px(bx - 2, by - 3, 5, 4, '#7a5436'); px(bx - 1, by - 2, 4, 3, '#ee6a3a'); px(bx + 2 + tilt, by - 6, 3, 3, '#7a5436'); px(bx + 3 + tilt, by - 5, 1, 1, '#f4ecd8'); px(bx + 5 + tilt, by - 5, 1, 1, '#f2b53a'); px(bx + 3 + tilt, by - 6, 1, 1, blink ? '#7a5436' : '#111'); px(bx - 5, by - 3 - tail, 4, 2, '#5a3a22'); px(bx - 1, by - 1, 1, 2, '#b86a3a'); px(bx + 1, by - 1, 1, 2, '#b86a3a'); } }
            // 周りを少し暗く(森の奥行き)
            const vg = g.createRadialGradient(W / 2, H * .5, H * .35, W / 2, H * .5, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(0,10,6,0)'); vg.addColorStop(1, 'rgba(0,10,6,.5)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
        }
        const burst = (x, y, c, n, water) => { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (rnd() - .5) * 2.6, vy: -(.6 + rnd() * 2.2), gv: .13, life: .7 + rnd() * .6, t0: nowT, c: water && rnd() < .5 ? '#ffffff' : c, big: rnd() < .2 }); };
        // 背景をタップしたときの反応(sx, sy は 320x180 の絵の中の座標)
        frame.tap = (sx, sy) => {
            const t = nowT;
            if (Math.abs(sx - (W - 52)) < 14 && Math.abs(sy - 50) < 14) { robin.t0 = t; burst(W - 52, 50, '#ffd84a', 8); return; }
            if (frogS && Math.abs(sx - frogS.x) < 11 && Math.abs(sy - (frogS.y - frogS.r)) < 11) { frogHop.t0 = t; frogHop.dir = sx < frogS.x ? 1 : -1; burst(frogS.x, frogS.y - frogS.r, '#b8e0a0', 6); return; }
            if (sy >= HZ && Math.abs(sx - rc(sy)) < rw(sy)) { rings.push({ x: sx, y: sy, t0: t }); rings.push({ x: sx, y: sy, t0: t + .25 }); burst(sx, sy, '#bfeaff', 16, true); if (!fish && rnd() < .55) fish = { t0: t, u: (sy - HZ) / (H - HZ), f: (sx - rc(sy)) / rw(sy) }; return; }
            if (sy < HZ - 4) { for (let i = 0; i < 14; i++) falling.push({ x: sx + ri(-16, 16), y: ri(0, Math.max(1, Math.round(sy))), p: rnd() * 6, sp: 9 + rnd() * 9, c: ['#6aa83e', '#c9a43a', '#3f8a3c'][i % 3], tmp: true }); burst(sx, sy, '#9be06a', 8); return; }
            blooms.push({ x: sx, y: sy, t0: t, c: FC[ri(0, 4)] }); if (blooms.length > 14) blooms.shift(); burst(sx, sy - 2, '#fff2a8', 10);
            bfly.forEach((b) => { b.x += (b.x < sx ? -1 : 1) * 30; });
        };
        return frame;
    }

    // 背景(操作できる部品や文字ではない場所)をタップしたかを判定する
    function lolexIsBgTap(e, root) {
        const el = e.target; if (!el || !el.closest || !root || !root.contains(el)) return false;
        for (let n = el; n && n !== root; n = n.parentElement) {
            if (n.matches && n.matches('button,a,input,select,textarea,label,summary,canvas,video,img,svg,iframe,[role=button],[onclick],[contenteditable]')) return false;
            if (getComputedStyle(n).cursor === 'pointer') return false;
        }
        if (Array.from(el.childNodes).some((c) => c.nodeType === 3 && c.textContent.trim())) return false;
        if (el !== root) { const cs = getComputedStyle(el); if (cs.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) return false; }
        return true;
    }
    function lolexForestTap(e, cv, W, fn) {   // 画面上の位置 → 絵の中の座標に直して反応させる
        const r = cv.getBoundingClientRect(); if (!r.width || !fn || !fn.tap) return;
        const sc = Math.max(r.width / W, r.height / 180), ox = r.left + (r.width - W * sc) / 2, oy = r.top + (r.height - 180 * sc) / 2;
        fn.tap((e.clientX - ox) / sc, (e.clientY - oy) / sc);
    }
    const lf = { cv: null, fn: null, W: 0, raf: 0, last: 0 };
    const lolexForestOn = () => getStoredBool(STORAGE.BG_FOREST, false);
    function lolexForestLoop(ms) {
        lf.raf = requestAnimationFrame(lolexForestLoop);
        if (ms - lf.last < 66 || document.hidden || !lf.cv || !lf.fn) return;
        if (!lf.cv.getClientRects().length) return;          // ロビーが表示されていない間は描かない
        lf.last = ms; lf.fn(ms / 1000);
    }
    function lolexForestApply() {
        try {
            const home = document.getElementById('home-screen'), on = lolexForestOn();
            if (!on || !home) { if (lf.cv && !on) { lf.cv.remove(); lf.cv = null; lf.fn = null; } if (!on && lf.raf) { cancelAnimationFrame(lf.raf); lf.raf = 0; } return; }
            if (!document.getElementById('lolex-forest-style')) {
                const st = document.createElement('style'); st.id = 'lolex-forest-style';
                st.textContent = '#home-screen{isolation:isolate}#lolex-forest{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;image-rendering:pixelated;image-rendering:crisp-edges;z-index:-1;pointer-events:none}';
                document.documentElement.appendChild(st);
            }
            const aspect = innerWidth / Math.max(1, innerHeight), W = Math.max(120, Math.min(420, Math.round(180 * aspect)));
            if (!lf.cv || !lf.cv.isConnected) { lf.cv = document.createElement('canvas'); lf.cv.id = 'lolex-forest'; lf.cv.setAttribute('aria-hidden', 'true'); home.insertBefore(lf.cv, home.firstChild); lf.fn = null; }
            if (!lf.fn || Math.abs(W - lf.W) > Math.max(24, lf.W * .12)) { lf.W = W; lf.fn = lolexForestBuild(lf.cv, W); lf.fn(3); }
            if (!lf.raf && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) lf.raf = requestAnimationFrame(lolexForestLoop);
        } catch (e) { console.warn('[LOL.ex] forest', e); }
    }
    setInterval(() => { if (lolexForestOn()) lolexForestApply(); }, 1500);
    window.addEventListener('resize', () => { if (lolexForestOn()) lolexForestApply(); });
    document.addEventListener('pointerdown', (e) => { try { const home = document.getElementById('home-screen'); if (!lolexForestOn() || !lf.cv || !lf.fn || !lf.cv.getClientRects().length) return; if (lolexIsBgTap(e, home)) lolexForestTap(e, lf.cv, lf.W, lf.fn); } catch (_) {} }, true);

    async function applyCustomBackground(forceRandom = false) {
        try {
            const styleId = 'custom-background-style';
            const list = getBackgroundList();
            let imageUrl = localStorage.getItem(STORAGE.BACKGROUND);
            if (forceRandom || !imageUrl || (imageUrl.startsWith('idb:') && !list.includes(imageUrl))) {
                const others = list.length > 1 ? list.filter(u => u !== imageUrl) : list;   // 直前と同じ画像は避ける
                imageUrl = others[Math.floor(Math.random() * others.length)]; localStorage.setItem(STORAGE.BACKGROUND, imageUrl);
            }
            const real = await bgResolve(imageUrl);
            const existing = document.getElementById(styleId); if (existing) existing.remove();
            if (!real || !/^(https?:|blob:)/.test(real)) return;
            const escapedUrl = real.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                html body #screens #home-screen,
                html body #screens #profile-screen,
                html body #screens #shop-screen {
                    background-image: url('${escapedUrl}') !important;
                    background-size: cover !important;
                    background-position: center !important;
                }
            `;
            document.documentElement.appendChild(style);
        } catch (e) { console.error('[LOL.ex] Failed to apply custom background:', e); }
    }

    function updateCourseLabels(targetId = null) {
        const targets = targetId ? COURSES.filter(c => c.id === targetId) : COURSES;
        targets.forEach(({ id, displayName }) => {
            const enabled = getStoredBool(`stopAirMove_${id}`, true);
            const checkbox = document.getElementById(`courseAirMoveToggle_${id}`);
            if (!checkbox) return;
            const row = checkbox.closest('.lolex-setting-row');
            if (!row) return;
            const labelEl = row.querySelector('.setting-name');
            if (!labelEl) return;
            labelEl.innerHTML = '';
            const icon = document.createElement('i'); icon.className = 'fas fa-bolt';
            const name = document.createTextNode(displayName);
            const badge = document.createElement('span');
            badge.style.cssText = `margin-left:6px;padding:1px 5px;border-radius:3px;font-size:0.72em;font-weight:700;background:${enabled ? 'rgba(3,218,198,0.15)' : 'rgba(187,134,252,0.12)'};color:${enabled ? 'var(--secondary-color)' : 'var(--col-muted)'};border:1px solid ${enabled ? 'rgba(3,218,198,0.3)' : 'rgba(255,255,255,0.08)'};`;
            badge.textContent = enabled ? t('on') : t('off');
            labelEl.appendChild(icon); labelEl.appendChild(name); labelEl.appendChild(badge);
        });
    }

    // ------------------------------------------------------------------------------------------------
    //  ★ ベストタイム機能
    // ------------------------------------------------------------------------------------------------
    function getSessionId() {
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.toLowerCase().includes('session')) return localStorage.getItem(key);
        }
        for (let i = 0; i < localStorage.length; i++) {
            const val = localStorage.getItem(localStorage.key(i));
            if (val && /^[a-zA-Z0-9_\-]{20,}$/.test(val)) return val;
        }
        return null;
    }

    function normalizeMap(mapStr) { return mapStr.replace(/-v[\d.]+$/i, '').toLowerCase(); }

    function getBestTimes(records) {
        const best = {};
        for (const r of records) {
            const key = normalizeMap(r.map);
            if (!(key in best) || r.time < best[key].time) best[key] = { time: r.time };
        }
        return best;
    }

    function loadImage(src) {
        return new Promise(resolve => {
            const img = new Image(); img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img); img.onerror = () => resolve(null);
            img.src = src;
        });
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function collectThumbnails() {
        return Array.from(document.querySelectorAll('#best-times-wrapper .map-thumbnail')).map(el => {
            const style = el.style.backgroundImage;
            const match = style.match(/url\(["']?(.+?)["']?\)/);
            return {
                imgSrc: match ? new URL(match[1], location.href).href : null,
                name: el.querySelector('.map-name')?.textContent.trim() || '',
                time: el.querySelector('.record')?.textContent.trim() || '',
            };
        });
    }

    // ── 共通化: ベストタイム取得 & 表示更新 ──
    // displayEl に結果テキストを表示し、buttonEl の disabled/textContent を制御する
    function fetchAndDisplayBestTimes(displayEl, buttonEl) {
        const sessionId = getSessionId();
        const setState = (text, color) => { if (displayEl) { displayEl.textContent = text; displayEl.style.color = color; } };

        if (!sessionId) { setState(t('bestTimesNoSession'), '#f87171'); return; }

        if (buttonEl) { buttonEl.disabled = true; buttonEl.textContent = t('bestTimesLoading'); }
        setState(t('bestTimesLoading'), '#94a3b8');

        GM_xmlhttpRequest({
            method: 'GET',
            url: `https://s.lolbeans.io/my-stats?s=${encodeURIComponent(sessionId)}`,
            onload: (res) => {
                if (buttonEl) { buttonEl.disabled = false; buttonEl.textContent = t('bestTimesCalc'); }
                if (res.status !== 200) { setState(`${t('bestTimesError')} HTTP ${res.status}`, '#f87171'); return; }
                let json;
                try { json = JSON.parse(res.responseText); } catch { setState(t('bestTimesError'), '#f87171'); return; }
                if (!json.records || !Array.isArray(json.records)) { setState(t('bestTimesError'), '#f87171'); return; }
                const best  = getBestTimes(json.records);
                const total = Object.values(best).reduce((s, d) => s + d.time, 0);
                const count = Object.keys(best).length;
                setState(`${t('bestTimesTotal')} ${total.toFixed(2)}`, '#4ade80');
            },
            onerror: () => {
                if (buttonEl) { buttonEl.disabled = false; buttonEl.textContent = t('bestTimesCalc'); }
                setState(t('bestTimesError'), '#f87171');
            },
        });
    }

    // ── 共通化: サムネイル付きベストタイム画像を生成してダウンロード ──
    // totalText には表示中の合計テキスト (displayEl.textContent 相当) を渡す
    async function renderBestTimesImage(totalText) {
        // ゲーム内のStats画面に寄せた、飾りの少ないシンプルな見た目
        const ja = getLang() === 'ja';
        const thumbs = collectThumbnails();
        const SC = 2;
        const COLS = 4, CARD_W = 240, THUMB_H = 140, CAP_H = 40, PAD = 14, HEADER_H = 184, FOOTER_H = 34;
        const CARD_H = THUMB_H;
        const ROWS = Math.max(1, Math.ceil(thumbs.length / COLS));
        const W = COLS * CARD_W + (COLS + 1) * PAD;
        const H = HEADER_H + ROWS * (CARD_H + PAD) + FOOTER_H;
        const FONT = "'Arial Rounded MT Bold','Hiragino Maru Gothic ProN','Yu Gothic','Meiryo',sans-serif";

        const txt = (id) => (document.getElementById(id)?.textContent || '').trim();
        const level = txt('profile-previous-level');
        const wins  = txt('profile-wins-value');
        const num   = (totalText || txt('lb-profile-total') || '').replace(/[^\d.]/g, '');
        const play  = txt('lb-profile-playtime').replace(/[^\d.]/g, '');

        const canvas = document.createElement('canvas');
        canvas.width = W * SC; canvas.height = H * SC;
        const ctx = canvas.getContext('2d');
        ctx.scale(SC, SC);
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);

        // 見出し
        ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        ctx.fillStyle = '#000'; ctx.font = `900 44px ${FONT}`;
        ctx.fillText('STATS', PAD + 4, 56);
        ctx.textAlign = 'right'; ctx.font = `900 34px ${FONT}`;
        ctx.fillText(`${wins || '-'}`, W - PAD - 62, 54);
        ctx.font = `800 18px ${FONT}`; ctx.fillText('wins', W - PAD - 4, 54);

        // ステータス3枠 (太い黒枠・ベタ塗り)
        const boxes = [
            { label: ja ? 'レベル' : 'LEVEL', value: level || '-', bg: '#4a9bff', fg: '#fff', sub: '' },
            { label: ja ? '合計タイム' : 'TOTAL TIME', value: num || '-', bg: '#ffe34d', fg: '#000', sub: ja ? '秒' : 'sec' },
            { label: ja ? 'プレイ時間' : 'PLAY TIME', value: play || '-', bg: '#fff', fg: '#000', sub: ja ? '時間' : 'hours' },
        ];
        const BW = Math.floor((W - PAD * 2 - 16 * 2) / 3), BY = 76, BH = 78;
        boxes.forEach((bx, i) => {
            const x = PAD + i * (BW + 16);
            ctx.fillStyle = bx.bg; roundRect(ctx, x, BY, BW, BH, 12); ctx.fill();
            ctx.lineWidth = 3; ctx.strokeStyle = '#000'; roundRect(ctx, x, BY, BW, BH, 12); ctx.stroke();
            ctx.textAlign = 'left'; ctx.fillStyle = bx.fg; ctx.globalAlpha = 0.8; ctx.font = `800 14px ${FONT}`;
            ctx.fillText(bx.label, x + 16, BY + 24); ctx.globalAlpha = 1;
            ctx.font = `900 40px ${FONT}`; ctx.fillText(bx.value, x + 16, BY + 64, BW - 90);
            if (bx.sub) { ctx.textAlign = 'right'; ctx.font = `800 16px ${FONT}`; ctx.fillText(bx.sub, x + BW - 16, BY + 64); }
        });
        // コースカード (ゲーム内と同じ: 画像 + 下に暗い帯で名前とタイム)
        const images = await Promise.all(thumbs.map(th => th.imgSrc ? loadImage(th.imgSrc) : Promise.resolve(null)));
        thumbs.forEach((thumb, i) => {
            const col = i % COLS, row = Math.floor(i / COLS);
            const x = PAD + col * (CARD_W + PAD), y = HEADER_H + row * (CARD_H + PAD);
            ctx.save(); roundRect(ctx, x, y, CARD_W, CARD_H, 10); ctx.clip();
            const img = images[i];
            if (img) {
                const scale = Math.max(CARD_W / img.width, CARD_H / img.height);
                ctx.drawImage(img, x + (CARD_W - img.width * scale) / 2, y + (CARD_H - img.height * scale) / 2, img.width * scale, img.height * scale);
            } else { ctx.fillStyle = '#9ca3af'; ctx.fillRect(x, y, CARD_W, CARD_H); }
            ctx.fillStyle = '#333'; ctx.fillRect(x, y + CARD_H - CAP_H + 6, CARD_W, CAP_H);
            ctx.restore();
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = `800 15px ${FONT}`;
            ctx.fillText(thumb.name, x + 10, y + CARD_H - CAP_H / 2 + 6, CARD_W - 100);
            ctx.textAlign = 'right'; ctx.font = `800 16px ${FONT}`;
            ctx.fillText(thumb.time.replace(/[^\d.]/g, '') + 's', x + CARD_W - 10, y + CARD_H - CAP_H / 2 + 6);
            ctx.textBaseline = 'alphabetic';
        });

        ctx.textAlign = 'center'; ctx.fillStyle = '#9ca3af'; ctx.font = `700 12px ${FONT}`;
        ctx.fillText('LOL.ex', W / 2, H - 12);

        const link = document.createElement('a');
        link.download = 'lolbeans-best-times.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    }

    // ── 共通化: 保存ボタンのクリックハンドラ本体 (disabled/textContent制御込み) ──
    async function saveTimesAsImage(buttonEl, totalText) {
        if (buttonEl) { buttonEl.disabled = true; buttonEl.textContent = t('bestTimesSaving'); }
        await renderBestTimesImage(totalText);
        if (buttonEl) { buttonEl.disabled = false; buttonEl.textContent = t('bestTimesSave'); }
    }

    function fetchBestTimes() {
        fetchAndDisplayBestTimes($('lb-total-display'), $('lb-calc-btn'));
    }

    // ------------------------------------------------------------------------------------------------
    //  ★ キー/マウス入力表示機能
    // ------------------------------------------------------------------------------------------------
    function getKeyDisplayKeys() {
        try {
            const raw = localStorage.getItem(STORAGE.KEYDISPLAY_KEYS);
            if (!raw) return DEFAULT.KEYDISPLAY_KEYS.map(k => ({ ...k }));
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            return DEFAULT.KEYDISPLAY_KEYS.map(k => ({ ...k }));
        } catch (_) { return DEFAULT.KEYDISPLAY_KEYS.map(k => ({ ...k })); }
    }

    function setKeyDisplayKeys(list) {
        localStorage.setItem(STORAGE.KEYDISPLAY_KEYS, JSON.stringify(list));
    }

    function getKeyDisplayPos() { return localStorage.getItem(STORAGE.KEYDISPLAY_POS) || 'bottom-left'; }

    // code(KeyboardEvent.code / 'MouseLeft' / 'MouseRight' / 'MouseMiddle') → 表示ラベル
    function labelForCode(code) {
        if (code === 'MouseLeft')   return 'L';
        if (code === 'MouseRight')  return 'R';
        if (code === 'MouseMiddle') return 'M';
        if (code === 'Space')       return 'SPACE';
        if (code.startsWith('Key'))   return code.slice(3);
        if (code.startsWith('Digit')) return code.slice(5);
        if (code.startsWith('Arrow')) return { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[code] || code;
        const map = {
            ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', ControlRight: 'CTRL',
            AltLeft: 'ALT', AltRight: 'ALT', Tab: 'TAB', Enter: 'ENTER', Escape: 'ESC',
            CapsLock: 'CAPS', Backquote: '`',
        };
        return map[code] || code.replace(/^Key|^Digit/, '').toUpperCase();
    }

    function isMouseCode(code) { return code === 'MouseLeft' || code === 'MouseRight' || code === 'MouseMiddle'; }

    // ★ 実際のキーボード配列に近い座標テーブル (row: 段, col: 列 [1キー=1単位, 段ズレ込み], w: 幅[単位])
    const KEY_GRID_POS = (() => {
        const map = {};
        const set = (code, row, col, w = 1) => { map[code] = { row, col, w }; };
        // 数字段
        ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0'].forEach((c, i) => set(c, 0, i));
        // QWERTY段
        ['KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP'].forEach((c, i) => set(c, 1, 0.5 + i));
        // ASDF段
        ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL'].forEach((c, i) => set(c, 2, 0.8 + i));
        // ZXCV段
        ['KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM'].forEach((c, i) => set(c, 3, 1.3 + i));
        // モディファイア・特殊キー
        set('Tab',         1, -0.8, 1.3);
        set('CapsLock',    2, -0.5, 1.5);
        set('Enter',       2, 9.3,  1.6);
        set('ShiftLeft',   3, -0.7, 1.6);
        set('ShiftRight',  3, 8.3,  1.6);
        set('ControlLeft', 4, -0.7, 1.2);
        set('AltLeft',     4, 0.7,  1.2);
        set('AltRight',    4, 5.5,  1.2);
        set('ControlRight',4, 6.9,  1.2);
        set('Space',       4, 2.1,  6);
        set('Backquote',   0, -1.2, 1);
        set('Minus',       0, 10,   1);
        set('Equal',       0, 11,   1);
        set('Escape',      -1, -0.8, 1.2);
        // 矢印キー (右下クラスタ)
        set('ArrowUp',    3, 13.6, 1);
        set('ArrowLeft',  4, 12.6, 1);
        set('ArrowDown',  4, 13.6, 1);
        set('ArrowRight', 4, 14.6, 1);
        return map;
    })();

    function addKeyDisplayStyleSheet() {
        if (document.getElementById('lolex-keydisplay-style')) return;
        const style = document.createElement('style');
        style.id = 'lolex-keydisplay-style';
        style.textContent = `
            #lolex-keydisplay { position: fixed; z-index: 9996; display: flex; gap: 14px; align-items: flex-end; pointer-events: none; user-select: none; }
            #lolex-keydisplay.pos-bottom-left  { left: 18px; bottom: 18px; }
            #lolex-keydisplay.pos-bottom-right { right: 18px; bottom: 18px; flex-direction: row-reverse; }
            #lolex-keydisplay.pos-top-left     { left: 18px; top: 70px; }
            #lolex-keydisplay.pos-top-right    { right: 18px; top: 70px; flex-direction: row-reverse; }
            #lolex-keydisplay.lolex-kd-hidden  { display: none !important; }

            #lolex-kd-grid { position: relative; }
            #lolex-kd-loose { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; max-width: 120px; }

            .lolex-key-box {
                position: absolute; box-sizing: border-box; border-radius: 7px;
                background: rgba(10,10,18,0.72); border: 1.5px solid rgba(255,255,255,0.18);
                color: rgba(255,255,255,0.72); font-family: 'Segoe UI', sans-serif; font-weight: 800;
                font-size: 12px; display: flex; align-items: center; justify-content: center;
                box-shadow: 0 2px 8px rgba(0,0,0,0.45); backdrop-filter: blur(3px);
                transition: transform 0.08s ease, background 0.08s ease, border-color 0.08s ease, box-shadow 0.08s ease, color 0.08s ease;
            }
            .lolex-key-box.lolex-key-loose { position: static; min-width: 30px; height: 30px; padding: 0 5px; }
            .lolex-key-box.lolex-key-pressed {
                background: var(--secondary-color, #03DAC6); color: #05050a;
                border-color: var(--secondary-color, #03DAC6); transform: scale(0.90) translateY(2px);
                box-shadow: 0 0 14px var(--secondary-color, #03DAC6), 0 0 2px #fff inset;
            }

            /* マウス型シルエット表示 */
            .lolex-mouse-body {
                position: relative; width: 46px; height: 68px; border-radius: 23px 23px 12px 12px;
                background: rgba(10,10,18,0.55); border: 1.5px solid rgba(255,255,255,0.18);
                box-shadow: 0 2px 8px rgba(0,0,0,0.45); backdrop-filter: blur(3px);
                display: flex; overflow: hidden;
            }
            .lolex-mouse-half {
                flex: 1; display: flex; align-items: flex-start; justify-content: center;
                padding-top: 7px; color: rgba(255,255,255,0.6); font-weight: 800; font-size: 11px;
                font-family: 'Segoe UI', sans-serif; transition: background 0.08s ease, color 0.08s ease;
            }
            .lolex-mouse-half.lolex-key-pressed { background: var(--secondary-color, #03DAC6); color: #05050a; }
            .lolex-mouse-half:first-child { border-right: 1px solid rgba(255,255,255,0.14); border-radius: 23px 0 0 0; }
            .lolex-mouse-half:last-child  { border-radius: 0 23px 0 0; }
            .lolex-mouse-wheel { position: absolute; top: 6px; left: 50%; transform: translateX(-50%); width: 6px; height: 14px; border-radius: 3px; background: rgba(255,255,255,0.25); transition: background 0.08s ease; }
            .lolex-mouse-wheel.lolex-key-pressed { background: var(--secondary-color, #03DAC6); }
        `;
        document.head.appendChild(style);
    }

    const _keyDisplayPressed = new Set();

    const KD_UNIT_X = 34, KD_UNIT_Y = 34, KD_GAP = 3;

    function buildKeyDisplayUI() {
        addKeyDisplayStyleSheet();
        let container = $('lolex-keydisplay');
        if (container) container.remove();
        container = el('div', { id: 'lolex-keydisplay' });
        container.classList.add('pos-' + getKeyDisplayPos());
        if (!getStoredBool(STORAGE.KEYDISPLAY_ENABLED, false)) container.classList.add('lolex-kd-hidden');

        const keys = getKeyDisplayKeys();
        const mouseKeys = keys.filter(k => isMouseCode(k.code));
        const gridKeys  = keys.filter(k => !isMouseCode(k.code) && KEY_GRID_POS[k.code]);
        const looseKeys = keys.filter(k => !isMouseCode(k.code) && !KEY_GRID_POS[k.code]);

        // ── キーボード配列クラスター ──
        if (gridKeys.length > 0) {
            const positions = gridKeys.map(k => ({ k, pos: KEY_GRID_POS[k.code] }));
            const minCol = Math.min(...positions.map(p => p.pos.col));
            const minRow = Math.min(...positions.map(p => p.pos.row));
            const maxColEdge = Math.max(...positions.map(p => p.pos.col + p.pos.w));
            const maxRow = Math.max(...positions.map(p => p.pos.row));
            const gridEl = el('div', { id: 'lolex-kd-grid' }, {
                width: `${(maxColEdge - minCol) * KD_UNIT_X}px`,
                height: `${(maxRow - minRow + 1) * KD_UNIT_Y}px`,
            });
            positions.forEach(({ k, pos }) => {
                const box = el('div', { className: 'lolex-key-box', textContent: k.label }, {
                    left:   `${(pos.col - minCol) * KD_UNIT_X}px`,
                    top:    `${(pos.row - minRow) * KD_UNIT_Y}px`,
                    width:  `${pos.w * KD_UNIT_X - KD_GAP}px`,
                    height: `${KD_UNIT_Y - KD_GAP}px`,
                });
                box.dataset.code = k.code;
                if (_keyDisplayPressed.has(k.code)) box.classList.add('lolex-key-pressed');
                gridEl.appendChild(box);
            });
            container.appendChild(gridEl);
        }

        // ── マウス型クラスター ──
        if (mouseKeys.length > 0) {
            const mouseBody = el('div', { className: 'lolex-mouse-body' });
            const hasMiddle = mouseKeys.some(k => k.code === 'MouseMiddle');
            const left = mouseKeys.find(k => k.code === 'MouseLeft');
            const right = mouseKeys.find(k => k.code === 'MouseRight');
            if (left) {
                const half = el('div', { className: 'lolex-mouse-half', textContent: left.label });
                half.dataset.code = 'MouseLeft';
                if (_keyDisplayPressed.has('MouseLeft')) half.classList.add('lolex-key-pressed');
                mouseBody.appendChild(half);
            }
            if (hasMiddle) {
                const wheelK = mouseKeys.find(k => k.code === 'MouseMiddle');
                const wheel = el('div', { className: 'lolex-mouse-wheel' });
                wheel.dataset.code = 'MouseMiddle';
                if (_keyDisplayPressed.has('MouseMiddle')) wheel.classList.add('lolex-key-pressed');
                mouseBody.appendChild(wheel);
            }
            if (right) {
                const half = el('div', { className: 'lolex-mouse-half', textContent: right.label });
                half.dataset.code = 'MouseRight';
                if (_keyDisplayPressed.has('MouseRight')) half.classList.add('lolex-key-pressed');
                mouseBody.appendChild(half);
            }
            container.appendChild(mouseBody);
        }

        // ── 配列表に無いキー (フォールバック: 横並び) ──
        if (looseKeys.length > 0) {
            const looseEl = el('div', { id: 'lolex-kd-loose' });
            looseKeys.forEach(k => {
                const box = el('div', { className: 'lolex-key-box lolex-key-loose', textContent: k.label });
                box.dataset.code = k.code;
                if (_keyDisplayPressed.has(k.code)) box.classList.add('lolex-key-pressed');
                looseEl.appendChild(box);
            });
            container.appendChild(looseEl);
        }

        document.body.appendChild(container);
    }

    function refreshKeyDisplayVisibility() {
        const el2 = $('lolex-keydisplay'); if (!el2) return;
        el2.classList.toggle('lolex-kd-hidden', !getStoredBool(STORAGE.KEYDISPLAY_ENABLED, false));
    }

    function refreshKeyDisplayPosition() {
        const el2 = $('lolex-keydisplay'); if (!el2) return;
        el2.className = '';
        el2.classList.add('pos-' + getKeyDisplayPos());
        if (!getStoredBool(STORAGE.KEYDISPLAY_ENABLED, false)) el2.classList.add('lolex-kd-hidden');
    }

    function setKeyPressedVisual(code, pressed) {
        if (pressed) _keyDisplayPressed.add(code); else _keyDisplayPressed.delete(code);
        const box = document.querySelector(`#lolex-keydisplay [data-code="${CSS.escape(code)}"]`);
        if (box) box.classList.toggle('lolex-key-pressed', pressed);
    }

    let _keyDisplayListenersBound = false;
    function bindKeyDisplayInputListeners() {
        if (_keyDisplayListenersBound) return;
        _keyDisplayListenersBound = true;
        const mouseCodeForButton = (btn) => btn === 0 ? 'MouseLeft' : btn === 2 ? 'MouseRight' : btn === 1 ? 'MouseMiddle' : null;
        document.addEventListener('keydown', e => { if (e.code) setKeyPressedVisual(e.code, true); }, true);
        document.addEventListener('keyup',   e => { if (e.code) setKeyPressedVisual(e.code, false); }, true);
        document.addEventListener('mousedown', e => { const c = mouseCodeForButton(e.button); if (c) setKeyPressedVisual(c, true); }, true);
        document.addEventListener('mouseup',   e => { const c = mouseCodeForButton(e.button); if (c) setKeyPressedVisual(c, false); }, true);
        window.addEventListener('blur', () => { _keyDisplayPressed.forEach(code => setKeyPressedVisual(code, false)); });
    }

    // ------------------------------------------------------------------------------------------------
    //  スタイルシート
    // ------------------------------------------------------------------------------------------------
    function addModernStyleSheet() {
        applyColorTheme(getPrimaryColor(), getSecondaryColor());
        if (document.getElementById('lolex-modern-style')) return;
        const style = document.createElement('style');
        style.id = 'lolex-modern-style';
        style.textContent = `
            #tab5:checked ~ nav + section > .tab5 { display: block !important; }
            .pc-tab section > .tab5 { display: none; }
            #settings-screen .pc-tab nav ul li.tab5 label[for="tab5"] {
                background: #000 !important; background-image: none !important;
                color: var(--primary-color) !important; font-weight: bold; text-shadow: none !important;
                border: 1.5px solid var(--primary-color) !important; border-radius: 6px !important;
                box-sizing: border-box; padding: 0 14px !important; line-height: 37px !important;
                height: 40px !important; display: inline-block !important; transition: background 0.2s;
            }
            #tab5:checked ~ nav ul li.tab5 label[for="tab5"], #settings-screen .pc-tab nav ul li.tab5 label[for="tab5"]:hover {
                background: color-mix(in srgb, var(--primary-color) 18%, #000) !important;
            }
            :root { --col-bg:#0d0d14; --col-surface:#18181f; --col-border:#2c2c3a; --col-text:#dcdce8; --col-sub:#9090aa; --col-muted:#9090aa; --background-color:#0d0d14; --card-color:#18181f; --text-color-dark:#dcdce8; --input-bg:#1c1c26; --border-color:#2c2c3a; }
            #settings-screen .pc-tab > section > div.tab5 { background: var(--col-bg) !important; color: var(--col-text) !important; padding: 10px 12px 18px; height: auto !important; max-height: none !important; overflow-y: visible !important; }
            #settings-screen .pc-tab > section { overflow-y: auto !important; max-height: calc(100vh - 160px) !important; }
            .lolex-settings fieldset { border: 1px solid var(--col-border); border-radius: 6px; padding: 0; margin-bottom: 8px; background: var(--col-surface); overflow: hidden; transition: border-color 0.2s; }
            .lolex-settings fieldset:hover { border-color: var(--primary-color); }
            .lolex-settings legend { display: flex; align-items: center; justify-content: space-between; width: 100%; background: rgba(0,0,0,0.35); color: var(--secondary-color); font-size: 0.80em; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; padding: 6px 10px; margin: 0; box-sizing: border-box; border-bottom: 1px solid var(--col-border); cursor: pointer; user-select: none; }
            .lolex-settings legend .legend-left { display: flex; align-items: center; gap: 6px; }
            .lolex-fs-body { overflow: hidden; }
            .lolex-setting-row { display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border-bottom: 1px solid rgba(255,255,255,0.04); gap: 8px; }
            .lolex-setting-row:last-child { border-bottom: none; }
            .lolex-setting-row .setting-name { display: flex; align-items: center; gap: 7px; font-size: 0.86em; color: var(--col-text); font-weight: 500; flex-grow: 1; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .lolex-setting-row .setting-name i { color: var(--primary-color); font-size: 0.88em; flex-shrink: 0; }
            .lolex-setting-row select, .lolex-setting-row input[type="text"] { padding: 4px 8px; border: 1px solid var(--col-border); border-radius: 4px; background: var(--input-bg); color: var(--col-text); font-size: 0.84em; transition: border-color 0.2s; box-sizing: border-box; flex-shrink: 0; }
            .lolex-setting-row select { min-width: 120px; }
            .lolex-setting-row input[type="color"] { -webkit-appearance: none; appearance: none; width: 28px; height: 28px; padding: 0; border: none; background: none; cursor: pointer; flex-shrink: 0; }
            .lolex-setting-row input[type="color"]::-webkit-color-swatch { border: 2px solid var(--col-border); border-radius: 4px; }
            .switch { position: relative; display: inline-block; width: 38px; height: 22px; min-width: 38px; flex-shrink: 0; }
            .switch input { opacity: 0; width: 0; height: 0; }
            .slider-toggle { position: absolute; cursor: pointer; inset: 0; background: #3a3a50; transition: background 0.25s; border-radius: 22px; }
            .slider-toggle:before { content: ""; position: absolute; width: 15px; height: 15px; left: 3px; bottom: 3px; background: #888; transition: transform 0.25s, background 0.25s; border-radius: 50%; }
            input:checked + .slider-toggle { background: var(--secondary-color); }
            input:checked + .slider-toggle:before { transform: translateX(16px); background: #fff; }
            .lolex-setting-row button { background: var(--primary-color); color: #0d0d14; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer; font-size: 0.82em; font-weight: 700; transition: background 0.2s, transform 0.1s; white-space: nowrap; flex-shrink: 0; }
            .lolex-setting-row button:hover { background: var(--secondary-color); }
            .lolex-setting-row button:active { transform: translateY(1px); }
            .lolex-update-text { font-size: 0.83em; color: var(--col-text); line-height: 1.7; padding: 8px 10px 6px; }
            .lolex-discord-banner { display: flex; align-items: center; gap: 10px; margin: 2px 10px 10px; padding: 9px 14px; background: rgba(88,101,242,0.15); border: 1px solid rgba(88,101,242,0.45); border-radius: 8px; color: #c9ccff; font-size: 0.83em; font-weight: 600; cursor: pointer; text-decoration: none; transition: background 0.2s; }
            .lolex-about-link{display:flex;align-items:center;gap:8px;margin:0 10px 10px;box-sizing:border-box;padding:9px 12px;border:1px solid var(--col-border,#2c2c3a);border-radius:8px;color:var(--col-text,#dcdce8) !important;text-decoration:none !important;font-weight:700;font-size:.92em;}
            .lolex-about-link:hover{border-color:var(--primary-color);}
            .lolex-about-link span{margin-left:auto;opacity:.6;}
            .lolex-discord-banner:hover { background: rgba(88,101,242,0.30); color: #fff; }
            .lolex-version-badge { display: inline-block; background: rgba(255,255,255,0.05); border: 1px solid var(--col-border); border-radius: 3px; font-size: 0.78em; color: var(--col-sub); padding: 1px 7px; margin-top: 5px; }
            .lolex-note { font-size: 0.79em; color: var(--col-sub); padding: 5px 10px 7px; line-height: 1.6; }
            .lolex-note span { color: var(--secondary-color); font-weight: 700; }
            .lolex-btn-group { display: flex; gap: 5px; padding: 6px 10px; }
            .lolex-btn-group button { flex: 1; background: var(--primary-color); color: #0d0d14; border: none; padding: 5px 6px; border-radius: 4px; cursor: pointer; font-size: 0.80em; font-weight: 700; transition: background 0.2s; white-space: nowrap; }
            .lolex-btn-group button:hover { background: var(--secondary-color); }
            .lolex-btn-group button.muted { background: #23232f; color: var(--col-text); border: 1px solid var(--col-border); }
            .lolex-btn-group button.accent { background: var(--secondary-color); color: #0d0d14; }
            .lolex-btn-group button.danger { background: #2a1212; color: #ff7070; border: 1px solid #4a2020; }
            .lolex-btn-group button:disabled { opacity: 0.55; cursor: default; }
            .lb-total-display { font-size: 0.88em; font-weight: 700; padding: 6px 10px 4px; min-height: 22px; }
            .tab5 h3, .tab5 .setting-section, .tab5 .youtube-container, .tab5 .youtube-input-group, .tab5 .setting-row { display: none !important; }
            .tab5 .lolex-settings { display: block !important; }
            .lolex-kd-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 10px 4px; }
            .lolex-kd-chip { display: flex; align-items: center; gap: 5px; background: var(--input-bg); border: 1px solid var(--col-border); border-radius: 14px; padding: 3px 6px 3px 10px; font-size: 0.78em; font-weight: 700; color: var(--col-text); }
            .lolex-kd-chip button { background: rgba(180,0,30,0.65); color: #fff; border: none; border-radius: 50%; width: 16px; height: 16px; flex-shrink: 0; cursor: pointer; font-size: 0.72em; line-height: 16px; text-align: center; padding: 0; }
        `;
        document.head.appendChild(style);
    }

    function addYouTubeStyleSheet() {
        if (document.getElementById('lolex-yt-style')) return;
        const style = document.createElement('style');
        style.id = 'lolex-yt-style';
        style.textContent = `
            #yt-hidden-player { position: fixed; width: 1px; height: 1px; bottom: 0; left: 0; opacity: 0; pointer-events: none; z-index: -1; }
            #yt-card { position: fixed; bottom: -240px; right: 18px; width: 200px; height: 200px; border-radius: 12px; overflow: hidden; z-index: 9999; background: #0d0d14 center/cover no-repeat; border: 1.5px solid var(--primary-color, #BB86FC); box-shadow: 0 8px 32px rgba(0,0,0,0.7); cursor: default; transition: bottom 0.38s cubic-bezier(.4,0,.2,1); user-select: none; }
            #yt-card.yt-card-visible { bottom: 18px; }
            #yt-card-overlay { position: absolute; inset: 0; background: linear-gradient(to bottom, transparent 0%, transparent 30%, rgba(5,5,12,0.55) 55%, rgba(5,5,12,0.92) 100%); display: flex; flex-direction: column; justify-content: flex-end; padding: 0 0 6px 0; }
            #yt-eq-row { display: flex; align-items: flex-end; justify-content: center; gap: 3px; height: 56px; padding: 0 8px; margin-bottom: 4px; overflow: hidden; }
            .yt-eq-col { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 2px; height: 100%; width: 10px; flex-shrink: 0; }
            .yt-eq-seg { width: 100%; height: 5px; border-radius: 1px; flex-shrink: 0; opacity: 0; transition: opacity 0.1s; background: var(--secondary-color, #03DAC6); }
            #yt-card-title { font-size: 0.72em; color: rgba(255,255,255,0.92); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 10px; margin-bottom: 5px; text-shadow: 0 1px 4px rgba(0,0,0,0.8); }
            #yt-card-controls { display: flex; align-items: center; justify-content: space-between; padding: 0 8px; gap: 2px; }
            .yt-card-btn { background: none; border: none; color: rgba(255,255,255,0.82); font-size: 14px; cursor: pointer; padding: 3px 5px; border-radius: 4px; flex-shrink: 0; line-height: 1; transition: color 0.12s; }
            .yt-card-btn:hover { color: #fff; background: rgba(255,255,255,0.1); }
            #yt-card-play { font-size: 18px; padding: 3px 6px; }
            #yt-card-volume { -webkit-appearance: none; appearance: none; width: 52px; height: 3px; background: rgba(255,255,255,0.22); border-radius: 2px; outline: none; cursor: pointer; flex-shrink: 0; }
            #yt-card-volume::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 10px; background: var(--secondary-color, #03DAC6); border-radius: 50%; }
            #yt-url-panel { position: fixed; right: 18px; bottom: 238px; width: 200px; background: rgba(8,8,16,0.96); border: 1.5px solid var(--primary-color, #BB86FC); border-radius: 10px; padding: 8px; display: flex; flex-direction: column; gap: 5px; z-index: 10001; }
            #yt-url-panel { width: 280px !important; max-height: 62vh; overflow-y: auto; }
            #yt-lib { margin-top: 8px; }
            .yt-lib-tabs { display: flex; gap: 4px; margin-bottom: 6px; }
            #yt-url-panel .yt-lib-tab { width: auto; flex: 1; background: transparent; color: rgba(255,255,255,.7); border: 1px solid rgba(255,255,255,.2); padding: 3px 6px; font-size: 12px; }
            #yt-url-panel .yt-lib-tab.on { background: var(--secondary-color, #03DAC6); color: #08080f; border-color: transparent; }
            .yt-lib-bar { display: flex; gap: 4px; align-items: center; margin-bottom: 6px; }
            #yt-url-panel .yt-lib-sel { flex: 1; min-width: 0; background: rgba(255,255,255,.07); color: #fff; border: 1px solid rgba(255,255,255,.2); border-radius: 4px; font-size: 12px; padding: 2px; }
            #yt-url-panel .yt-lib-sel option { background: #10101a; }
            #yt-url-panel .yt-lib-mini { width: auto; background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.2); padding: 2px 6px; font-size: 12px; flex: none; }
            #yt-url-panel .yt-lib-mini:hover { background: rgba(255,255,255,.15); }
            .yt-lib-row { display: flex; align-items: center; gap: 4px; padding: 4px 2px; border-bottom: 1px solid rgba(255,255,255,.07); }
            .yt-lib-row.playing { background: rgba(3,218,198,.12); }
            .yt-lib-name { flex: 1; min-width: 0; font-size: 12px; color: #fff; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .yt-lib-name:hover { color: var(--secondary-color, #03DAC6); }
            .yt-lib-empty { font-size: 12px; color: rgba(255,255,255,.55); padding: 8px 2px; }
            #yt-url-panel.yt-url-hidden { opacity: 0; pointer-events: none; transform: translateY(8px); }
            #yt-url-panel input { width: 100%; background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.14); border-radius: 4px; color: #fff; font-size: 0.78em; padding: 5px 7px; outline: none; box-sizing: border-box; }
            #yt-url-panel button { width: 100%; background: var(--secondary-color, #03DAC6); color: #08080f; border: none; border-radius: 4px; padding: 5px; font-size: 0.78em; font-weight: 700; cursor: pointer; }
            #yt-float-btn { position: fixed; right: 18px; bottom: 228px; width: 36px; height: 36px; border-radius: 50%; border: 1.5px solid var(--primary-color, #BB86FC); background: rgba(10,10,18,0.85); color: rgba(255,255,255,0.9); font-size: 16px; cursor: pointer; z-index: 9997; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 10px rgba(0,0,0,0.5); transition: background 0.2s, opacity 0.2s; backdrop-filter: blur(4px); line-height: 1; padding: 0; opacity: 1; }
            #yt-float-btn.lolex-float-faint { opacity: 0.18; }
            #yt-float-btn.lolex-float-faint:hover { opacity: 0.85; }
            #yt-float-btn.lolex-float-hidden { display: none !important; }
            #yt-float-btn:hover { background: var(--primary-color, #BB86FC); color: #000; }
        `;
        document.head.appendChild(style);
    }

    // ------------------------------------------------------------------------------------------------
    //  YouTube UI
    // ------------------------------------------------------------------------------------------------
    function initYouTubePlayerUI() {
        if ($('yt-card')) return;
        addYouTubeStyleSheet(); addModernStyleSheet();
        const isVisible = getStoredBool(STORAGE.BAR_VISIBLE, false);
        const volume    = parseInt(localStorage.getItem(STORAGE.VOLUME) ?? '80', 10);
        const hiddenDiv = el('div', { id: 'yt-hidden-player', innerHTML: '<div id="yt-player"></div>' });
        document.body.appendChild(hiddenDiv);
        const card = el('div', { id: 'yt-card' });
        if (isVisible) card.classList.add('yt-card-visible');
        document.body.appendChild(card);
        const overlay = el('div', { id: 'yt-card-overlay' });
        card.appendChild(overlay);
        const eqRow = el('div', { id: 'yt-eq-row' });
        for (let ci = 0; ci < EQ_COLS; ci++) {
            const col = el('div', { className: 'yt-eq-col' });
            for (let si = 0; si < EQ_SEGS; si++) { const seg = el('div', { className: 'yt-eq-seg' }, { opacity: '0' }); seg.dataset.level = String(si); col.appendChild(seg); }
            eqRow.appendChild(col);
        }
        overlay.appendChild(eqRow);
        const titleEl = el('div', { id: 'yt-card-title', textContent: t('ytNoTrack') });
        const controls = el('div', { id: 'yt-card-controls' });
        append(overlay, titleEl, controls);
        append(controls,
            el('button', { className: 'yt-card-btn', id: 'yt-bar-prev',       textContent: '⏮' }),
            el('button', { className: 'yt-card-btn', id: 'yt-card-play',      textContent: '▶' }),
            el('button', { className: 'yt-card-btn', id: 'yt-bar-next',       textContent: '⏭' }),
            el('input',  { type: 'range', id: 'yt-card-volume', min: '0', max: '100', value: String(volume) }),
            el('button', { className: 'yt-card-btn', id: 'yt-bar-fav', textContent: '☆', title: 'Favorite' }),
            el('button', { className: 'yt-card-btn', id: 'yt-bar-url-toggle', textContent: '🔗' })
        );
        const urlPanel = el('div', { id: 'yt-url-panel' }); urlPanel.classList.add('yt-url-hidden');
        append(urlPanel, el('input', { type: 'text', id: 'yt-video-id-input', placeholder: t('ytInputPlaceholder') }), el('button', { id: 'yt-load-button', textContent: t('ytLoadButton') }), el('div', { id: 'yt-lib' }));
        libRender();
        document.body.appendChild(urlPanel);
        const floatBtn = el('button', { id: 'yt-float-btn', textContent: '🎵' });
        document.body.appendChild(floatBtn);
        on(floatBtn, { click: toggleYouTubeVisibility });
        applyFloatBtnMode(localStorage.getItem(STORAGE.FLOAT_BTN) || 'show');
        bindYouTubeEventListeners();
        unsafeWindow.onYouTubeIframeAPIReady = function () {
            isApiReady = true;
            player = new unsafeWindow.YT.Player('yt-player', {
                height: '1', width: '1',
                playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, rel: 0 },
                events: { onReady: onPlayerReady, onStateChange: onPlayerStateChange, onError: onPlayerError },
            });
        };
        if (!unsafeWindow.YT) document.head.appendChild(el('script', { src: 'https://www.youtube.com/iframe_api' }));
        else if (unsafeWindow.YT.Player) unsafeWindow.onYouTubeIframeAPIReady();
    }

    function bindYouTubeEventListeners() {
        const hideUrl = () => $('yt-url-panel')?.classList.add('yt-url-hidden');
        on($('yt-card-play'),      { click: () => { if (!player) return; try { player.getPlayerState() === unsafeWindow.YT.PlayerState.PLAYING ? player.pauseVideo() : player.playVideo(); } catch (_) {} }});
        on($('yt-bar-prev'),       { click: () => { try { player?.previousVideo?.(); } catch (_) {} }});
        on($('yt-bar-next'),       { click: () => { try { player?.nextVideo?.();     } catch (_) {} }});
        on($('yt-card-volume'),    { input: e => { const vol = parseInt(e.target.value, 10); localStorage.setItem(STORAGE.VOLUME, vol); try { player?.setVolume?.(vol); } catch (_) {} }});
        on($('yt-bar-fav'), { click: () => { const it = libCurrentItem(); if (it) { libToggleFav(it); } } });
        on($('yt-bar-url-toggle'), { click: () => {
            const panel = $('yt-url-panel'); if (!panel) return;
            const card = $('yt-card');
            if (card && !card.classList.contains('yt-card-visible')) { card.classList.add('yt-card-visible'); setStoredBool(STORAGE.BAR_VISIBLE, true); }
            const isNowHidden = panel.classList.toggle('yt-url-hidden');
            if (!isNowHidden) { libRender(); setTimeout(() => $('yt-video-id-input')?.focus(), 50); }
        }});
        on($('yt-load-button'),    { click: () => { loadYouTube($('yt-video-id-input')?.value || ''); hideUrl(); }});
        on($('yt-video-id-input'), { keydown: e => { if (e.key === 'Enter') { loadYouTube(e.target.value); hideUrl(); } if (e.key === 'Escape') hideUrl(); e.stopPropagation(); }});
    }

    // ------------------------------------------------------------------------------------------------
    //  背景モーダル
    // ------------------------------------------------------------------------------------------------
    function createBackgroundModal() {
        if (document.getElementById('lolex-bg-modal')) return;
        const overlay = document.createElement('div'); overlay.id = 'lolex-bg-modal-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.78);z-index:10000;display:none;';
        document.body.appendChild(overlay);
        const modal = document.createElement('div'); modal.id = 'lolex-bg-modal';
        modal.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:90%;max-width:560px;height:76vh;max-height:660px;background:var(--col-surface);color:var(--col-text);border:1px solid var(--primary-color);border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,0.65);z-index:10001;display:none;flex-direction:column;';
        modal.innerHTML = `
            <div style="padding:9px 13px;border-bottom:1px solid var(--col-border);display:flex;justify-content:space-between;align-items:center;background:rgba(0,0,0,0.25);flex-shrink:0;">
                <h4 id="lolex-bg-modal-title" style="margin:0;color:var(--secondary-color);font-size:0.88em;font-weight:700;"></h4>
                <button id="lolex-bg-modal-close" style="background:none;border:none;color:var(--col-sub);font-size:1.3em;cursor:pointer;">&times;</button>
            </div>
            <div id="lolex-bg-modal-body" style="padding:9px 11px;overflow-y:auto;flex-grow:1;"></div>
            <div style="padding:9px 11px;border-top:1px solid var(--col-border);background:rgba(0,0,0,0.2);flex-shrink:0;">
                <div style="display:flex;gap:7px;margin-bottom:7px;">
                    <input type="text" id="lolex-bg-new-url" style="flex-grow:1;padding:5px 9px;border:1px solid var(--col-border);border-radius:4px;background:var(--input-bg);color:var(--col-text);font-size:0.82em;">
                    <button id="lolex-bg-add-button" style="background:var(--primary-color);color:#0d0d14;border:none;padding:5px 11px;border-radius:4px;cursor:pointer;font-size:0.82em;font-weight:700;"></button>
                </div>
                <div style="margin-bottom:7px;">
                    <button id="lolex-bg-file-button" style="width:100%;background:transparent;color:var(--secondary-color);border:1px solid var(--secondary-color);padding:5px;border-radius:4px;cursor:pointer;font-size:0.82em;font-weight:700;"></button>
                    <input type="file" id="lolex-bg-file-input" accept="image/*" multiple style="display:none;">
                </div>
                <button id="lolex-bg-save-button" style="width:100%;background:var(--primary-color);color:#0d0d14;border:none;padding:5px;border-radius:4px;cursor:pointer;font-size:0.82em;font-weight:700;"></button>
            </div>
        `;
        document.body.appendChild(modal);
        on(overlay, { click: hideBackgroundModal });
        on($('lolex-bg-modal-close'), { click: hideBackgroundModal });
        on($('lolex-bg-save-button'), { click: () => { saveBackgroundListFromModal(); hideBackgroundModal(); }});
        on($('lolex-bg-add-button'),  { click: addBgItem });
        on($('lolex-bg-file-button'), { click: () => $('lolex-bg-file-input').click() });
        on($('lolex-bg-file-input'),  { change: async (e) => { const fs = Array.from(e.target.files || []); e.target.value = ''; if (!fs.length) return; const n = await bgAddFiles(fs); if (n) { renderBackgroundList(); const b = $('lolex-bg-modal-body'); if (b) b.scrollTop = b.scrollHeight; } } });
        on($('lolex-bg-new-url'),     { keydown: e => { if (e.key === 'Enter') { addBgItem(); e.preventDefault(); } e.stopPropagation(); }});
    }

    function addBgItem() {
        const inp = $('lolex-bg-new-url'), url = inp?.value.trim();
        if (!url) return;
        const body = $('lolex-bg-modal-body');
        const existing = Array.from(body.querySelectorAll('.lolex-bg-item')).map(e => e.dataset.url);
        if (!existing.includes(url)) { existing.push(url); localStorage.setItem(STORAGE.BG_LIST, existing.join('\n')); renderBackgroundList(); body.scrollTop = body.scrollHeight; }
        inp.value = '';
    }

    function renderBackgroundList() {
        const body = $('lolex-bg-modal-body'); if (!body) return;
        body.innerHTML = '';
        getBackgroundList().forEach(url => {
            const item = document.createElement('div'); item.className = 'lolex-bg-item'; item.dataset.url = url;
            item.style.cssText = 'display:flex;align-items:center;gap:7px;padding:5px 7px;border:1px solid var(--col-border);border-radius:4px;margin-bottom:5px;background:rgba(0,0,0,0.2);';
            const preview = document.createElement('div'); preview.style.cssText = 'width:60px;height:38px;flex-shrink:0;border-radius:3px;background:#000;overflow:hidden;';
            const img = document.createElement('img'); img.alt = ''; bgResolve(url).then(u => { if (u) img.src = u; }).catch(() => {}); img.style.cssText = 'width:100%;height:100%;object-fit:cover;'; preview.appendChild(img);
            const urlSpan = document.createElement('span'); urlSpan.style.cssText = 'flex-grow:1;word-break:break-all;font-size:0.74em;color:var(--col-sub);max-height:34px;overflow:hidden;'; urlSpan.textContent = url.startsWith('idb:') ? `📷 ${t('photoLabel')}` : url;
            const delBtn = document.createElement('button'); delBtn.style.cssText = 'background:rgba(180,0,30,0.65);color:#fff;border:none;border-radius:50%;width:20px;height:20px;flex-shrink:0;cursor:pointer;font-size:0.82em;line-height:20px;text-align:center;'; delBtn.textContent = '×'; delBtn.addEventListener('click', () => item.remove());
            item.appendChild(preview); item.appendChild(urlSpan); item.appendChild(delBtn); body.appendChild(item);
        });
    }

    function showBackgroundModal() {
        if (!$('lolex-bg-modal')) createBackgroundModal();
        const fileBtn = $('lolex-bg-file-button'); if (fileBtn) fileBtn.innerHTML = `<i class="fas fa-folder-open"></i> ${t('addFile')}`;
        const title = $('lolex-bg-modal-title'), newUrl = $('lolex-bg-new-url'), addBtn = $('lolex-bg-add-button'), saveBtn = $('lolex-bg-save-button');
        if (title) title.textContent   = t('modalTitle');
        if (newUrl) newUrl.placeholder  = t('addUrl');
        if (addBtn) addBtn.textContent  = t('add');
        if (saveBtn) saveBtn.textContent = t('save');
        renderBackgroundList();
        const overlay = $('lolex-bg-modal-overlay'), modal = $('lolex-bg-modal');
        if (overlay) overlay.style.display = 'block';
        if (modal)   modal.style.display   = 'flex';
    }

    function hideBackgroundModal() {
        const overlay = $('lolex-bg-modal-overlay'), modal = $('lolex-bg-modal');
        if (overlay) overlay.style.display = 'none';
        if (modal)   modal.style.display   = 'none';
    }

    function saveBackgroundListFromModal() {
        const body = $('lolex-bg-modal-body'); if (!body) return;
        const urls = Array.from(body.querySelectorAll('.lolex-bg-item')).map(el => el.dataset.url);
        localStorage.setItem(STORAGE.BG_LIST, urls.join('\n'));
        bgCleanup();
        applyCustomBackground(true);
    }

    function resetColors() {
        localStorage.removeItem(STORAGE.PRIMARY_COLOR); localStorage.removeItem(STORAGE.SECONDARY_COLOR);
        const pp = $('primary-color-picker'), sp = $('secondary-color-picker');
        if (pp) pp.value = DEFAULT.PRIMARY; if (sp) sp.value = DEFAULT.SECONDARY;
        applyColorTheme(DEFAULT.PRIMARY, DEFAULT.SECONDARY);
    }

    function applyFloatBtnMode(mode) {
        const btn = $('yt-float-btn'); if (!btn) return;
        btn.classList.remove('lolex-float-faint', 'lolex-float-hidden');
        if (mode === 'faint') btn.classList.add('lolex-float-faint');
        if (mode === 'hide')  btn.classList.add('lolex-float-hidden');
    }

    function ytDestroy() {
        try { saveTime(); } catch (_) {}
        try { clearInterval(saveTimeInterval); } catch (_) {}
        try { cancelAnimationFrame(_eqAnimId); } catch (_) {}
        try { if (player) { player.stopVideo?.(); player.destroy?.(); } } catch (_) {}
        player = null;
        try { isApiReady = false; } catch (_) {}
        ['yt-card', 'yt-hidden-player', 'yt-url-panel', 'yt-float-btn'].forEach(id => document.getElementById(id)?.remove());
    }
    function ytSetEnabled(v) {
        setStoredBool(STORAGE.YT_ENABLED, v);
        if (v) initYouTubePlayerUI(); else ytDestroy();
    }

    function toggleYouTubeVisibility() {
        const card = $('yt-card'); if (!card) return;
        const isVisible = card.classList.toggle('yt-card-visible');
        setStoredBool(STORAGE.BAR_VISIBLE, isVisible);
    }

    function wrapFieldset(fs, sectionKey) {
        const legend = fs.querySelector('legend'); if (!legend) return;
        const leftSpan = document.createElement('span'); leftSpan.className = 'legend-left';
        while (legend.firstChild) leftSpan.appendChild(legend.firstChild);
        legend.appendChild(leftSpan);
        const body = document.createElement('div'); body.className = 'lolex-fs-body';
        Array.from(fs.children).filter(e => e.tagName !== 'LEGEND').forEach(e => body.appendChild(e));
        fs.appendChild(body);
    }

    function makeToggleRow(inputId, labelHtml, checked) {
        const row = document.createElement('div'); row.className = 'lolex-setting-row';
        const label = document.createElement('label'); label.htmlFor = inputId; label.className = 'setting-name'; label.innerHTML = labelHtml;
        const sw = document.createElement('label'); sw.className = 'switch';
        const input = document.createElement('input'); input.type = 'checkbox'; input.id = inputId; if (checked) input.checked = true;
        const span = document.createElement('span'); span.className = 'slider-toggle';
        sw.appendChild(input); sw.appendChild(span); row.appendChild(label); row.appendChild(sw);
        return row;
    }

    // ------------------------------------------------------------------------------------------------
    //  ★ キー表示 設定UI 描画
    // ------------------------------------------------------------------------------------------------
    let _kdWaitingForInput = false;
    let _kdCaptureHandlerKey = null;
    let _kdCaptureHandlerMouse = null;

    function renderKeyDisplayChips() {
        const wrap = $('lolex-kd-chips'); if (!wrap) return;
        wrap.innerHTML = '';
        getKeyDisplayKeys().forEach((k, idx) => {
            const chip = document.createElement('div'); chip.className = 'lolex-kd-chip';
            const span = document.createElement('span'); span.textContent = k.label;
            const del = document.createElement('button'); del.textContent = '×';
            del.addEventListener('click', () => {
                const list = getKeyDisplayKeys(); list.splice(idx, 1);
                setKeyDisplayKeys(list); renderKeyDisplayChips(); buildKeyDisplayUI();
            });
            chip.appendChild(span); chip.appendChild(del); wrap.appendChild(chip);
        });
    }

    function stopKdCapture(addBtn) {
        _kdWaitingForInput = false;
        if (_kdCaptureHandlerKey)   document.removeEventListener('keydown', _kdCaptureHandlerKey, true);
        if (_kdCaptureHandlerMouse) document.removeEventListener('mousedown', _kdCaptureHandlerMouse, true);
        _kdCaptureHandlerKey = null; _kdCaptureHandlerMouse = null;
        if (addBtn) addBtn.textContent = t('keyDisplayAddKey');
    }

    function startKdCapture(addBtn) {
        if (_kdWaitingForInput) return;
        _kdWaitingForInput = true;
        addBtn.textContent = t('keyDisplayWaiting');
        _kdCaptureHandlerKey = (e) => {
            if (e.key === 'Escape') { stopKdCapture(addBtn); return; }
            e.preventDefault(); e.stopImmediatePropagation();
            const code = e.code;
            const list = getKeyDisplayKeys();
            if (!list.find(k => k.code === code)) { list.push({ code, label: labelForCode(code) }); setKeyDisplayKeys(list); renderKeyDisplayChips(); buildKeyDisplayUI(); }
            stopKdCapture(addBtn);
        };
        _kdCaptureHandlerMouse = (e) => {
            e.preventDefault(); e.stopImmediatePropagation();
            const code = e.button === 0 ? 'MouseLeft' : e.button === 2 ? 'MouseRight' : e.button === 1 ? 'MouseMiddle' : null;
            if (code) {
                const list = getKeyDisplayKeys();
                if (!list.find(k => k.code === code)) { list.push({ code, label: labelForCode(code) }); setKeyDisplayKeys(list); renderKeyDisplayChips(); buildKeyDisplayUI(); }
            }
            stopKdCapture(addBtn);
        };
        document.addEventListener('keydown', _kdCaptureHandlerKey, true);
        document.addEventListener('mousedown', _kdCaptureHandlerMouse, true);
    }

    // ------------------------------------------------------------------------------------------------
    //  設定画面 構築
    // ------------------------------------------------------------------------------------------------
    function createSettings() {
        const tabContainer = document.querySelector('#settings-screen .pc-tab');
        if (!tabContainer) return;
        addModernStyleSheet();

        let tabInput = tabContainer.querySelector('#tab5');
        if (!tabInput) { tabInput = document.createElement('input'); tabInput.id = 'tab5'; tabInput.type = 'radio'; tabInput.name = 'pct'; tabContainer.insertBefore(tabInput, tabContainer.querySelector('nav')); }
        let li = tabContainer.querySelector('nav ul li.tab5');
        if (!li) { li = document.createElement('li'); li.className = 'tab5'; tabContainer.querySelector('nav ul').appendChild(li); }
        li.innerHTML = '';
        const tabLabel = document.createElement('label'); tabLabel.htmlFor = 'tab5'; tabLabel.textContent = t('tabTitle');
        li.appendChild(tabLabel);

        const section = tabContainer.querySelector('section');
        let panel = section.querySelector('div.tab5');
        if (!panel) { panel = document.createElement('div'); panel.className = 'tab5'; section.appendChild(panel); }
        panel.innerHTML = '';

        const container = document.createElement('div');
        container.id = 'lolex-settings'; container.className = 'lolex-settings';

        // ── 0. アップデート ──
        const updateFs = document.createElement('fieldset');
        updateFs.innerHTML = `
            <legend><i class="fas fa-info-circle"></i> ${t('latestUpdates')}</legend>
            <a class="lolex-discord-banner" href="https://discord.gg/Cpu8vFDmH3" target="_blank" rel="noopener noreferrer">
                <svg width="22" height="16" viewBox="0 0 24 18" fill="none"><path d="M20.317 1.492a19.825 19.825 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.295 18.295 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 1.492a.07.07 0 0 0-.032.027C.533 6.093-.32 10.56.099 14.971a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 12.278c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" fill="#7289da"/></svg>
                ${t('discordInvite')}
            </a>
            <a class="lolex-about-link" href="${LOLEX_ABOUT_URL}" target="_blank" rel="noopener noreferrer"><i class="fas fa-book-open"></i> ${getLang() === 'ja' ? '更新履歴・LOL.ex について(About)' : 'Changelog & About LOL.ex'} <span>↗</span></a>
            <div class="lolex-update-text">
                <div class="lolex-upd-head"><span class="lolex-version-badge">v${SCRIPT_VERSION}</span></div>
                <ul class="lolex-upd-list">${t('updateInfo').split('<br>').map(x => x.replace(/^・/, '').trim()).filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>
            </div>
        `;
        container.appendChild(updateFs);

        // ── 1. 言語 ──
        const langFs = document.createElement('fieldset');
        const currentLang = getLang();
        langFs.innerHTML = `
            <legend><i class="fas fa-language"></i> ${t('language')}</legend>
            <div class="lolex-setting-row">
                <label for="language-switcher" class="setting-name"><i class="fas fa-globe"></i>${t('language')}</label>
                <select id="language-switcher">
                    <option value="ja" ${currentLang === 'ja' ? 'selected' : ''}>日本語</option>
                    <option value="en" ${currentLang === 'en' ? 'selected' : ''}>English</option>
                </select>
            </div>
        `;
        container.appendChild(langFs);

        // ── 2. Air Move ──
        const autoSwitchEnabled = getStoredBool(STORAGE.AIR_MOVE_AUTO);
        const gameFs = document.createElement('fieldset');
        gameFs.innerHTML = `
            <legend><i class="fas fa-cogs"></i> ${t('airMoveAutoSwitch')}</legend>
            <div class="lolex-note"><span>[${t('off')}]</span> ${t('autoSwitchOff')}<br><span>[${t('on')}]</span> ${t('autoSwitchOn')}</div>
        `;
        const autoRow = makeToggleRow('airMoveAutoSwitchToggle', `<i class="fas fa-exchange-alt"></i>${t('enableAutoSwitch')}`, autoSwitchEnabled);
        gameFs.insertBefore(autoRow, gameFs.querySelector('.lolex-note'));
        container.appendChild(gameFs);

        // ── 3. コース別Air Move ──
        const courseFs = document.createElement('fieldset');
        const courseLegend = document.createElement('legend'); courseLegend.innerHTML = `<i class="fas fa-map-signs"></i> ${t('courseSettings')}`;
        courseFs.appendChild(courseLegend);
        COURSES.forEach(({ id, displayName }) => {
            const enabled = getStoredBool(`stopAirMove_${id}`, true);
            const row = makeToggleRow(`courseAirMoveToggle_${id}`, `<i class="fas fa-bolt"></i>${displayName}`, enabled);
            row.classList.add('lolex-course-row'); row.querySelector('input').dataset.courseId = id;
            courseFs.appendChild(row);
        });
        container.appendChild(courseFs);
        updateCourseLabels();

        // ── 4. 視覚カスタマイズ ──
        const visualFs = document.createElement('fieldset');
        visualFs.innerHTML = `
            <legend><i class="fas fa-paint-brush"></i> ${t('visualCustomization')}</legend>
            <div class="lolex-setting-row">
                <label for="primary-color-picker" class="setting-name"><i class="fas fa-circle" style="color:var(--primary-color);"></i>${t('primaryColor')}</label>
                <input type="color" id="primary-color-picker" value="${getPrimaryColor()}">
            </div>
            <div class="lolex-setting-row">
                <label for="secondary-color-picker" class="setting-name"><i class="fas fa-circle" style="color:var(--secondary-color);"></i>${t('secondaryColor')}</label>
                <input type="color" id="secondary-color-picker" value="${getSecondaryColor()}">
            </div>
            <div class="lolex-btn-group" style="border-top:1px solid var(--col-border);padding-top:8px;margin-top:4px;">

                <button id="color-reset-button" class="danger"><i class="fas fa-undo"></i> ${t('resetColors')}</button>
            </div>
        `;
        container.appendChild(visualFs);

        // ── 4b. 背景 ──
        const bgFs = document.createElement('fieldset');
        bgFs.innerHTML = `
            <legend><i class="fas fa-image"></i> ${petL('背景', 'Background')}</legend>
            <div class="lolex-setting-row" style="border-bottom:none;">
                <span class="setting-name"><i class="fas fa-image"></i>${t('backgroundColor')}</span>
            </div>
            <div class="lolex-btn-group">
                <button id="background-shuffle-button" class="accent"><i class="fas fa-sync-alt"></i> ${t('shuffleBackground')}</button>
                <button id="lolex-bg-edit-list-button">${t('editList')}</button>
                <button id="background-reset-to-default-button" class="muted">${t('resetToDefault')}</button>
            </div>
            <div class="lolex-note">${t('backgroundNote')}</div>
            <div class="lolex-setting-row">
                <label for="bgRandomEachToggle" class="setting-name"><i class="fas fa-random"></i>${t('bgRandomEach')}</label>
                <label class="switch"><input type="checkbox" id="bgRandomEachToggle" ${bgRandomEach() ? 'checked' : ''}><span class="slider-toggle"></span></label>
            </div>
            <div class="lolex-setting-row">
                <label for="bgForestToggle" class="setting-name"><i class="fas fa-tree"></i>${t('bgForest')}</label>
                <label class="switch"><input type="checkbox" id="bgForestToggle" ${lolexForestOn() ? 'checked' : ''}><span class="slider-toggle"></span></label>
            </div>
        `;
        container.appendChild(bgFs);

        // ── 4c. ペット ──
        const petFs = document.createElement('fieldset');
        petFs.innerHTML = `
            <legend><i class="fas fa-paw"></i> ${petL('ペット', 'Pet')}</legend>
            <div class="lolex-setting-row">
                <label for="petToggle" class="setting-name"><i class="fas fa-paw"></i>${petL('ペットを育てる(一緒にプレイすると進化)', 'Raise a pet (evolves as you play)')}</label>
                <label class="switch"><input type="checkbox" id="petToggle" ${petOn() ? 'checked' : ''}><span class="slider-toggle"></span></label>
            </div>
            <div class="lolex-setting-row">
                <label for="petInGameToggle" class="setting-name"><i class="fas fa-gamepad"></i>${petL('ゲーム中もペットを表示', 'Show the pet during play')}</label>
                <label class="switch"><input type="checkbox" id="petInGameToggle" ${petInGame() ? 'checked' : ''}><span class="slider-toggle"></span></label>
            </div>
            <div class="lolex-setting-row">
                <label for="petWorldToggle" class="setting-name"><i class="fas fa-cube"></i>${petL('ゲームの世界の中に出す(後ろをついてくる)', 'Place the pet in the game world (follows you)')}</label>
                <label class="switch"><input type="checkbox" id="petWorldToggle" ${petWorld() ? 'checked' : ''}><span class="slider-toggle"></span></label>
            </div>
            <div class="lolex-btn-group" style="border-top:1px solid var(--col-border);padding-top:8px;margin-top:4px;">

                <button id="pet-reset-button" class="muted">${petL('ペットをたまごに戻す', 'Reset pet to an egg')}</button>
            </div>
            <div class="lolex-note">${petL('一緒にプレイした時間で進化します(最終進化は1000時間)。タップすると反応します。', 'Evolves as you play together (final form at 1000 hours). Tap it to interact.')}</div>
        `;
        container.appendChild(petFs);

        // ── 5. キー/マウス入力表示 ──
        const kdFs = document.createElement('fieldset');
        const kdLegend = document.createElement('legend'); kdLegend.innerHTML = `<i class="fas fa-keyboard"></i> ${t('keyDisplaySettings')}`;
        kdFs.appendChild(kdLegend);

        const kdEnableRow = makeToggleRow('keyDisplayEnableToggle', `<i class="fas fa-eye"></i>${t('keyDisplayEnable')}`, getStoredBool(STORAGE.KEYDISPLAY_ENABLED, false));
        kdFs.appendChild(kdEnableRow);

        const kdPosRow = document.createElement('div'); kdPosRow.className = 'lolex-setting-row';
        const kdPosLabel = document.createElement('label'); kdPosLabel.className = 'setting-name'; kdPosLabel.innerHTML = `<i class="fas fa-arrows-alt"></i>${t('keyDisplayPosition')}`;
        const kdPosSelect = document.createElement('select'); kdPosSelect.id = 'keyDisplayPosSelect';
        [['bottom-left', t('posBottomLeft')], ['bottom-right', t('posBottomRight')], ['top-left', t('posTopLeft')], ['top-right', t('posTopRight')]].forEach(([val, label]) => {
            const opt = document.createElement('option'); opt.value = val; opt.textContent = label;
            if (getKeyDisplayPos() === val) opt.selected = true;
            kdPosSelect.appendChild(opt);
        });
        kdPosRow.appendChild(kdPosLabel); kdPosRow.appendChild(kdPosSelect); kdFs.appendChild(kdPosRow);

        const kdKeysLabelRow = document.createElement('div'); kdKeysLabelRow.className = 'lolex-setting-row'; kdKeysLabelRow.style.borderBottom = 'none';
        kdKeysLabelRow.innerHTML = `<span class="setting-name"><i class="fas fa-list"></i>${t('keyDisplayKeysLabel')}</span>`;
        kdFs.appendChild(kdKeysLabelRow);

        const kdChips = document.createElement('div'); kdChips.id = 'lolex-kd-chips'; kdChips.className = 'lolex-kd-chips';
        kdFs.appendChild(kdChips);

        const kdBtnGroup = document.createElement('div'); kdBtnGroup.className = 'lolex-btn-group';
        const kdAddBtn = document.createElement('button'); kdAddBtn.id = 'keyDisplayAddBtn'; kdAddBtn.className = 'accent'; kdAddBtn.textContent = t('keyDisplayAddKey');
        const kdResetBtn = document.createElement('button'); kdResetBtn.id = 'keyDisplayResetBtn'; kdResetBtn.className = 'muted'; kdResetBtn.textContent = t('keyDisplayResetDefault');
        kdBtnGroup.appendChild(kdAddBtn); kdBtnGroup.appendChild(kdResetBtn);
        kdFs.appendChild(kdBtnGroup);

        const kdNote = document.createElement('div'); kdNote.className = 'lolex-note';
        kdNote.innerHTML = `${t('keyDisplayEnableNote')}<br>${t('keyDisplayMouseHint')}`;
        kdFs.appendChild(kdNote);

        container.appendChild(kdFs);

        // ── 6. YouTube ──
        const ytFs = document.createElement('fieldset');
        const ytLegend = document.createElement('legend'); ytLegend.innerHTML = `<i class="fab fa-youtube"></i> ${t('ytSettings')}`;
        ytFs.appendChild(ytLegend);
        const ytOn = getStoredBool(STORAGE.YT_ENABLED, !window.__LOLEX_EXT);
        const ytMasterRow = makeToggleRow('ytEnableToggle', `<i class="fas fa-power-off"></i>${t('ytEnable')}`, ytOn);
        ytMasterRow.classList.add('lolex-yt-master'); ytFs.appendChild(ytMasterRow);
        if (!ytOn) ytFs.classList.add('lolex-yt-off');

        const hotkeyRow = document.createElement('div'); hotkeyRow.className = 'lolex-setting-row lolex-hk-row';
        const hotkeyLabel_el = document.createElement('label'); hotkeyLabel_el.className = 'setting-name'; hotkeyLabel_el.innerHTML = `<i class="fas fa-keyboard"></i>${t('ytHotkeyLabel')}`;
        const hotkeyBtn = document.createElement('button'); hotkeyBtn.id = 'yt-hotkey-btn'; hotkeyBtn.textContent = hotkeyLabel(); hotkeyBtn.style.cssText = 'min-width:90px;font-size:0.80em;';
        let _waitingHotkey = false;
        on(hotkeyBtn, { click: () => {
            if (_waitingHotkey) return; _waitingHotkey = true;
            hotkeyBtn.textContent = t('ytHotkeyHint'); hotkeyBtn.style.background = 'var(--secondary-color)'; hotkeyBtn.style.color = '#000';
            const onKey = (e) => {
                if (e.key === 'Escape') { hotkeyBtn.textContent = hotkeyLabel(); hotkeyBtn.style.background = ''; hotkeyBtn.style.color = ''; _waitingHotkey = false; document.removeEventListener('keydown', onKey, { capture: true }); return; }
                if (['Control','Alt','Shift','Meta'].includes(e.key)) return;
                e.preventDefault(); e.stopImmediatePropagation();
                localStorage.setItem(STORAGE.YT_HOTKEY, JSON.stringify({ key: e.key, ctrlKey: e.ctrlKey, altKey: e.altKey, shiftKey: e.shiftKey }));
                applyHotkey(); hotkeyBtn.textContent = hotkeyLabel(); hotkeyBtn.style.background = ''; hotkeyBtn.style.color = ''; _waitingHotkey = false;
                document.removeEventListener('keydown', onKey, { capture: true });
            };
            document.addEventListener('keydown', onKey, { capture: true });
        }});
        hotkeyRow.appendChild(hotkeyLabel_el); hotkeyRow.appendChild(hotkeyBtn); ytFs.appendChild(hotkeyRow);

        const floatRow = document.createElement('div'); floatRow.className = 'lolex-setting-row';
        const floatLabel = document.createElement('label'); floatLabel.className = 'setting-name'; floatLabel.innerHTML = `<i class="fas fa-circle"></i>${t('ytFloatBtn')}`;
        const floatModes = ['show','faint','hide'], floatLabels = [t('ytFloatBtnShow'),t('ytFloatBtnFaint'),t('ytFloatBtnHide')];
        const curMode = localStorage.getItem(STORAGE.FLOAT_BTN) || 'show';
        const floatGroup = document.createElement('div'); floatGroup.style.cssText = 'display:flex;gap:4px;';
        floatModes.forEach((mode, i) => {
            const btn = document.createElement('button'); btn.textContent = floatLabels[i]; btn.style.cssText = 'font-size:0.78em;padding:2px 8px;';
            if (mode === curMode) btn.style.fontWeight = '700';
            on(btn, { click: () => { localStorage.setItem(STORAGE.FLOAT_BTN, mode); applyFloatBtnMode(mode); floatGroup.querySelectorAll('button').forEach((b, j) => { b.style.fontWeight = j === i ? '700' : '400'; }); }});
            floatGroup.appendChild(btn);
        });
        floatRow.appendChild(floatLabel); floatRow.appendChild(floatGroup); ytFs.appendChild(floatRow);

        ytFs.appendChild(makeToggleRow('ytLoopToggle',    `<i class="fas fa-sync-alt"></i>${t('loop')}`,    getStoredBool(STORAGE.LOOP)));
        ytFs.appendChild(makeToggleRow('ytShuffleToggle', `<i class="fas fa-random"></i>${t('shuffle')}`,   getStoredBool(STORAGE.SHUFFLE)));
        const ytNote = document.createElement('div'); ytNote.className = 'lolex-note'; ytNote.textContent = t('ytNote'); ytFs.appendChild(ytNote);
        container.appendChild(ytFs);

        // ── 7. ベストタイム計算 ──
        const btFs = document.createElement('fieldset');
        const btLegend = document.createElement('legend'); btLegend.innerHTML = `<i class="fas fa-stopwatch"></i> ${t('bestTimes')}`;
        btFs.appendChild(btLegend);

        const totalDisplay = document.createElement('div');
        totalDisplay.id = 'lb-total-display'; totalDisplay.className = 'lb-total-display';
        btFs.appendChild(totalDisplay);

        const btBtnGroup = document.createElement('div'); btBtnGroup.className = 'lolex-btn-group';
        const calcBtn = document.createElement('button'); calcBtn.id = 'lb-calc-btn'; calcBtn.className = 'accent'; calcBtn.textContent = t('bestTimesCalc');
        const saveBtn = document.createElement('button'); saveBtn.id = 'lb-save-btn'; saveBtn.textContent = t('bestTimesSave');
        btBtnGroup.appendChild(calcBtn); btBtnGroup.appendChild(saveBtn);
        btFs.appendChild(btBtnGroup);

        const btNote = document.createElement('div'); btNote.className = 'lolex-note'; btNote.textContent = t('bestTimesNote');
        btFs.appendChild(btNote);
        container.appendChild(btFs);

        // ── チャット自動翻訳 ──
        const chatFs = document.createElement('fieldset');
        const chatLegend = document.createElement('legend'); chatLegend.innerHTML = `<i class="fas fa-language"></i> ${t('chatTrTitle')}`; chatFs.appendChild(chatLegend);
        chatFs.appendChild(makeToggleRow('chatTrToggle', `<i class="fas fa-comments"></i>${t('chatTrEnable')}`, getStoredBool(STORAGE.CHAT_TR, !window.__LOLEX_EXT)));
        const chatNote = document.createElement('div'); chatNote.className = 'lolex-note'; chatNote.textContent = t('chatTrNote'); chatFs.appendChild(chatNote);
        container.appendChild(chatFs);

        // ── 設定のバックアップ(書き出し / 読み込み) ──
        const backupFs = document.createElement('fieldset');
        backupFs.innerHTML = `
            <legend><i class="fas fa-save"></i> ${petL('設定のバックアップ', 'Settings backup')}</legend>
            <div class="lolex-btn-group">
                <button id="lolex-export-btn" class="accent" type="button"><i class="fas fa-download"></i> ${petL('設定を書き出す', 'Export settings')}</button>
                <button id="lolex-import-btn" type="button"><i class="fas fa-upload"></i> ${petL('設定を読み込む', 'Import settings')}</button>
                <input type="file" id="lolex-import-file" accept="application/json,.json" style="display:none">
            </div>
            <div class="lolex-note">${petL('色・キー表示・各種ON/OFFなどの設定をファイルに保存して、別の端末やブラウザに引き継げます。ペットの育成状況も含まれます。背景の写真は含まれません。', 'Save your settings (colors, key display, toggles, etc.) to a file and move them to another device or browser. Your pet progress is included; background photos are not.')}</div>
        `;
        container.appendChild(backupFs);
        setTimeout(() => {
            const isMine = (k) => /^(lolex|stopAirMove_|lolbeans-lang)/.test(k);
            document.getElementById('lolex-export-btn')?.addEventListener('click', () => {
                const data = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (isMine(k)) data[k] = localStorage.getItem(k); } } catch (_) {}
                const blob = new Blob([JSON.stringify({ app: 'LOL.ex', version: SCRIPT_VERSION, data }, null, 2)], { type: 'application/json' });
                const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lolex-settings.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            });
            const fileIn = document.getElementById('lolex-import-file');
            document.getElementById('lolex-import-btn')?.addEventListener('click', () => fileIn?.click());
            fileIn?.addEventListener('change', async () => {
                const f = fileIn.files && fileIn.files[0]; if (!f) return;
                try {
                    const j = JSON.parse(await f.text());
                    if (!j || j.app !== 'LOL.ex' || typeof j.data !== 'object') throw new Error('format');
                    let n = 0; Object.entries(j.data).forEach(([k, v]) => { if (isMine(k) && typeof v === 'string') { localStorage.setItem(k, v); n++; } });
                    alert(petL(`${n}件の設定を読み込みました。ページを再読み込みします。`, `Imported ${n} settings. The page will reload.`));
                    location.reload();
                } catch (_) { alert(petL('読み込めませんでした。LOL.exの設定ファイルを選んでください。', 'Could not import. Please choose a LOL.ex settings file.')); }
                fileIn.value = '';
            });
        }, 0);

        const modsList = modsBuildSettings(container);
        const fsList = [[updateFs,'update'],[langFs,'lang'],[gameFs,'airmove'],[courseFs,'course'],[visualFs,'visual'],[bgFs,'bg'],[petFs,'pet'],[kdFs,'keydisplay'],[ytFs,'yt'],[btFs,'besttimes'],[chatFs,'chattr'],[backupFs,'backup'],...modsList,...lolexBuildHelp(container)];
        fsList.forEach(([fs, key]) => wrapFieldset(fs, key));
        lolexApplySettingsCategories(container, fsList);

        lolexMountSettingsModal(panel, container);
        renderKeyDisplayChips();
        bindSettingsEvents();
    }

    // ---------- LOL.ex 設定を専用の大きな画面(左メニュー+検索)で開く ----------
    const LOLEX_ICON_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAXHUlEQVR42uWba3AV17Xnf2t3n6de6IFAvCS/eAuwAb9igk0ocGzdFPErTiW+mWTy9A04iZlUasqVL8mHqWQqLqDi+CauCZkJcTm5cWxs7OAKxjaOU4YBbF7iIcBEgCQQQjo65+g8uveaDzrdPghh48zU5IbbVV3oHPr07vXf/7X2f621G/5+hxnxWfgPdDgASSJzXXH/DRh3CVCuyMMA1BKfYsQ5LKCumK1jobLEArnijZ9QVVXvGLMLEQVygqgj8tvFi3FL11yRIAggTTQlXWNeQVARKTqOo0ARUMeRfy2Z7lxpIAhgFCTquk8DodGAyjATPAGNiPywPE5cKcY7AkSdyE+NiIpIUUQ0FovpPffco4AaY0IQosY8eiWB4ADExPmhiKgIAe318ccfV1XVb33rWwqo67oW8IyIRoz5z6Xfu//wxkeNu9owTHPXdRXQxx57TFVVs9msqqp+/vOffx8EwTcihagTbftHBsEFiJvIQ44xKoJXmmH9+te/rqqqmUxGM5mM5nI5zWazumzZshIIjgWsEemPu/Fb/hHdwQVIOrHljpgc4AfG33///VosFkPjs9msptNpLRQKeu7cOZ0/f74OrwiOD2jEOCejRKf+ewdBSuu3A0QAkpHIfFdMb4nWPqCLFy/WwcFBzWQymkqlNJ1Oh+fAwIAWCgU9ceKEXnvttQEIHoI6xhxKkmwqjRUpjfN30wvlxrqjydeqaHSqY0xn+UzOmTNHe7p7NJPJaF9fnw4MDIRnf3+/DgwM6Llz59TzPN27d682NTUFq4Mnghoxb9bU1NReQly5ZdpBPnKQ+jDxUrouuFbLTgtoU1NTUvP5GcASx5h/Lqj9b761U4wx1lprWlpaePGFFxnbOJZMJoPjOFhr8TwPVUVEsNZijCGTyTBlyhRuvvlmnn32WfL5vAHxUZqLRX+piGk0RuoqIxG/4N+WghN+8Bwj7HIudzY/CBh/5MUzZs6MdnZ0Nuf9bKvCHLUy12JnozpFRaPBLR3HsZ7nmcbGRjZt2sTs2bNJpVK4rovneUQiEaqqqsjlcmSzWRzHQWT4t8VikYaGBjZu3MiDDz6I53mIDIOJKoiCSlZEOowxe4zwrqizLxmRA+dzuVMjn/vDbPpAhsTj8YmmaGd5YudY37/eIrNBr1JIDt9AQCg9vFrft7ZES1NZWcnvf/97Fi9eTF9fH8YMe8uYMWPo7+/nmWeeYeHChdx0002kUimKxWI4cLFYpLGxkV/+8pd89atfDb62gHUcxyAYtcOTrqolQySl6BGD2SciO1zj7nHjbns6ne69bDbMZGY0ZiJfccX9H0bMdiNmwBGjUpKsxhh1HCfw7SLgBQ8WKLpJkybp0qVL9be//a0ODQ1pZ2ennjp1Svv7+3VwcFCffvppveGGGxTQhoYGfeyxx/TQoUPa09Ojp0+f1q6uLu3p6dFTp05pNpvVtWvX6qJFi3TcuHGBbA7czy+NX3QcxzqOo8YYFTFqxFHHOGrEdIuYLY4466IO936QCwigzTTHT8npA756V2ngViIq4KuqlMUFERHGjh3LtGnTmD59OnPnzmXGjBk0NzdTX1+PqpJKpUgmk1RUVLBz505+9KMf8dJLL+G6LjU1NQwODpLL5bjnnntYt24diUQCay25XA4RQVWprq6mWCxy5swZTpw4wb59+9izZw8HDx7k8JHD9J/vZ0R8siIiijqhCQiOsNlTvbPEUDuaCziAHxH5gaf6PQUFcUEloO7U665j6rRptLa2Mnv2bFpaWhg7diyJRAJVpVAoUCgUyOVyGGOoq6vj5MmTPPHEE/zqV79icHCQ+vp6PM9jYGCAiRMn8s1vfpPPfe5zVFRU8PbbbxOPx7n++uvJ5XLk8/nhUG8MkUiEaDRKNBoFIJ1Oc+bMGY4dO8bevXvZt28fhw4d4ujRo6TT6XJQPIMYB/efixR/U1o1vEsC4Lrurb7vb0NE1FqZN28uP/jBD5kwYQLjm5qoSCZDPy0UChSLRay1oT8GYA0NDfH000+zbt06/vrXv1JTU4PruvT19ZFIJHjwwQf59re/zfTp09mzZw9/+MMf2L59O67rsmjRItra2mhqamJoaAhrLaoanqVAG4ISiUSw1jI4OEh3dzcdHR08+uijdHV1qQgiKufiJFqzZLsCtl86CM6cGXXaD/5vi7aqqp08ebJ5/fXXicfj5HK50FgRCU9Vxfd9kskk0WiULVu28JOf/ITt27eHLpBKpSgUCixZsoTVq1dzxx13cPLkSZ577jneeOMNstksFRUVqCrpdJq6ujruvvtuPvaxjxGJRELDg9UiADwAJ3iWmpoaOjo6uOOOOxjKDXmCOCi/V/T+cvpfKslwOHCgYBznZbXaiojt7Ow0mzdv5tOf/jTFYhHHccLBgwdwXZfa2lr279/PmjVr2LhxIwANDQ3kcjnOnj3LjBkzWLVqFQ888ACe5/HMM8/wxz/+kTNnzpBMJqmsrMT3/ZBB2WyWJ598kiNHjvClL30J13VD5pWDUA5KsVhEVXn22WcZGhrCcYyxVsQ1ZlPRFuVyABhGQWSjB6uNGMdXy5YtW1ixYgXW2otmIBaLkUqlWLduHevXr+f8+fPU1taiqvT29tLQ0MDDDz/MV77yFcaOHctbb73Fxo0bOXLkCLFYjKqqKnzfx/d9jDGoKgMDA9TU1PCFL3yBj3/847iuy8mTJ4lEIjQ2Nl6wZI4EIp1Os3Xr1mH/V4ygfW7MfaU4VNTL1gEzIdoush1hrlq1jY2N5uWXX6a6urokTIbVWyKR4ODBg6xcuZKOjg4qKyuJxWL09/fjui4rVqxg5cqVzJkzh/b2dp5//nl27dqFqhKPx0MWBfQdGhrCGMPChQtpa2ujubmZnp4e9u/fT2dnJwCtra1MnTr1IiaoKolEgvb2dj71qU9R9Io+YAzmOav2npGz/0EMcA5AwYGXLcw1RvTMmTO8/fbbtLW1kcvlcBwHz/NwXZeOjg46OjpoaGigUCgwMDDAjTfeyCOPPMLSpUvp7e3lF7/4Bdu2bSOdTpNMJkMAgwgfBNOpU6fS1tbGnDlzSKfTvPXWWxw/fpxCoUAsFiOfz9Pb28u11157ERt93ycSibB161aKxSLGMWKtFZTnynKYywJgOO2KxV4o5gv/RY0YEcuf/vQn7rrrrvDBAz3vui6O4+D7Pvl8ntWrV/O1r30NEeGll15i8+bNdHd3k0gkqKioCIOWMQbf90mn04wbN45ly5Zx6623Yoxh//79HD58mHQ6HUb6gCnBWL7vX8SAdDrNq6++CqCCGIP0xrGvZIejvj9q3j7K4QMyK5fb8Y7IXrU6T1Xtn//8Z9PV1RX6rLUWa20YuAKjFi1aRDab5Wc/+xkHDx4MdX9wfeDn2WyWRCLBsmXLWLp0KbW1tZw6dYqDBw/S29uL4zih4cG9ATzPC+8VABC41KFDh3j33XcBfOv7jiPyaha6R5v9D2OA2QlFB15QdJ6I2J6eHrNjxw4++clPkkqlLliCyo9sNksqleLo0aMkEglEJJwtYwz5fB5VZd68eSxfvpyrrrqKvr4+3nrrLU6fPo2qhmKnfOkLInywWpQDEND/jTfeGKb/cCoqIvICwwr2IwMwPLDjbBLf/6/GGMf3fV599VWWL18ezrrv+xcBEHyOxWJ4nhf6eSCcmpubWbZsGXPnziWfz/Puu+9y4sQJcrkckUgk1BWB4YGrjRkzhmuuuYaGhoZwFSgfO5PN8tprrwXqzwicidrEK0UyeokM8QMB8AGZ63m73jFmr7V2HmD/8pe/mO7ubiorKykUChe4QDkAATABbTOZDLW1tdx1113ceuutxGIxjh07xvHjxxkcHLyI7gEIhUKBRCLBddddx8SJE0MgR44Xj8c5cvgwe/bsAfAVdR1xtmQ0c+ZSs385DHB2QtFR3aT6vhvs2rWLpUuXkslkRmVA8J2IkM1micVi3Hbbbdx+++2MHTuWnp4ejh07xrlz5xCRUOUFvwn83BhDc3MzU6ZMIR6PhwWUIAAHh+d5VFVV8eabb1IoFDDGGFXFim5Ekf8bALTkBhvF875rjHEDN7jjjjvC2S9/mGBGPM8jl8sxffp0PvGJT3D11VeTSqXYvXs33d3d+L4fKrtyugfg1dfX09zcTE1NDb7vh6tNAHA560SEwcHBC+gPnInH469ls9lL0v9yALAAVVVVhwb6+89aaycAeujQIUmn06F/jsYAYwz33Xcf8+bNw1rLoUOHOHXqFLlcDtd1cV13VD+vrKxkypQp1NfXIyKh4YErlQe94G/XdTl79iwdHR0lPFVQDmez2e7yibycTQqj/n82lbpelXGl9pXMmjWLRCIRRuVyBgTROplM0traSldXFzt27ODo0aMUi0Uikcj7VZwyujuOQ0tLC7Nnz6aurg5rbRgXRjO+PA/J5/PU19czY8aM4cuMIMKseDze/GF2XtaGBM/yKcCx1voAixYtCtficn8vd4FCocDevXtpb28PxczI6B7co7GxkdmzZzNhwoRQ6CQSiTDpClYRz/NIp9MXjB0wJxKJcNtttw3Le8UCtX6h8IkyBfiRARDAnzSJhIrehYCqmgkTJjBjxgyy2WwYjEa6QDArgZgZSfcgRlRXVzN9+nSam5uJRCIYY6ioqAhXg8BwVWVwcDAIcHR3d4dCKBg/m82yYMEC4vE41lqrgK96V1n57CMDYADOdjm3Ckwr0d8sXLiQMWPGhHWBkQEpKFQEYqa89B3QPRqN0tLSwjXXXEMymcQYQzKZJJFIXKAoRYRMJkMqlSISidDd3c33v/99nnrqKWKxGMViMWTg0NAQEydOpLW1dTiZNYLC7QkSE0oAyN/kAp61d1u1BPS/5ZZbwgpQuQYIDLTW0tPTQ3V1NdOmTQvT4iBzGz9+PNdddx21tbXhjFdVVeG6bqjsRIR8Pk9fXx+qSi6XY/369Tz88MNs3bo1ZEU5C4JgefPNNwfstajWe+SXlfU2LnsVEMBvgmQPcndpVsz48eOZPn06mUwmDEbW2hAQYwyu6/LjH/+Yffv2cf/99zNr1iy6uro4f/78BbXDRCIRyuTAcMdxKBQKDA4OYozBGMOWLVvYsGEDHR0d1NTUXDDz5RokcIP58+cHWaMKoir8E8r6j6oDDOD3Oc5NYnWqGKO+75v58+czZswYBgYGLujuVFZW4jgOg4ODVFRU4Hkev/nNb9i2bRuf+cxnWLZsGQ0NDaRSKUSEhoaGcM0PXMb3fc6fP0+xWCQajXLgwAE2bNgQ1gjr6+vJ5/Pk8/lQG5TXBwGGhoZoampi5syZ7N69eziHVW5PJBIThoaGTpfXAj+sNWZKF65UkVtU1QfMQw89xIQJE8JKLUChUGDcuHHMnz8/LFsHdbmBgQHefPNN9uzZQ11dHZMnTw4DZDQaDYVNOp3m/PnzGGM4e/Ys69ev58knn6Szs5Oamhocx6G/v5+Ghga++MUvsmLFigtygeD0fZ+Kigr6+/vZuXOniIhVNEnR32PRPSV77eUAoM3NxAcG5L8rjFVVGhsb5aGHHrpgwAB93/cZN24cixcvZsKECZw4cYLu7m7i8TiVlZWcPHmS1157ja6uLiZNmkRVVRWpVArf9xkYGMDzPPL5PC+++CJr1qxh586dJJNJ4vF4mCe0tbXxyCOPcMMNN1AoFC56jnKJXFlZySuvvILneVZkuJGm8Mxoosi5RA9Nc2lnkVV9VIYDjgm0fDabDZey8oELhQKe5zFt2jQWLVpELBajo6ODVCpFZWUlkUiEAwcOsG3bNorFIs3NzWGfcMeOHaxZs4bNmzejqlRVVTE0NEQ+n+fGG29k1apVLF++PGyejhy//DmCrHHv3r309PSIMUaAsYlk8tfFYnFw5GrgXIr+BvMvFv0YJfo/8MADTJw4kUKhMOoDlPuh67osWLCA+fPnk81mOXbsGMVikerqagqFAtu3b2f37t1EIhGef/55fv3rX4dFUN/3GRwcpKWlhS9/+ct89rOfZcyYMaTT6TBYjmZ8cHqeRyKRoK+vj3feeafkBlT4vr9DVQ+MdINLFEVnRh1zcIfCHGutnThxolm7di2O45DP5y9Qf8E5Mhmy1hKLxYhGo+zatYvf/e53tLe3k0gkiMfjZLNZ8vk8juNQWVkZip3a2lra2tpYvnw5FRUVYYcnkMOj1R3KK0aBpjhz5gwrV64km816IuIY1f/pw38amRk6o9E/zvkbfbXfK82rqaurC2cvFouF/lmenZWXqQJwgoxw8uTJLFq0iPr6et577z16e3tJJBJhEyUwcsmSJXzjG9/gxhtvpFAoMDQ0dEHJq1z+Bga7rks8HicWi4U1wRMnTnDw4EHa29vJ5XIy3CeksYqqXxUoZMsnftTWmIj8UFW/V+qfRYJmqOu4NIxtYPLkyUyZMoWrrrqKiRMnUl9fTzKZDJczz/NCQILCZyB6ent7efHFF9m6dSvZbBZjDLNnz+bee+9l5syZ5PP5UPKW0z0wNpDMQV7Q29vLyZMnOXbsGJ2dnXR2dnK+7zxWbXmz1BMR1xV5qGjtB/YGASKOcd6x1s4c7iuUVJ6I1eG0rzy5kEgkwvjx45k0aRJTpkyhpaWFpqYm6urqiEajYZM0mMFIJDJcvTlyhE2bNtHa2srixYvD+BHUDcupnUgkyGaznDt3jtOnT3P8+HFOnjxJZ2cnZ8+eDfRE+c4VLdUETWChIDjwrKd67wd1hwEkhrO8aGS+qE632FnAVNCK8Fbv09Kq6kWgJBIJxo0bx5133smSJUvCnSHlVI7H42HOMDQ0hKqGn8uTqoqKCp577jm2bdtGb29voEG0rF6hxohBxKBBXCj1tZGMiBwG3ScqeyKYN4bwtn94c3SEWoxBiwdzELleYZ4qM42RKVbVHd6ycgEowT4CY4xh1apV3HTTTeF6Xr4nqDyQjmx6+r5PdXU1L7zwAhs2bAi/Ll3vXBD8hr8rqOoJAwcU3kH1XYfovlsoHH+9RPePukdIynZ+jDwqkpHI1Jzvz1RrrweZgzALaJJhioBg1aqJxWJ85zvfYcaMGaTT6TA1HrlyXJCAlVLl119/nZ///OfDLoRaVExp4jxUTwL7gb0uZnc04hzIFIvHgOwllnYzmj2XwwApu4mU6msXlZiqq6vrstnsTMfamRa+XFS7UER8tepUV1ezevVqJk+eHPb+LlmK9n2qqqrYvXs369atC/zbR3EcIy9Y+DdjzIFazzt4FtKX2pw9MiZ8VAZwmdvnZDRQqqEuI+YVi84frkuo09DQwHe/+11qa2vJ5/OjghBo+aNHj/L4448HqtMDXEGev1ftvb+7sMD5kYz9W/YJfljFuLzaEgTCSB7SUaKvqPgrrGqdMcZmMhlpb29nwfwFRCKRsGES1BM9zyMej9PV1cWatWsYHBxEjJTq++Ztq/aeA5AfkcFq2R5B5W/dzf3/8AhK0I6Pfz4Ribxmrd5n0QrjGDswMCDvvfceCxYsuKBd5vs+0WiU/v5+1q5dy7necxhjfLXqOCKHo/F4m+d5Z4M0/W819v8HAOVAuEVru4zj7DLKvdZq1BhDb2+vdHd3c8MNN4T1hKAQ8sQTT3Dq1ClKO0wdI3K6IhJZnsnnj39Qc+PfIwDBGu2q6tGYMUct3GdVrTFGurq6JJVK0draGrrAU089xZEjRwLjjRHpM47zT7licdQ8/h9u67wx5l9M6d0gY4wFdNmyZfrTn/403CJf+t4aMdmY49x5xb024xrz/fAFqeF3h/Tqq68OXpwK3hTxIybymSvhdZlRQYiI/FhKCcpFb42JqGvcVVfaW2Mj12xckf9VMrpY/q8jzg+vxJm/6GWLa68lZsRsEhFFyBsRdUSeHCHDuaJfn62hZowReU1E1BV3g74vpOQ/zAvUMWiJSORnQNXf6xX6/wNr1X2smWdWCQAAAABJRU5ErkJggg==';
    function lolexMountSettingsModal(panel, container) {
        if (!document.getElementById('lolex-modal-style')) {
            const st = document.createElement('style'); st.id = 'lolex-modal-style';
            st.textContent = [
                '#lolex-modal{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.62);backdrop-filter:blur(3px);}',
                '#lolex-modal.open{display:flex;}',
                '#lolex-modal-win{width:min(1240px,95vw);height:min(880px,92vh);display:flex;flex-direction:column;background:var(--col-bg);color:var(--col-text);border:1px solid var(--col-border);border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden;font-family:inherit;}',
                '#lolex-modal-head{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--col-border);background:var(--col-surface);}',
                '#lolex-modal-title{font-weight:800;font-size:1.05em;color:var(--col-text);white-space:nowrap;}',
                '#lolex-modal-search{flex:1;max-width:360px;margin-left:auto;height:34px;padding:0 12px;border-radius:8px;border:1px solid var(--col-border);background:var(--input-bg,#1c1c26);color:var(--col-text);font-size:14px;outline:none;}',
                '#lolex-modal-search:focus{border-color:var(--secondary-color);}',
                '#lolex-modal-close{width:34px;height:34px;border-radius:8px;border:1px solid var(--col-border);background:transparent;color:var(--col-text);font-size:18px;cursor:pointer;}',
                '#lolex-modal-close:hover{border-color:var(--primary-color);color:var(--primary-color);}',
                '#lolex-modal-body{flex:1;min-height:0;display:flex;}',
                '#lolex-modal-side{width:190px;flex:0 0 190px;overflow-y:auto;padding:10px 8px;border-right:1px solid var(--col-border);background:var(--col-surface);}',
                '#lolex-modal-content{flex:1;min-width:0;overflow-y:auto;padding:16px;}',
                '#lolex-modal .lolex-cat-bar{display:flex;flex-direction:column;flex-wrap:nowrap;gap:2px;position:static;margin:0;border:none;background:transparent;}',
                '#lolex-modal .lolex-cat-bar button{width:100%;text-align:left;padding:10px 12px;border:none;border-left:3px solid transparent;border-radius:8px;white-space:nowrap;}',
                '#lolex-modal .lolex-cat-bar button:hover{background:rgba(255,255,255,.05);}',
                '#lolex-modal .lolex-cat-bar button.active{border-left-color:var(--primary-color);background:rgba(255,255,255,.07);}',
                '#lolex-modal #lolex-settings{grid-template-columns:repeat(auto-fill,minmax(340px,1fr));}',
                '#lolex-modal #lolex-settings[data-cat="info"]{grid-template-columns:repeat(2,minmax(0,1fr));}',

                /* ===== フラット表示: カード枠・折りたたみをやめ、見出し+行のリストにする ===== */
                '#lolex-modal #lolex-settings,#lolex-modal #lolex-settings[data-cat]{display:block !important;max-width:780px;margin:0 auto;}',
                '#lolex-modal #lolex-settings > fieldset{border:none !important;background:transparent !important;box-shadow:none !important;border-radius:0 !important;margin:0 0 30px !important;padding:0 !important;}',
                '#lolex-modal #lolex-settings > fieldset:hover{border-color:transparent;}',
                '#lolex-modal #lolex-settings legend{float:none !important;display:flex !important;align-items:center;gap:8px;width:100% !important;padding:0 2px 10px !important;margin:0 0 4px !important;background:transparent !important;border:none !important;border-bottom:2px solid var(--primary-color) !important;font-size:1.05em !important;font-weight:800 !important;color:var(--col-text) !important;cursor:default !important;pointer-events:none;}',
                '#lolex-modal #lolex-settings .lolex-setting-row{padding:14px 4px !important;min-height:52px;border-bottom:1px solid var(--col-border) !important;}',
                '#lolex-modal #lolex-settings .lolex-setting-row:hover{background:transparent;box-shadow:none;}',
                '#lolex-modal #lolex-settings .lolex-setting-row .setting-name{font-size:1em;font-weight:600;}',
                '#lolex-modal #lolex-settings .lolex-btn-group{padding:12px 0 !important;}',
                '#lolex-modal #lolex-settings .lolex-note{padding:8px 2px 4px !important;font-size:.85em;}',
                '#lolex-modal #lolex-modal-cat{font-size:1.5em;font-weight:900;margin:0 auto 18px;max-width:780px;color:var(--col-text);}',
                '#lolex-modal .lolex-cat-bar button.active{color:var(--col-text);}',
                '#lolex-modal .lolex-cat-bar button.active i{color:var(--col-text);}',
                /* ===== 角丸なし ===== */
                '#lolex-modal,#lolex-modal *,#lolex-modal *::before,#lolex-modal *::after,#lolex-open-btn{border-radius:0 !important;}',
                '#lolex-open-card{padding:18px;text-align:center;}',
                '#lolex-open-btn{padding:12px 22px;font-size:15px;font-weight:800;border-radius:10px;border:2px solid var(--primary-color);background:var(--primary-color);color:#0d0d14;cursor:pointer;}',
                '#lolex-open-btn:hover{filter:brightness(1.1);}',
                '#lolex-open-card p{margin:10px 0 0;color:var(--col-sub);font-size:.85em;}',
                '@media (max-width:700px){#lolex-modal-win{width:100vw;height:100vh;border-radius:0;}#lolex-modal-body{flex-direction:column;}#lolex-modal-side{width:auto;flex:0 0 auto;border-right:none;border-bottom:1px solid var(--col-border);padding:6px;overflow-x:auto;overflow-y:hidden;}#lolex-modal .lolex-cat-bar{flex-direction:row;}#lolex-modal .lolex-cat-bar button{width:auto;flex:0 0 auto;border-left:none;border-bottom:3px solid transparent;border-radius:6px;}#lolex-modal .lolex-cat-bar button.active{border-bottom-color:var(--primary-color);}#lolex-modal-search{max-width:none;min-width:0;}#lolex-modal #lolex-settings,#lolex-modal #lolex-settings[data-cat]{grid-template-columns:minmax(0,1fr);}#lolex-modal-content{padding:10px;}}'
            ].join('');
            document.head.appendChild(st);
        }
        let modal = document.getElementById('lolex-modal');
        if (!modal) {
            modal = document.createElement('div'); modal.id = 'lolex-modal';
            modal.innerHTML = '<div id="lolex-modal-win"><div id="lolex-modal-head"><span id="lolex-modal-title"></span><input id="lolex-modal-search" type="search" autocomplete="off"><button id="lolex-modal-close" type="button" title="Esc">✕</button></div><div id="lolex-modal-body"><div id="lolex-modal-side"></div><div id="lolex-modal-content"></div></div></div>';
            (document.body || document.documentElement).appendChild(modal);
            const close = () => modal.classList.remove('open');
            modal.addEventListener('mousedown', (e) => { if (e.target === modal) close(); });
            modal.querySelector('#lolex-modal-close').addEventListener('click', close);
            document.addEventListener('keydown', (e) => {
                if (e.altKey && !e.ctrlKey && !e.shiftKey && e.code === 'KeyO') {
                    const tg = e.target; if (tg && /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) && tg.id !== 'lolex-modal-search') return;
                    e.preventDefault(); const o = modal.classList.toggle('open'); if (o) modal.querySelector('#lolex-modal-search')?.focus();
                }
            }, true);
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open') && !document.getElementById('lolex-bg-modal')?.offsetParent) { close(); e.stopPropagation(); } }, true);
            // 矢印キー(↑↓←→)でカテゴリ切り替え
            document.addEventListener('keydown', (e) => {
                if (!modal.classList.contains('open') || document.getElementById('lolex-bg-modal')?.offsetParent) return;
                const dir = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
                if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
                const t = e.target;
                if (t && t.id !== 'lolex-modal-search' && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
                if (t && t.id === 'lolex-modal-search' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
                const btns = [...modal.querySelectorAll('#lolex-modal-side .lolex-cat-bar button')].filter(b => b.offsetParent);
                if (btns.length < 2) return;
                let i = btns.findIndex(b => b.classList.contains('active'));
                if (i < 0) return;
                i = (i + dir + btns.length) % btns.length;
                btns[i].click(); btns[i].scrollIntoView({ block: 'nearest' });
                e.preventDefault(); e.stopPropagation();
            }, true);
            modal.querySelector('#lolex-modal-search').addEventListener('input', (e) => {
                const q = e.target.value.trim().toLowerCase();
                const cont = document.getElementById('lolex-settings'); if (!cont) return;
                if (!q) {
                    cont.querySelectorAll(':scope > fieldset').forEach(fs => {
                        (fs.querySelector(':scope > .lolex-fs-body') || fs).querySelectorAll(':scope > *').forEach(k => { if (k.tagName !== 'LEGEND') k.style.display = ''; });
                    });
                    let cur = 'info'; try { cur = localStorage.getItem('lolex-settings-cat') || 'info'; } catch (_) {}
                    (modal.querySelector(`#lolex-modal-side button[data-cat="${cur}"]`) || modal.querySelector('#lolex-modal-side button'))?.click();
                    return;
                }
                cont.dataset.cat = 'search';
                modal.querySelectorAll('#lolex-modal-side button').forEach(b => b.classList.remove('active'));
                cont.querySelectorAll(':scope > fieldset').forEach(fs => {
                    const lg = fs.querySelector(':scope > legend'), body = fs.querySelector(':scope > .lolex-fs-body') || fs;
                    const kids = Array.from(body.children);
                    const titleHit = !!lg && lg.textContent.toLowerCase().includes(q);
                    let any = titleHit;
                    kids.forEach(k => { const hit = titleHit || k.textContent.toLowerCase().includes(q); k.style.display = hit ? '' : 'none'; if (hit) any = true; });
                    fs.style.display = any ? '' : 'none';
                });
                if (!cont.querySelector(':scope > fieldset:not([style*="display: none"])')) { /* 該当なし */ }
            });
        }
        modal.querySelector('#lolex-modal-title').innerHTML = `<img src="${LOLEX_ICON_URI}" alt="" style="width:26px;height:26px;vertical-align:middle;margin:-3px 10px 0 0;">LOL.ex v${SCRIPT_VERSION} ${petL('設定', 'Settings')}`;
        const search = modal.querySelector('#lolex-modal-search'); search.placeholder = petL('設定を検索', 'Search settings'); search.value = '';
        const side = modal.querySelector('#lolex-modal-side'), content = modal.querySelector('#lolex-modal-content');
        side.innerHTML = ''; content.innerHTML = '';
        const bar = container.querySelector(':scope > .lolex-cat-bar');
        if (bar) side.appendChild(bar);
        content.appendChild(container);
        let ct = document.getElementById('lolex-modal-cat'); if (ct) ct.remove();
        ct = document.createElement('div'); ct.id = 'lolex-modal-cat'; content.insertBefore(ct, container);
        const setCat = () => { const a = side.querySelector('button.active'); ct.textContent = a ? a.textContent.trim() : petL('検索結果', 'Search results'); };
        side.addEventListener('click', () => setTimeout(setCat, 0)); setTimeout(setCat, 0);
        modal.querySelector('#lolex-modal-search').addEventListener('input', () => setTimeout(setCat, 0));
        panel.innerHTML = '';
        const card = document.createElement('div'); card.id = 'lolex-open-card';
        card.innerHTML = `<img src="${LOLEX_ICON_URI}" alt="" style="display:block;width:56px;height:56px;margin:0 auto 12px;"><button id="lolex-open-btn" type="button"><i class="fas fa-cog"></i> ${petL('LOL.ex の設定を開く', 'Open LOL.ex settings')}</button><p>${petL('大きな画面で、カテゴリ別・検索つきで設定できます。<b>Alt+O</b> でもどこからでも開けます。', 'A larger window with categories and search. <b>Alt+O</b> opens it from anywhere.')}</p>`;
        panel.appendChild(card);
        card.querySelector('#lolex-open-btn').addEventListener('click', () => { modal.classList.add('open'); });
    }

    function bindSettingsEvents() {
        $('language-switcher')?.addEventListener('change', (e) => { localStorage.setItem(STORAGE.LANGUAGE, e.target.value); invalidateLangCache(); createSettings(); updateProfileUILang(); chatTrReset(); });
        $('chatTrToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.CHAT_TR, e.target.checked); chatTrApply(); });
        $('airMoveAutoSwitchToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.AIR_MOVE_AUTO, e.target.checked); });
        COURSES.forEach(({ id }) => {
            const cb = document.getElementById(`courseAirMoveToggle_${id}`);
            if (cb && !cb.dataset.lolexBound) { cb.addEventListener('change', (e) => { setStoredBool(`stopAirMove_${id}`, e.target.checked); updateCourseLabels(id); }); cb.dataset.lolexBound = 'true'; }
        });
        $('lolex-bg-edit-list-button')?.addEventListener('click', showBackgroundModal);
        $('background-reset-to-default-button')?.addEventListener('click', () => { if (!confirm(t('resetListConfirm'))) return; localStorage.setItem(STORAGE.BG_LIST, DEFAULT.BG_URLS.join('\n')); applyCustomBackground(true); });
        $('background-shuffle-button')?.addEventListener('click', () => { applyCustomBackground(true); });
        $('bgForestToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.BG_FOREST, e.target.checked); lolexForestApply(); });
        $('petToggle')?.addEventListener('change', (e) => { setStoredBool(PET_ON_KEY, e.target.checked); petApply(); });
        $('petInGameToggle')?.addEventListener('change', (e) => { setStoredBool(PET_GAME_KEY, e.target.checked); petApply(); });
        $('petWorldToggle')?.addEventListener('change', (e) => { setStoredBool(PET_WORLD_KEY, e.target.checked); petApply(); });
        $('pet-reset-button')?.addEventListener('click', () => { if (confirm(petL('ペットをたまごに戻しますか?(時間もリセットされます)', 'Reset the pet to an egg? (play time is reset too)'))) petReset(); });
        $('bgRandomEachToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.BG_RANDOM, e.target.checked); });
        $('primary-color-picker')?.addEventListener('input', (e) => { localStorage.setItem(STORAGE.PRIMARY_COLOR, e.target.value); applyColorTheme(e.target.value, getSecondaryColor()); updateCourseLabels(); });
        $('secondary-color-picker')?.addEventListener('input', (e) => { localStorage.setItem(STORAGE.SECONDARY_COLOR, e.target.value); applyColorTheme(getPrimaryColor(), e.target.value); updateCourseLabels(); });
        $('color-reset-button')?.addEventListener('click', resetColors);
        // ★ キー表示
        $('keyDisplayEnableToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.KEYDISPLAY_ENABLED, e.target.checked); refreshKeyDisplayVisibility(); });
        $('keyDisplayPosSelect')?.addEventListener('change', (e) => { localStorage.setItem(STORAGE.KEYDISPLAY_POS, e.target.value); refreshKeyDisplayPosition(); });
        $('keyDisplayAddBtn')?.addEventListener('click', (e) => { startKdCapture(e.target); });
        $('keyDisplayResetBtn')?.addEventListener('click', () => {
            setKeyDisplayKeys(DEFAULT.KEYDISPLAY_KEYS.map(k => ({ ...k })));
            renderKeyDisplayChips(); buildKeyDisplayUI();
        });
        $('ytLoopToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.LOOP, e.target.checked); try { if (player) player.setLoop(e.target.checked); } catch (_) {} });
        $('ytShuffleToggle')?.addEventListener('change', (e) => { setStoredBool(STORAGE.SHUFFLE, e.target.checked); });
        const ytEn = $('ytEnableToggle');
        if (ytEn && !ytEn.dataset.lxBound) {
            ytEn.dataset.lxBound = '1';
            ytEn.addEventListener('change', (e) => { ytSetEnabled(e.target.checked); e.target.closest('fieldset')?.classList.toggle('lolex-yt-off', !e.target.checked); });
        }
        modsBindSettings();
        $('lb-calc-btn')?.addEventListener('click', fetchBestTimes);
        $('lb-save-btn')?.addEventListener('click', () => { saveTimesAsImage($('lb-save-btn'), $('lb-total-display')?.textContent || ''); });
    }

    // ------------------------------------------------------------------------------------------------
    //  console.log フック / マップロード処理
    // ------------------------------------------------------------------------------------------------
    function hookConsoleLog() {
        const originalLog = unsafeWindow.console.log;
        if (originalLog._lolexHooked) return;
        unsafeWindow.console.log = function (...args) {
            try { if (args[0] === 'Loading map' && typeof args[1] === 'string') handleMapLoad(String(args[1])); } catch (_) {}
            return originalLog.apply(unsafeWindow.console, args);
        };
        unsafeWindow.console.log._lolexHooked = true;
    }

    let _pendingNextRoundLabel = null, _nextRoundObserver = null;

    function handleMapLoad(mapName) {
        if (getStoredBool(STORAGE.AIR_MOVE_AUTO)) {
            const course = COURSES.find(c => mapName.toLowerCase().includes(c.keyword.toLowerCase()));
            const id = course ? course.id : mapName.toLowerCase().replace(/\s+/g, '-');
            clickAirMoveRadio(getStoredBool(`stopAirMove_${id}`, true));
        }
        const course = COURSES.find(c => mapName.toLowerCase().includes(c.keyword.toLowerCase()));
        _pendingNextRoundLabel = `${t('nextRound')} ${course ? course.message : mapName}`;
        _tryInjectNextRoundLabel();
        _startNextRoundObserver();
    }

    function _tryInjectNextRoundLabel() {
        if (!_pendingNextRoundLabel) return;
        const header = document.getElementById('end-match-header');
        if (header) _injectLabel(header, 'next-round-display-header', _pendingNextRoundLabel, { fontSize: '14px', color: '#fff', marginTop: '8px', textAlign: 'center' });
        const deathSection = document.querySelector('#death-screen .top-section');
        if (deathSection) _injectLabel(deathSection, 'next-round-display-death', _pendingNextRoundLabel, { fontSize: '1.5rem', color: '#fff', textAlign: 'center', fontWeight: 'bold', paddingTop: '50px', textShadow: '2px 2px 4px rgba(0,0,0,0.7)' });
    }

    function _injectLabel(parent, id, text, styles) {
        let elem = document.getElementById(id);
        if (!elem) { elem = document.createElement('div'); elem.id = id; Object.assign(elem.style, styles); parent.appendChild(elem); }
        elem.textContent = text;
    }

    function _startNextRoundObserver() {
        if (_nextRoundObserver) return;
        _nextRoundObserver = new MutationObserver(() => {
            if (!_pendingNextRoundLabel) { _nextRoundObserver.disconnect(); _nextRoundObserver = null; return; }
            _tryInjectNextRoundLabel();
            if (document.getElementById('next-round-display-header') && document.getElementById('next-round-display-death')) { _nextRoundObserver.disconnect(); _nextRoundObserver = null; }
        });
        _nextRoundObserver.observe(document.body, { childList: true, subtree: true });
    }

    // ── 共通化: YouTubeホットキー設定の取得 ──
    function getHotkeyConfig() {
        const stored = localStorage.getItem(STORAGE.YT_HOTKEY);
        return stored ? JSON.parse(stored) : { key: 'm', ctrlKey: true, altKey: false, shiftKey: false };
    }

    let _hotkeyHandler = null;
    function setupHotkey() { applyHotkey(); }
    function applyHotkey() {
        if (_hotkeyHandler) { document.removeEventListener('keydown', _hotkeyHandler, { capture: true }); window.removeEventListener('keydown', _hotkeyHandler, { capture: true }); _hotkeyHandler = null; }
        const cfg = getHotkeyConfig();
        _hotkeyHandler = (e) => {
            if (!getStoredBool(STORAGE.YT_ENABLED, !window.__LOLEX_EXT)) return;
            const match = e.key.toLowerCase() === cfg.key.toLowerCase() && !!e.ctrlKey === !!cfg.ctrlKey && !!e.altKey === !!cfg.altKey && !!e.shiftKey === !!cfg.shiftKey;
            if (!match) return;
            e.preventDefault(); e.stopImmediatePropagation(); toggleYouTubeVisibility();
        };
        document.addEventListener('keydown', _hotkeyHandler, { capture: true });
        window.addEventListener('keydown',   _hotkeyHandler, { capture: true });
    }

    function hotkeyLabel() {
        const cfg = getHotkeyConfig();
        const mods = [cfg.ctrlKey ? 'Ctrl' : '', cfg.altKey ? 'Alt' : '', cfg.shiftKey ? 'Shift' : ''].filter(Boolean);
        return [...mods, cfg.key.toUpperCase()].join('+') || t('ytHotkeyNone');
    }

    // ------------------------------------------------------------------------------------------------
    //  初期化
    // ------------------------------------------------------------------------------------------------
    function init() {
        if (!document.querySelector('#settings-screen .pc-tab')) return;
        if (initCompleted) { if (document.getElementById('lolex-settings')) bindSettingsEvents(); return; }
        initCompleted = true;
        document.getElementById('yt-card')?.remove();
        document.getElementById('yt-hidden-player')?.remove();
        document.getElementById('yt-url-panel')?.remove();
        applyColorTheme(getPrimaryColor(), getSecondaryColor());
        applyCustomBackground(bgRandomEach());
        lolexForestApply();
        hookConsoleLog();
        setupHotkey();
        createSettings();
        createBackgroundModal();
        buildKeyDisplayUI();
        bindKeyDisplayInputListeners();
        setTimeout(() => { if (getStoredBool(STORAGE.YT_ENABLED, !window.__LOLEX_EXT)) initYouTubePlayerUI(); }, 1000);
        window.addEventListener('beforeunload', saveTime);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveTime(); });
    }

    // ------------------------------------------------------------------------------------------------
    //  プロフィール画面 ベストタイムUI (profile-panel への直接挿入)
    // ------------------------------------------------------------------------------------------------
    // ── XP から総プレイ時間を推定 (30分 ≒ 170XP) ──
    const XP_PER_HOUR = 340;
    const xpThresholdsPerLevel = [0, 48, 96, 144, 192, 240, 288, 337, 387, 437, 488, 538, 591, 644, 699, 755, 813, 872, 934, 999, 1068, 1141];
    function getLevelForXP(xp) {
        for (let i = 0; i < xpThresholdsPerLevel.length; i++) if (xp < xpThresholdsPerLevel[i]) return i;
        return Math.ceil(0.1242711253 * (xp - 1200) / 10 + 21.75868819);
    }
    function getXPThresholdForLevel(level) {
        if (level < xpThresholdsPerLevel.length) return xpThresholdsPerLevel[level];
        return Math.ceil((level - 21.75868819) * 10 / 0.1242711253 + 1200);
    }
    function lolexFindXp(o, depth) {
        if (!o || typeof o !== 'object' || (depth || 0) > 4) return null;
        for (const k of Object.keys(o)) {
            const v = o[k];
            if (typeof v === 'number' && /^(total_?)?(xp|exp|experience)$/i.test(k)) return v;
        }
        for (const k of Object.keys(o)) {
            if (v_isObj(o[k])) { const r = lolexFindXp(o[k], (depth || 0) + 1); if (r != null) return r; }
        }
        return null;
    }
    function v_isObj(v) { return v && typeof v === 'object'; }
    function lolexXpFromDom() {
        // レベル表示とXPバーの割合から XP を逆算
        const lvEl = document.getElementById('profile-previous-level');
        const barEl = document.getElementById('profile-level-bar-value');
        const lv = lvEl ? parseInt((lvEl.textContent || '').replace(/[^\d]/g, ''), 10) : NaN;
        if (!isFinite(lv) || lv < 1) return null;
        const w = barEl ? parseFloat((barEl.style.width || '').replace('%', '')) : NaN;
        const frac = isFinite(w) ? Math.min(Math.max(w / 100, 0), 1) : 0;
        const lo = getXPThresholdForLevel(lv - 1), hi = getXPThresholdForLevel(lv);
        return lo + frac * (hi - lo);
    }
    function lolexShowPlaytime(xp, el) {
        const hours = xp / XP_PER_HOUR;
        const txt = t('playtimeResult').replace('{lv}', getLevelForXP(xp)).replace('{xp}', Math.round(xp).toLocaleString())
            .replace('{h}', hours.toFixed(1)).replace('{d}', (hours / 24).toFixed(1));
        el.textContent = txt; el.style.color = '#4ade80';
    }
    function lolexEstimatePlaytime(el, btn) {
        const done = (xp) => {
            if (xp == null || !isFinite(xp)) {
                const v = prompt(t('playtimePrompt'));
                const n = v == null ? NaN : parseFloat(String(v).replace(/,/g, ''));
                if (!isFinite(n) || n < 0) { el.textContent = t('playtimeNoXp'); el.style.color = '#f87171'; return; }
                xp = n;
            }
            lolexShowPlaytime(xp, el);
        };
        const dom = lolexXpFromDom();
        if (dom != null) { done(dom); return; }
        const sid = getSessionId();
        if (!sid) { done(null); return; }
        if (btn) btn.disabled = true;
        GM_xmlhttpRequest({
            method: 'GET', url: `https://s.lolbeans.io/my-stats?s=${encodeURIComponent(sid)}`,
            onload: (res) => { if (btn) btn.disabled = false; let j = null; try { j = JSON.parse(res.responseText); } catch (_) {} done(lolexFindXp(j)); },
            onerror: () => { if (btn) btn.disabled = false; done(null); },
        });
    }

    function lolexAutoStats(panel, totalEl, ptEl) {
        let api = null, apiAt = 0;
        const fmtPT = (xp) => t('playtimeResult').replace('{h}', (xp / XP_PER_HOUR).toFixed(1));
        const domTotal = () => {
            const recs = panel.querySelectorAll('#best-times-wrapper .record[title]');
            let sum = 0, n = 0;
            recs.forEach(r => { const v = parseFloat(r.getAttribute('title')); if (isFinite(v)) { sum += v; n++; } });
            return n ? sum : null;
        };
        const apply = () => {
            let tot = domTotal(); if (tot == null && api) tot = api.total;
            if (tot != null) totalEl.textContent = tot.toFixed(2);
            let xp = (api && api.xp != null) ? api.xp : lolexXpFromDom();
            if (xp != null && isFinite(xp)) ptEl.textContent = fmtPT(xp);
        };
        const tick = () => {
            if (!panel.isConnected || !panel.offsetParent) return;
            apply();
            const need = !totalEl.textContent || !ptEl.textContent;
            const sid = getSessionId();
            if (!need || !sid || Date.now() - apiAt < 60000) return;
            apiAt = Date.now();
            GM_xmlhttpRequest({ method: 'GET', url: `https://s.lolbeans.io/my-stats?s=${encodeURIComponent(sid)}`,
                onload: (res) => { try {
                    const j = JSON.parse(res.responseText);
                    const best = Array.isArray(j.records) ? getBestTimes(j.records) : null;
                    api = { xp: lolexFindXp(j), total: best ? Object.values(best).reduce((x, d) => x + d.time, 0) : null };
                    apply();
                } catch (_) {} }, onerror: () => {} });
        };
        tick(); setInterval(tick, 2000);
    }
    function insertProfileUI() {
        const panel = document.getElementById('profile-panel');
        if (!panel || document.getElementById('lb-profile-stats')) return;

        const font = "'Impact','Arial Black','Hiragino Kaku Gothic ProN','Yu Gothic',sans-serif";
        const row = document.createElement('div');
        row.id = 'lb-profile-stats';
        row.style.cssText = `display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:4px 6px;box-sizing:border-box;position:absolute;left:0;top:100%;margin:6px 0 0;color:#000;font-family:${font};font-weight:900;letter-spacing:.5px;`;

        const totalEl = document.createElement('div');
        totalEl.id = 'lb-profile-total';
        totalEl.style.cssText = 'color:#000;text-align:left;font-size:40px;line-height:1.1;';
        const ptEl = document.createElement('div');
        ptEl.id = 'lb-profile-playtime';
        ptEl.style.cssText = 'color:#000;text-align:right;margin-left:auto;white-space:nowrap;font-size:15px;';
        row.appendChild(totalEl);
        row.appendChild(ptEl);

        const saveBtn = document.createElement('button');
        saveBtn.id = 'lb-profile-save-btn';
        saveBtn.textContent = t('bestTimesSave');
        saveBtn.style.cssText = 'display:inline-block;align-self:center;margin:0 0 0 4px;padding:4px 10px;font-weight:700;font-size:12px;border:none;border-radius:6px;cursor:pointer;background:linear-gradient(135deg,#3b82f6,#60a5fa);color:#fff;white-space:nowrap;';

        const findXpw = () => panel.querySelector('#xp-wrapper') || document.getElementById('profile-previous-level')?.parentElement || null;
        row.insertBefore(saveBtn, ptEl);
        const place = () => {
            const xpw = findXpw();
            if (!xpw) return;
            // バーの配置・幅には一切触れず、バーの真下に重ねて置く(下に余白だけ足す)
            if (getComputedStyle(xpw).position === 'static') xpw.style.position = 'relative';
            if (row.parentNode !== xpw) xpw.appendChild(row);
            const H = 56;
            xpw.style.marginBottom = H + 'px';
            const pr = panel.getBoundingClientRect(), xr = xpw.getBoundingClientRect();
            const w = Math.max(200, Math.floor(pr.right - xr.left - 12));
            row.style.width = w + 'px';
        };
        const wrapper = document.getElementById('best-times-wrapper');
        if (findXpw()) place();
        else if (wrapper) { wrapper.insertAdjacentElement('beforebegin', row); }
        else { panel.appendChild(row); }
        setInterval(() => { if (panel.isConnected) place(); }, 1000);

        lolexAutoStats(panel, totalEl, ptEl);
        saveBtn.addEventListener('click', () => {
            saveTimesAsImage(saveBtn, totalEl.textContent || '');
        });
    }

    function updateProfileUILang() {
        const cb = document.getElementById('lb-profile-calc-btn');
        const sb = document.getElementById('lb-profile-save-btn');
        if (cb) cb.textContent = t('bestTimesCalc');
        if (sb) sb.textContent = t('bestTimesSave');
    }

        function tryInsertProfileUI() {
        if (document.getElementById('profile-panel')) { insertProfileUI(); return; }
        const obs = new MutationObserver(() => {
            if (document.getElementById('profile-panel')) { obs.disconnect(); insertProfileUI(); }
        });
        obs.observe(document.body, { childList: true, subtree: true });
    }

    function initializeScript() {
        if (document.body) { init(); tryInsertProfileUI(); }
        const observer = new MutationObserver(() => {
            if (document.querySelector('#settings-screen .pc-tab')) { observer.disconnect(); init(); }
        });
        if (document.body) observer.observe(document.body, { childList: true, subtree: true });
        else document.addEventListener('DOMContentLoaded', () => { observer.observe(document.body, { childList: true, subtree: true }); init(); tryInsertProfileUI(); });
    }

    // ================================================================================================
    //  ★ ゲーム演出モジュール (v0.86)
    //     一人称視点 / FOV制限解除 / 画面エフェクト / キャラの頭・手・足スケール / インスタントリプレイ
    //     すべて「自分の画面だけ」の見た目の機能です(サーバーには何も送りません)
    // ================================================================================================
    const MODS_KEY = 'lolex-mods';
    const M = {
        fpv: false, fpvEyeY: 0.35, fpvFwd: 0.18, fpvHideHead: true,
        fovOn: false, fov: 100,
        flipX: false, flipY: false, rot: 0, spin: 0, filter: 'none', pixel: 100,
        target: 'me', head: 1, hand: 1, foot: 1,
        minimap: false, mmSize: 200, mmZoom: 0.25, replayOn: false, replayMin: 60, replayMbps: 4, replayUI: true, replayQ: 'standard', replayFmt: 'mp4',
    };
    try { Object.assign(M, JSON.parse(localStorage.getItem(MODS_KEY) || '{}')); } catch (_) {}
    // 一人称視点は固定設定(ON/OFFのみ)・FOVはゲーム標準のまま
    Object.assign(M, { fpvEyeY: 0.53, fpvFwd: 0.35, fpvHideHead: true, fovOn: false });
    try { const _t = localStorage.getItem('lolex-mods-target'); if (_t === 'me' || _t === 'all') M.target = _t; } catch (_) {}
    const modsSave = () => { try { localStorage.setItem(MODS_KEY, JSON.stringify(M)); localStorage.setItem('lolex-mods-target', M.target); } catch (_) {} };

    const MW = unsafeWindow;            // ページ本体の window
    let modsT = null;                   // THREE
    const modsRenderers = new Set();
    const modsBasePR = new WeakMap();   // ゲームが指定したピクセル比
    // ---------- クイックメニュー (Alt+Q) : 設定画面の入力欄を直接操作するのでUIと常に同期 ----------
    // 使いそうな順(上ほどよく使う)
    const QM_SECTIONS = [
        { title: () => t('modsReplayTitle'), icon: 'video', rows: [
            ['btn', 'modsReplaySave'] ] },
        { title: () => t('modsViewTitle'), icon: 'eye', rows: [
            ['check', 'modsMinimapToggle'], ['check', 'modsFpvToggle'] ] },
        { title: () => (getLang() === 'ja' ? '表示' : 'Display'), icon: 'kbd', rows: [
            ['check', 'keyDisplayEnableToggle'], ['fn', () => toggleYouTubeVisibility(), () => t('ytSettings')] ] },
        { title: () => t('modsFxTitle'), icon: 'wand', rows: [
            ['check', 'modsFlipX'], ['check', 'modsFlipY'], ['select', 'modsFilter'], ['range', 'modsRot'] ] },
    ];

    function qmEnsureStyle() {
        if (document.getElementById('lolex-qm-style')) return;
        const st = document.createElement('style'); st.id = 'lolex-qm-style';
        st.textContent = [
            '#lolex-qm{position:fixed;top:16px;right:16px;width:300px;max-height:calc(100vh - 32px);overflow-y:auto;z-index:100001;background:rgba(13,13,20,.96);color:var(--col-text,#dcdce8);border:1px solid var(--col-border,#2c2c3a);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.55);font-size:13px;transform:translateX(calc(100% + 24px));transition:transform .22s ease;}',
            '#lolex-qm.qm-open{transform:none;}',
            '#lolex-qm .qm-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--col-border,#2c2c3a);background:color-mix(in srgb,var(--primary-color) 13%,transparent);position:sticky;top:0;}',
            '#lolex-qm .qm-title{font-weight:800;flex:1;}',
            '#lolex-qm .qm-key{font-size:.8em;color:var(--col-sub,#9090aa);border:1px solid var(--col-border,#2c2c3a);border-radius:4px;padding:1px 6px;}',
            '#lolex-qm .qm-help{cursor:pointer;width:20px;height:20px;border-radius:50%;border:1px solid var(--col-border,#2c2c3a);color:var(--col-sub,#9090aa);font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;}',
            '#lolex-qm .qm-help:hover,#lolex-qm .qm-help.on{border-color:var(--primary-color);color:var(--col-text,#fff);}',
            '#lolex-qm .qm-keys{padding:10px 12px;border-bottom:1px solid var(--col-border,#2c2c3a);background:rgba(255,255,255,.03);}',
            '#lolex-qm .qm-keys[hidden]{display:none;}',
            '#lolex-qm .qm-keys-t{font-size:.76em;font-weight:700;color:var(--col-sub,#9090aa);margin-bottom:6px;}',
            '#lolex-qm .qm-krow{display:flex;align-items:center;gap:8px;padding:3px 0;font-size:.86em;}',
            '#lolex-qm .qm-kk{flex:0 0 46px;text-align:center;font-weight:800;border:1px solid var(--col-border,#2c2c3a);border-radius:5px;padding:1px 6px;font-variant-numeric:tabular-nums;}',
            '#lolex-qm .qm-kw{flex:0 0 66px;color:var(--col-sub,#9090aa);}',
            '#lolex-qm .qm-kw b{color:var(--primary-color);font-size:1.15em;}',
            '#lolex-qm .qm-kd{flex:1;}',
            '#lolex-qm .qm-x{cursor:pointer;color:var(--col-sub,#9090aa);font-size:16px;line-height:1;padding:2px 4px;}',
            '#lolex-qm .qm-x:hover{color:#fff;}',
            '#lolex-qm .qm-sec{padding:8px 12px 2px;font-size:.78em;font-weight:700;color:var(--col-sub,#9090aa);}',
            '#lolex-qm .qm-sec .qm-ico{color:var(--primary-color);margin-right:5px;}',
            '#lolex-qm .qm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 12px;}',
            '#lolex-qm .qm-row:hover{background:rgba(255,255,255,.035);}',
            '#lolex-qm .qm-name{flex:1;line-height:1.35;}',
            '#lolex-qm .qm-name i{color:var(--col-sub,#9090aa);width:1.25em;text-align:center;margin-right:4px;}',
            '#lolex-qm input[type=range]{width:110px;accent-color:var(--primary-color);}',
            '#lolex-qm .qm-val{min-width:44px;text-align:right;font-variant-numeric:tabular-nums;color:var(--col-sub,#9090aa);}',
            '#lolex-qm select{height:26px;max-width:130px;background:var(--input-bg,#1c1c26);color:inherit;border:1px solid var(--col-border,#2c2c3a);border-radius:6px;}',
            '#lolex-qm button.qm-btn{background:transparent;color:var(--primary-color);border:1px solid var(--primary-color);border-radius:6px;padding:5px 10px;font-weight:700;cursor:pointer;font-size:.92em;}',
            '#lolex-qm button.qm-btn:hover{background:var(--primary-color);color:#0d0d14;}',
            '#lolex-qm button.qm-btn.qm-rec{color:#ff7070;border-color:#ff7070;}',
            '#lolex-qm .qm-foot{padding:10px 12px 12px;font-size:.8em;color:var(--col-sub,#9090aa);min-height:1.4em;border-top:1px solid var(--col-border,#2c2c3a);margin-top:4px;}',
            '#lolex-qm .qm-foot b{color:var(--col-text,#dcdce8);font-size:1.1em;}',
            '#lolex-qm .qm-foot .qm-st{font-weight:800;margin-left:6px;}',
            '#lolex-qm-bd{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.35);}',
            '#lolex-qm-handle{position:fixed;right:0;top:45%;width:8px;height:64px;border-radius:8px 0 0 8px;background:var(--primary-color);opacity:.35;z-index:99999;}',
            '#lolex-qm-handle:before{content:"";position:absolute;inset:-14px -4px -14px -22px;}',
            '#lolex-qm .qm-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:6px 12px 8px;}',
            '#lolex-qm .qm-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:60px;padding:6px 4px;border:1px solid var(--col-border,#2c2c3a);background:rgba(255,255,255,.04);color:var(--col-sub,#9090aa);border-radius:12px;cursor:pointer;user-select:none;position:relative;transition:background .15s,transform .1s,color .15s,border-color .15s;font:inherit;}',
            '#lolex-qm .qm-tile:hover{background:rgba(255,255,255,.09);color:var(--col-text,#dcdce8);}',
            '#lolex-qm .qm-tile:active{transform:scale(.96);}',
            '#lolex-qm .qm-ico{display:inline-block;vertical-align:-.125em;flex:0 0 auto;}',
            '#lolex-qm .qm-tile .qm-ico{font-size:28px;}',
            '#lolex-qm .qm-tile .qm-tl{font-size:.74em;font-weight:700;line-height:1.2;text-align:center;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;}',
            '#lolex-qm .qm-tile.on{background:rgba(255,255,255,.07);border-color:var(--primary-color);color:var(--col-text,#fff);box-shadow:inset 0 0 0 1px var(--primary-color),0 0 12px -3px var(--primary-color);}',
            '#lolex-qm .qm-tile.on:hover{background:rgba(255,255,255,.12);}',
            '#lolex-qm .qm-tile .qm-dot{position:absolute;top:7px;right:8px;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.18);}',
            '#lolex-qm .qm-tile.on .qm-dot{background:var(--secondary-color,#fff);box-shadow:0 0 6px var(--secondary-color,#fff);}',
            '#lolex-qm .qm-wide{grid-column:1/-1;flex-direction:row;min-height:52px;gap:10px;}',
            '#lolex-qm .qm-wide .qm-ico{font-size:22px;}',
            '#lolex-qm .qm-wide .qm-tl{font-size:.9em;-webkit-line-clamp:1;}',
            '#lolex-qm .qm-tile.qm-rec{color:#ff6060;border-color:rgba(255,96,96,.6);}',
            '#lolex-qm .qm-tile.qm-rec .qm-ico{color:#ff5555;}',
            '#lolex-qm .qm-slide{padding:8px 14px 10px;}',
            '#lolex-qm .qm-slide .qm-top{display:flex;align-items:center;gap:8px;margin-bottom:4px;}',
            '#lolex-qm .qm-slide .qm-top .qm-ico{color:var(--primary-color);font-size:17px;}',
            '#lolex-qm .qm-slide .qm-name{flex:1;font-weight:600;font-size:.9em;}',
            '#lolex-qm .qm-slide input[type=range]{width:100%;}',
            '#lolex-qm .qm-sel{display:flex;align-items:center;gap:8px;padding:8px 14px;}',
            '#lolex-qm .qm-sel .qm-ico{color:var(--primary-color);font-size:17px;}',
            '#lolex-qm .qm-sel .qm-name{flex:1;font-weight:600;font-size:.9em;}',
            '@media (pointer:coarse){#lolex-qm .qm-key{display:none;} #lolex-qm .qm-row{padding:10px 14px;} #lolex-qm .qm-tile{min-height:68px;} #lolex-qm .qm-x{font-size:20px;padding:6px 10px;} #lolex-qm select{height:34px;max-width:150px;font-size:16px;} #lolex-qm input[type=range]{width:120px;height:30px;} #lolex-qm button.qm-btn{padding:8px 12px;}}',
            '@media (max-width:700px){#lolex-qm{top:8px;right:8px;width:min(330px,88vw);max-height:calc(100vh - 16px);}}'
        ].join(' ');
        document.head.appendChild(st);
    }

    // アイコンはゲーム側のFont Awesomeに頼らず、自前のSVGで描く(ゲームによって入っているアイコンが違うため)
    const QM_SVG = {
        eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
        map: '<path d="M1 6l7-3 8 3 7-3v15l-7 3-8-3-7 3z"/><path d="M8 3v15M16 6v15"/>',
        flipx: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
        flipy: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>',
        palette: '<path d="M12 2.7l5.7 5.7a8 8 0 11-11.4 0z"/>',
        rot: '<path d="M21 12a9 9 0 11-3-6.7M21 3v6h-6"/>',
        kbd: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
        music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
        hist: '<path d="M3 12a9 9 0 103-6.7M3 3v6h6M12 7v5l3 2"/>',
        rec: '<circle cx="12" cy="12" r="8" fill="currentColor"/>',
        wand: '<path d="M15 4l5 5L8 21l-5-5zM13 6l5 5"/><path d="M19 2v3M17.5 3.5h3"/>',
        video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>',
        sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'
    };
    const qmIco = (n) => `<svg class="qm-ico" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${QM_SVG[n] || QM_SVG.sliders}</svg>`;
    const QM_ICON = { modsFpvToggle: 'eye', modsMinimapToggle: 'map', modsFlipX: 'flipx', modsFlipY: 'flipy',
        modsFilter: 'palette', modsRot: 'rot', keyDisplayEnableToggle: 'kbd', modsReplayOn: 'hist', modsReplaySave: 'rec' };
    // ショートカットは「頭文字」で覚えられるようにそろえてある(Alt + 頭文字)
    const QM_KEYS = [
        ['Q', 'Quick', 'クイックメニュー', 'Quick Menu'],
        ['O', 'Options', 'LOL.ex の設定', 'LOL.ex settings'],
        ['S', 'Save', 'ビデオ保存(録画の開始/停止)', 'Save video (start / stop)'],
        ['M', 'Minimap', 'ミニマップ表示', 'Minimap on / off'],
        ['Z', 'Zoom', 'ミニマップ拡大', 'Minimap zoom'],
        ['V', 'View', '一人称視点', 'First-person view'],
    ];
    function qmRow(kind, a, b) {
        const send = (src, type) => src.dispatchEvent(new Event(type, { bubbles: true }));
        const ico = QM_ICON[a] || 'sliders';
        if (kind === 'fn') {
            if (!getStoredBool(STORAGE.YT_ENABLED, !window.__LOLEX_EXT)) return null;
            const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'qm-tile';
            tile.innerHTML = `${qmIco('music')}`; tile.dataset.name = b(); tile.title = b();
            tile.addEventListener('click', a); return tile;
        }
        const src = document.getElementById(a); if (!src) return null;
        const lab = document.querySelector(`label[for="${a}"]`);
        const labText = lab ? lab.textContent.replace(/\s+/g, ' ').trim() : a;
        if (kind === 'btn') {
            const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'qm-tile';
            const sync = () => {
                const txt = src.textContent.replace(/\s+/g, ' ').trim();
                tile.classList.toggle('qm-rec', src.classList.contains('danger'));
                tile.dataset.name = txt; tile.title = txt;
                tile.innerHTML = qmIco(src.classList.contains('danger') ? 'rec' : 'video');
                if (tile.matches(':hover')) tile.dispatchEvent(new Event('mouseenter'));
            };
            sync(); tile.addEventListener('click', () => src.click());
            const ob = new MutationObserver(sync); ob.observe(src, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
            (qmObs = qmObs || []).push(ob); return tile;
        }
        if (kind === 'check') {
            const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'qm-tile';
            tile.innerHTML = `<span class="qm-dot"></span>${qmIco(ico)}`;
            tile.dataset.name = labText; tile.dataset.check = '1'; tile.title = labText;
            const sync = () => tile.classList.toggle('on', !!src.checked);
            sync();
            tile.addEventListener('click', () => { src.checked = !src.checked; send(src, 'change'); sync(); });
            src.addEventListener('change', sync);
            return tile;
        }
        const row = document.createElement('div');
        if (kind === 'range') {
            row.className = 'qm-slide';
            row.innerHTML = `<div class="qm-top">${qmIco(ico)}<span class="qm-name"></span><span class="qm-val"></span></div>`;
            row.querySelector('.qm-name').textContent = labText;
            const v = row.querySelector('.qm-val'); v.textContent = modsFmt(src.value, src.dataset.fmt);
            const r = document.createElement('input'); r.type = 'range'; r.min = src.min; r.max = src.max; r.step = src.step; r.value = src.value;
            r.addEventListener('input', () => { v.textContent = modsFmt(parseFloat(r.value), src.dataset.fmt); src.value = r.value; send(src, 'input'); });
            row.appendChild(r);
        } else if (kind === 'select') {
            row.className = 'qm-sel';
            row.innerHTML = `${qmIco(ico)}<span class="qm-name"></span>`; row.querySelector('.qm-name').textContent = labText;
            const sel = document.createElement('select');
            Array.from(src.options).forEach(o => { const n = document.createElement('option'); n.value = o.value; n.textContent = o.textContent; sel.appendChild(n); });
            sel.value = src.value;
            sel.addEventListener('change', () => { src.value = sel.value; send(src, 'change'); });
            row.appendChild(sel);
        }
        return row;
    }

    let qmObs = null;
    const qmIsTouch = () => { try { return matchMedia('(pointer:coarse)').matches; } catch (_) { return false; } };
    const qmIsOpen = () => { const e = document.getElementById('lolex-qm'); return !!e && !e.classList.contains('qm-closing'); };
    function qmClose(immediate) {
        if (qmObs) { qmObs.forEach(o => o.disconnect()); qmObs = null; }
        const bd = document.getElementById('lolex-qm-bd'); if (bd) bd.remove();
        const el = document.getElementById('lolex-qm'); if (!el) return;
        if (immediate === true) { el.remove(); return; }
        el.classList.remove('qm-open'); el.classList.add('qm-closing');
        setTimeout(() => el.remove(), 230);
    }
    function qmOpen() {
        qmEnsureStyle(); qmClose(true);
        const el = document.createElement('div'); el.id = 'lolex-qm';
        const head = document.createElement('div'); head.className = 'qm-head';
        head.innerHTML = `<span class="qm-title">${qmIco('sliders')} ${getLang() === 'ja' ? 'クイックメニュー' : 'Quick Menu'}</span><span class="qm-help" title="${getLang() === 'ja' ? 'ショートカット一覧' : 'Shortcuts'}">?</span><span class="qm-key">Alt+Q</span><span class="qm-x" title="Esc">✕</span>`;
        head.querySelector('.qm-x').addEventListener('click', () => qmClose());
        el.appendChild(head);
        const keysBox = document.createElement('div'); keysBox.className = 'qm-keys'; keysBox.hidden = true;
        { const ja0 = getLang() === 'ja';
          keysBox.innerHTML = `<div class="qm-keys-t">${ja0 ? 'ショートカット(Alt + 頭文字)' : 'Shortcuts (Alt + initial)'}</div>` +
            QM_KEYS.map(k => `<div class="qm-krow"><span class="qm-kk">Alt+${k[0]}</span><span class="qm-kw"><b>${k[1][0]}</b>${k[1].slice(1)}</span><span class="qm-kd">${ja0 ? k[2] : k[3]}</span></div>`).join(''); }
        head.querySelector('.qm-help').addEventListener('click', () => { keysBox.hidden = !keysBox.hidden; head.querySelector('.qm-help').classList.toggle('on', !keysBox.hidden); });
        el.appendChild(keysBox);
        QM_SECTIONS.forEach(sec => {
            const rows = sec.rows.map(r => qmRow(r[0], r[1], r[2])).filter(Boolean);
            if (!rows.length) return;
            const h = document.createElement('div'); h.className = 'qm-sec'; h.innerHTML = `${qmIco(sec.icon)}${sec.title()}`;
            el.appendChild(h);
            let grid = null;
            rows.forEach(r => {
                if (r.classList.contains('qm-tile')) { if (!grid) { grid = document.createElement('div'); grid.className = 'qm-grid'; el.appendChild(grid); } grid.appendChild(r); }
                else { grid = null; el.appendChild(r); }
            });
        });
        const foot = document.createElement('div'); foot.className = 'qm-foot';
        const ja = getLang() === 'ja';
        foot.textContent = qmIsTouch()
            ? (ja ? '右にスワイプ・✕・外側タップで閉じる' : 'Swipe right, tap ✕ or outside to close')
            : (ja ? 'Alt+Q / Esc で閉じる ・ 詳細は設定画面' : 'Alt+Q / Esc to close · More in Settings');
        const footDef = foot.textContent;
        const cap = (tile) => {
            if (!tile) { foot.textContent = footDef; return; }
            foot.innerHTML = '';
            const b = document.createElement('b'); b.textContent = tile.dataset.name; foot.appendChild(b);
            if (tile.dataset.check) { const st = document.createElement('span'); st.className = 'qm-st'; st.textContent = tile.classList.contains('on') ? 'ON' : 'OFF'; st.style.color = tile.classList.contains('on') ? 'var(--primary-color)' : ''; foot.appendChild(st); }
        };
        el.querySelectorAll('.qm-tile[data-name]').forEach(tl => {
            tl.addEventListener('mouseenter', () => cap(tl)); tl.addEventListener('mouseleave', () => cap(null));
            tl.addEventListener('focus', () => cap(tl)); tl.addEventListener('blur', () => cap(null));
            tl.addEventListener('click', () => { setTimeout(() => cap(tl), 0); if (qmIsTouch()) { clearTimeout(foot._h); foot._h = setTimeout(() => cap(null), 2500); } });
        });
        el.appendChild(foot);
        ['keydown', 'keyup', 'mousedown', 'mouseup', 'wheel'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
        // 右へスワイプで閉じる(スライダー/セレクト操作中は除く)
        let sx = null;
        el.addEventListener('touchstart', e => { sx = (e.touches.length === 1 && !(e.target.closest && e.target.closest('input,select'))) ? e.touches[0].clientX : null; }, { passive: true });
        el.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (dx > 70) qmClose(); }, { passive: true });
        if (qmIsTouch()) {
            const bd = document.createElement('div'); bd.id = 'lolex-qm-bd';
            bd.addEventListener('click', () => qmClose());
            document.body.appendChild(bd);
        }
        document.body.appendChild(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('qm-open')));
        try { if (document.exitPointerLock) document.exitPointerLock(); } catch (_) {}
    }
    window.addEventListener('keydown', (e) => {
        if (e.altKey && !e.ctrlKey && !e.shiftKey && e.code === 'KeyQ') {
            qmIsOpen() ? qmClose() : qmOpen();
            e.preventDefault(); e.stopImmediatePropagation();
        } else if (e.code === 'Escape' && qmIsOpen()) {
            qmClose(); e.preventDefault(); e.stopImmediatePropagation();
        }
    }, true);
    // 画面右端から左へスワイプで開く(スマホ)
    (function qmEdgeSwipe() {
        const EDGE = 28; let st = null;
        window.addEventListener('touchstart', (e) => {
            const p = e.touches[0];
            st = (e.touches.length === 1 && !qmIsOpen() && p.clientX >= window.innerWidth - EDGE) ? { x: p.clientX, y: p.clientY, t: Date.now() } : null;
        }, { capture: true, passive: true });
        window.addEventListener('touchcancel', () => { st = null; }, { capture: true, passive: true });
        window.addEventListener('touchend', (e) => {
            if (!st) return;
            const p = e.changedTouches[0], dx = p.clientX - st.x, dy = p.clientY - st.y, dt = Date.now() - st.t;
            st = null;
            if (dx < -50 && Math.abs(dy) < Math.abs(dx) * 0.8 && dt < 800) qmOpen();
        }, { capture: true, passive: true });
        // 端のスワイプが効かない端末向けの小さなつまみ(タッチ端末のみ)
        const mk = () => {
            if (!qmIsTouch() || document.getElementById('lolex-qm-handle')) return;
            qmEnsureStyle();
            const h = document.createElement('div'); h.id = 'lolex-qm-handle';
            h.addEventListener('click', () => { qmIsOpen() ? qmClose() : qmOpen(); });
            document.body.appendChild(h);
        };
        if (document.body) mk(); else document.addEventListener('DOMContentLoaded', mk);
    })();

    const modsLastF = new WeakMap();    // 最後に掛けた倍率
    const modsT0 = performance.now();

    function modsToast(msg) {
        let tt = document.getElementById('lolex-mods-toast');
        if (!tt) {
            tt = document.createElement('div'); tt.id = 'lolex-mods-toast';
            tt.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:100000;background:rgba(0,0,0,.75);color:#fff;font:14px sans-serif;padding:8px 14px;border-radius:8px;pointer-events:none;transition:opacity .4s;';
            document.body.appendChild(tt);
        }
        tt.textContent = msg; tt.style.opacity = 1;
        clearTimeout(tt._h); tt._h = setTimeout(() => { tt.style.opacity = 0; }, 2500);
    }

    // ---------- メインキャンバス ----------
    let _mainCanvasCache = null, _mainCanvasAt = 0;
    function modsMainCanvas() {
        const now = performance.now();
        if (_mainCanvasCache && _mainCanvasCache.isConnected && now - _mainCanvasAt < 500) return _mainCanvasCache;
        // 画面いっぱいに表示されているcanvas(=ゲーム本体)を最優先。ロビーのアバタープレビューなど小さいcanvasは、本体が無いときの代わりにしか使わない
        let best = null, score = -1;
        const full = window.innerWidth * 0.8;
        document.querySelectorAll('canvas').forEach(c => {
            if (c.clientWidth <= 300 || c.id === 'lolex-minimap' || /^lolex/.test(c.id || '')) return;
            const a = c.clientWidth * c.clientHeight + (c.clientWidth >= full ? 1e12 : 0);
            if (a > score) { score = a; best = c; }
        });
        _mainCanvasCache = best; _mainCanvasAt = now;
        return best;
    }
    const modsIsMain = r => r.domElement && r.domElement.isConnected && r.domElement.clientWidth >= window.innerWidth * 0.8;

    // ---------- 自分のプレイヤーを特定 ----------
    let _lpSticky = null;   // 一度自分だと確定したプレイヤーは、見失っても保持する(他人に切り替わらないように)
    function modsLocalPlayer(scene, camera) {
        const T = modsT, v = new T.Vector3(), off = new T.Vector3(), q = new T.Vector3();
        const errOf = (o) => {
            // ゲームの三人称カメラは(0,3,-7)の位置から、後ろに物があると同じ向きのまま手前に寄る。
            // → カメラは「プレイヤーからその線分上のどこか」にあるはず。線分までの距離を誤差とする
            v.set(0, 3, -7).applyEuler(o.input.direction);
            off.copy(camera.position).sub(o.position);
            const t = Math.max(0.02, Math.min(1.05, off.dot(v) / v.lengthSq()));
            return q.copy(v).multiplyScalar(t).distanceTo(off);
        };
        const alive = (o) => o && o.parent === scene && o.isPlayer && o.input && o.input.direction;
        if (alive(_lpSticky) && errOf(_lpSticky) < 0.6) return _lpSticky;
        let best = null, bestErr = 0.6;
        for (const o of scene.children) {
            if (!o.isPlayer || !o.input || !o.input.direction) continue;
            const err = errOf(o);
            if (err < bestErr) { bestErr = err; best = o; }
        }
        if (best) _lpSticky = best;
        return best || (alive(_lpSticky) ? _lpSticky : null);
    }


    // ------------------------------------------------------------------------------------------------
    //  ペット (一緒にプレイした時間で進化する)
    // ------------------------------------------------------------------------------------------------
    const PET_KEY = 'lolex-pet', PET_ON_KEY = 'lolex-pet-on', PET_GAME_KEY = 'lolex-pet-ingame', PET_WORLD_KEY = 'lolex-pet-world';
    const PET_STAGE_H = [0, 5, 40, 150, 450, 1000];            // 進化に必要なプレイ時間(時間)
    const PET_NAMES_JA = ['たまご', 'ベビービーン', 'ビーン', 'ティーンビーン', 'グランビーン', 'レジェンドビーン'];
    const PET_NAMES_EN = ['Egg', 'Baby Bean', 'Bean', 'Teen Bean', 'Grand Bean', 'Legend Bean'];
    const PET_COLORS = ['#4a9bff', '#ff7ab6', '#5ee08a', '#ffd34d', '#b58cff'];
    const petOn = () => getStoredBool(PET_ON_KEY, false);
    const petInGame = () => getStoredBool(PET_GAME_KEY, true);
    const petWorld = () => getStoredBool(PET_WORLD_KEY, true);   // ゲームの世界の中に出す(後ろをついてくる)
    const petL = (ja, en) => (getLang() === 'ja' ? ja : en);
    let _pet = null;
    function petLoad() {
        if (_pet) return _pet;
        try { _pet = JSON.parse(localStorage.getItem(PET_KEY) || 'null'); } catch (_) { _pet = null; }
        if (!_pet || typeof _pet.sec !== 'number') _pet = { sec: 0, stage: 0, color: Math.floor(Math.random() * PET_COLORS.length), name: '', born: Date.now() };
        return _pet;
    }
    function petSave() { try { localStorage.setItem(PET_KEY, JSON.stringify(_pet)); } catch (_) {} }
    function petStageFor(sec) { const h = sec / 3600; let s = 0; for (let i = 0; i < PET_STAGE_H.length; i++) if (h >= PET_STAGE_H[i]) s = i; return s; }
    function petShade(hex, f) { const n = parseInt(hex.slice(1), 16); const c = (v) => Math.max(0, Math.min(255, Math.round(v * f))); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; }
    // ---- ドット絵 (28x28) ----
    function petSprite(stage, color, blink, phase) {
        const N = 28, g = Array.from({ length: N }, () => Array(N).fill(null));
        const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = c; };
        const ell = (cx, cy, rx, ry, c) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) g[y][x] = c; } };
        const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
        const body = color, dark = petShade(color, 0.55), light = petShade(color, 1.35), belly = '#fff8e6';
        const eyes = (ey, ex, big) => {
            if (blink) { rect(ex - 4, ey + 1, 3, 1, '#111'); rect(ex + 2, ey + 1, 3, 1, '#111'); return; }
            const h = big ? 3 : 2; rect(ex - 4, ey, 2, h, '#111'); rect(ex + 3, ey, 2, h, '#111');
            px(ex - 4, ey, '#fff'); px(ex + 3, ey, '#fff');
        };
        if (stage === 0) {                                    // たまご
            ell(14, 16, 8, 10, '#fff4dc'); ell(14, 16, 8, 10, '#fff4dc');
            for (const [x, y] of [[10, 12], [17, 10], [12, 19], [18, 17], [14, 14], [9, 17]]) rect(x, y, 2, 2, body);
            rect(11, 8, 4, 1, '#ffffff');
        } else if (stage === 1) {                             // ベビー
            ell(14, 18, 8, 7, body); ell(14, 20, 5, 4, belly); eyes(15, 14, true);
            rect(10, 24, 3, 2, dark); rect(16, 24, 3, 2, dark);
        } else {
            const ry = stage >= 3 ? 10 : 9;
            if (stage === 5) {                                 // 羽
                const dy = phase ? -1 : 0;
                for (let k = 0; k < 5; k++) { const w = 5 - k; rect(7 - w, 11 + k + dy, w, 1, '#f2f9ff'); rect(21, 11 + k + dy, w, 1, '#f2f9ff'); }
            }
            ell(14, 16, 8, ry, body);
            ell(14, 19, 5, Math.max(4, ry - 4), belly);
            eyes(12, 14, true);
            rect(9, 25, 4, 2, dark); rect(16, 25, 4, 2, dark);   // あし
            if (stage >= 3) { px(14, 4, '#5ee08a'); px(14, 5, '#3aa860'); rect(15, 3, 3, 2, '#5ee08a'); rect(11, 3, 3, 2, '#5ee08a'); } // 芽
            if (stage >= 4) { rect(6, 8, 2, 3, body); rect(20, 8, 2, 3, body); px(6, 8, dark); px(21, 8, dark); rect(8, 15, 2, 1, '#ff9eb5'); rect(19, 15, 2, 1, '#ff9eb5'); }   // 耳とほっぺ
            if (stage === 5) {
                rect(11, 1, 7, 1, '#ffe34d'); rect(10, 2, 1, 1, '#ffe34d'); rect(18, 2, 1, 1, '#ffe34d'); rect(11, 3, 7, 1, '#ffe34d');  // 輪っか
                if (phase) { px(4, 6, '#fff'); px(24, 22, '#fff'); px(23, 5, '#ffe34d'); } else { px(5, 22, '#fff'); px(23, 8, '#fff'); px(3, 9, '#ffe34d'); }
            }
        }
        const cv = document.createElement('canvas'); cv.width = N; cv.height = N; const c = cv.getContext('2d');
        const out = petShade(color, 0.35);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!g[y][x]) {
            if ((y > 0 && g[y - 1][x]) || (y < N - 1 && g[y + 1][x]) || (x > 0 && g[y][x - 1]) || (x < N - 1 && g[y][x + 1])) { c.fillStyle = out; c.fillRect(x, y, 1, 1); }
        }
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x]) { c.fillStyle = g[y][x]; c.fillRect(x, y, 1, 1); }
        return cv;
    }
    let _petEl = null, _petCv = null, _petPanel = null, _petX = 0, _petDir = 1, _petWalk = 0, _petPause = 40, _petBlink = 0, _petPhase = 0, _petHop = 0, _petDraw = '';
    function petRedraw(force) {
        if (!_petCv) return;
        const p = petLoad(), key = `${p.stage}|${p.color}|${_petBlink > 0}|${_petPhase}`;
        if (!force && key === _petDraw) return; _petDraw = key;
        const cv = petSprite(p.stage, PET_COLORS[p.color % PET_COLORS.length], _petBlink > 0, _petPhase);
        const ctx = _petCv.getContext('2d'); ctx.clearRect(0, 0, 28, 28); ctx.drawImage(cv, 0, 0);
    }
    function petHeart() {
        if (!_petEl) return; const h = document.createElement('div'); h.textContent = '❤'; const r = _petCv.getBoundingClientRect(), b = _petEl.getBoundingClientRect();
        h.style.cssText = `position:absolute;left:${r.left - b.left + r.width / 2 - 8}px;top:${r.top - b.top - 6}px;font-size:18px;color:#ff5b8a;pointer-events:none;transition:transform 1s ease-out,opacity 1s;`;
        _petEl.appendChild(h); requestAnimationFrame(() => { h.style.transform = `translateY(-${30 + Math.random() * 20}px)`; h.style.opacity = '0'; }); setTimeout(() => h.remove(), 1100);
    }
    function petPanelHtml() {
        const p = petLoad(), names = getLang() === 'ja' ? PET_NAMES_JA : PET_NAMES_EN, h = p.sec / 3600;
        const next = PET_STAGE_H[p.stage + 1], prev = PET_STAGE_H[p.stage];
        const pct = next == null ? 100 : Math.min(100, Math.round((h - prev) / (next - prev) * 100));
        const nm = p.name || names[p.stage];
        return `<div style="font-weight:900;font-size:14px;cursor:pointer" id="lolex-pet-name" title="${petL('クリックで名前を変更', 'Click to rename')}">${nm.replace(/</g, '&lt;')} ✎</div>
            <div style="font-size:12px;color:#444;margin:2px 0 6px">${names[p.stage]} ・ ${petL('一緒にプレイ', 'Played together')} ${h.toFixed(1)}${petL('時間', ' h')}</div>
            <div style="height:8px;background:#ddd;border:2px solid #000;border-radius:6px;overflow:hidden"><div style="height:100%;width:${pct}%;background:${PET_COLORS[p.color % PET_COLORS.length]}"></div></div>
            <div style="font-size:11px;color:#666;margin-top:4px">${next == null ? petL('最終進化!', 'Final form!') : petL(`次の進化まで あと ${(next - h).toFixed(1)} 時間`, `${(next - h).toFixed(1)} h until evolving`)}</div>`;
    }
    function petShowPanel() {
        if (!_petPanel) return; _petPanel.innerHTML = petPanelHtml(); _petPanel.style.display = 'block';
        clearTimeout(petShowPanel._t); petShowPanel._t = setTimeout(() => { if (_petPanel) _petPanel.style.display = 'none'; }, 4500);
        const nm = _petPanel.querySelector('#lolex-pet-name');
        if (nm) nm.onclick = (e) => { e.stopPropagation(); const v = prompt(petL('ペットの名前', 'Pet name'), petLoad().name || ''); if (v != null) { petLoad().name = v.trim().slice(0, 16); petSave(); petShowPanel(); } };
    }
    function petEvolveFx(from, to) {
        petRedraw(true);
        if (_petCv) { _petCv.animate([{ filter: 'brightness(4)', transform: 'scale(1.4)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], { duration: 900, easing: 'ease-out' }); }
        for (let i = 0; i < 8; i++) setTimeout(petHeart, i * 90);
        const names = getLang() === 'ja' ? PET_NAMES_JA : PET_NAMES_EN;
        try { modsToast(petL(`ペットが進化した! → ${names[to]}`, `Your pet evolved! → ${names[to]}`)); } catch (_) {}
    }
    function petBuild() {
        if (_petEl) return;
        const st = document.createElement('style'); st.id = 'lolex-pet-style';
        st.textContent = `#lolex-pet{position:fixed;left:14px;bottom:14px;width:300px;height:150px;z-index:9990;pointer-events:none;font-family:sans-serif}
#lolex-pet canvas{position:absolute;bottom:0;image-rendering:pixelated;pointer-events:auto;cursor:pointer;width:72px;height:72px;filter:drop-shadow(0 4px 0 rgba(0,0,0,.18))}
html:not(.lolex-home) #lolex-pet canvas{width:56px;height:56px}
#lolex-pet-panel{position:absolute;left:0;bottom:96px;background:#fff;border:3px solid #000;border-radius:12px;padding:8px 12px;min-width:190px;display:none;pointer-events:auto;box-shadow:0 3px 0 rgba(0,0,0,.25);color:#000}
html.lolex-home #lolex-pet{left:0;right:0;width:auto;bottom:6px}
html.lolex-menu #lolex-pet{display:none!important}
html.lolex-pet-nogame:not(.lolex-home) #lolex-pet{display:none!important}`;
        document.head.appendChild(st);
        _petEl = document.createElement('div'); _petEl.id = 'lolex-pet';
        _petCv = document.createElement('canvas'); _petCv.width = 28; _petCv.height = 28; _petCv.style.left = '0px';
        _petPanel = document.createElement('div'); _petPanel.id = 'lolex-pet-panel';
        _petEl.appendChild(_petPanel); _petEl.appendChild(_petCv);
        (document.body || document.documentElement).appendChild(_petEl);
        _petCv.addEventListener('click', () => {
            _petHop = 12; petHeart(); petShowPanel();
            if (petLoad().stage === 0) _petCv.animate([{ transform: 'rotate(-12deg)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(0)' }], { duration: 350 });
        });
        petRedraw(true);
        setInterval(petAnim, 70);
    }
    function petAnim() {
        if (!_petEl || !_petEl.isConnected) return;
        const p = petLoad();
        // まばたき
        if (_petBlink > 0) _petBlink--; else if (Math.random() < 0.012) _petBlink = 3;
        if (Math.random() < 0.04 && p.stage === 5) _petPhase ^= 1;
        // 歩く(たまごは歩かない)
        const home = document.documentElement.classList.contains('lolex-home');
        const range = home ? Math.max(120, innerWidth - 72 - 24) : 190;
        if (_petX > range) _petX = range;
        if (p.stage > 0) {
            if (_petWalk > 0) { _petWalk--; _petX += _petDir * (p.stage === 1 ? 1.1 : 1.6); if (_petX < 0) { _petX = 0; _petDir = 1; } if (_petX > range) { _petX = range; _petDir = -1; } if (_petWalk === 0) _petPause = 25 + Math.random() * 60; }
            else { _petPause--; if (_petPause <= 0) { _petWalk = 20 + Math.random() * 40; if (Math.random() < 0.5) _petDir *= -1; } }
        }
        const walking = _petWalk > 0, t = performance.now() / 1000;
        const bob = walking ? Math.abs(Math.sin(t * 9)) * 5 : Math.sin(t * 2.2) * 1.5;
        if (_petHop > 0) _petHop--;
        const hop = _petHop > 0 ? Math.sin((12 - _petHop) / 12 * Math.PI) * 26 : 0;
        _petCv.style.left = _petX + 'px';
        _petCv.style.transform = `translateY(${-(bob + hop).toFixed(1)}px) scaleX(${_petDir})`;
        if (_petPanel) _petPanel.style.left = Math.max(0, Math.min(_petX - 20, home ? innerWidth - 230 : 110)) + 'px';
        petRedraw(false);
    }
    function petApply() {
        const on = petOn();
        document.documentElement.classList.toggle('lolex-pet-nogame', !petInGame() || petWorld());
        if (on) petBuild();
        else if (_petEl) { _petEl.remove(); _petEl = _petCv = _petPanel = null; _petDraw = ''; }
    }
    // 「プレイ中」だけ時間を数える(ホーム/エディター/設定画面などは数えない)
    setInterval(() => {
        if (!petOn() || document.visibilityState !== 'visible') return;
        const vis = (id) => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 5 && r.height > 5 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
        const html = document.documentElement.classList;
        if (html.contains('lolex-home') || html.contains('lolex-menu')) return;
        if (!(vis('hud') || vis('matchinfo') || vis('timer'))) return;
        const p = petLoad(); p.sec += 5;
        const ns = petStageFor(p.sec);
        if (ns > p.stage) { const from = p.stage; p.stage = ns; petSave(); petEvolveFx(from, ns); } else if (p.sec % 30 < 5) petSave(); 
    }, 5000);
    window.addEventListener('beforeunload', () => { if (_pet) petSave(); });
    function petReset() { _pet = null; try { localStorage.removeItem(PET_KEY); } catch (_) {} _petDraw = ''; if (_petEl) petRedraw(true); }
    setInterval(() => { if (petOn() && !_petEl) petApply(); }, 1500);

    // ---------- ミニマップ(真上から撮った1枚+プレイヤーの点) ----------
    const mm = { sky: new WeakSet(), r: null, scene: null, img: null, cx: 0, cz: 0, span: 1, sig: -1, seen: 0, stable: 0, cv: null, ctx: null, tick: 0, busy: false };
    // ---------- エディター/ホーム画面ではミニマップと入力表示を隠す ----------
    // エディターを開くと #editor-ui が表示される(プレイ中は存在しない/非表示)
    let _inEditor = false;
    const lxInEditor = () => _inEditor;
    (function lxEditorWatch() {
        const st = document.createElement('style');
        st.textContent = 'html.lolex-in-editor #lolex-minimap, html.lolex-in-editor #lolex-keydisplay { display: none !important; }';
        (document.head || document.documentElement).appendChild(st);
        setInterval(() => {
            // エディター(#editor-ui)かホーム(#home-screen)が表示されている間は「プレイ中ではない」
            const shown = (id) => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 30 && r.height > 20 && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05; };
            // スキン変更など、名前に skin/customize/shop/wardrobe を含む大きな表示物が出ている間も隠す
            const bigMenu = () => {
                try {
                    for (const e of document.querySelectorAll('[id*="skin" i],[id*="custom" i],[id*="shop" i],[id*="wardrobe" i],[class*="skin-screen" i],[class*="skin-menu" i],[class*="customiz" i]')) {
                        if (e.id && /^lolex/i.test(e.id)) continue;
                        if (!shown(e.id || '__none__') && !(e.offsetParent !== null)) continue;
                        const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
                        if (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05 && r.width > innerWidth * 0.4 && r.height > innerHeight * 0.4) return true;
                    }
                } catch (_) {}
                return false;
            };
            const home = shown('home-screen');
            const menu = shown('editor-ui') || shown('settings-screen') || shown('profile-panel') || bigMenu();
            const on = home || menu;
            const hl = document.documentElement.classList;
            hl.toggle('lolex-home', home && !menu); hl.toggle('lolex-menu', menu);
            if (on !== _inEditor) { _inEditor = on; hl.toggle('lolex-in-editor', on); }
        }, 400);
    })();
    // 空(スカイドーム)判定: 内向きの面、名前、巨大な球
    function mmIsSkyBase(o) {
        try {
            if (/sky|dome|cloud_?bg|stars?/i.test(o.name || '')) return true;
            const m = Array.isArray(o.material) ? o.material[0] : o.material;
            if (m && m.side === 1 /* BackSide */) return true;
            const g = o.geometry; if (g) { if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere && g.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 2500) return true; }
        } catch (_) {}
        return false;
    }
    function mmIsSky(o) { return mm.sky.has(o) || mmIsSkyBase(o); }
    // 形による空の判定: 平らでない大きな殻で、それより十分小さいメッシュ全部を内側に含み、その約1.8倍より大きいもの
    function mmDetectSky(scene) {
        const T = modsT, rows = [], v = new T.Vector3();
        scene.traverse(o => {
            if (!o.isMesh || !o.visible || mmIsSkyBase(o)) return;
            const b = new T.Box3().setFromObject(o); if (b.isEmpty()) return;
            const sz = b.getSize(new T.Vector3()); rows.push({ o, b, sz, ext: Math.max(sz.x, sz.z) });
        });
        if (rows.length < 2) return;
        for (const r of rows) {
            if (mm.sky.has(r.o) || r.sz.y < 0.25 * r.ext) continue;        // 平らな地面は対象外
            const U = new T.Box3(); let n = 0;
            for (const q of rows) if (q !== r && q.ext < 0.5 * r.ext) { U.union(q.b); n++; }
            if (!n || U.isEmpty()) continue;
            const us = U.getSize(v), inside = r.b.min.x <= U.min.x && r.b.max.x >= U.max.x && r.b.min.y <= U.min.y && r.b.max.y >= U.max.y && r.b.min.z <= U.min.z && r.b.max.z >= U.max.z;
            if (inside && r.ext > 1.8 * Math.max(us.x, us.z)) { mm.sky.add(r.o); console.log('[LOL.ex minimap] 空として除外:', r.o.name || r.o.type, r.sz.toArray().map(x => Math.round(x))); }
        }
    }
    function mmCountReal(scene) {
        mmDetectSky(scene); let n = 0; scene.traverse(o => { if (o.isMesh && !mmIsSky(o)) n++; }); return n; }
    function mmCapture(scene) {
        // ゲーム自身のレンダラーで、画面ではなく裏のバッファ(レンダーターゲット)に1回だけ描いて読み取る。
        // 別のレンダラー/GLコンテキストを作らないので、ゲーム側の描画の状態(水など)に影響しない。
        const T = modsT, r = mm.r; if (!T || !r) { console.log('[LOL.ex minimap] レンダラー未取得'); return false; }
        mmDetectSky(scene);
        const v = new T.Vector3(), box = new T.Box3(), hidden = [];
        scene.traverse(o => {
            if (o.isMesh && o.visible && mmIsSky(o)) { hidden.push(o); return; }
            if (o.isMesh && o.visible) { const b = new T.Box3().setFromObject(o); if (b.isEmpty()) return; b.getSize(v); if (Math.max(v.x, v.y, v.z) < 5000) box.union(b); }
            if (o.isPlayer && o.visible) hidden.push(o);
            if (o.userData && o.userData.lolexPet && o.visible) hidden.push(o);
        });
        if (box.isEmpty()) { console.log('[LOL.ex minimap] 撮影できる足場がありません'); return false; }
        const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
        const half = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 * 1.05 || 10;
        let R = 2048; try { R = Math.min(2048, (r.capabilities && r.capabilities.maxTextureSize) || 2048); } catch (_) {}
        const opts = { depthBuffer: true }; try { if (r.capabilities && r.capabilities.isWebGL2) opts.samples = 4; } catch (_) {}
        let rt = null;
        const prevRT = r.getRenderTarget ? r.getRenderTarget() : null, prevAuto = r.autoClear;
        const prevCol = new T.Color(); try { r.getClearColor(prevCol); } catch (_) {}
        const prevAlpha = r.getClearAlpha ? r.getClearAlpha() : 1;
        try {
            rt = new T.WebGLRenderTarget(R, R, opts);
            // RTへの描画は自動でsRGB化されないので、色空間を指定して見た目を画面と同じにする
            try { if (T.SRGBColorSpace) rt.texture.colorSpace = T.SRGBColorSpace; else if (T.sRGBEncoding) rt.texture.encoding = T.sRGBEncoding; } catch (_) {}
            // カメラは足場の一番高い所のすぐ上(空の天井より低い=空の内側)に置き、奥行きも足場の高さの範囲に絞る。
            // こうすると、カメラより低い位置にある空や、足場より下の空の下半分は写らない
            const hgt = Math.max(1, box.max.y - box.min.y), camY = box.max.y + Math.max(2, hgt * 0.02);
            const cam = new T.OrthographicCamera(-half, half, half, -half, 0.1, camY - box.min.y + Math.max(5, hgt * 0.05));
            cam.position.set(cx, camY, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz);
            hidden.forEach(o => { o.visible = false; });
            r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.autoClear = true;
            (r.__lolexOrigRender || r.render).call(r, scene, cam);
            const buf = new Uint8Array(R * R * 4); r.readRenderTargetPixels(rt, 0, 0, R, R, buf);
            const out = document.createElement('canvas'); out.width = out.height = R;
            const id = out.getContext('2d').createImageData(R, R), row = R * 4;
            for (let y = 0; y < R; y++) id.data.set(buf.subarray((R - 1 - y) * row, (R - y) * row), y * row);   // 上下反転
            out.getContext('2d').putImageData(id, 0, 0);
            mm.img = out; mm.cx = cx; mm.cz = cz; mm.span = half * 2;
            console.log('[LOL.ex minimap] captured ' + JSON.stringify({ real: mmCountReal(scene), size: R, center: [+cx.toFixed(1), +cz.toFixed(1)], span: +(half * 2).toFixed(1), y: [+box.min.y.toFixed(1), +box.max.y.toFixed(1)] }));
        } catch (e) { console.warn('[LOL.ex minimap]', e); return false; }
        finally {
            hidden.forEach(o => { o.visible = true; });
            try { r.setRenderTarget(prevRT); r.setClearColor(prevCol, prevAlpha); r.autoClear = prevAuto; } catch (_) {}
            try { rt && rt.dispose(); } catch (_) {}
        }
        return true;
    }
    function mmEnsureCanvas() {
        if (mm.cv && mm.cv.isConnected) return mm.cv;
        const c = document.createElement('canvas'); c.id = 'lolex-minimap';
        c.style.cssText = 'position:fixed;right:14px;top:70px;z-index:2147483000;pointer-events:none;border:2px solid #19f4ff;box-shadow:0 0 12px #19f4ff,inset 0 0 14px rgba(25,244,255,.25);background:#000;opacity:.92';
        document.body.appendChild(c); mm.cv = c; mm.ctx = c.getContext('2d'); return c;
    }
    function mmFrame(scene, lp, rr) {
        if (rr) mm.r = rr;
        if (!M.minimap || lxInEditor()) { if (mm.cv) mm.cv.style.display = 'none'; return; }
        if (!document.body) return;
        const T = modsT;
        // シーンが替わった/中身が大きく変わったら、少し待って撮り直す
        if (mm.scene !== scene) { mm.scene = scene; mm.img = null; mm.sig = -1; mm.seen = 0; }
        mm.seen++;
        if (mm.seen % 180 === 1) {
            const n = mmCountReal(scene);
            if (n !== mm.sig) { mm.sig = n; mm.stable = 0; } else mm.stable++;
            if (n >= 3 && mm.stable === 1 && !mm.busy && (!mm.img || mm.shotSig !== n)) { mm.busy = true; try { if (mmCapture(scene)) mm.shotSig = n; } finally { mm.busy = false; } }
        }
        if (!mm.img) { if (mm.cv) mm.cv.style.display = 'none'; return; }
        const now = performance.now(); if (document.hidden || (mm.cv && mm.cv.style.display !== 'none' && now - (mm.last || 0) < 50)) return; mm.last = now;
        const c = mmEnsureCanvas(), CS = Math.max(100, Math.min(360, M.mmSize | 0)), dpr = Math.min(3, window.devicePixelRatio || 1), S = Math.round(CS * dpr);
        if (c.width !== S || c.height !== S) { c.width = c.height = S; }
        for (const k of ['width', 'height', 'min-width', 'max-width', 'min-height', 'max-height']) c.style.setProperty(k, CS + 'px', 'important');
        c.style.setProperty('aspect-ratio', '1 / 1', 'important'); c.style.setProperty('box-sizing', 'border-box', 'important'); c.style.setProperty('left', 'auto', 'important'); c.style.setProperty('bottom', 'auto', 'important'); c.style.setProperty('transform', 'none', 'important');
        c.style.display = '';
        const g = mm.ctx; g.clearRect(0, 0, S, S); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'; const K = S / CS, Z = Math.max(0.05, Math.min(1, M.mmZoom || 0.25));
        // 自分を中心に、地図全体のZ倍の範囲だけを映す(範囲外は黒)
        const cxw = lp ? lp.position.x : mm.cx, czw = lp ? lp.position.z : mm.cz, view = mm.span * Z, R = mm.img.width;
        const sx = ((cxw - mm.cx) / mm.span + 0.5) * R - view / mm.span * R / 2, sy = ((czw - mm.cz) / mm.span + 0.5) * R - view / mm.span * R / 2, sw = view / mm.span * R;
        g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
        const ix0 = Math.max(0, sx), iy0 = Math.max(0, sy), ix1 = Math.min(R, sx + sw), iy1 = Math.min(R, sy + sw);
        if (ix1 > ix0 && iy1 > iy0) g.drawImage(mm.img, ix0, iy0, ix1 - ix0, iy1 - iy0, (ix0 - sx) / sw * S, (iy0 - sy) / sw * S, (ix1 - ix0) / sw * S, (iy1 - iy0) / sw * S);
        const pos = (o) => [((o.position.x - cxw) / view + 0.5) * S, ((o.position.z - czw) / view + 0.5) * S];
        for (const o of scene.children) {
            if (!o.isPlayer || o === lp) continue;
            const [x, y] = pos(o); if (x < -6 || y < -6 || x > S + 6 || y > S + 6) continue; g.fillStyle = '#19f4ff'; g.beginPath(); g.arc(x, y, 3.2 * K, 0, 7); g.fill();
        }
        if (lp) {
            const [x, y] = pos(lp); let fx = 0, fz = 1;
            try { const d = new T.Vector3(0, 0, 1).applyEuler(lp.input.direction); fx = d.x; fz = d.z; } catch (_) {}
            const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
            // 視線: 左右に広がる半透明の扇形
            const ang = Math.atan2(fz, fx), len = 44 * K, half = 0.62;
            const grad = g.createRadialGradient(x, y, 4 * K, x, y, len);
            grad.addColorStop(0, 'rgba(255,225,77,.55)'); grad.addColorStop(1, 'rgba(255,225,77,0)');
            g.fillStyle = grad; g.beginPath(); g.moveTo(x, y); g.arc(x, y, len, ang - half, ang + half); g.closePath(); g.fill();
            // 自分: ビーンの顔(青い丸+白い顔+黒い目)
            const r = 9 * K;
            g.shadowColor = '#19f4ff'; g.shadowBlur = 6 * K;
            g.fillStyle = '#1b63c6'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.shadowBlur = 0;
            g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, r * 0.78, r * 0.68, 0, 0, 7); g.fill();
            g.fillStyle = '#111'; for (const dx of [-0.3, 0.3]) { g.beginPath(); g.ellipse(x + dx * r, y, r * 0.11, r * 0.22, 0, 0, 7); g.fill(); }
        }
    }

    // ---------- 一人称視点 ----------
    const FPV_FOV = 100;   // 一人称視点のときのFOV
    let _fpvWasOn = false, _fpvNearSet = false;
    function modsApplyFPV(p, camera) {
        const T = modsT, dir = p.input.direction;
        const flat = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(0, dir.y, 0, 'YXZ'));
        camera.position.copy(p.position);
        camera.position.y += M.fpvEyeY;
        camera.position.addScaledVector(flat, M.fpvFwd);
        const look = camera.position.clone().add(new T.Vector3(0, 0, 1).applyEuler(dir));
        camera.up.set(0, 1, 0);
        camera.lookAt(look);
        if (camera.near !== 0.03 || camera.fov !== FPV_FOV) { camera.near = 0.03; camera.fov = FPV_FOV; camera.updateProjectionMatrix(); }
        _fpvNearSet = true;
    }

    // ---------- FOV ----------
    function modsApplyFOV(camera) {
        if (M.fovOn) {
            const f = Math.max(10, Math.min(170, M.fov));
            if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
        } else if (_fovWasOn) {
            let g = 75; try { g = parseFloat(localStorage.getItem('FOV')) || 75; } catch (_) {}
            camera.fov = g; camera.updateProjectionMatrix();
        }
        _fovWasOn = M.fovOn;
    }
    let _fovWasOn = false;

    // ---------- 骨スケール(頭・手・足) ----------
    const MODS_GROUPS = [['head', /head$/i], ['hand', /hand$/i], ['foot', /foot$/i]];
    let _bonesEver = false;
    const _boneTouched = new Set();
    function modsBoneGroups(p) {
        if (p.__lolexBones) return p.__lolexBones;
        const g = { head: [], hand: [], foot: [] };
        const bones = (p.skeleton && p.skeleton.bones) || [];
        for (const b of bones) for (const [k, re] of MODS_GROUPS) if (re.test(b.name)) g[k].push(b);
        p.__lolexBones = g;
        return g;
    }
    function modsSetBone(b, f) {
        let base;
        if (b.__lxLast && b.scale.equals(b.__lxLast)) base = b.__lxBase;   // アニメが上書きしていなければ前回の元値
        else base = b.scale.clone();
        b.__lxBase = base;
        b.scale.copy(base).multiplyScalar(f);
        b.__lxLast = b.scale.clone();
        b.updateMatrixWorld(true);
    }
    function modsApplyBones(scene, lp) {
        const fpvHead = M.fpv && M.fpvHideHead;
        const active = M.head !== 1 || M.hand !== 1 || M.foot !== 1 || fpvHead || _fpvWasOn;
        if (!active && !_bonesEver) return;
        let list;
        if (M.target === 'all') list = scene.children.filter(o => o.isPlayer && o.skeleton);
        else list = lp && lp.skeleton ? [lp] : [];
        for (const p of list) {
            const g = modsBoneGroups(p);
            const isMe = p === lp;
            _boneTouched.add(p);
            for (const k of ['head', 'hand', 'foot']) {
                const f = (k === 'head' && fpvHead && isMe) ? 0.001 : M[k];
                for (const b of g[k]) if (f !== 1 || b.__lxLast) modsSetBone(b, f);
            }
        }
        // 対象から外れた(別人と誤認していた/対象を「自分だけ」に戻した)プレイヤーの骨は元の大きさに戻す
        for (const p of Array.from(_boneTouched)) {
            if (list.indexOf(p) !== -1) continue;
            if (!p.parent) { _boneTouched.delete(p); continue; }
            const g = modsBoneGroups(p);
            for (const k of ['head', 'hand', 'foot']) for (const b of g[k]) if (b.__lxLast) modsSetBone(b, 1);
            _boneTouched.delete(p);
        }
        if (active) _bonesEver = true;
    }
    MW.lolexBoneNames = () => {
        const p = MW.__lolexPlayer;
        if (!p || !p.skeleton) { console.log('[LOL.ex] プレイヤー未検出。試合に入ってから実行してください'); return; }
        console.log('[LOL.ex] bones:', p.skeleton.bones.map(b => b.name));
    };

    // ---------- 画面エフェクト(CSS) + ドット絵 ----------
    const MODS_FILTERS = {
        none: () => '',
        gray: () => 'grayscale(1)',
        sepia: () => 'sepia(1)',
        neon: () => 'saturate(2.4) contrast(1.25) brightness(1.05)',
        invert: () => 'invert(1)',
        cold: () => 'hue-rotate(180deg) saturate(1.4)',
        psyche: tt => `hue-rotate(${(tt * 90) % 360}deg) saturate(2.2)`,
        drunk: tt => `blur(${(1.2 + Math.sin(tt * 1.3)).toFixed(2)}px) hue-rotate(${Math.sin(tt * 0.7) * 25}deg)`,
    };
    function modsApplyStyle() {
        const c = modsMainCanvas();
        if (!c) return;
        const tt = (performance.now() - modsT0) / 1000;
        let ang = M.rot + (M.spin ? tt * M.spin : 0);
        if (M.filter === 'drunk') ang += Math.sin(tt * 0.9) * 4;
        let tf = '';
        if (M.flipX) tf += ' scaleX(-1)';
        if (M.flipY) tf += ' scaleY(-1)';
        if (ang) {
            const rad = ang * Math.PI / 180, cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
            const W = window.innerWidth, H = window.innerHeight;
            const k = Math.max(cs + (W / H) * sn, cs + (H / W) * sn);
            tf += ` rotate(${ang}deg) scale(${k.toFixed(3)})`;
        }
        tf = tf.trim();
        const fl = (MODS_FILTERS[M.filter] || MODS_FILTERS.none)(tt);
        const px = M.pixel < 100 ? 'pixelated' : '';
        if (c.style.transform !== tf) c.style.transform = tf;
        if (c.style.filter !== fl) c.style.filter = fl;
        if (c.style.imageRendering !== px) c.style.imageRendering = px;
    }
    (function modsLoop() { try { modsApplyStyle(); } catch (_) {} requestAnimationFrame(modsLoop); })();

    const modsPixelFactor = () => Math.max(0.03, Math.min(1, M.pixel / 100));
    function modsSyncPixel() {
        for (const r of modsRenderers) {
            if (!modsBasePR.has(r) || !r.domElement || !r.domElement.isConnected) continue;
            const want = modsIsMain(r) ? modsPixelFactor() : 1;
            if (modsLastF.get(r) !== want) r.setPixelRatio(modsBasePR.get(r));
        }
    }
    setInterval(modsSyncPixel, 500);

    // ---------- インスタントリプレイ ----------
    const rp = { canvas: null, stream: null, comp: null, cctx: null, ov: null, octx: null, lastOv: 0,
                 compose: false, frames: 0, lastFrame: 0, startedAt: 0, slots: [], stagger: null, tick: null };
    // 画質プリセット: 録画の負荷(エンコード+コピー)は「解像度×fps」にほぼ比例するので、既定は軽め
    const RP_Q = { light: { fps: 30, scale: 0.5, ov: 8 }, standard: { fps: 30, scale: 0.75, ov: 10 }, high: { fps: 60, scale: 1, ov: 20 } };
    const rpQ = () => RP_Q[M.replayQ] || RP_Q.standard;
    // H.264(多くのPCでハード圧縮)を最優先。VP9のソフト圧縮が一番重いので最後に回す
    const rpSup = (list) => list.find(m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
    const rpMp4  = rpSup(['video/mp4;codecs=avc1', 'video/mp4;codecs=h264', 'video/mp4']);
    const rpWebm = rpSup(['video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm']);   // H.264入りWebMは再生できないプレイヤーが多いので避ける
    const rpPickMime = () => (M.replayFmt === 'webm' || window.__lolexAudio ? (rpWebm || rpMp4) : (rpMp4 || rpWebm));   // MP4が使えない環境は自動でWebM
    let rpMime = rpPickMime();
    const rpExt = () => (rpMime && rpMime.indexOf('mp4') !== -1 ? 'mp4' : 'webm');

    function rpEffOpacity(e0) {
        let o = 1;
        for (let e = e0; e && e.nodeType === 1; e = e.parentElement) { const v = parseFloat(getComputedStyle(e).opacity); if (!isNaN(v)) o *= v; }
        return o;
    }
    function rpVisible(e) {
        if (e.checkVisibility) return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true });
        const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden';
    }
    const rpIgnored = e => e.tagName === 'OPTION' || e.tagName === 'SCRIPT' || e.tagName === 'STYLE' || e.id === 'lolex-mods-toast';
    function rpSameOrigin(src) {
        try { const u = new URL(src, location.href); return u.origin === location.origin || u.protocol === 'data:' || u.protocol === 'blob:'; } catch (_) { return false; }
    }
    const rpImgCache = new Map();
    function rpGetImg(src) {
        let ent = rpImgCache.get(src);
        if (ent) return ent.ok ? ent.img : null;
        ent = { img: new Image(), ok: false };
        rpImgCache.set(src, ent);
        if (rpImgCache.size > 150) rpImgCache.delete(rpImgCache.keys().next().value);
        if (!rpSameOrigin(src)) ent.img.crossOrigin = 'anonymous';   // CORSが通る画像だけ使う(通らないと録画が壊れるので読み込み失敗扱い)
        ent.img.onload = () => { ent.ok = true; };
        ent.img.onerror = () => { ent.ok = false; };
        ent.img.src = src;
        return null;
    }
    function rpSplitTop(s) {
        const out = []; let d = 0, cur = '';
        for (const ch of s) { if (ch === '(') d++; else if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }
    function rpPath(o, x, y, w, h, r) { o.beginPath(); if (o.roundRect && r > 0) o.roundRect(x, y, w, h, r); else o.rect(x, y, w, h); }
    function rpLinearGradient(o, arg, x, y, w, h) {
        const parts = rpSplitTop(arg); let ang = 180;
        const m0 = parts[0] || '';
        if (/^to\s/.test(m0)) {
            const map = { 'top': 0, 'right': 90, 'bottom': 180, 'left': 270, 'top right': 45, 'right top': 45, 'bottom right': 135, 'right bottom': 135, 'bottom left': 225, 'left bottom': 225, 'top left': 315, 'left top': 315 };
            const d = m0.replace(/^to\s+/, '').trim(); ang = map[d] != null ? map[d] : 180; parts.shift();
        } else if (/^-?[\d.]+(deg|turn|rad)/.test(m0)) {
            const v = parseFloat(m0); ang = /turn/.test(m0) ? v * 360 : /rad/.test(m0) ? v * 180 / Math.PI : v; parts.shift();
        }
        const th = ang * Math.PI / 180, dx = Math.sin(th), dy = -Math.cos(th);
        const L = Math.abs(w * dx) + Math.abs(h * dy), cx = x + w / 2, cy = y + h / 2;
        const g = o.createLinearGradient(cx - dx * L / 2, cy - dy * L / 2, cx + dx * L / 2, cy + dy * L / 2);
        const stops = parts.map(p => { const m = /^(.*?)(?:\s+(-?[\d.]+)%)?$/.exec(p); return { c: m[1].trim(), p: m[2] != null ? parseFloat(m[2]) / 100 : null }; });
        stops.forEach((s, i) => { if (s.p == null) s.p = stops.length === 1 ? 0 : i / (stops.length - 1); });
        stops.forEach(s => { try { g.addColorStop(Math.max(0, Math.min(1, s.p)), s.c); } catch (_) {} });
        return g;
    }
    function rpBgLayers(cs, x, y, w, h, rad, k) {
        const o = rp.octx, imgs = rpSplitTop(cs.backgroundImage || 'none');
        const sizes = rpSplitTop(cs.backgroundSize || 'auto'), px = rpSplitTop(cs.backgroundPositionX || '0%'), py = rpSplitTop(cs.backgroundPositionY || '0%');
        for (let i = imgs.length - 1; i >= 0; i--) {   // 最後のレイヤーが一番下
            const layer = imgs[i]; if (!layer || layer === 'none') continue;
            o.save(); rpPath(o, x, y, w, h, rad); o.clip();
            let m;
            if ((m = /^url\((['"]?)(.*)\1\)$/.exec(layer))) {
                let src; try { src = new URL(m[2], location.href).href; } catch (_) { o.restore(); continue; }
                const img = rpGetImg(src);
                if (img && img.naturalWidth) {
                    const iw = img.naturalWidth, ih = img.naturalHeight, sz = sizes[i % sizes.length].trim();
                    let dw, dh;
                    if (sz === 'cover') { const s = Math.max(w / iw, h / ih); dw = iw * s; dh = ih * s; }
                    else if (sz === 'contain') { const s = Math.min(w / iw, h / ih); dw = iw * s; dh = ih * s; }
                    else {
                        const t = sz.split(/\s+/), cv = (v, base) => (/%$/.test(v) ? parseFloat(v) / 100 * base : /px$/.test(v) ? parseFloat(v) * k.sx : null);
                        dw = t[0] && t[0] !== 'auto' ? cv(t[0], w) : null; dh = t[1] && t[1] !== 'auto' ? cv(t[1], h) : null;
                        if (dw == null && dh == null) { dw = iw * k.sx; dh = ih * k.sy; } else if (dw == null) dw = dh * iw / ih; else if (dh == null) dh = dw * ih / iw;
                    }
                    const pv = (v, free, sc) => (/%$/.test(v) ? parseFloat(v) / 100 * free : /px$/.test(v) ? parseFloat(v) * sc : 0);
                    const ox = pv(px[i % px.length].trim(), w - dw, k.sx), oy = pv(py[i % py.length].trim(), h - dh, k.sy);
                    try { o.drawImage(img, x + ox, y + oy, dw, dh); } catch (_) {}
                }
            } else if ((m = /^(?:repeating-)?linear-gradient\((.*)\)$/.exec(layer))) {
                try { o.fillStyle = rpLinearGradient(o, m[1], x, y, w, h); o.fillRect(x, y, w, h); } catch (_) {}
            }
            o.restore();
        }
    }
    function rpDrawText(n, cs, k) {
        const o = rp.octx, raw = n.textContent; if (!raw.trim()) return;
        const range = document.createRange(); range.selectNodeContents(n);
        const rects = range.getClientRects(); if (!rects.length) return;
        o.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * k.sx}px ${cs.fontFamily}`;
        try { o.letterSpacing = ((parseFloat(cs.letterSpacing) || 0) * k.sx) + 'px'; } catch (_) {}
        const fill = cs.webkitTextFillColor && cs.webkitTextFillColor !== 'rgba(0, 0, 0, 0)' ? cs.webkitTextFillColor : cs.color;
        o.fillStyle = fill; o.textBaseline = 'middle'; o.textAlign = 'left';
        const sh = /(rgba?\([^)]+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?/.exec(cs.textShadow || '');
        if (sh) { o.shadowColor = sh[1]; o.shadowOffsetX = parseFloat(sh[2]) * k.sx; o.shadowOffsetY = parseFloat(sh[3]) * k.sy; o.shadowBlur = (parseFloat(sh[4]) || 0) * k.sx; }
        const tf = (s) => (cs.textTransform === 'uppercase' ? s.toUpperCase() : cs.textTransform === 'lowercase' ? s.toLowerCase() : s);
        const sw = parseFloat(cs.webkitTextStrokeWidth) || 0;
        const put = (s, left, midY) => {
            const X = (left - k.ox) * k.sx, Y = (midY - k.oy) * k.sy;
            o.fillText(s, X, Y);
            if (sw > 0) { o.shadowColor = 'transparent'; o.lineWidth = sw * k.sx; o.lineJoin = 'round'; o.strokeStyle = cs.webkitTextStrokeColor; o.strokeText(s, X, Y); if (sh) o.shadowColor = sh[1]; }
        };
        if (rects.length <= 1 || raw.length > 400) {
            const r = rects[0]; put(tf(raw.replace(/\s+/g, ' ').trim()), r.left, (r.top + r.bottom) / 2);
        } else {   // 折り返した文章は、行ごとに描く
            const lines = new Map(), re = /\S+/g; let m;
            while ((m = re.exec(raw))) {
                range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
                const r = range.getClientRects()[0]; if (!r) continue;
                const key = Math.round((r.top + r.bottom) / 4); let ln = lines.get(key);
                if (!ln) { ln = { left: r.left, mid: (r.top + r.bottom) / 2, words: [] }; lines.set(key, ln); }
                ln.words.push(m[0]);
            }
            lines.forEach(ln => put(tf(ln.words.join(' ')), ln.left, ln.mid));
        }
        o.shadowColor = 'transparent'; o.shadowBlur = 0; o.shadowOffsetX = o.shadowOffsetY = 0;
    }
    const rpSvgCache = new Map();
    function rpDrawSvg(e, cs, x, y, w, h) {
        let str; try { const c = e.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.removeAttribute('style'); c.removeAttribute('class'); c.setAttribute('width', Math.max(1, Math.round(w))); c.setAttribute('height', Math.max(1, Math.round(h))); str = new XMLSerializer().serializeToString(c).replace(/currentColor/g, cs.color); } catch (_) { return; }
        let ent = rpSvgCache.get(str);
        if (!ent) { ent = { img: new Image(), ok: false }; rpSvgCache.set(str, ent); if (rpSvgCache.size > 60) rpSvgCache.delete(rpSvgCache.keys().next().value); ent.img.onload = () => { ent.ok = true; }; ent.img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str); }
        if (ent.ok) { try { rp.octx.drawImage(ent.img, x, y, w, h); } catch (_) {} }
    }
    function rpWalk(e, k, csIn) {
        const o = rp.octx;
        if (rpIgnored(e) || !rpVisible(e)) return;
        const rect = e.getBoundingClientRect(), cs = csIn || getComputedStyle(e);
        if (e === rp.canvas) return;
        const op = Math.max(0, Math.min(1, rpEffOpacity(e)));
        let clipped = false;
        if (op > 0 && (rect.width > 0 || rect.height > 0)) {
            o.globalAlpha = op;
            const x = (rect.left - k.ox) * k.sx, y = (rect.top - k.oy) * k.sy, w = rect.width * k.sx, h = rect.height * k.sy;
            const rad = (parseFloat(cs.borderTopLeftRadius) || 0) * k.sx;
            const hasMain = rp.canvas && e.contains(rp.canvas);
            const bg = cs.backgroundColor;
            if (!hasMain) {
                if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
                    const bs = /(rgba?\([^)]+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+([\d.]+)px)?/.exec(cs.boxShadow && cs.boxShadow !== 'none' && !/inset/.test(cs.boxShadow) ? cs.boxShadow : '');
                    if (bs) { o.shadowColor = bs[1]; o.shadowOffsetX = parseFloat(bs[2]) * k.sx; o.shadowOffsetY = parseFloat(bs[3]) * k.sy; o.shadowBlur = (parseFloat(bs[4]) || 0) * k.sx; }
                    o.fillStyle = bg; rpPath(o, x, y, w, h, rad); o.fill();
                    o.shadowColor = 'transparent'; o.shadowBlur = 0; o.shadowOffsetX = o.shadowOffsetY = 0;
                }
                if (cs.backgroundImage && cs.backgroundImage !== 'none') rpBgLayers(cs, x, y, w, h, rad, k);
            }
            // 枠線(4辺それぞれ)
            const bws = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map(v => parseFloat(v) || 0);
            const bst = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle], bco = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
            const same = bws.every(v => v === bws[0]) && bco.every(v => v === bco[0]) && bst.every(v => v === bst[0]);
            if (same) {
                const bw = bws[0];
                if (bw > 0 && bst[0] !== 'none' && bco[0] !== 'rgba(0, 0, 0, 0)') {
                    o.strokeStyle = bco[0]; o.lineWidth = bw * k.sx; rpPath(o, x + bw * k.sx / 2, y + bw * k.sy / 2, w - bw * k.sx, h - bw * k.sy, Math.max(0, rad - bw * k.sx / 2)); o.stroke();
                }
            } else {
                const sides = [[x, y, w, bws[0] * k.sy], [x + w - bws[1] * k.sx, y, bws[1] * k.sx, h], [x, y + h - bws[2] * k.sy, w, bws[2] * k.sy], [x, y, bws[3] * k.sx, h]];
                sides.forEach((s, i) => { if (bws[i] > 0 && bst[i] !== 'none' && bco[i] !== 'rgba(0, 0, 0, 0)') { o.fillStyle = bco[i]; o.fillRect(s[0], s[1], s[2], s[3]); } });
            }
            const tag = e.tagName;
            if (tag === 'IMG' && e.complete && e.naturalWidth) {
                const src = e.currentSrc || e.src;
                let im = null; if (rpSameOrigin(src)) im = e; else { const c = rpGetImg(src); if (c && c.naturalWidth) im = c; }
                if (im) {
                    const fit = cs.objectFit, iw = e.naturalWidth, ih = e.naturalHeight;
                    try {
                        if (fit === 'cover' || fit === 'contain') {
                            const s = fit === 'cover' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih), dw = iw * s, dh = ih * s;
                            o.save(); rpPath(o, x, y, w, h, rad); o.clip(); o.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); o.restore();
                        } else if (rad > 0) { o.save(); rpPath(o, x, y, w, h, rad); o.clip(); o.drawImage(im, x, y, w, h); o.restore(); }
                        else o.drawImage(im, x, y, w, h);
                    } catch (_) {}
                }
            } else if (tag === 'CANVAS') {
                if (/^lolex/.test(e.id || '')) { try { o.drawImage(e, x, y, w, h); } catch (_) {} }   // 他のcanvasは汚染(taint)や副作用の恐れがあるので、LOL.exのミニマップだけ
            } else if (tag.toLowerCase() === 'svg') {
                rpDrawSvg(e, cs, x, y, w, h); o.globalAlpha = 1; return;
            } else if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.value && !/^(password|checkbox|radio|range|color|file|button|submit)$/.test(e.type || '')) {
                const pl = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.borderLeftWidth) || 0);
                o.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * k.sx}px ${cs.fontFamily}`; o.fillStyle = cs.color; o.textBaseline = 'middle'; o.textAlign = 'left';
                o.save(); rpPath(o, x, y, w, h, 0); o.clip(); o.fillText(e.value, x + pl * k.sx, y + h / 2); o.restore();
            }
            for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) rpDrawText(n, cs, k);
            o.globalAlpha = 1;
            if ((cs.overflowX !== 'visible' || cs.overflowY !== 'visible') && w > 0 && h > 0) { o.save(); rpPath(o, x, y, w, h, rad); o.clip(); clipped = true; }
        }
        const kids = e.children;
        if (kids.length) {
            const list = []; let sort = false;
            for (let i = 0; i < kids.length; i++) {
                const c = kids[i], ccs = getComputedStyle(c); let z = 0;
                if (ccs.position !== 'static') { const zi = parseInt(ccs.zIndex, 10); z = isNaN(zi) ? 0.5 : zi; sort = true; }
                list.push({ c, ccs, z, i });
            }
            if (sort) list.sort((a, b) => (a.z - b.z) || (a.i - b.i));   // 重なり順(z-index)を反映
            for (const it of list) rpWalk(it.c, k, it.ccs);
        }
        if (clipped) o.restore();
    }
    function rpUpdateOverlay() {
        const c = rp.canvas, w = c.width, h = c.height;
        if (rp.ov.width !== w || rp.ov.height !== h) { rp.ov.width = w; rp.ov.height = h; }
        rp.octx.clearRect(0, 0, w, h);
        const br = c.getBoundingClientRect();
        const k = { sx: w / br.width, sy: h / br.height, ox: br.left, oy: br.top };
        Array.from(document.body.children).forEach(el => rpWalk(el, k));
    }
    function rpComposeFrame() {
        const q = rpQ(), now = performance.now();
        if (now - rp.lastFrame < 1000 / q.fps - 3) return;   // 録画fpsに間引く(60fps描画でも30fps録画なら半分で済む)
        rp.lastFrame = now;
        const c = rp.canvas, W = rp.comp.width, H = rp.comp.height;   // 録画中は映像サイズを固定(途中で変わるとMP4が壊れる)
        const k = Math.min(W / c.width, H / c.height), w = Math.round(c.width * k), h = Math.round(c.height * k), x0 = Math.round((W - w) / 2), y0 = Math.round((H - h) / 2);
        if (x0 || y0) rp.cctx.clearRect(0, 0, W, H);
        rp.cctx.drawImage(c, x0, y0, w, h);            // 描画直後なのでWebGLの中身が読める
        if (M.replayUI) {
            if (now - rp.lastOv >= 1000 / q.ov) { rp.lastOv = now; rpUpdateOverlay(); }
            rp.cctx.drawImage(rp.ov, x0, y0, w, h);
        }
        rp.frames++;
    }
    function rpStartSlot() {
        const chunks = [];
        const rec = new MediaRecorder(rp.stream, { mimeType: rpMime, videoBitsPerSecond: M.replayMbps * 1e6 * Math.min(1, rpQ().scale * rpQ().scale * 1.3) });
        rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onerror = (e) => { console.warn('[LOL.ex replay] 録画エラー: 録り直します', e && e.error); if (rp.slots.some(x => x.rec === rec) && !rp.manual) setTimeout(rpRestart, 500); };   // エンコーダ失敗で録画が止まったままにならないように
        rec.start(1000);
        const slot = { rec, chunks, start: performance.now() };
        rp.slots.push(slot);
        return slot;
    }
    function rpStopSlot(s) {
        try { s.rec.ondataavailable = null; if (s.rec.state !== 'inactive') s.rec.stop(); } catch (_) {}
        rp.slots = rp.slots.filter(x => x !== s);
    }
    function rpStopAll() {
        clearTimeout(rp.stagger); clearInterval(rp.tick);
        rp.slots.slice().forEach(rpStopSlot);
        if (rp.stream) { rp.stream.getVideoTracks().forEach(x => x.stop()); rp.stream = null; }   // 音声トラックは使い回すので止めない
        rp.canvas = null;
    }
    function rpStartAll() {
        if ((!M.replayOn && !rp.manual) || !rpMime) return;
        rp.canvas = modsMainCanvas();
        if (rp.compose && !M.replayUI && rpQ().scale >= 1) rp.compose = false;   // UI合成も縮小も不要なら、コピーせずキャンバスを直接録画
        if (!rp.canvas) { rp.stagger = setTimeout(rpStartAll, 1000); return; }
        try {
            if (rp.compose) {
                rp.comp = rp.comp || document.createElement('canvas'); rp.cctx = rp.cctx || rp.comp.getContext('2d');
                rp.ov = rp.ov || document.createElement('canvas'); rp.octx = rp.octx || rp.ov.getContext('2d');
                rp.comp.width = Math.max(2, Math.round(rp.canvas.width * rpQ().scale)); rp.comp.height = Math.max(2, Math.round(rp.canvas.height * rpQ().scale)); rp.frames = 0;
                rp.stream = rp.comp.captureStream(rpQ().fps);
            } else {
                rp.stream = rp.canvas.captureStream(rpQ().fps);
            }
            if (window.__lolexAudio) window.__lolexAudio.dest.stream.getAudioTracks().forEach(tr => rp.stream.addTrack(tr));
        } catch (e) { console.error('[LOL.ex replay]', e); return; }
        rp.startedAt = performance.now(); rp.size = rp.canvas.width + 'x' + rp.canvas.height;
        rpStartSlot();
        if (!rp.manual) rp.stagger = setTimeout(() => { if (M.replayOn) rpStartSlot(); }, M.replayMin * 1000);
        rp.tick = setInterval(rpTick, 1000);
    }
    function rpRestart() { rpStopAll(); rp.compose = true; rpStartAll(); }
    function rpTick() {
        if (rp.canvas && rp.canvas.isConnected && !rp.manual) {
            // 小さいcanvas(ロビーのアバター等)を録画していて、ゲーム本体のcanvasが出てきたら、そちらに切り替える
            const mc = modsMainCanvas(), full = window.innerWidth * 0.8;
            if (mc && mc !== rp.canvas && mc.clientWidth >= full && rp.canvas.clientWidth < full) { rpRestart(); return; }
        }
        if (!rp.canvas || !rp.canvas.isConnected) { if (rp.manual) { rpManualStop(true); } else rpRestart(); return; }
        if (!rp.compose && !rp.manual && rp.size !== rp.canvas.width + 'x' + rp.canvas.height) { rpRestart(); return; }   // 直接録画は画面サイズが変わったら録り直す
        if (rp.compose && rp.frames === 0 && performance.now() - rp.startedAt > 5000) {
            console.warn('[LOL.ex replay] 合成フレームが来ないため、キャンバスのみ録画に切り替えます');
            rpStopAll(); rp.compose = false; rpStartAll(); return;
        }
        const now = performance.now();
        if (!rp.manual) for (const s of rp.slots.slice()) if (now - s.start >= M.replayMin * 2000) { rpStopSlot(s); rpStartSlot(); }
        modsUpdateReplayStatus();
    }
    // ---------- MP4の整形: ブラウザが出す「細切れMP4」を、長さ・シークバーが正しく出る通常のMP4に直す ----------
    function rpFixMp4(buf) {
        const u = new Uint8Array(buf), dv = new DataView(buf);
        const rd32 = (o) => dv.getUint32(o), rd64 = (o) => dv.getUint32(o) * 4294967296 + dv.getUint32(o + 4);
        const type = (o) => String.fromCharCode(u[o + 4], u[o + 5], u[o + 6], u[o + 7]);
        const kids = (o, end) => { const r = []; while (o + 8 <= end) { let sz = rd32(o), h = 8; if (sz === 1) { sz = rd64(o + 8); h = 16; } else if (sz === 0) sz = end - o; if (sz < h || o + sz > end) break; r.push({ t: type(o), o, h, e: o + sz }); o += sz; } return r; };
        const find = (o, end, t) => kids(o, end).find(k => k.t === t);
        const top = kids(0, u.length);
        const ftyp = top.find(b => b.t === 'ftyp'), moov = top.find(b => b.t === 'moov');
        if (!ftyp || !moov || top.some(b => b.t === 'moof') === false) return buf;      // 細切れMP4でなければそのまま
        const traks = kids(moov.o + moov.h, moov.e).filter(k => k.t === 'trak');
        if (traks.length !== 1) return buf;                                              // 映像1本だけ対応
        const mvex = find(moov.o + moov.h, moov.e, 'mvex');
        let tr = { dur: 0, size: 0, flags: 0 };
        if (mvex) { const t = find(mvex.o + mvex.h, mvex.e, 'trex'); if (t) { const p = t.o + 8; tr = { dur: rd32(p + 12), size: rd32(p + 16), flags: rd32(p + 20) }; } }
        // サンプル収集
        const samples = [];
        for (const mf of top.filter(b => b.t === 'moof')) {
            for (const traf of kids(mf.o + mf.h, mf.e).filter(k => k.t === 'traf')) {
                const tfhd = find(traf.o + traf.h, traf.e, 'tfhd'); if (!tfhd) continue;
                const tf = rd32(tfhd.o + 8) & 0xffffff; let p = tfhd.o + 16, base = mf.o;
                if (tf & 1) { base = rd64(p); p += 8; } if (tf & 2) p += 4;
                const dDur = (tf & 8) ? rd32(p) : tr.dur; if (tf & 8) p += 4;
                const dSize = (tf & 0x10) ? rd32(p) : tr.size; if (tf & 0x10) p += 4;
                const dFlags = (tf & 0x20) ? rd32(p) : tr.flags;
                for (const trun of kids(traf.o + traf.h, traf.e).filter(k => k.t === 'trun')) {
                    const ver = u[trun.o + 8], fl = rd32(trun.o + 8) & 0xffffff; let q = trun.o + 12;
                    const n = rd32(q); q += 4; let off = base;
                    if (fl & 1) { off = base + dv.getInt32(q); q += 4; } else if (samples.length) off = samples[samples.length - 1].off + samples[samples.length - 1].size;
                    let first = null; if (fl & 4) { first = rd32(q); q += 4; }
                    for (let i = 0; i < n; i++) {
                        const s = { dur: dDur, size: dSize, flags: dFlags, cto: 0, off };
                        if (fl & 0x100) { s.dur = rd32(q); q += 4; } if (fl & 0x200) { s.size = rd32(q); q += 4; }
                        if (fl & 0x400) { s.flags = rd32(q); q += 4; } else if (i === 0 && first !== null) s.flags = first;
                        if (fl & 0x800) { s.cto = ver ? dv.getInt32(q) : rd32(q); q += 4; }
                        samples.push(s); off += s.size;
                    }
                }
            }
        }
        if (!samples.length) return buf;
        // 書き出しヘルパー
        const cat = (arrs) => { let n = 0; arrs.forEach(a => n += a.length); const r = new Uint8Array(n); let p = 0; arrs.forEach(a => { r.set(a, p); p += a.length; }); return r; };
        const be32 = (v) => new Uint8Array([v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255]);
        const box = (t, ...parts) => { const body = cat(parts); return cat([be32(body.length + 8), new TextEncoder().encode(t), body]); };
        const full = (t, ver, ...parts) => box(t, new Uint8Array([ver, 0, 0, 0]), ...parts);
        // 通常MP4用のテーブル
        const N = samples.length;
        let total = 0; samples.forEach(s => total += s.dur);
        const stts = []; for (const s of samples) { const l = stts[stts.length - 1]; if (l && l[1] === s.dur) l[0]++; else stts.push([1, s.dur]); }
        const stss = []; samples.forEach((s, i) => { if (!(s.flags & 0x10000)) stss.push(i + 1); });
        const neg = samples.some(s => s.cto < 0), hasCto = samples.some(s => s.cto !== 0);
        const ctts = []; for (const s of samples) { const l = ctts[ctts.length - 1]; if (l && l[1] === s.cto) l[0]++; else ctts.push([1, s.cto]); }
        const tabs = { stts: full('stts', 0, be32(stts.length), ...stts.map(r => cat([be32(r[0]), be32(r[1] >>> 0)]))),
            stsc: full('stsc', 0, be32(1), be32(1), be32(N), be32(1)),
            stsz: full('stsz', 0, be32(0), be32(N), ...samples.map(s => be32(s.size))),
            stss: stss.length < N ? full('stss', 0, be32(stss.length), ...stss.map(be32)) : null,
            ctts: hasCto ? full('ctts', neg ? 1 : 0, be32(ctts.length), ...ctts.map(r => cat([be32(r[0]), be32(r[1] >>> 0)]))) : null };
        // moov を作り直す(stblを差し替え、mvexを外し、長さを書き込む)
        const mvhdK = find(moov.o + moov.h, moov.e, 'mvhd');
        const mvVer = u[mvhdK.o + 8], mvTs = rd32(mvhdK.o + 8 + 4 + (mvVer ? 16 : 8));
        const trakK = traks[0], mdia = find(trakK.o + trakK.h, trakK.e, 'mdia'), mdhdK = find(mdia.o + mdia.h, mdia.e, 'mdhd');
        const mdVer = u[mdhdK.o + 8], mdTs = rd32(mdhdK.o + 8 + 4 + (mdVer ? 16 : 8));
        const movDur = Math.round(total * mvTs / mdTs);
        let stcoPos = -1;
        const rebuild = (k, path) => {
            const raw = u.subarray(k.o, k.e);
            const patchDur = (hdr, ver, tsOff, dur) => { const c = raw.slice(); const d = new DataView(c.buffer); const p = k.h + 4 + (ver ? 16 : 8) + tsOff; if (ver) { d.setUint32(p, Math.floor(dur / 4294967296)); d.setUint32(p + 4, dur >>> 0); } else d.setUint32(p, dur); return c; };
            if (k.t === 'mvhd') {
                const c = patchDur(0, mvVer, 4, movDur);
                // next_track_ID が0のままだと、Windowsの標準プレーヤー(映画&テレビ/メディアプレーヤー)が開けない。トラックID(1)より大きい値にする
                new DataView(c.buffer, c.byteOffset, c.byteLength).setUint32(c.length - 4, 2);
                return c;
            }
            if (k.t === 'mdhd') return patchDur(0, mdVer, 4, total);
            if (k.t === 'tkhd') { const ver = u[k.o + 8]; const c = raw.slice(); const d = new DataView(c.buffer); const p = k.h + 4 + (ver ? 16 : 8) + 4 + 4; /* track_ID(4)+reserved(4) → duration */ if (ver) { d.setUint32(p, Math.floor(movDur / 4294967296)); d.setUint32(p + 4, movDur >>> 0); } else d.setUint32(p, movDur); return c; }
            if (k.t === 'stbl') {
                const keep = kids(k.o + k.h, k.e).filter(c => ['stsd'].indexOf(c.t) !== -1).map(c => u.subarray(c.o, c.e));
                const co = full('stco', 0, be32(1), be32(0));
                const parts = [...keep, tabs.stts, ...(tabs.ctts ? [tabs.ctts] : []), tabs.stsc, tabs.stsz, ...(tabs.stss ? [tabs.stss] : []), co];
                const out = box('stbl', ...parts);
                stcoPos = { stbl: out, co };   // 後でオフセットを書く
                return out;
            }
            if (['moov', 'trak', 'mdia', 'minf'].indexOf(k.t) !== -1) {
                const parts = kids(k.o + k.h, k.e).filter(c => c.t !== 'mvex').map(c => rebuild(c));
                return box(k.t, ...parts);
            }
            return raw;
        };
        let newMoov = rebuild(moov);
        const ftypB = u.subarray(ftyp.o, ftyp.e);
        const mdatStart = ftypB.length + newMoov.length + 8;
        // stco のオフセットを書き込む(stcoは末尾付近の固定位置にある)
        const idx = (() => { const key = [0x73, 0x74, 0x63, 0x6f]; for (let i = newMoov.length - 8; i >= 0; i--) if (newMoov[i] === key[0] && newMoov[i + 1] === key[1] && newMoov[i + 2] === key[2] && newMoov[i + 3] === key[3]) return i; return -1; })();
        if (idx < 0) return buf;
        new DataView(newMoov.buffer, newMoov.byteOffset).setUint32(idx + 12, mdatStart);
        // mdat 本体
        let dataLen = 0; samples.forEach(s => dataLen += s.size);
        const data = new Uint8Array(dataLen); let w = 0;
        for (const s of samples) { data.set(u.subarray(s.off, s.off + s.size), w); w += s.size; }
        return cat([ftypB, newMoov, be32(dataLen + 8), new TextEncoder().encode('mdat'), data]).buffer;
    }
    async function rpSave() {
        if (rp.saving) return;                      // 連打で二重に保存・録り直しが走らないように
        if (!rp.slots.length) { modsToast(t('modsReplayNotRec')); return; }
        rp.saving = true;
        try { await rpSaveInner(); } finally { rp.saving = false; }
    }
    async function rpSaveInner() {
        const slot = rp.slots.reduce((a, b) => (a.start <= b.start ? a : b));
        const sec = Math.round((performance.now() - slot.start) / 1000);
        if (rpExt() === 'mp4') {
            // MP4は requestData() だと「いま書いている区切り」が出てこず、直前の数秒が欠ける。
            // 一度止めて最後まで出し切り、すぐ録り直す(常時録画のとき)
            await new Promise(res => {
                slot.rec.addEventListener('stop', res, { once: true });
                try { slot.rec.stop(); } catch (_) { res(); }
                setTimeout(res, 3000);
            });
            rp.slots = rp.slots.filter(x => x !== slot);
            if (!rp.manual && M.replayOn && rp.stream) rpStartSlot();
        } else {
            await new Promise(res => {
                const prev = slot.rec.ondataavailable;
                slot.rec.ondataavailable = e => { prev && prev(e); slot.rec.ondataavailable = prev; res(); };
                try { slot.rec.requestData(); } catch (_) { res(); }
                setTimeout(res, 1500);
            });
        }
        let blob = new Blob(slot.chunks, { type: rpExt() === 'mp4' ? 'video/mp4' : 'video/webm' });
        if (rpExt() === 'mp4') {   // 長さ・シークバーが正しく出る通常のMP4に整形(失敗したらそのまま保存)
            try { blob = new Blob([rpFixMp4(await blob.arrayBuffer())], { type: 'video/mp4' }); } catch (e) { console.warn('[LOL.ex replay] MP4整形に失敗(そのまま保存します)', e); }
        }
        const d = new Date(), p2 = n => String(n).padStart(2, '0');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `lolbeans-replay-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.${rpExt()}`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        modsToast(`${t('modsReplaySaved')}: ${sec}s (${(blob.size / 1048576).toFixed(1)}MB)`);
    }
    // 常に保存オフ時の手動録画
    function rpManualStart() {
        if (M.replayOn || rp.manual) return;
        if (!rpMime) { modsToast('MediaRecorder 非対応'); return; }
        rp.manual = true; rp.compose = true; rpStartAll();
        modsToast(t('modsReplayRecStarted')); modsUpdateReplayStatus();
    }
    async function rpManualStop(save) {
        if (!rp.manual) return;
        try { if (save) await rpSave(); } finally { rp.manual = false; rpStopAll(); modsUpdateReplayStatus(); }
    }
    function rpAction() { if (M.replayOn) rpSave(); else if (rp.manual) rpManualStop(true); else rpManualStart(); }
    function modsSyncReplayButton() {
        const b = document.getElementById('modsReplaySave'); if (!b) return;
        const mode = M.replayOn ? 'save' : (rp.manual ? 'stop' : 'start');
        if (b.dataset.mode === mode) return; b.dataset.mode = mode;
        const icon = mode === 'save' ? 'fa-save' : (mode === 'stop' ? 'fa-stop' : 'fa-circle');
        const label = mode === 'save' ? t('modsReplaySave') : (mode === 'stop' ? t('modsReplayStopSave') : t('modsReplayStart'));
        b.innerHTML = `<i class="fas ${icon}"></i> ${label}<span class="lolex-hk"> (Alt+S)</span>`;
        b.classList.toggle('danger', mode === 'stop'); b.classList.toggle('accent', mode !== 'stop');
    }
    function modsUpdateReplayStatus() {
        modsSyncReplayButton();
        const s = document.getElementById('modsReplayStatus');
        if (!s) return;
        if (rp.manual) { const st = rp.slots.length ? Math.round((performance.now() - rp.slots[0].start) / 1000) : 0; s.textContent = `REC — ${st}s`; return; }
        if (!M.replayOn) { s.textContent = 'OFF'; return; }
        const oldest = rp.slots.length ? Math.round((performance.now() - Math.min(...rp.slots.map(x => x.start))) / 1000) : 0;
        s.textContent = `ON — ${oldest}s${rp.compose ? ' (UI)' : ''}`;
    }

    // ---------- レンダラーを包む(render はインスタンスごとに定義されるためコンストラクタごと) ----------
    // ---------- ペットをゲームの世界の中に出す(自分のビーンの後ろをついてくる。自分の画面だけ) ----------
    const _pw = { spr: null, tex: null, cv: null, ctx: null, pos: null, key: '', t: 0, blinkAt: 0, blinkUntil: 0, walk: 0, walkAt: 0, scene: null };
    const PET_WORLD_SIZE = [0.7, 0.8, 0.95, 1.1, 1.25, 1.4];   // ステージごとの高さ(ゲーム内の長さ)
    function petWorldFrame(scene, lp) {
        const T = modsT;
        if (!T || !T.Sprite || !T.CanvasTexture) return;
        const want = !!lp && petOn() && petInGame() && petWorld() && !lxInEditor();
        if (!want) { if (_pw.spr) _pw.spr.visible = false; return; }
        const now = performance.now(), dt = Math.min(0.1, Math.max(0.001, (now - (_pw.t || now)) / 1000)); _pw.t = now;
        const p = petLoad();
        if (!_pw.spr) {
            _pw.cv = document.createElement('canvas'); _pw.cv.width = _pw.cv.height = 28; _pw.ctx = _pw.cv.getContext('2d');
            _pw.tex = new T.CanvasTexture(_pw.cv); _pw.tex.magFilter = T.NearestFilter; _pw.tex.minFilter = T.NearestFilter; _pw.tex.generateMipmaps = false;
            const mat = new T.SpriteMaterial({ map: _pw.tex, transparent: true, depthWrite: false, fog: false });
            _pw.spr = new T.Sprite(mat); _pw.spr.userData.lolexPet = true; _pw.spr.frustumCulled = false; _pw.spr.raycast = () => {};
            _pw.pos = new T.Vector3(); _pw.first = true;
        }
        const spr = _pw.spr;
        if (spr.parent !== scene) { scene.add(spr); _pw.first = true; }
        spr.visible = true;
        // 自分の右後ろを目標にする
        const yaw = (lp.input && lp.input.direction) ? lp.input.direction.y : 0;
        const c = Math.cos(yaw), sn = Math.sin(yaw), ox = -1.5, oz = -1.7;
        const tx = lp.position.x + ox * c + oz * sn, tz = lp.position.z - ox * sn + oz * c, ty = lp.position.y;
        const pos = _pw.pos;
        if (_pw.first || Math.hypot(pos.x - lp.position.x, pos.z - lp.position.z) > 14 || Math.abs(pos.y - ty) > 30) { pos.set(tx, ty, tz); _pw.first = false; }
        const px0 = pos.x, pz0 = pos.z;
        const k = 1 - Math.exp(-4.5 * dt);
        pos.x += (tx - pos.x) * k; pos.z += (tz - pos.z) * k;
        pos.y += (ty - pos.y) * (1 - Math.exp(-10 * dt));
        const speed = Math.hypot(pos.x - px0, pos.z - pz0) / dt, moving = speed > 0.8;
        // 見た目: 歩いている間は足を入れ替え、止まっている間はまばたき
        if (moving && now > _pw.walkAt) { _pw.walk = _pw.walk ? 0 : 1; _pw.walkAt = now + 170; }
        if (!moving) _pw.walk = 0;
        if (now > _pw.blinkAt) { _pw.blinkUntil = now + 140; _pw.blinkAt = now + 2500 + Math.random() * 3000; }
        const blink = now < _pw.blinkUntil, stage = Math.min(p.stage | 0, 5), col = PET_COLORS[p.color % PET_COLORS.length];
        const key = stage + '|' + col + '|' + blink + '|' + _pw.walk;
        if (key !== _pw.key) { _pw.key = key; _pw.ctx.clearRect(0, 0, 28, 28); _pw.ctx.drawImage(petSprite(stage, col, blink, _pw.walk), 0, 0); _pw.tex.needsUpdate = true; }
        const S = (PET_WORLD_SIZE[stage] || 1) * 28 / 24, bob = moving ? Math.abs(Math.sin(now / 120)) * 0.18 : Math.sin(now / 600) * 0.03;
        spr.scale.set(S, S, 1);
        spr.position.set(pos.x, pos.y + S * 0.5 - S / 28 + bob, pos.z);
    }
    function modsHookRenderer(r) {
        const spr = r.setPixelRatio;
        if (typeof spr === 'function' && !spr.__lolex) {
            const w = function (v) {
                modsBasePR.set(r, v);
                const f = modsIsMain(r) ? modsPixelFactor() : 1;
                modsLastF.set(r, f);
                return spr.call(this, v * f);
            };
            w.__lolex = true; r.setPixelRatio = w;
        }
        const orig = r.render;
        if (typeof orig === 'function' && !orig.__lolex) {
            const rw = function (scene, camera) {
                try {
                    if (camera && camera.isPerspectiveCamera && camera.rotation.order === 'YXZ' && scene && scene.children) {
                        const lp = modsLocalPlayer(scene, camera);
                        if (lp) MW.__lolexPlayer = lp;
                        if (M.fpv && lp) { modsApplyFPV(lp, camera); _fpvWasOn = true; }
                        else if (_fpvWasOn) { _fpvWasOn = false; if (_fpvNearSet) { camera.near = 0.1; let g = 75; try { g = parseFloat(localStorage.getItem('FOV')) || 75; } catch (_) {} camera.fov = g; camera.updateProjectionMatrix(); _fpvNearSet = false; } }
                        modsApplyFOV(camera);
                        modsApplyBones(scene, lp);
                        mmFrame(scene, lp, r);
                        petWorldFrame(scene, lp);
                    }
                } catch (e) { console.error('[LOL.ex mods]', e); }
                const res = orig.apply(this, arguments);
                try { if (rp.stream && rp.compose && rp.canvas && r.domElement === rp.canvas) rpComposeFrame(); } catch (e) { console.error('[LOL.ex replay]', e); }
                return res;
            };
            rw.__lolex = true; r.__lolexOrigRender = orig; r.render = rw;
        }
        modsRenderers.add(r);
    }
    function modsInstall() {
        const T = MW.THREE;
        if (!T || !T.WebGLRenderer) return false;
        if (T.WebGLRenderer.__lolexHooked) return true;
        modsT = T;
        const Orig = T.WebGLRenderer;
        const Wrapped = function (...args) {
            const r = Reflect.construct(Orig, args, new.target || Wrapped);
            modsHookRenderer(r);
            return r;
        };
        Wrapped.prototype = Orig.prototype;
        Object.setPrototypeOf(Wrapped, Orig);
        Wrapped.__lolexHooked = true;
        T.WebGLRenderer = Wrapped;
        console.log('[LOL.ex] game hooks installed');
        return true;
    }
    const _modsHookTimer = setInterval(() => { if (modsInstall()) clearInterval(_modsHookTimer); }, 20);


    // ---------- 拡張機能との連携(拡張機能版のみ。ユーザースクリプトでは何も起きない) ----------
    async function lolexAttachTabAudio(id) {
        try {
            const st = await navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: id } }, video: false });
            if (window.__lolexAudio) { try { window.__lolexAudio.st.getTracks().forEach(x => x.stop()); window.__lolexAudio.ac.close(); } catch (_) {} }
            const ac = new AudioContext(), src = ac.createMediaStreamSource(st), dest = ac.createMediaStreamDestination();
            src.connect(dest); src.connect(ac.destination);   // タブ音声を奪うと無音になるので、聞こえる側にも流し直す
            window.__lolexAudio = { ac, dest, st };
            rpMime = rpPickMime(); rpRestart();
            modsToast('音声録音: ON(WebMで保存されます)');
        } catch (err) { console.warn('[LOL.ex audio]', err); modsToast('音声録音を開始できませんでした'); }
    }
    function lolexDetachTabAudio() {
        const a = window.__lolexAudio; if (!a) return;
        try { a.st.getTracks().forEach(x => x.stop()); a.dest.stream.getTracks().forEach(x => x.stop()); a.ac.close(); } catch (_) {}
        window.__lolexAudio = null; rpMime = rpPickMime(); rpRestart(); modsToast('音声録音: OFF');
    }
    async function lolexToggleRec() {
        const v = !M.replayOn;
        if (v && rp.manual) await rpManualStop(true);
        M.replayOn = v; if (v) { rp.compose = true; rpStartAll(); } else rpStopAll();
        modsSave(); modsUpdateReplayStatus(); modsToast(`${t('modsReplayEnable')}: ${v ? 'ON' : 'OFF'}`);
        const cb = document.getElementById('modsReplayOn'); if (cb) cb.checked = v;
    }
    function lolexStatus() {
        let title = '', playing = false, vid = '', cur = 0, dur = 0, vol = 0;
        try { const vd = player.getVideoData(); title = vd.title || ''; vid = vd.video_id || ''; playing = player.getPlayerState() === unsafeWindow.YT.PlayerState.PLAYING; cur = player.getCurrentTime() || 0; dur = player.getDuration() || 0; vol = player.getVolume(); } catch (_) {}
        return { ver: SCRIPT_VERSION, title, playing, vid, cur, dur, vol, rec: !!M.replayOn, manual: !!rp.manual, audio: !!window.__lolexAudio };
    }
    window.addEventListener('message', (e) => {
        if (e.source !== window || !e.data) return;
        const d = e.data;
        if (d.lolexAudioId) { lolexAttachTabAudio(d.lolexAudioId); return; }
        if (d.lolexApply) {   // ポップアップ/他PCからの設定変更を即時反映
            const a = d.lolexApply;
            try {
                if ('lolex-mods' in a) {
                    const wasRec = M.replayOn;
                    Object.assign(M, JSON.parse(a['lolex-mods'] || '{}'));
                    if (M.replayOn !== wasRec) { if (M.replayOn) { rp.compose = true; rpStartAll(); } else rpStopAll(); modsUpdateReplayStatus(); }
                    modsSyncPixel();
                }
                if ('lolex-mods-target' in a && (a['lolex-mods-target'] === 'me' || a['lolex-mods-target'] === 'all')) M.target = a['lolex-mods-target'];
                if ('lolex-keydisplay-enabled' in a) refreshKeyDisplayVisibility();
                if ('lolex-chat-translate' in a) chatTrApply();
                if ('lolex-language' in a) { invalidateLangCache(); try { createSettings(); updateProfileUILang(); chatTrReset(); } catch (_) {} }
                if ('lolex-primary-color' in a || 'lolex-secondary-color' in a) { applyColorTheme(getPrimaryColor(), getSecondaryColor()); try { updateCourseLabels(); } catch (_) {} }
            } catch (err) { console.warn('[LOL.ex ext] apply failed', err); }
            return;
        }
        if (!d.lolexCmd) return;
        try {
            switch (d.lolexCmd) {
                case 'bgm-toggle': document.getElementById('yt-card-play')?.click(); break;
                case 'bgm-next':   document.getElementById('yt-bar-next')?.click(); break;
                case 'bgm-prev':   document.getElementById('yt-bar-prev')?.click(); break;
                case 'save':       rpAction(); break;
                case 'rec-toggle': lolexToggleRec(); break;
                case 'audio-off':  lolexDetachTabAudio(); break;
                case 'seek':       if (player && typeof d.arg === 'number') player.seekTo(d.arg, true); break;
                case 'vol':        if (player && typeof d.arg === 'number') { player.setVolume(d.arg); try { localStorage.setItem(STORAGE.VOLUME, String(d.arg)); } catch (_) {} const v = document.getElementById('yt-card-volume'); if (v) v.value = d.arg; } break;
                case 'status':     window.postMessage({ lolexStatus: lolexStatus() }, '*'); break;
            }
        } catch (err) { console.warn('[LOL.ex cmd]', err); }
    });

    // ---------- ホットキー ----------
    window.addEventListener('keydown', (e) => {
        if (!e.altKey) return;
        if (e.code === 'KeyV') {
            M.fpv = !M.fpv; modsSave();
            const cb = document.getElementById('modsFpvToggle'); if (cb) cb.checked = M.fpv;
            modsToast(`${t('modsFpv')}: ${M.fpv ? 'ON' : 'OFF'}`);
            e.preventDefault(); e.stopImmediatePropagation();
        } else if (e.code === 'KeyM' && e.shiftKey) {
            // 手動で撮り直し(コースが表示されてから押す)
            const sc = mm.scene; let ok = false;
            if (sc) { try { ok = mmCapture(sc); if (ok) mm.shotSig = mmCountReal(sc); } catch (_) {} }
            modsToast(`${t('modsMinimap')}: ${ok ? (M.minimap ? 'OK' : 'OK (Alt+M)') : 'NG'}`);
            e.preventDefault(); e.stopImmediatePropagation();
        } else if (e.code === 'KeyM') {
            M.minimap = !M.minimap; modsSave();
            const cb = document.getElementById('modsMinimapToggle'); if (cb) cb.checked = M.minimap;
            modsToast(`${t('modsMinimap')}: ${M.minimap ? 'ON' : 'OFF'}`);
            e.preventDefault(); e.stopImmediatePropagation();
        } else if (e.code === 'KeyZ' && M.minimap) {
            const L = [0.12, 0.2, 0.3, 0.5, 1], i = L.findIndex(v => v >= (M.mmZoom || 0.25) - 1e-6);
            M.mmZoom = L[(i + 1) % L.length]; modsSave();
            modsToast(`${t('modsMinimap')}: ${['x8', 'x5', 'x3', 'x2', 'ALL'][L.indexOf(M.mmZoom)]}`);
            e.preventDefault(); e.stopImmediatePropagation();
        } else if (e.code === 'KeyS') {
            rpAction(); e.preventDefault(); e.stopImmediatePropagation();
        }
    }, true);

    // ---------- 起動 ----------
    (function modsBoot() {
        if (!rpMime) { console.warn('[LOL.ex replay] MediaRecorder 非対応'); return; }
        const go = () => { rp.compose = true; rpStartAll(); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();

    // ---------- 設定UI ----------
    function modsRangeRow(id, labelHtml, min, max, step, value, fmt) {
        const row = document.createElement('div'); row.className = 'lolex-setting-row';
        const label = document.createElement('label'); label.htmlFor = id; label.className = 'setting-name'; label.innerHTML = labelHtml;
        const box = document.createElement('div'); box.style.cssText = 'display:flex;align-items:center;gap:8px;';
        const input = document.createElement('input'); input.type = 'range'; input.id = id; input.min = min; input.max = max; input.step = step; input.value = value;
        input.dataset.fmt = fmt || '';
        const val = document.createElement('span'); val.className = 'lolex-range-val'; val.id = id + 'Val';
        val.textContent = modsFmt(value, fmt);
        box.appendChild(input); box.appendChild(val); row.appendChild(label); row.appendChild(box);
        return row;
    }
    function modsFmt(v, fmt) {
        if (fmt === 'x') return '×' + Number(v).toFixed(1);
        if (fmt === 'deg') return Math.round(v) + '°';
        if (fmt === 'pct') return Math.round(v) + '%';
        return String(v);
    }
    function modsSelectRow(id, labelHtml, options, value) {
        const row = document.createElement('div'); row.className = 'lolex-setting-row';
        const label = document.createElement('label'); label.htmlFor = id; label.className = 'setting-name'; label.innerHTML = labelHtml;
        const sel = document.createElement('select'); sel.id = id;
        options.forEach(([v, text]) => { const o = document.createElement('option'); o.value = v; o.textContent = text; if (String(v) === String(value)) o.selected = true; sel.appendChild(o); });
        row.appendChild(label); row.appendChild(sel);
        return row;
    }

    // ---------- 使い方ガイド ----------
    function lolexBuildHelp(container) {
        const ja = getLang() === 'ja';
        const T = [
            ['help_basic', 'fas fa-book', ja ? '基本' : 'Basics', ja ? [
                "ゲームの設定画面の「LOL.ex設定を開く」ボタン、または Alt+O で設定を開きます。左のメニュー(↑↓キーでも)でカテゴリを切り替え、上の検索欄で項目を探せます。",
                "設定は自動で保存され、再読み込みしても残ります。",
                "見た目に関する機能は、自分の画面にだけ反映されます。"
            ] : [
                "Open the settings with the button in the game settings screen or with Alt+O. Switch categories from the left menu (or the arrow keys) and find items with the search box.",
                "Settings are saved automatically and stay after reloading.",
                "Visual features only affect your own screen."
            ]],
            ['help_quick', 'fas fa-bolt', ja ? 'クイックメニュー' : 'Quick Menu', ja ? [
                "PC: Alt+Q で開閉します(Esc・✕でも閉じます)。",
                "スマホ: 画面の右端から左へスワイプ、または右端のつまみをタップで開きます。右へスワイプ・✕・外側タップで閉じます。",
                "一人称視点・反転・フィルター・回転・キー表示・音楽・録画を、設定画面を開かずにすぐ切り替えられます。"
            ] : [
                "PC: Alt+Q toggles it (Esc or the X also closes it).",
                "Mobile: swipe left from the right screen edge, or tap the small handle on the right edge. Swipe right, tap X or tap outside to close.",
                "Quickly switch first-person view, flips, filter, rotation, key display, music and recording without opening Settings."
            ]],
            ['help_game', 'fas fa-flag-checkered', ja ? 'ゲーム補助' : 'Game Helpers', ja ? [
                "Air Move 自動切り替えをONにすると、コースが変わるたびに「コース別設定」に従ってAir Moveが自動で切り替わります。OFFなら手動設定のままです。",
                "ベストタイム計算: 「タイムを計算」でAPIからベストタイムを取得して合計を出します(同名コースは最速タイムのみ)。「保存」でサムネイル付きの一覧をPNGで保存できます。"
            ] : [
                "With Air Move auto-switch on, Air Move changes automatically on each course change based on the per-course settings. When off, your manual setting is kept.",
                "Best times: press Calculate to fetch your best times from the API and total them (only the fastest time per course name). Save exports the list with thumbnails as a PNG."
            ]],
            ['help_look', 'fas fa-paint-brush', ja ? '見た目・表示' : 'Appearance', ja ? [
                "UIメイン/サブカラーでテーマ色を変えられます。背景画像はURLリストからランダムに適用でき、「リストを編集」で管理します。",
                "キー/マウス入力表示: 押しているキーやマウスボタンをゲーム画面に表示します。表示するキーの追加と表示位置の変更ができます。"
            ] : [
                "Change the theme colors with the UI main/sub color pickers. Background images are applied at random from a URL list you manage with Edit list.",
                "Key/mouse input display: shows the keys and mouse buttons you press on the game screen. You can add keys and change its position."
            ]],
            ['help_music', 'fas fa-music', ja ? '音楽 (YouTube)' : 'Music (YouTube)', ja ? [
                "YouTubeのURLまたはIDを入力してEnterで読み込みます。再生・曲送り・音量はプレイヤーのカードで操作します。",
                "プレイヤーの表示/非表示は、設定した表示キー(初期設定 Ctrl+M)か、右下のフロートボタンで切り替えます。",
                "「YouTube BGMプレイヤーを使う」をオフにすると、プレイヤー機能ごと無効になります。"
            ] : [
                "Enter a YouTube URL or ID and press Enter to load it. Play, skip and volume are on the player card.",
                "Show or hide the player with the toggle key (default Ctrl+M) or the floating button at the bottom right.",
                "Turning off Enable YouTube BGM player disables the whole player feature."
            ]],
            ['help_view', 'fas fa-eye', ja ? '視点・演出' : 'View & Effects', ja ? [
                "一人称視点: ON/OFFで切り替えます(PCは Alt+V でも可)。位置は固定です。",
                "演出: 左右・上下の反転、回転、フィルター、ピクセル化、頭・手・足の拡大に対応しています。対象は「自分だけ」か「全員」を選べ、「リセット」で元に戻せます。"
            ] : [
                "First-person view: toggle ON/OFF (PC: Alt+V also works). Its position is fixed.",
                "Effects: horizontal/vertical flip, rotation, filters, pixelation and head/hand/foot scaling. Choose yourself only or everyone, and use Reset to restore defaults."
            ]],
            ['help_rec', 'fas fa-video', ja ? '録画 (リプレイ)' : 'Recording', ja ? [
                "「常に保存」がオン: 直近の映像を常に保持します。Alt+S か「今すぐ保存」で保存します(長さは最低保持秒数〜その2倍)。",
                "「常に保存」がオフ: ボタンか Alt+S で録画を開始し、もう一度押すと停止して保存します。",
                "保存形式はMP4(非対応のブラウザはWebM)で、音は入りません。"
            ] : [
                "Always-on ON: the most recent footage is always kept. Alt+S or Save now saves it (length is between the minimum and twice that).",
                "Always-on OFF: the button or Alt+S starts a recording; press again to stop and save.",
                "Files are saved as MP4 (WebM on browsers without MP4 support), without audio."
            ]]
        ];
        return T.map(([key, icon, title, items]) => {
            const fs = document.createElement('fieldset');
            fs.innerHTML = `<legend><i class="${icon}"></i> ${title}</legend><div class="lolex-update-text"><ul class="lolex-upd-list">${items.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
            container.appendChild(fs);
            return [fs, key];
        });
    }

    function modsBuildSettings(container) {
        if (!document.getElementById('lolex-mods-style')) {
            const st = document.createElement('style'); st.id = 'lolex-mods-style';
            st.textContent = '.lolex-setting-row input[type=range]{width:150px;accent-color:var(--primary-color);} .lolex-range-val{min-width:46px;text-align:right;font-variant-numeric:tabular-nums;}';
            document.head.appendChild(st);
        }
        const out = [];

        // ── 視点・FOV ──
        const viewFs = document.createElement('fieldset');
        const vl = document.createElement('legend'); vl.innerHTML = `<i class="fas fa-eye"></i> ${t('modsViewTitle')}`; viewFs.appendChild(vl);
        viewFs.appendChild(makeToggleRow('modsFpvToggle', `<i class="fas fa-user"></i>${t('modsFpv')}<span class="lolex-hk"> (Alt+V)</span>`, M.fpv));
        viewFs.appendChild(makeToggleRow('modsMinimapToggle', `<i class="fas fa-map"></i>${t('modsMinimap')}<span class="lolex-hk"> (Alt+M)</span>`, M.minimap));
        const vn = document.createElement('div'); vn.className = 'lolex-note'; vn.textContent = t('modsViewNote'); viewFs.appendChild(vn);
        container.appendChild(viewFs); out.push([viewFs, 'modsview']);

        // ── 画面演出・キャラ ──
        const fxFs = document.createElement('fieldset');
        const fl = document.createElement('legend'); fl.innerHTML = `<i class="fas fa-magic"></i> ${t('modsFxTitle')}`; fxFs.appendChild(fl);
        fxFs.appendChild(makeToggleRow('modsFlipX', `<i class="fas fa-arrows-alt-h"></i>${t('modsFlipX')}`, M.flipX));
        fxFs.appendChild(makeToggleRow('modsFlipY', `<i class="fas fa-arrows-alt-v"></i>${t('modsFlipY')}`, M.flipY));
        fxFs.appendChild(modsRangeRow('modsRot', `<i class="fas fa-redo"></i>${t('modsRot')}`, -180, 180, 1, M.rot, 'deg'));
        fxFs.appendChild(modsRangeRow('modsSpin', `<i class="fas fa-sync"></i>${t('modsSpin')}`, -180, 180, 5, M.spin, 'deg'));
        fxFs.appendChild(modsSelectRow('modsFilter', `<i class="fas fa-palette"></i>${t('modsFilter')}`, [
            ['none', t('modsFNone')], ['gray', t('modsFGray')], ['sepia', t('modsFSepia')], ['neon', t('modsFNeon')],
            ['invert', t('modsFInvert')], ['cold', t('modsFCold')], ['psyche', t('modsFPsyche')], ['drunk', t('modsFDrunk')]], M.filter));
        fxFs.appendChild(modsRangeRow('modsPixel', `<i class="fas fa-th"></i>${t('modsPixel')}`, 3, 100, 1, M.pixel, 'pct'));
        fxFs.appendChild(modsSelectRow('modsTarget', `<i class="fas fa-users"></i>${t('modsTarget')}`, [['me', t('modsTargetMe')], ['all', t('modsTargetAll')]], M.target));
        fxFs.appendChild(modsRangeRow('modsHead', `<i class="fas fa-smile"></i>${t('modsHead')}`, 0.2, 5, 0.1, M.head, 'x'));
        fxFs.appendChild(modsRangeRow('modsHand', `<i class="fas fa-hand-paper"></i>${t('modsHand')}`, 0.2, 5, 0.1, M.hand, 'x'));
        fxFs.appendChild(modsRangeRow('modsFoot', `<i class="fas fa-shoe-prints"></i>${t('modsFoot')}`, 0.2, 5, 0.1, M.foot, 'x'));
        const fg = document.createElement('div'); fg.className = 'lolex-btn-group';
        fg.innerHTML = `<button id="modsFxReset" class="danger"><i class="fas fa-undo"></i> ${t('modsFxReset')}</button>`;
        fxFs.appendChild(fg);
        const fn = document.createElement('div'); fn.className = 'lolex-note'; fn.textContent = t('modsFxNote'); fxFs.appendChild(fn);
        container.appendChild(fxFs); out.push([fxFs, 'modsfx']);

        // ── インスタントリプレイ ──
        const rpFs = document.createElement('fieldset');
        const rl = document.createElement('legend'); rl.innerHTML = `<i class="fas fa-video"></i> ${t('modsReplayTitle')}`; rpFs.appendChild(rl);
        rpFs.appendChild(makeToggleRow('modsReplayOn', `<i class="fas fa-circle"></i>${t('modsReplayEnable')}`, M.replayOn));
        rpFs.appendChild(modsSelectRow('modsReplayMin', `<i class="fas fa-clock"></i>${t('modsReplayMin')}`, [[30, '30s'], [60, '60s'], [90, '90s'], [120, '120s']], M.replayMin));
        rpFs.appendChild(modsSelectRow('modsReplayFmt', `<i class="fas fa-file-video"></i>${getLang() === 'ja' ? '保存形式' : 'File format'}`, [['mp4', 'MP4' + (rpMp4 ? '' : (getLang() === 'ja' ? ' (非対応→WebM)' : ' (unsupported → WebM)'))], ['webm', 'WebM']], M.replayFmt));
        rpFs.appendChild(modsSelectRow('modsReplayQ', `<i class="fas fa-film"></i>${getLang() === 'ja' ? '画質(重いときは軽量)' : 'Quality (use Light if laggy)'}`, [['light', getLang() === 'ja' ? '軽量 (低解像度・30fps)' : 'Light (low res, 30fps)'], ['standard', getLang() === 'ja' ? '標準 (75%・30fps)' : 'Standard (75%, 30fps)'], ['high', getLang() === 'ja' ? '高画質 (等倍・60fps)' : 'High (full res, 60fps)']], M.replayQ));
        rpFs.appendChild(modsSelectRow('modsReplayMbps', `<i class="fas fa-tachometer-alt"></i>${t('modsReplayBitrate')}`, [[2, '2 Mbps'], [4, '4 Mbps'], [6, '6 Mbps'], [8, '8 Mbps']], M.replayMbps));
        rpFs.appendChild(makeToggleRow('modsReplayUI', `<i class="fas fa-layer-group"></i>${t('modsReplayUI')}`, M.replayUI));
        const sr = document.createElement('div'); sr.className = 'lolex-setting-row';
        sr.innerHTML = `<span class="setting-name"><i class="fas fa-info-circle"></i>${t('modsReplayStatus')}</span><span id="modsReplayStatus" class="lolex-range-val" style="min-width:90px"></span>`;
        rpFs.appendChild(sr);
        const rg = document.createElement('div'); rg.className = 'lolex-btn-group';
        rg.innerHTML = `<button id="modsReplaySave" class="accent"><i class="fas fa-save"></i> ${t('modsReplaySave')}<span class="lolex-hk"> (Alt+S)</span></button>`;
        rpFs.appendChild(rg);
        const rn = document.createElement('div'); rn.className = 'lolex-note'; rn.textContent = t('modsReplayNote'); rpFs.appendChild(rn);
        container.appendChild(rpFs); out.push([rpFs, 'modsreplay']);
        setTimeout(modsUpdateReplayStatus, 0);
        return out;
    }

    // ---------- 設定画面をカテゴリ(タブ)で分ける ----------
    const LOLEX_CATS = [
        { id: 'info',  icon: 'fa-info-circle', label: 'catInfo',  keys: ['update', 'lang', 'backup'] },
        { id: 'game',  icon: 'fa-flag-checkered', label: 'catGame', keys: ['airmove', 'course', 'besttimes', 'chattr'] },
        { id: 'look',  icon: 'fa-paint-brush', label: 'catLook',  keys: ['visual', 'bg', 'pet', 'keydisplay'] },
        { id: 'music', icon: 'fa-music',       label: 'catMusic', keys: ['yt'] },
        { id: 'view',  icon: 'fa-eye',         label: 'catView',  keys: ['modsview', 'modsfx'] },
        { id: 'rec',   icon: 'fa-video',       label: 'catRec',   keys: ['modsreplay'] },
        { id: 'help',  icon: 'fa-question-circle', label: 'catHelp', keys: ['help_basic', 'help_quick', 'help_game', 'help_look', 'help_music', 'help_view', 'help_rec'] },
    ];
    // Google Fonts の Material Symbols を読み込む(読み込み完了後にだけアイコンを表示)
    function lolexEnsureMaterialFont() {
        if (document.getElementById('lolex-ms-font')) return;
        const l = document.createElement('link'); l.id = 'lolex-ms-font'; l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,500,1,0&display=block';
        l.onload = () => {
            try {
                document.fonts.load('20px "Material Symbols Rounded"', 'language')
                    .then(() => document.documentElement.classList.add('lolex-ms-ready'))
                    .catch(() => {});
            } catch (_) {}
        };
        (document.head || document.documentElement).appendChild(l);
    }
    const LOLEX_MS_ICONS = {
        update: 'info', lang: 'language', airmove: 'swap_horiz', course: 'flag', besttimes: 'timer', chattr: 'translate',
        backup: 'save', visual: 'palette', bg: 'wallpaper', pet: 'pets', keydisplay: 'keyboard', yt: 'music_note',
        modsview: 'visibility', modsfx: 'auto_fix_high', modsreplay: 'videocam',
        help_basic: 'menu_book', help_quick: 'bolt', help_game: 'flag', help_look: 'palette', help_music: 'music_note', help_view: 'visibility', help_rec: 'videocam'
    };
    function lolexApplySettingsCategories(container, fsList) {
        lolexEnsureMaterialFont();
        if (!document.getElementById('lolex-cat-style')) {
            const st = document.createElement('style'); st.id = 'lolex-cat-style';
            st.textContent = [
                /* ===== カテゴリタブ(下線タイプ・フラット) ===== */
                '.lolex-cat-bar{display:flex;flex-wrap:wrap;gap:2px;margin:0 0 14px;position:sticky;top:0;z-index:5;padding:0;background:var(--col-bg);border-bottom:1px solid var(--col-border);}',
                '.lolex-cat-bar button{padding:9px 14px;border:none;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--col-sub);cursor:pointer;font-size:.88em;font-weight:600;margin-bottom:-1px;transition:color .15s,border-color .15s;}',
                '.lolex-cat-bar button i{margin-right:5px;opacity:.8;}',
                '.lolex-cat-bar button:hover{color:var(--col-text);}',
                '.lolex-cat-bar button.active{color:var(--primary-color);border-bottom-color:var(--primary-color);background:transparent;font-weight:700;}',
                /* ===== カード配置(1行に複数) ===== */
                '#lolex-settings{display:grid !important;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;align-items:start;}',
                '#lolex-settings > :not(fieldset){grid-column:1/-1;}',
                '#lolex-settings > fieldset{min-width:0;margin:0;border:1px solid var(--col-border);border-radius:10px;background:var(--col-surface);box-shadow:none;}',
                '#lolex-settings > fieldset:hover{border-color:var(--col-border);}',
                /* ===== カード見出し(塗りなし・フラット) ===== */
                /* legendがfieldsetの枠線にまたがる標準描画をやめ、カード内の通常ヘッダーにする */
                '#lolex-settings legend{float:left;width:100%;box-sizing:border-box;padding:10px 12px;font-size:.86em;font-weight:700;letter-spacing:0;text-transform:none;color:var(--col-text);background:rgba(255,255,255,.05);background:color-mix(in srgb,var(--primary-color) 13%,transparent);border-bottom:1px solid var(--col-border);border-radius:0;}',
                '#lolex-settings legend + *{clear:both;}',
                '#lolex-settings legend i{color:var(--primary-color);margin-right:2px;}',
                /* ===== 設定行(ラベル左・操作右・ホバーで行ハイライト) ===== */
                '#lolex-settings .lolex-setting-row{padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.05);transition:background .12s;}',
                '#lolex-settings .lolex-setting-row:hover{background:rgba(255,255,255,.035);}',
                '#lolex-settings .lolex-setting-row .setting-name{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.4;}',
                /* ラベルのアイコンは控えめに(色付きドットなど個別指定のものは除外) */
                '#lolex-settings .lolex-setting-row .setting-name i:not([style]){color:var(--col-sub);width:1.25em;text-align:center;}',
                /* ===== 操作部品を統一 ===== */
                '#lolex-settings .lolex-setting-row select,#lolex-settings .lolex-setting-row input[type=text]{min-width:0;max-width:150px;height:28px;padding:0 8px;border-radius:6px;}',
                '#lolex-settings .lolex-setting-row input[type=range]{width:120px;}',
                '#lolex-settings .lolex-setting-row button{background:transparent;color:var(--primary-color);border:1px solid var(--primary-color);}',
                '#lolex-settings .lolex-setting-row button:hover{background:var(--primary-color);color:#0d0d14;}',
                /* ===== ボタン群:通常は枠線、強調だけ塗り ===== */
                '#lolex-settings .lolex-btn-group{padding:8px 12px;flex-wrap:wrap;}',
                '#lolex-settings .lolex-btn-group button:not(.accent):not(.danger):not(.muted){background:transparent;color:var(--primary-color);border:1px solid var(--primary-color);}',
                '#lolex-settings .lolex-btn-group button:not(.accent):not(.danger):not(.muted):hover{background:var(--primary-color);color:#0d0d14;}',
                /* ===== 補足文は控えめに ===== */
                '#lolex-settings .lolex-note{color:var(--col-sub);padding:6px 12px 8px;}',
                '#lolex-settings .lolex-update-text{padding:10px 12px 6px;}',
                /* ===== カード見出しのGoogleアイコン(Material Symbols)。読み込めた時だけ表示、失敗時は従来アイコン ===== */
                '.lolex-ic{display:none;font-family:"Material Symbols Rounded";font-weight:400;font-style:normal;font-size:20px;line-height:1;letter-spacing:normal;text-transform:none;white-space:nowrap;direction:ltr;-webkit-font-feature-settings:"liga";font-feature-settings:"liga";-webkit-font-smoothing:antialiased;color:var(--primary-color);}',
                '.lolex-ms-ready .lolex-ic{display:inline-block;}',
                '.lolex-ms-ready #lolex-settings legend > i,.lolex-ms-ready #lolex-settings legend .legend-left > i{display:none;}',
                /* ===== 最新アップデート情報(箇条書きカード・横幅いっぱい) ===== */
                '#lolex-settings[data-cat="info"]{grid-template-columns:repeat(2,minmax(0,1fr));}',
                '#lolex-settings .lolex-update-text{padding:10px 14px 8px;}',
                '#lolex-settings .lolex-upd-head{margin-bottom:4px;}',
                '#lolex-settings .lolex-version-badge{margin:0;padding:2px 10px;color:var(--primary-color);border-color:var(--primary-color);font-weight:700;font-size:.8em;}',
                '#lolex-settings .lolex-upd-list{list-style:none;margin:0;padding:0;}',
                '#lolex-settings .lolex-upd-list li{position:relative;padding:8px 0 8px 18px;font-size:.9em;line-height:1.6;border-bottom:1px solid rgba(255,255,255,.07);}',
                '#lolex-settings .lolex-upd-list li:last-child{border-bottom:none;}',
                '#lolex-settings .lolex-upd-list li:before{content:"";position:absolute;left:4px;top:1.1em;width:6px;height:6px;border-radius:50%;background:var(--primary-color);}',
                /* ===== YouTubeプレイヤー機能オフ時は親トグル以外を隠す ===== */
                '#lolex-settings fieldset.lolex-yt-off .lolex-setting-row:not(.lolex-yt-master),#lolex-settings fieldset.lolex-yt-off .lolex-note{display:none;}',
                /* ===== スマホ対応 ===== */
                '@media (pointer:coarse){.lolex-hk,#lolex-settings .lolex-hk-row{display:none !important;} #lolex-settings .switch{transform:scale(1.15);margin-right:3px;}}',
                '@media (max-width:700px){',
                '#lolex-settings,#lolex-settings[data-cat]{grid-template-columns:minmax(0,1fr);gap:10px;}',
                '.lolex-cat-bar{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;}',
                '.lolex-cat-bar::-webkit-scrollbar{display:none;}',
                '.lolex-cat-bar button{white-space:nowrap;flex:0 0 auto;padding:11px 14px;}',
                '#lolex-settings legend{padding:13px 12px;}',
                '#lolex-settings .lolex-setting-row{padding:11px 12px;min-height:46px;}',
                '#lolex-settings .lolex-setting-row select,#lolex-settings .lolex-setting-row input[type=text]{height:34px;max-width:150px;font-size:16px;}',
                '#lolex-settings .lolex-setting-row input[type=range]{width:100px;}',
                '#lolex-settings .lolex-setting-row button{padding:8px 12px;}',
                '#lolex-settings .lolex-btn-group button{padding:10px 12px;}',
                'html #yt-card{width:150px;height:150px;right:10px;bottom:-200px;}',
                'html #yt-card.yt-card-visible{bottom:10px;}',
                'html #yt-url-panel{right:10px;bottom:178px;width:min(240px,calc(100vw - 20px));}',
                'html #yt-url-panel input{font-size:16px;}',
                'html #yt-float-btn{right:10px;bottom:170px;width:44px;height:44px;}',
                'html .yt-card-btn{padding:8px 6px;font-size:16px;}',
                'html #yt-card-volume{width:40px;}',
                '}'
            ].join(' ');
            document.head.appendChild(st);
        }
        if (!document.getElementById('lolex-sub-style')) {
            const st2 = document.createElement('style'); st2.id = 'lolex-sub-style';
            st2.textContent = [
                /* ===== サブカラーを細部のアクセントに ===== */
                '#lolex-settings .lolex-setting-row input[type=range],#lolex-settings input[type=checkbox],#lolex-qm input[type=range]{accent-color:var(--secondary-color);}',
                '#lolex-settings .lolex-range-val{color:var(--secondary-color);font-weight:700;}',
                '#lolex-settings > fieldset:hover{border-color:var(--secondary-color);}',
                '#lolex-settings .lolex-setting-row select:focus,#lolex-settings .lolex-setting-row input:focus{outline:none;border-color:var(--secondary-color);box-shadow:0 0 0 1px var(--secondary-color);}',
                '#lolex-settings .lolex-setting-row:hover{box-shadow:inset 2px 0 0 var(--secondary-color);}',
                '#lolex-settings .lolex-upd-list li:before{background:var(--secondary-color);}',
                '#lolex-settings .lolex-cat-bar button:hover i,.lolex-cat-bar button:hover i{color:var(--secondary-color);opacity:1;}',
                '.lolex-cat-bar button.active i{color:var(--secondary-color);opacity:1;}',
                '#lolex-settings .lolex-setting-row .setting-name i:not([style]){color:var(--secondary-color);opacity:.75;}',
            ].join('')+'';
            document.head.appendChild(st2);
        }
        const keyToCat = {};
        LOLEX_CATS.forEach(c => c.keys.forEach(k => { keyToCat[k] = c.id; }));
        fsList.forEach(([fs, key]) => { fs.dataset.lolexCat = keyToCat[key] || 'info'; });
        fsList.forEach(([fs, key]) => {
            fs.dataset.lolexKey = key;
            const name = LOLEX_MS_ICONS[key]; const lg = fs.querySelector(':scope > legend');
            if (!name || !lg || lg.querySelector('.lolex-ic')) return;
            const sp = document.createElement('span'); sp.className = 'lolex-ic'; sp.textContent = name;
            const host = lg.querySelector('.legend-left') || lg;
            host.insertBefore(sp, host.firstChild);
        });
        let cur = null; try { cur = localStorage.getItem('lolex-settings-cat'); } catch (_) {}
        if (!LOLEX_CATS.some(c => c.id === cur)) cur = 'info';
        const bar = document.createElement('div'); bar.className = 'lolex-cat-bar';
        const show = (id) => {
            container.dataset.cat = id;
            container.querySelectorAll(':scope > fieldset').forEach(fs => { fs.style.display = fs.dataset.lolexCat === id ? '' : 'none'; });
            bar.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.cat === id));
            try { localStorage.setItem('lolex-settings-cat', id); } catch (_) {}
        };
        LOLEX_CATS.forEach(c => {
            const b = document.createElement('button'); b.type = 'button'; b.dataset.cat = c.id;
            b.innerHTML = `<i class="fas ${c.icon}"></i> ${t(c.label)}`;
            b.addEventListener('click', () => show(c.id));
            bar.appendChild(b);
        });
        container.insertBefore(bar, container.firstChild);
        show(cur);
    }

    function modsBindSettings() {
        const bindRange = (id, apply) => {
            const el = document.getElementById(id); if (!el || el.dataset.lxBound) return; el.dataset.lxBound = '1';
            el.addEventListener('input', () => {
                const v = parseFloat(el.value);
                const lab = document.getElementById(id + 'Val'); if (lab) lab.textContent = modsFmt(v, el.dataset.fmt);
                apply(v); modsSave();
            });
        };
        const bindCheck = (id, apply) => {
            const el = document.getElementById(id); if (!el || el.dataset.lxBound) return; el.dataset.lxBound = '1';
            el.addEventListener('change', () => { apply(el.checked); modsSave(); });
        };
        const bindSel = (id, apply) => {
            const el = document.getElementById(id); if (!el || el.dataset.lxBound) return; el.dataset.lxBound = '1';
            el.addEventListener('change', () => { apply(el.value); modsSave(); });
        };
        bindCheck('modsFpvToggle', v => { M.fpv = v; });
        bindCheck('modsMinimapToggle', v => { M.minimap = v; });
        bindCheck('modsFlipX', v => { M.flipX = v; });
        bindCheck('modsFlipY', v => { M.flipY = v; });
        bindRange('modsRot', v => { M.rot = v; });
        bindRange('modsSpin', v => { M.spin = v; });
        bindSel('modsFilter', v => { M.filter = v; });
        bindRange('modsPixel', v => { M.pixel = v; modsSyncPixel(); });
        bindSel('modsTarget', v => { M.target = v; });
        bindRange('modsHead', v => { M.head = v; _bonesEver = true; });
        bindRange('modsHand', v => { M.hand = v; _bonesEver = true; });
        bindRange('modsFoot', v => { M.foot = v; _bonesEver = true; });
        const reset = document.getElementById('modsFxReset');
        if (reset && !reset.dataset.lxBound) {
            reset.dataset.lxBound = '1';
            reset.addEventListener('click', () => {
                Object.assign(M, { flipX: false, flipY: false, rot: 0, spin: 0, filter: 'none', pixel: 100, target: 'me', head: 1, hand: 1, foot: 1 });
                modsSave(); modsSyncPixel(); createSettings();
            });
        }
        bindCheck('modsReplayOn', async v => { if (v && rp.manual) await rpManualStop(true); M.replayOn = v; if (v) { rp.compose = true; rpStartAll(); } else rpStopAll(); modsUpdateReplayStatus(); });
        bindSel('modsReplayMin', v => { M.replayMin = parseInt(v); rpRestart(); });
        bindSel('modsReplayMbps', v => { M.replayMbps = parseInt(v); rpRestart(); });
        bindSel('modsReplayFmt', v => { M.replayFmt = v; rpMime = rpPickMime(); rpRestart(); });
        bindSel('modsReplayQ', v => { M.replayQ = v; rpRestart(); });
        bindCheck('modsReplayUI', v => { M.replayUI = v; rpRestart(); });
        const sv = document.getElementById('modsReplaySave');
        if (sv && !sv.dataset.lxBound) { sv.dataset.lxBound = '1'; sv.addEventListener('click', rpAction); }
    }

    // ================================================================================================
    //  ★ チャット自動翻訳
    //     選択中の言語(getLang)を翻訳先にして、それ以外の言語の発言を発言の下に表示します。
    //     言語の判定はGoogle翻訳の自動判定なので、日本語・韓国語・中国語に限らず全言語が対象です。
    //     ※ゲームは #feed / #feed-history の中身を innerHTML で丸ごと作り直すため、
    //       DOMの変化を監視して、作り直されるたびに翻訳を付け直しています。
    // ================================================================================================
    const CT = { cache: new Map(), pending: new Set(), queue: [], running: 0, targets: [], obs: null, timer: null, booted: false };
    const CT_MAX_CONCURRENT = 2, CT_CACHE_LIMIT = 500;
    const chatTrOn = () => getStoredBool(STORAGE.CHAT_TR, !window.__LOLEX_EXT);
    const chatTrTarget = () => (getLang() === 'en' ? 'en' : 'ja');

    function chatTrHttpGet(url) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({
                    method: 'GET', url, timeout: 8000,
                    onload: (r) => (r.status >= 200 && r.status < 300 ? resolve(r.responseText) : reject(new Error('HTTP ' + r.status))),
                    onerror: () => reject(new Error('network')),
                    ontimeout: () => reject(new Error('timeout')),
                });
            } else {
                fetch(url).then(r => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status)))).then(resolve, reject);
            }
        });
    }

    // 翻訳先 tl に翻訳。発言がすでに tl の言語、または翻訳結果が原文と同じなら null(=表示しない)
    async function chatTrTranslate(text, tl) {
        const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
            encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(text);
        const data = JSON.parse(await chatTrHttpGet(url));
        const detected = String(data[2] || '').toLowerCase();
        const out = (data[0] || []).map(s => (s && s[0]) || '').join('');
        if (detected === tl) return null;
        if (!out || out.trim().toLowerCase() === text.trim().toLowerCase()) return null;
        return out;
    }

    function chatTrSetCache(key, val) {
        CT.cache.set(key, val);
        if (CT.cache.size > CT_CACHE_LIMIT) CT.cache.delete(CT.cache.keys().next().value);
    }

    function chatTrPump() {
        while (CT.running < CT_MAX_CONCURRENT && CT.queue.length) {
            const job = CT.queue.shift();
            CT.running++;
            chatTrTranslate(job.text, job.tl)
                .then(out => chatTrSetCache(job.key, out))
                .catch(() => chatTrSetCache(job.key, null))   // 失敗した発言は何も表示しない
                .finally(() => { CT.pending.delete(job.key); CT.running--; chatTrScheduleScan(); chatTrPump(); });
        }
    }

    function chatTrEnqueue(text, tl, key) {
        if (CT.pending.has(key)) return;
        CT.pending.add(key);
        CT.queue.push({ text, tl, key });
        chatTrPump();
    }

    function chatTrEnsureStyle() {
        if (document.getElementById('lolex-chat-tr-style')) return;
        const st = document.createElement('style'); st.id = 'lolex-chat-tr-style';
        st.textContent = '.lolex-chat-tr{display:block;font-size:.85em;opacity:.9;color:#8fd3ff;padding-left:1vh;word-break:break-word;}';
        (document.head || document.documentElement).appendChild(st);
    }

    function chatTrExtract(msg) {
        const name = msg.querySelector('.namelabel');
        if (!name) return '';
        const clone = msg.cloneNode(true);
        clone.querySelectorAll('.lolex-chat-tr').forEach(n => n.remove());
        return (clone.textContent || '').slice((name.textContent || '').length).replace(/^\s*:\s*/, '').trim();
    }

    function chatTrAnnotate(root, tl) {
        root.querySelectorAll('.chatmsg').forEach(msg => {
            if (msg.querySelector('.lolex-chat-tr')) return;
            const text = chatTrExtract(msg);
            if (text.length < 2 || !/\p{L}/u.test(text)) return;
            const key = tl + '\u0000' + text;
            if (!CT.cache.has(key)) { chatTrEnqueue(text, tl, key); return; }
            const out = CT.cache.get(key);
            if (!out) return;
            const span = document.createElement('span');
            span.className = 'lolex-chat-tr';
            span.textContent = '↳ ' + out;
            msg.appendChild(span);
        });
    }

    function chatTrObserve() { CT.targets.forEach(tg => CT.obs.observe(tg, { childList: true, subtree: true })); }
    function chatTrScheduleScan() { if (CT.timer) return; CT.timer = setTimeout(() => { CT.timer = null; chatTrScan(); }, 30); }

    function chatTrScan() {
        if (!CT.booted || !chatTrOn()) return;
        CT.obs.disconnect();   // 自分の変更で再発火しないようにする
        try {
            const tl = chatTrTarget();
            CT.targets.forEach(tg => chatTrAnnotate(tg, tl));
            const h = document.getElementById('feed-history');
            if (h && h.dataset.lolexTrStick === '1') h.scrollTop = h.scrollHeight;
        } finally { chatTrObserve(); }
    }

    function chatTrRemoveAll() { document.querySelectorAll('.lolex-chat-tr').forEach(n => n.remove()); }
    function chatTrApply() { if (chatTrOn()) chatTrScan(); else chatTrRemoveAll(); }
    function chatTrReset() { chatTrRemoveAll(); chatTrScan(); }   // 言語を切り替えたとき

    function chatTrBoot() {
        const tryBoot = () => {
            const feed = document.getElementById('feed'), hist = document.getElementById('feed-history');
            if (!feed && !hist) return false;
            chatTrEnsureStyle();
            [feed, hist].filter(Boolean).forEach(tg => CT.targets.push(tg));
            if (hist) hist.addEventListener('scroll', () => {
                hist.dataset.lolexTrStick = hist.scrollTop + hist.clientHeight >= hist.scrollHeight - 8 ? '1' : '0';
            });
            CT.obs = new MutationObserver(() => chatTrScheduleScan());
            CT.booted = true;
            chatTrObserve();
            chatTrScan();
            return true;
        };
        if (tryBoot()) return;
        const iv = setInterval(() => { if (tryBoot()) clearInterval(iv); }, 500);
        setTimeout(() => clearInterval(iv), 300000);
    }

    chatTrBoot();
    initializeScript();

})();