/* ==========================================================================
   각할모 · 무언의 몰입방 v0.4.1
   순수 바닐라 JS. 서버 없이 localStorage로만 동작하고,
   실시간 방 기능은 supabase-config.js 스켈레톤으로 분리해 두었다.
   v0.3: 몰입 사운드 · 감성 테마 4종 · 오늘의 공용 로비 · SEO
   v0.3.1: 합성음 대신 실제 녹음(퍼블릭 도메인) 앰비언스 루프로 사운드 교체
   v0.3.2: 빗소리·모닥불을 잔비(잎 위 빗방울)·장작 타닥 소리로 교체 (카페는 그대로)
   v0.4.0: 완료 인증 카드 PNG 저장 · 무언의 응원(👏🔥☕) · 방 안에서 할 일 수정 ·
           5분 휴식 모드 · 기록 화면 7일 주간 그래프와 전체 누적 시간
   v0.4.1: 모닥불 소리를 아예 다른 장작 타는 녹음(Close Up Burning Fire)으로 교체
   ========================================================================== */
(() => {
  'use strict';

  /* ---------------- 상수 ---------------- */
  const AVATARS = [
    { id: 'cat',    name: '뚱냥',  file: 'real-cat' },
    { id: 'monkey', name: '몽키',  file: 'real-monkey' },
    { id: 'duck',   name: '꽥꽥',  file: 'real-duck' },
    { id: 'bunny',  name: '깡총',  file: 'real-bunny' },
    { id: 'dog',    name: '시바',  file: 'real-dog' },
    { id: 'alien',  name: '민트',  file: 'real-alien' }
  ];
  const AVATAR_SRC = (file, small = true) =>
    `assets/avatars/${small ? 'sm/' : ''}${file}${small ? '.webp' : '.png'}`;

  // 오늘의 공용 로비: 누구나 같은 코드로 모이는 고정 방
  const LOBBY = 'LOBBY';

  // 감성 테마 4종 — data-theme 값과 styles.css의 팔레트가 1:1로 대응한다
  const THEMES = {
    cozy:     { name: '코지 페이퍼', emoji: '☀️', color: '#F7F1E6', scheme: 'light' },
    midnight: { name: '미드나잇',    emoji: '🌙', color: '#080C14', scheme: 'dark' },
    forest:   { name: '새벽 숲',    emoji: '🌲', color: '#06110D', scheme: 'dark' },
    fire:     { name: '모닥불',      emoji: '🔥', color: '#150E0A', scheme: 'dark' }
  };
  const THEME_LEGACY = { dark: 'midnight', light: 'cozy', auto: 'auto' };

  const SOUND_LABEL = { off: '꺼짐', rain: '🌧️ 빗소리', fire: '🔥 모닥불', cafe: '☕ 카페' };

  // v0.4: 무언의 응원 — 메이트 카드에서 1-tap 으로 보내는 조용한 리액션
  const CHEERS = ['👏', '🔥', '☕'];
  const CHEER_COOLDOWN_MS = 2500;
  const BREAK_SEC = 300;

  // 완료 인증 카드(1080×1350 PNG)를 그릴 때 쓰는 테마별 팔레트 — styles.css의 CSS 변수와 같은 값
  const CERT_FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  const CERT_PALETTES = {
    midnight: { bg: '#080c14', bgSoft: '#121c2e', ink: '#e9eef7', ink2: '#9aa8bc', ink3: '#6d7b91', moss: '#8fe3c2', mossInk: '#06231b', glow1: 'rgba(120,190,255,0.20)', glow2: 'rgba(255,200,130,0.12)', cardFill: 'rgba(255,255,255,0.05)', line: 'rgba(255,255,255,0.15)', mossSoft: 'rgba(143,227,194,0.12)', grain: 'rgba(230,240,255,1)' },
    cozy:     { bg: '#f7f1e6', bgSoft: '#f0e6d6', ink: '#3a2e22', ink2: '#6e5f4d', ink3: '#9a8a75', moss: '#4f6b45', mossInk: '#fffdf8', glow1: 'rgba(196,154,92,0.26)', glow2: 'rgba(120,150,110,0.18)', cardFill: 'rgba(255,253,248,0.72)', line: 'rgba(74,56,38,0.16)', mossSoft: 'rgba(79,107,69,0.12)', grain: 'rgba(120,94,60,1)' },
    forest:   { bg: '#06110d', bgSoft: '#0d2119', ink: '#e3f2ea', ink2: '#94afa1', ink3: '#647e71', moss: '#9be8b0', mossInk: '#05200f', glow1: 'rgba(90,210,150,0.20)', glow2: 'rgba(70,130,200,0.14)', cardFill: 'rgba(190,255,220,0.05)', line: 'rgba(200,255,225,0.15)', mossSoft: 'rgba(155,232,176,0.12)', grain: 'rgba(200,255,225,1)' },
    fire:     { bg: '#150e0a', bgSoft: '#2a1509', ink: '#f8ede2', ink2: '#c0a692', ink3: '#8e7663', moss: '#ffb27a', mossInk: '#2a1004', glow1: 'rgba(255,140,60,0.24)', glow2: 'rgba(255,90,40,0.16)', cardFill: 'rgba(255,220,190,0.05)', line: 'rgba(255,220,190,0.15)', mossSoft: 'rgba(255,178,122,0.14)', grain: 'rgba(255,210,160,1)' }
  };

  const KEYS = {
    profile: 'gakhalmo.profile',
    sessions: 'gakhalmo.sessions',
    timer: 'gakhalmo.timer',
    theme: 'gakhalmo.theme',
    sound: 'gakhalmo.sound'
  };
  const RING_C = 2 * Math.PI * 98;

  const DEMO_MATES = [
    { name: '책벌레',   avatar: 'dog',   task: '소설 30쪽 읽기',      target: 50, left: 31 * 60, status: 'focus' },
    { name: '코딩하는 밤', avatar: 'alien', task: '리액트 강의 1강 듣기', target: 25, left: 12 * 60, status: 'focus' },
    { name: '느린 러너', avatar: 'bunny', task: '트레드밀 3km',        target: 25, left: 18 * 60, status: 'pause' }
  ];
  const freshDemoMates = () => DEMO_MATES.map((m, i) => ({ ...m, id: `demo_${i}`, live: false }));

  /* ---------------- 저장소 ---------------- */
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        /* 저장 공간이 막혀도 앱은 계속 동작한다 */
      }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch (e) {}
    }
  };

  /* ---------------- 상태 ---------------- */
  const state = {
    profile: null,      // { nick, task, avatar, target, room }
    timer: null,        // { status, targetSec, elapsed, startedAt }
    sessions: [],
    demoMates: [],      // 실제 접속자가 없을 때 함께 보여주는 예시 메이트
    realMates: [],      // Supabase Presence 로 들어온 실제 접속자
    showDemo: true,
    demoTouched: false, // 사용자가 직접 데모 토글을 건드렸는지
    target: 25,
    avatar: AVATARS[0].id,
    view: 'setup',
    mode: 'lobby',      // 'lobby' | 'private'
    lastTickSecond: null,
    lastMateTick: 0,
    cheerAt: {}         // 응원 쿨다운: 대상 id → 마지막으로 보낸 시각(ms)
  };

  /* ---------------- 실시간 연결 상태 ---------------- */
  const RT = {
    client: null,
    channel: null,
    room: null,
    status: 'off',   // off | connecting | live | error
    myId: null
  };

  /* ---------------- DOM ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {};
  function cacheDom() {
    el.app = $('#app');
    el.viewSetup = $('#view-setup');
    el.viewRoom = $('#view-room');
    el.viewRecords = $('#view-records');
    el.tabbar = $('#tabbar');
    el.setupForm = $('#setup-form');
    el.nick = $('#nick-input');
    el.task = $('#task-input');
    el.room = $('#room-input');
    el.targetSeg = $('#target-seg');
    el.targetHint = $('#target-hint');
    el.avatarGrid = $('#avatar-grid');
    el.genRoom = $('#gen-room');
    el.roomMode = $('#room-mode');
    el.roomPrivate = $('#room-private');
    el.roomHint = $('#room-hint');

    el.moodBar = $('#mood-bar');

    el.roomCode = $('#room-code');
    el.roomKicker = $('#room-kicker');
    el.roomSub = $('#room-sub');
    el.btnCopy = $('#btn-copy');
    el.btnLeave = $('#btn-leave');
    el.presence = $('#presence');
    el.presenceStack = $('#presence-stack');
    el.presenceText = $('#presence-text');

    el.meAvatar = $('#me-avatar');
    el.meNick = $('#me-nick');
    el.meTask = $('#me-task');
    el.meTaskRow = $('#me-task-row');
    el.btnTaskEdit = $('#btn-task-edit');
    el.meTaskInput = $('#me-task-input');
    el.cheerGet = $('#cheer-get');
    el.meStatus = $('#me-status');
    el.timer = $('.timer');
    el.ring = $('#ring-progress');
    el.time = $('#time');
    el.timerLabel = $('#timer-label');
    el.btnStart = $('#btn-start');
    el.btnAdd = $('#btn-add');
    el.btnDone = $('#btn-done');
    el.btnBreak = $('#btn-break');
    el.deskFoot = $('#desk-foot');

    el.mateGrid = $('#mate-grid');
    el.mateCount = $('#mate-count');
    el.demoNote = $('#demo-note');

    el.sound = $('#sound');
    el.soundChips = $('#sound-chips');
    el.soundNow = $('#sound-now');
    el.soundVol = $('#sound-vol');
    el.soundVolVal = $('#sound-vol-val');

    el.statsToday = $('#stat-today');
    el.statsStreak = $('#stat-streak');
    el.statsCount = $('#stat-count');
    el.history = $('#history');
    el.tabRoom = $('#tab-room');
    el.tabRecords = $('#tab-records');
    el.btnBackRoom = $('#btn-back-room');
    el.weekChart = $('#week-chart');
    el.weekSum = $('#week-sum');
    el.weekAvg = $('#week-avg');
    el.statTotal = $('#stat-total');

    el.certSheet = $('#cert-sheet');
    el.certAvatar = $('#cert-avatar');
    el.certMinutes = $('#cert-minutes');
    el.certTask = $('#cert-task');
    el.certMeta = $('#cert-meta');
    el.btnShare = $('#btn-share');
    el.btnSaveImage = $('#btn-save-image');
    el.btnCertBreak = $('#btn-cert-break');
    el.btnCertClose = $('#btn-cert-close');
    el.toast = $('#toast');
  }

  /* ---------------- 유틸 ---------------- */
  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  function fmtClock(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    return `${pad(s / 60)}:${pad(s % 60)}`;
  }
  function dateKey(d = new Date()) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function timeLabel(iso) {
    const d = new Date(iso);
    const h = d.getHours();
    const ampm = h < 12 ? '오전' : '오후';
    const hh = h % 12 === 0 ? 12 : h % 12;
    return `${ampm} ${hh}:${pad(d.getMinutes())}`;
  }
  function dayLabel(key) {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const today = dateKey();
    const yesterday = dateKey(new Date(Date.now() - 86400000));
    if (key === today) return '오늘';
    if (key === yesterday) return '어제';
    try {
      return new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }).format(date);
    } catch (e) {
      return `${m}월 ${d}일`;
    }
  }
  function avatarById(id) {
    return AVATARS.find((a) => a.id === id) || AVATARS[0];
  }
  function roomCode() {
    const chars = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 5; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
  // 기록·인증카드에 쓰는 방 이름 (공용 로비는 코드 대신 이름으로)
  function roomLabel(room) {
    if (!room) return '';
    return room === LOBBY ? '공용 로비' : `${room}방`;
  }
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }
  function buzz(ms) {
    if ('vibrate' in navigator) { try { navigator.vibrate(ms); } catch (e) {} }
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* ---------------- 테마 (감성 무드 4종) ---------------- */
  function applyTheme(key) {
    const k = THEMES[key] ? key : 'midnight';
    document.documentElement.setAttribute('data-theme', k);
    document.documentElement.style.colorScheme = THEMES[k].scheme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEMES[k].color);
    $$('.mood').forEach((b) => {
      const on = b.dataset.mood === k;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function setTheme(key) {
    if (!THEMES[key]) return;
    store.set(KEYS.theme, key);
    applyTheme(key);
    toast(`${THEMES[key].emoji} ${THEMES[key].name}`);
  }

  function initTheme() {
    let saved = store.get(KEYS.theme, null);
    if (THEME_LEGACY[saved]) saved = THEME_LEGACY[saved];
    if (saved === 'auto' || !THEMES[saved]) {
      saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'cozy'
        : 'midnight';
    }
    applyTheme(saved);
    el.moodBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.mood');
      if (btn && btn.dataset.mood) setTheme(btn.dataset.mood);
    });
  }

  /* ---------------- 몰입 사운드 (실제 녹음 앰비언스 루프) ----------------
     합성 노이즈 대신, 퍼블릭 도메인(CC0/PD) 필드 레코딩을 34초 무이음매 루프로
     잘라 assets/sounds/ 에 넣고 그대로 재생한다. 출처와 라이선스는 README 참고.
     · AudioBufferSourceNode.loop = true → 루프 경계에 틈이 없다
     · GainNode 페이드 인/아웃 + 마스터 게인으로 볼륨 슬라이더가 매끄럽게 붙는다
     · iOS Safari 는 사용자 제스처 안에서만 AudioContext 를 깨울 수 있으므로
       버튼 클릭마다 unlock() 을 불러 둔다 (안 켜 두면 자동 완료음이 묵음이 된다)
     ------------------------------------------------------------------ */
  const Sound = (() => {
    const FADE_IN = 1.2;
    const FADE_OUT = 0.6;
    const SRC = {
      rain: 'assets/sounds/rain.mp3?v=0.3.2&b=3',
      fire: 'assets/sounds/fire.mp3?v=0.4.1&b=4',
      cafe: 'assets/sounds/cafe.mp3?v=0.3.2&b=3'
    };

    let ctx = null;
    let master = null;
    let bus = null;         // 지금 재생 중인 사운드의 게인
    let node = null;        // 지금 재생 중인 소스 노드
    let vol = 0.45;
    let kind = 'off';       // UI 가 보는 상태
    let want = 'off';       // 로딩 중에 다른 걸 골랐는지 판단하는 값
    let state = 'off';      // off | loading | on
    let reverb = null;
    const bufs = {};
    const loads = {};
    let warmed = false;

    const gainOf = (v) => Math.pow(clamp(v, 0, 1), 1.35) * 0.85;

    function ensure() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try { ctx = new AC(); } catch (e) { return null; }
        master = ctx.createGain();
        master.gain.value = gainOf(vol);
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) { /* 다음 제스처에서 다시 시도 */ }
      }
      return ctx;
    }

    /* 디코더가 남긴 앞뒤 무음을 잘라 루프 이음매를 지킨다 (mp3 패딩 대비) */
    function trim(buf) {
      const sr = buf.sampleRate;
      const n = buf.length;
      const chans = [];
      for (let c = 0; c < buf.numberOfChannels; c += 1) chans.push(buf.getChannelData(c));
      const loud = (i) => chans.some((d) => Math.abs(d[i]) > 0.002);
      let a = 0;
      let b = n - 1;
      while (a < n && !loud(a)) a += 1;
      while (b > a && !loud(b)) b -= 1;
      const pad = Math.floor(sr * 0.03);
      if (a < pad && n - 1 - b < pad) return buf;   // 잘라낼 무음이 거의 없다
      const out = ctx.createBuffer(buf.numberOfChannels, Math.max(1, b - a + 1), sr);
      for (let c = 0; c < buf.numberOfChannels; c += 1) {
        out.getChannelData(c).set(chans[c].subarray(a, b + 1));
      }
      return out;
    }

    function load(k) {
      if (bufs[k]) return Promise.resolve(bufs[k]);
      if (loads[k]) return loads[k];
      const c = ensure();
      if (!c) return Promise.reject(new Error('no audio context'));
      loads[k] = fetch(SRC[k])
        .then((res) => {
          if (!res.ok) throw new Error('http ' + res.status);
          return res.arrayBuffer();
        })
        .then((ab) => new Promise((ok, no) => {
          const maybe = c.decodeAudioData(ab, ok, no);   // Safari 콜백 + 표준 프로미스 둘 다
          if (maybe && maybe.then) maybe.then(ok, no);
        }))
        .then((buf) => {
          const t = trim(buf);
          bufs[k] = t;
          return t;
        })
        .catch((err) => {
          delete loads[k];
          throw err;
        });
      return loads[k];
    }

    /* 한 번 재생에 성공하면 나머지 두 사운드도 조용히 미리 받아 둔다 */
    function warm() {
      if (warmed) return;
      warmed = true;
      Object.keys(SRC).forEach((k) => { load(k).catch(() => {}); });
    }

    function fadeOut() {
      const g = bus;
      const s = node;
      bus = null;
      node = null;
      if (!g) return;
      const cut = () => {
        try { if (s) s.stop(); } catch (e) {}
        try { g.disconnect(); } catch (e) {}
      };
      if (!ctx) { cut(); return; }
      const t = ctx.currentTime;
      try {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0.0001, t + FADE_OUT);
      } catch (e) {}
      setTimeout(cut, FADE_OUT * 1000 + 200);
    }

    function play(k) {
      const c = ensure();
      if (!c || !SRC[k]) return Promise.resolve(false);
      kind = k;
      want = k;
      state = 'loading';
      fadeOut();
      return load(k)
        .then((buf) => {
          if (want !== k || !ctx) return false;      // 로딩 중에 다른 걸 골랐으면 버린다
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, ctx.currentTime);
          g.connect(master);
          const s = ctx.createBufferSource();
          s.buffer = buf;
          s.loop = true;
          s.loopStart = 0;
          s.loopEnd = buf.duration;
          s.connect(g);
          s.start(0);
          g.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN);
          bus = g;
          node = s;
          state = 'on';
          warm();
          return true;
        })
        .catch(() => {
          if (want === k) {
            kind = 'off';
            want = 'off';
            state = 'off';
          }
          return false;
        });
    }

    function stop() {
      kind = 'off';
      want = 'off';
      state = 'off';
      fadeOut();
    }

    /* 완료음: 부드러운 종소리 두 번 + 낮은 몸통음, 짧은 리버브로 감싼다 */
    function space() {
      if (reverb || !ctx) return reverb;
      const len = Math.floor(ctx.sampleRate * 1.6);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c += 1) {
        const d = buf.getChannelData(c);
        for (let i = 0; i < len; i += 1) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
        }
      }
      reverb = ctx.createConvolver();
      reverb.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.3;
      reverb.connect(wet);
      wet.connect(master);
      return reverb;
    }

    function chime() {
      const c = ensure();
      if (!c || !master) return;
      const wet = space();
      const t0 = c.currentTime + 0.05;
      const strike = (at, amp, base) => {
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3400;
        lp.Q.value = 0.3;
        const out = c.createGain();
        out.gain.value = 1;
        lp.connect(out);
        out.connect(master);
        if (wet) out.connect(wet);
        [[1, 0.55, 2.6], [2.0, 0.2, 1.7], [2.98, 0.1, 1.1], [4.16, 0.05, 0.7], [5.43, 0.025, 0.5]]
          .forEach(([r, a, dec]) => {
            const o = c.createOscillator();
            o.type = 'sine';
            o.frequency.value = base * r * (1 + (Math.random() - 0.5) * 0.003);
            const g = c.createGain();
            const end = at + 0.8 + dec * 1.7;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(amp * a, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, end);
            o.connect(g);
            g.connect(lp);
            o.start(at);
            o.stop(end + 0.08);
          });
      };
      strike(t0, 0.16, 659.25);            // E5
      strike(t0 + 0.52, 0.11, 987.77);     // B5
      const body = c.createOscillator();   // 낮게 깔리는 몸통음
      body.type = 'sine';
      body.frequency.value = 329.63;       // E4
      const bg = c.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.exponentialRampToValueAtTime(0.05, t0 + 0.25);
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2);
      body.connect(bg);
      bg.connect(master);
      body.start(t0);
      body.stop(t0 + 3.3);
    }

    /* iOS: 제스처 안에서 무음 버퍼를 한 번 흘려보내 오디오 잠금을 풀어 둔다 */
    function unlock() {
      if (!ensure()) return;
      try {
        const b = ctx.createBuffer(1, 1, ctx.sampleRate);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
      } catch (e) {}
    }

    function setVolume(v) {
      vol = clamp(Number(v) || 0, 0, 1);
      if (ctx && master) {
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(gainOf(vol), t, 0.05);
      }
      return vol;
    }

    return {
      play,
      stop,
      chime,
      unlock,
      setVolume,
      getVolume: () => vol,
      getKind: () => kind,
      getState: () => state
    };
  })();

  /* ---------------- 사운드 UI ---------------- */
  function renderSound() {
    const k = Sound.getKind();
    const st = Sound.getState();
    const pct = Math.round(Sound.getVolume() * 100);
    $$('.snd', el.soundChips).forEach((b) => {
      const on = b.dataset.sound === k;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-busy', on && st === 'loading' ? 'true' : 'false');
    });
    if (k === 'off') el.soundNow.textContent = '꺼짐';
    else if (st === 'loading') el.soundNow.textContent = `${SOUND_LABEL[k]} 불러오는 중…`;
    else el.soundNow.textContent = `${SOUND_LABEL[k]} 재생 중`;
    el.sound.dataset.on = k === 'off' ? 'off' : 'on';
    el.soundVolVal.textContent = String(pct);
    if (document.activeElement !== el.soundVol) el.soundVol.value = String(pct);
  }

  function initSound() {
    const saved = store.get(KEYS.sound, null);
    const v = typeof saved === 'number' ? clamp(saved, 0, 1) : 0.45;
    Sound.setVolume(v);
    el.soundVol.value = String(Math.round(v * 100));
    renderSound();
  }

  /* ---------------- 1. 세팅 화면 ---------------- */
  function buildAvatarGrid() {
    el.avatarGrid.innerHTML = '';
    AVATARS.forEach((a) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-opt' + (a.id === state.avatar ? ' is-active' : '');
      btn.dataset.avatar = a.id;
      btn.setAttribute('aria-pressed', a.id === state.avatar ? 'true' : 'false');
      btn.innerHTML = `<img src="${AVATAR_SRC(a.file)}" alt="${a.name}" width="62" height="62" loading="lazy"><span>${a.name}</span>`;
      btn.addEventListener('click', () => {
        state.avatar = a.id;
        $$('.avatar-opt', el.avatarGrid).forEach((b) => {
          const on = b.dataset.avatar === a.id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      });
      el.avatarGrid.appendChild(btn);
    });
  }

  function setTarget(v) {
    state.target = v;
    $$('.seg-btn', el.targetSeg).forEach((b) => {
      const on = Number(b.dataset.target) === v;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.targetHint.textContent = v === 25
      ? '뽀모도로 한 판. 25분 뒤 인증 카드가 나와요.'
      : v === 50
        ? '길게 몰입하는 날. 50분 한 판.'
        : '시간 제한 없이, 끝낼 때 완료를 누르세요.';
  }

  /* 방 모드: 오늘의 공용 로비(기본) / 친구랑 비밀방 */
  function setRoomMode(mode, opts = {}) {
    state.mode = mode === 'private' ? 'private' : 'lobby';
    const lobby = state.mode === 'lobby';
    $$('.mode-btn', el.roomMode).forEach((b) => {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.roomPrivate.hidden = lobby;
    el.roomHint.innerHTML = lobby
      ? '지금 링크를 연 사람들이 <b>모두 이 방</b>에 모여요. 코드는 <b>LOBBY</b>.'
      : '비워 두면 새 방이 만들어져요. 친구에겐 <b>링크만</b> 보내면 끝.';
    if (opts.code) el.room.value = opts.code;
  }

  function showSetup(prefill = {}) {
    state.view = 'setup';
    el.viewSetup.hidden = false;
    el.viewRoom.hidden = true;
    el.viewRecords.hidden = true;
    el.tabbar.hidden = true;
    el.app.classList.remove('has-tabs');

    if (prefill.nick) el.nick.value = prefill.nick;
    if (prefill.task) el.task.value = prefill.task;
    if (prefill.room) el.room.value = prefill.room;
    setRoomMode(prefill.mode || state.mode);
    setTarget(prefill.target ?? state.target);
    if (prefill.avatar) {
      state.avatar = prefill.avatar;
      buildAvatarGrid();
    }
    document.title = '각할모 · 무언의 몰입방';
    window.scrollTo({ top: 0 });
  }

  function submitSetup(ev) {
    ev.preventDefault();
    const nick = el.nick.value.trim();
    const task = el.task.value.trim();
    if (!nick) { el.nick.focus(); toast('닉네임을 적어 주세요'); return; }
    if (!task) { el.task.focus(); toast('오늘 할 일을 한 줄 적어 주세요'); return; }

    const code = state.mode === 'lobby'
      ? LOBBY
      : ((el.room.value.trim().toUpperCase()).replace(/[^A-Z0-9]/g, '').slice(0, 8) || roomCode());

    state.profile = {
      nick,
      task,
      avatar: state.avatar,
      target: state.target,
      room: code
    };
    store.set(KEYS.profile, state.profile);

    // 새 방에 들어가면 타이머는 초기화
    state.timer = null;
    store.remove(KEYS.timer);

    if (code === LOBBY) toast('오늘의 공용 로비에 들어왔어요');
    enterRoom({ fresh: true });
  }

  /* ---------------- 2. 방 화면 ---------------- */
  function syncUrl(room) {
    try {
      const url = new URL(window.location.href);
      if (room) url.searchParams.set('room', room);
      else url.searchParams.delete('room');
      window.history.replaceState({}, '', url);
    } catch (e) {}
  }

  function enterRoom(opts = {}) {
    const p = state.profile;
    if (!p) { showSetup(); return; }

    state.view = 'room';
    el.viewSetup.hidden = true;
    el.viewRoom.hidden = false;
    el.viewRecords.hidden = true;
    el.tabbar.hidden = false;
    el.app.classList.add('has-tabs');
    syncUrl(p.room);

    el.roomCode.textContent = p.room === LOBBY ? '공용 로비' : p.room;
    el.roomKicker.textContent = p.room === LOBBY ? '오늘의 공용 로비' : '무언의 몰입방';
    el.roomSub.hidden = p.room !== LOBBY;
    el.roomSub.textContent = p.room === LOBBY ? 'LOBBY · 같은 시간에 모인 모두와' : '';
    el.btnCopy.title = p.room === LOBBY ? '로비 링크 복사' : '방 링크 복사';
    el.btnCopy.setAttribute('aria-label', el.btnCopy.title);
    el.meNick.textContent = p.nick;
    el.meTask.textContent = p.task;
    if (el.meTaskRow) el.meTaskRow.hidden = false;
    if (el.meTaskInput) { el.meTaskInput.hidden = true; el.meTaskInput.value = p.task; }
    el.meAvatar.src = AVATAR_SRC(avatarById(p.avatar).file);

    if (!state.timer) {
      state.timer = {
        status: 'idle',
        mode: 'focus',
        targetSec: p.target * 60,
        elapsed: 0,
        startedAt: 0
      };
    }
    if (!state.demoMates.length) {
      state.demoMates = freshDemoMates();
    }
    if (opts.fresh) {
      state.demoMates = freshDemoMates();
      if (!state.demoTouched) state.showDemo = true;
    }

    startTicking();
    renderTimer();
    renderMates();
    connectRealtime(p.room);
    window.scrollTo({ top: 0 });
  }

  function renderPresence() {
    if (!el.presenceText) return;
    const realN = state.realMates.length;
    const demoN = state.showDemo ? state.demoMates.filter((m) => m.status !== 'done').length : 0;
    const total = realN + demoN + 1;

    const stack = [state.profile ? state.profile.avatar : AVATARS[0].id]
      .concat(state.realMates.map((m) => m.avatar));
    if (RT.status !== 'live' && state.showDemo) {
      stack.push(...state.demoMates.map((m) => m.avatar));
    }
    el.presenceStack.innerHTML = stack
      .slice(0, 4)
      .map((id) => `<img src="${AVATAR_SRC(avatarById(id).file)}" alt="" width="24" height="24">`)
      .join('');

    el.presence.dataset.state = RT.status;
    if (RT.status === 'live') {
      el.presenceText.innerHTML = `🟢 실시간 연결됨 · <b>${realN + 1}</b>명 몰입 중`;
    } else if (RT.status === 'connecting') {
      el.presenceText.innerHTML = `🟡 실시간 연결 중… · <b>${total}</b>명`;
    } else if (RT.status === 'error') {
      el.presenceText.innerHTML = `🔴 실시간 연결 끊김 · <b>${total}</b>명`;
    } else {
      el.presenceText.innerHTML = `<b>${total}</b>명이 말 없이 몰입 중 <span class="presence-mode">데모</span>`;
    }
  }

  /* ---------------- 실시간 (Supabase Realtime Presence) ----------------
     같은 방 코드로 들어온 사람들의 "지금 상태"만 주고받는다.
     별도 테이블 없이 채널 하나(gakhalmo:room:CODE)의 presence 로만 동작.
     ------------------------------------------------------------------ */
  function clientId() {
    const KEY = 'gakhalmo.clientId';
    try {
      let id = sessionStorage.getItem(KEY);
      if (!id) {
        id = `u_${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(KEY, id);
      }
      return id;
    } catch (e) {
      return `u_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  function myPresence() {
    const p = state.profile;
    const t = state.timer;
    return {
      id: RT.myId,
      name: p ? p.nick : '',
      goal: p ? p.task : '',
      avatar: p ? p.avatar : 'cat',
      // 휴식 중에는 'break' 로 알려 메이트 카드에 '5분 쉼' 이 뜨게 한다
      status: t ? (t.mode === 'break' ? (t.status === 'running' ? 'break' : 'paused') : t.status) : 'idle',
      startedAt: t && t.status === 'running' ? t.startedAt : 0,
      targetSec: t ? t.targetSec : 0,
      elapsedSec: Math.round(t ? t.elapsed : 0)
    };
  }

  function connectRealtime(room) {
    const rt = window.GakhalmoRealtime;
    if (!rt || !rt.isConfigured()) {
      RT.status = 'off';
      renderPresence();
      return;
    }
    RT.client = rt.getClient();
    if (!RT.client) {
      RT.status = 'off';
      renderPresence();
      return;
    }
    if (!RT.myId) RT.myId = clientId();
    if (RT.channel && RT.room === room && RT.status !== 'off') return;

    disconnectRealtime(false);
    RT.room = room;
    RT.status = 'connecting';

    const channel = RT.client.channel(`${'gakhalmo:room:'}${room}`, {
      config: { presence: { key: RT.myId } }
    });
    RT.channel = channel;

    const resync = () => { syncPresence(channel); };
    channel.on('presence', { event: 'sync' }, resync);
    channel.on('presence', { event: 'join' }, resync);
    channel.on('presence', { event: 'leave' }, resync);

    // v0.4: 무언의 응원 — 같은 채널의 broadcast('cheer')로 조용히 전한다
    channel.on('broadcast', { event: 'cheer' }, (msg) => {
      const payload = (msg && msg.payload) || msg || {};
      if (payload.to && payload.to === RT.myId) receiveCheer(payload);
    });

    channel.subscribe((status) => {
      if (RT.channel !== channel) return;
      if (status === 'SUBSCRIBED') {
        RT.status = 'live';
        pushPresence();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        RT.status = 'error';
      } else if (status === 'CLOSED') {
        RT.status = 'off';
      }
      renderMates();
      renderPresence();
    });

    renderPresence();
    renderMates();
  }

  function syncPresence(channel) {
    const raw = (channel.presenceState && channel.presenceState()) || {};
    const list = [];
    Object.keys(raw).forEach((key) => {
      (raw[key] || []).forEach((meta) => {
        if (!meta || !meta.id || meta.id === RT.myId) return;
        list.push({
          id: meta.id,
          name: meta.name || '익명',
          goal: meta.goal || '',
          avatar: meta.avatar || 'cat',
          status: meta.status || 'idle',
          startedAt: Number(meta.startedAt) || 0,
          targetSec: Number(meta.targetSec) || 0,
          elapsedSec: Number(meta.elapsedSec) || 0
        });
      });
    });
    state.realMates = list;
    // 실제 접속자가 없을 때만 데모 메이트를 기본으로 보여준다.
    if (!state.demoTouched) state.showDemo = list.length === 0;
    renderMates();
    renderPresence();
  }

  function pushPresence() {
    if (!RT.channel || RT.status !== 'live' || !state.profile) return;
    RT.channel.track(myPresence()).catch(() => {});
  }

  function disconnectRealtime(shouldRender = true) {
    const channel = RT.channel;
    const client = RT.client;
    RT.channel = null;
    RT.room = null;
    RT.status = 'off';
    state.realMates = [];
    if (channel) {
      try { channel.untrack(); } catch (e) {}
      try { if (client) client.removeChannel(channel); } catch (e) {}
    }
    if (shouldRender) { renderMates(); renderPresence(); }
  }

  const STATUS_LABEL = { idle: '준비됨', running: '몰입 중', paused: '잠깐 멈춤', done: '완료' };
  const STATUS_ATTR = { idle: 'idle', running: 'focus', paused: 'pause', done: 'done' };

  function timerElapsed(t = state.timer) {
    if (!t) return 0;
    if (t.status === 'running') return t.elapsed + (Date.now() - t.startedAt) / 1000;
    return t.elapsed;
  }
  function timerRemaining(t = state.timer) {
    if (!t) return 0;
    if (!t.targetSec) return timerElapsed(t);
    return Math.max(0, t.targetSec - timerElapsed(t));
  }
  function timerRatio(t = state.timer) {
    if (!t || !t.targetSec) return 0;
    return clamp(timerRemaining(t) / t.targetSec, 0, 1);
  }

  function renderTimer() {
    const t = state.timer;
    if (!t) return;
    const remaining = timerRemaining(t);
    const display = t.targetSec ? remaining : timerElapsed(t);

    const isBreak = t.mode === 'break';

    el.time.textContent = fmtClock(display);
    if (isBreak) {
      el.meStatus.textContent = t.status === 'running' ? '휴식 중' : t.status === 'paused' ? '휴식 멈춤' : '휴식';
      el.meStatus.dataset.state = t.status === 'running' ? 'pause' : 'idle';
    } else {
      el.meStatus.textContent = STATUS_LABEL[t.status] || '준비됨';
      el.meStatus.dataset.state = STATUS_ATTR[t.status] || 'idle';
    }
    el.timer.classList.toggle('is-free', !t.targetSec && !isBreak);
    el.timer.classList.toggle('is-pause', t.status === 'paused' && !isBreak);
    el.timer.classList.toggle('is-break', isBreak);

    if (t.targetSec) {
      el.ring.style.strokeDashoffset = String(RING_C * (1 - timerRatio(t)));
    } else {
      el.ring.style.strokeDashoffset = '';
    }

    if (t.status === 'running') {
      el.btnStart.textContent = '일시정지';
      el.timerLabel.textContent = isBreak ? '5분 휴식 중' : (t.targetSec ? '몰입 중' : '자유 몰입 중');
      el.deskFoot.textContent = isBreak
        ? '잠깐 숨 고르는 시간이에요. 물 한 잔 마셔요.'
        : '말하지 않아도 괜찮아요. 지금 이 시간은 내 것이에요.';
    } else if (t.status === 'paused') {
      el.btnStart.textContent = '이어서';
      el.timerLabel.textContent = isBreak ? '휴식 잠깐 멈춤' : '잠깐 멈춤';
      el.deskFoot.textContent = isBreak
        ? '쉬는 것도 몰입의 일부예요. 이어서 쉬어요.'
        : '숨 한 번 고르고 다시 이어가요.';
    } else {
      el.btnStart.textContent = t.elapsed > 0 ? '이어서' : '몰입 시작';
      el.timerLabel.textContent = t.targetSec ? '몰입 준비' : '자유 몰입';
      el.deskFoot.textContent = '말하지 않아도 괜찮아요. 타이머만 켜 두세요.';
    }
    el.btnAdd.hidden = !t.targetSec || isBreak;
    if (el.btnDone) el.btnDone.textContent = isBreak ? '휴식 끝' : '완료';
    if (el.btnBreak) {
      el.btnBreak.textContent = isBreak ? '☕ 휴식 그만두기' : '☕ 5분 쉬기';
      el.btnBreak.classList.toggle('is-break', isBreak);
    }
    document.title = t.status === 'running'
      ? `${fmtClock(display)} · 각할모`
      : '각할모 · 무언의 몰입방';
  }

  function persistTimer() {
    if (!state.timer) return;
    store.set(KEYS.timer, state.timer);
  }

  let tickId = null;
  function startTicking() {
    if (tickId) return;
    tickId = setInterval(() => {
      if (!state.timer) return;
      const t = state.timer;
      if (t.status === 'running') {
        if (t.targetSec && timerElapsed(t) >= t.targetSec) {
          if (t.mode === 'break') endBreak(true);
          else finishSession({ auto: true });
          return;
        }
        const sec = Math.floor(timerRemaining(t));
        if (sec !== state.lastTickSecond) {
          state.lastTickSecond = sec;
          renderTimer();
        }
      }
      tickMates();
    }, 250);
  }

  function toggleTimer() {
    const t = state.timer;
    if (!t) return;
    Sound.unlock();   // iOS: 완료 차임벨을 위해 미리 오디오 잠금을 풀어 둔다
    if (t.status === 'running') {
      t.elapsed = timerElapsed(t);
      t.startedAt = 0;
      t.status = 'paused';
      buzz(10);
    } else {
      if (t.status === 'done' || t.status === 'idle') {
        if (t.status === 'done') { t.elapsed = 0; }
        if (t.targetSec && t.elapsed >= t.targetSec) t.elapsed = 0;
      }
      t.status = 'running';
      t.startedAt = Date.now();
      buzz(15);
    }
    persistTimer();
    renderTimer();
    pushPresence();
  }

  function addFive() {
    const t = state.timer;
    if (!t || !t.targetSec || t.mode === 'break') return;
    if (t.status === 'running') t.elapsed = timerElapsed(t);
    t.targetSec += 300;
    if (t.status === 'running') t.startedAt = Date.now();
    persistTimer();
    renderTimer();
    pushPresence();
    toast('5분 더, 천천히 이어가요');
  }

  function finishSession(opts = {}) {
    const t = state.timer;
    if (!t) return;
    // 휴식 타이머는 몰입 기록에 남기지 않고 조용히 끝낸다
    if (t.mode === 'break') { endBreak(timerElapsed(t) >= BREAK_SEC); return; }
    const elapsed = timerElapsed(t);
    const minutes = t.targetSec
      ? Math.max(1, Math.round(Math.min(elapsed, t.targetSec) / 60))
      : Math.max(1, Math.round(elapsed / 60));

    if (t.status === 'idle' && !opts.auto) {
      toast('아직 시작 전이에요. 몰입 시작을 눌러 주세요');
      return;
    }

    const now = new Date();
    const session = {
      id: `s_${now.getTime()}`,
      at: now.toISOString(),
      date: dateKey(now),
      minutes,
      task: state.profile.task,
      avatar: state.profile.avatar,
      room: state.profile.room
    };
    state.sessions.unshift(session);
    store.set(KEYS.sessions, state.sessions);

    // 타이머 초기화 (같은 목표 시간 유지)
    t.status = 'idle';
    t.elapsed = 0;
    t.startedAt = 0;
    persistTimer();
    renderTimer();
    renderStats();
    renderHistory();
    pushPresence();
    Sound.unlock();
    Sound.chime();
    buzz([40, 60, 40]);
    showCert(session);
  }

  function resetAll() {
    const p = state.profile;
    state.timer = { status: 'idle', mode: 'focus', targetSec: p.target * 60, elapsed: 0, startedAt: 0 };
    persistTimer();
    renderTimer();
  }

  /* ---------------- v0.4: 방 안에서 할 일 바로 수정 ---------------- */
  function startTaskEdit() {
    const p = state.profile;
    if (!p) return;
    el.meTaskRow.hidden = true;
    el.meTaskInput.hidden = false;
    el.meTaskInput.value = p.task;
    el.meTaskInput.focus();
    try { el.meTaskInput.select(); } catch (e) {}
  }

  function endTaskEdit(save) {
    if (!el.meTaskInput || el.meTaskInput.hidden) return;
    el.meTaskInput.hidden = true;
    el.meTaskRow.hidden = false;
    if (save === false || !state.profile) return;
    const next = el.meTaskInput.value.trim().slice(0, 40);
    if (!next) { toast('할 일은 비워 둘 수 없어요'); return; }
    if (next === state.profile.task) return;
    state.profile.task = next;
    store.set(KEYS.profile, state.profile);
    el.meTask.textContent = next;
    el.meTaskInput.value = next;
    pushPresence();          // 방 사람들에게 바뀐 할 일을 바로 알린다
    toast('오늘 할 일을 바꿨어요');
  }

  /* ---------------- v0.4: 5분 휴식 모드 ---------------- */
  function startBreak() {
    if (!state.profile) return;
    Sound.unlock();
    state.timer = { status: 'running', mode: 'break', targetSec: BREAK_SEC, elapsed: 0, startedAt: Date.now() };
    state.lastTickSecond = null;
    persistTimer();
    renderTimer();
    pushPresence();
    buzz(12);
    toast('☕ 5분 쉬기 시작 · 숨 한 번 고르고 올게요');
  }

  function endBreak(completed) {
    if (!state.timer || state.timer.mode !== 'break') return;
    const p = state.profile;
    state.timer = { status: 'idle', mode: 'focus', targetSec: (p ? p.target : 25) * 60, elapsed: 0, startedAt: 0 };
    state.lastTickSecond = null;
    persistTimer();
    renderTimer();
    pushPresence();
    if (completed) {
      Sound.unlock();
      Sound.chime();
      buzz([30, 50, 30]);
      toast('☕ 5분 휴식 끝! 다시 몰입해 볼까요?');
    } else {
      toast('휴식을 마쳤어요');
    }
  }

  /* ---------------- 3. 기록 ---------------- */
  function totalMinutesOn(key) {
    return state.sessions
      .filter((s) => s.date === key)
      .reduce((sum, s) => sum + (s.minutes || 0), 0);
  }

  function streakDays() {
    const days = Array.from(new Set(state.sessions.map((s) => s.date))).sort().reverse();
    if (!days.length) return 0;
    const today = dateKey();
    const yesterday = dateKey(new Date(Date.now() - 86400000));
    if (days[0] !== today && days[0] !== yesterday) return 0;
    let streak = 1;
    let cursor = new Date(`${days[0]}T00:00:00`);
    for (let i = 1; i < days.length; i += 1) {
      cursor = new Date(cursor.getTime() - 86400000);
      if (days[i] === dateKey(cursor)) streak += 1;
      else break;
    }
    return streak;
  }

  function renderStats() {
    el.statsToday.textContent = totalMinutesOn(dateKey());
    el.statsStreak.textContent = streakDays();
    el.statsCount.textContent = state.sessions.length;
  }

  /* ---------------- v0.4: 7일 주간 그래프 · 전체 누적 시간 ---------------- */
  function formatTotal(minutes) {
    const m = Math.max(0, Math.round(minutes || 0));
    if (m < 60) return `${m}분`;
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r ? `${h}시간 ${r}분` : `${h}시간`;
  }

  function lastSevenDays() {
    const now = new Date();
    const out = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push({ key: dateKey(d), date: d });
    }
    return out;
  }

  function renderWeek() {
    if (!el.weekChart) return;
    const days = lastSevenDays();
    const totals = {};
    let all = 0;
    state.sessions.forEach((s) => {
      const m = s.minutes || 0;
      all += m;
      totals[s.date] = (totals[s.date] || 0) + m;
    });
    const values = days.map((d) => totals[d.key] || 0);
    const weekSum = values.reduce((a, b) => a + b, 0);
    const max = Math.max(25, ...values);
    const todayKey = dateKey();
    const WD = ['일', '월', '화', '수', '목', '금', '토'];

    el.weekChart.innerHTML = days.map((d, i) => {
      const v = values[i];
      const pct = v > 0 ? Math.max(10, Math.round((v / max) * 100)) : 0;
      const isToday = d.key === todayKey;
      const label = `${d.date.getMonth() + 1}월 ${d.date.getDate()}일 (${WD[d.date.getDay()]}) ${v}분`;
      return `
        <div class="week-col${isToday ? ' is-today' : ''}${v === 0 ? ' is-zero' : ''}" title="${label}">
          <span class="week-val">${v > 0 ? v : ''}</span>
          <div class="week-bar-wrap"><div class="week-bar" style="height:${pct}%"></div></div>
          <span class="week-day">${isToday ? '오늘' : WD[d.date.getDay()]}</span>
        </div>`;
    }).join('');

    el.weekChart.setAttribute('aria-label', `최근 7일 일별 몰입 시간: ${days.map((d, i) => `${d.date.getMonth() + 1}월 ${d.date.getDate()}일 ${values[i]}분`).join(', ')}`);
    if (el.weekSum) el.weekSum.textContent = `7일 합계 ${formatTotal(weekSum)}`;
    if (el.weekAvg) el.weekAvg.textContent = `하루 평균 ${Math.round(weekSum / 7)}분`;
    if (el.statTotal) el.statTotal.textContent = formatTotal(all);
  }

  function renderHistory() {
    renderStats();
    renderWeek();
    if (!state.sessions.length) {
      el.history.innerHTML = `
        <div class="empty">
          <div class="empty-mark" aria-hidden="true">🌱</div>
          <p>아직 기록이 없어요.<br>첫 25분을 채우면 여기에 쌓여요.</p>
        </div>`;
      return;
    }

    const groups = new Map();
    state.sessions.forEach((s) => {
      if (!groups.has(s.date)) groups.set(s.date, []);
      groups.get(s.date).push(s);
    });
    const keys = Array.from(groups.keys()).sort().reverse();

    el.history.innerHTML = keys.map((key) => {
      const items = groups.get(key);
      const total = items.reduce((sum, s) => sum + (s.minutes || 0), 0);
      const rows = items.map((s) => `
        <div class="entry">
          <img src="${AVATAR_SRC(avatarById(s.avatar).file)}" alt="" width="34" height="34" loading="lazy">
          <div class="entry-body">
            <div class="entry-task">${escapeHtml(s.task)}</div>
            <div class="entry-meta">${timeLabel(s.at)} · ${escapeHtml(roomLabel(s.room))}</div>
          </div>
          <span class="entry-min">${s.minutes}분</span>
        </div>`).join('');
      return `
        <section class="day-group">
          <div class="day-head">
            <span class="day-date">${dayLabel(key)}</span>
            <span class="day-total">${total}분</span>
          </div>
          <div class="day-list">${rows}</div>
        </section>`;
    }).join('');
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /* ---------------- 메이트 (실시간 + 데모) ---------------- */
  function remoteMateView(p) {
    const elapsed = p.status === 'running' && p.startedAt
      ? p.elapsedSec + Math.max(0, (Date.now() - p.startedAt) / 1000)
      : p.elapsedSec;
    const left = p.targetSec ? Math.max(0, p.targetSec - elapsed) : 0;
    const done = p.status === 'done' || (p.targetSec > 0 && left <= 0);
    return {
      live: true,
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      task: p.goal || '조용히 몰입 중',
      status: done ? 'done' : p.status,
      left,
      elapsed,
      targetSec: p.targetSec
    };
  }

  function mateViews() {
    const list = state.realMates.map(remoteMateView);
    if (state.showDemo) list.push(...state.demoMates);
    return list;
  }

  function mateStatusAttr(s) {
    if (s === 'running' || s === 'focus') return 'focus';
    if (s === 'paused' || s === 'pause' || s === 'break') return 'pause';
    if (s === 'done') return 'done';
    return 'idle';
  }

  function mateStatusLabel(s) {
    if (s === 'running' || s === 'focus') return '몰입 중';
    if (s === 'break') return '5분 쉼';
    if (s === 'paused' || s === 'pause') return '잠깐 쉼';
    if (s === 'done') return '완료';
    return '준비됨';
  }

  function mateTimeText(m) {
    if (m.status === 'done') return '완료';
    if (m.live && !m.targetSec) return `${Math.max(0, Math.floor(m.elapsed / 60))}분째`;
    const left = Math.max(0, Math.round(m.left));
    return `${left >= 60 ? `${Math.floor(left / 60)}분` : `${left}초`} 남음`;
  }

  function renderMates() {
    const list = mateViews();
    el.mateGrid.innerHTML = list.map((m, i) => {
      const label = mateStatusLabel(m.status);
      const timeText = mateTimeText(m);
      return `
        <article class="mate${m.status === 'done' ? ' is-done' : ''}${m.live ? ' is-live' : ''}" data-i="${i}" data-id="${escapeHtml(m.id || '')}">
          <div class="mate-top">
            <img src="${AVATAR_SRC(avatarById(m.avatar).file)}" alt="" width="38" height="38" loading="lazy">
            <span class="mate-name">${escapeHtml(m.name)}</span>
            ${m.live ? '<span class="live-badge">실시간</span>' : '<span class="demo-tag">데모</span>'}
          </div>
          <p class="mate-task">${escapeHtml(m.task)}</p>
          <div class="mate-foot">
            <span class="mate-status" data-state="${mateStatusAttr(m.status)}">${label}</span>
            <span class="mate-time" data-i="${i}">${timeText}</span>
          </div>
          <div class="mate-cheers" role="group" aria-label="${escapeHtml(m.name)}에게 조용히 응원 보내기">
            ${CHEERS.map((c) => `<button type="button" class="cheer-btn" data-cheer="${c}" data-i="${i}" title="조용히 응원 보내기" aria-label="${escapeHtml(m.name)}에게 ${c} 응원 보내기">${c}</button>`).join('')}
          </div>
        </article>`;
    }).join('');
    el.mateCount.textContent = `${list.length}명`;
    renderDemoNote();
    renderPresence();
  }

  function renderDemoNote() {
    const realN = state.realMates.length;
    const toggle = `<button type="button" class="note-btn" id="btn-demo-toggle">${state.showDemo ? '데모 메이트 숨기기' : '데모 메이트 보기'}</button>`;
    if (realN > 0) {
      el.demoNote.innerHTML = `<span class="live-badge">실시간</span> 지금 <b>${realN}명</b>이 실제로 함께 몰입 중이에요 ${toggle}`;
    } else {
      el.demoNote.innerHTML = `<span class="demo-badge">데모</span> 친구에게 링크를 보내 같이 몰입해 보세요 · 지금은 AI 데모 메이트가 함께 있어요 ${toggle}`;
    }
    const btn = $('#btn-demo-toggle');
    if (btn) {
      btn.addEventListener('click', () => {
        state.demoTouched = true;
        state.showDemo = !state.showDemo;
        renderMates();
      });
    }
  }

  function tickMates() {
    const now = Date.now();
    if (now - state.lastMateTick < 1000) return;
    state.lastMateTick = now;

    let demoFinished = false;
    state.demoMates.forEach((m) => {
      if (m.status === 'focus') {
        m.left = Math.max(0, m.left - 1);
        if (m.left === 0) { m.status = 'done'; demoFinished = true; }
      }
    });
    if (demoFinished) { renderMates(); return; }
    refreshMateTimes();
  }

  function refreshMateTimes() {
    mateViews().forEach((m, i) => {
      const card = el.mateGrid.querySelector(`.mate[data-i="${i}"]`);
      if (!card) return;
      const timeNode = card.querySelector('.mate-time');
      if (timeNode) timeNode.textContent = mateTimeText(m);
      const statusNode = card.querySelector('.mate-status');
      if (statusNode) {
        statusNode.dataset.state = mateStatusAttr(m.status);
        statusNode.textContent = mateStatusLabel(m.status);
      }
      card.classList.toggle('is-done', m.status === 'done');
    });
  }

  /* ---------------- v0.4: 무언의 응원 (조용한 1-tap 리액션) ----------------
     메이트 카드의 👏 / 🔥 / ☕ 를 누르면 같은 Realtime 채널의 broadcast
     'cheer' 이벤트로 대상을 지정해 보낸다. 받은 사람에게만 조용히 배지와
     토스트가 잠깐 뜨고, 데모 메이트는 기기 안에서만 로컬 피드백을 준다.
     ------------------------------------------------------------------ */
  let cheerBadgeTimer = null;

  function sendCheer(m, emoji) {
    if (!m || !state.profile) return;
    const icon = CHEERS.indexOf(emoji) >= 0 ? emoji : CHEERS[0];
    const key = m.id || m.name;
    const now = Date.now();
    if (now - (state.cheerAt[key] || 0) < CHEER_COOLDOWN_MS) {
      toast('잠깐, 조금 있다가 또 응원할 수 있어요');
      return;
    }
    state.cheerAt[key] = now;

    if (m.live) {
      if (!RT.channel || RT.status !== 'live') {
        toast('실시간 연결이 끊겨 응원을 보내지 못했어요');
        return;
      }
      try {
        const sent = RT.channel.send({
          type: 'broadcast',
          event: 'cheer',
          payload: { to: m.id, from: RT.myId, fromName: state.profile.nick, emoji: icon }
        });
        if (sent && sent.catch) sent.catch(() => {});
      } catch (e) { /* 전송 실패해도 아래 로컬 피드백은 그대로 */ }
      toast(`${icon} ${m.name}님에게 조용히 응원을 보냈어요`);
    } else {
      toast(`${icon} ${m.name}님에게 조용히 응원을 보냈어요 (데모)`);
    }
    buzz(8);
    flashCheer(m, icon);
  }

  function flashCheer(m, emoji) {
    const cards = $$('.mate', el.mateGrid);
    const card = cards.find((c) => c.dataset.id && c.dataset.id === String(m.id || ''));
    if (!card) return;
    const pop = document.createElement('span');
    pop.className = 'cheer-pop';
    pop.setAttribute('aria-hidden', 'true');
    pop.textContent = emoji;
    card.appendChild(pop);
    setTimeout(() => { if (pop.parentNode) pop.parentNode.removeChild(pop); }, 1000);
  }

  function receiveCheer(payload) {
    const icon = CHEERS.indexOf(payload.emoji) >= 0 ? payload.emoji : CHEERS[0];
    const from = String(payload.fromName || '함께 몰입 중인 메이트').slice(0, 12);
    toast(`${icon} ${from}님이 조용히 응원을 보냈어요`);
    buzz(20);
    if (!el.cheerGet) return;
    el.cheerGet.textContent = `${icon} 응원 받았어요!`;
    el.cheerGet.hidden = false;
    el.cheerGet.classList.remove('pop');
    void el.cheerGet.offsetWidth;   // 애니메이션 재시작
    el.cheerGet.classList.add('pop');
    clearTimeout(cheerBadgeTimer);
    cheerBadgeTimer = setTimeout(() => { el.cheerGet.hidden = true; }, 4200);
  }

  /* ---------------- 인증 카드 ---------------- */
  let lastCertSession = null;
  function showCert(session) {
    lastCertSession = session;
    el.certAvatar.src = AVATAR_SRC(avatarById(session.avatar).file);
    el.certMinutes.textContent = session.minutes;
    el.certTask.textContent = session.task;
    const d = new Date(session.at);
    el.certMeta.textContent = `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. · ${roomLabel(session.room)}`;
    el.certSheet.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeCert(goRecords) {
    el.certSheet.hidden = true;
    document.body.style.overflow = '';
    if (goRecords) showRecords();
  }
  function shareText(session) {
    const d = new Date(session.at);
    return [
      `${session.minutes}분, 말 없이 몰입했어요.`,
      '',
      `📖 ${session.task}`,
      `⏱ ${session.minutes}분 · ${roomLabel(session.room)}`,
      `🗓 ${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`,
      '',
      '결과보다 과정을 남기는 중 — 각할모(무언의 몰입방)'
    ].join('\n');
  }

  /* ---------------- v0.4: 완료 인증 카드 → PNG(1080×1350) 저장 ---------------- */
  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const str = String(text || '').trim();
    if (!str) return [''];
    const lines = [];
    let line = '';
    let overflow = false;
    for (let i = 0; i < str.length; i += 1) {
      const ch = str[i];
      const test = line + ch;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line.trim());
        line = ch === ' ' ? '' : ch;
        if (lines.length >= maxLines) { overflow = true; break; }
      } else {
        line = test;
      }
    }
    if (!overflow && line.trim()) lines.push(line.trim());
    if (overflow && lines.length) {
      let last = lines[lines.length - 1];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      lines[lines.length - 1] = `${last}…`;
    }
    return lines.slice(0, maxLines);
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('image load failed'));
      img.src = src;
    });
  }

  function drawCertCard(ctx, W, H, pal, theme, img, session) {
    // 1) 배경 — 지금 선택된 테마의 색 그라디언트 + 글로우 블롭
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, pal.bg);
    bg.addColorStop(1, pal.bgSoft);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = (cx, cy, r, color) => {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    };
    glow(W * 0.14, H * 0.06, W * 0.8, pal.glow1);
    glow(W * 0.92, H * 0.9, W * 0.75, pal.glow2);

    // 2) 실물 질감 — 테마 색의 미세 입자 (고정 시드라 매번 같은 결)
    let seed = 20261219;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    ctx.save();
    for (let i = 0; i < 90; i += 1) {
      ctx.globalAlpha = 0.08 + rnd() * 0.16;
      ctx.fillStyle = pal.grain;
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, 1.2 + rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3) 카드 프레임
    const M = 70;
    roundRectPath(ctx, M, M, W - M * 2, H - M * 2, 64);
    ctx.fillStyle = pal.cardFill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.line;
    ctx.stroke();

    // 4) 상단 브랜드 — 각 마크 + 이름
    const brandY = 152;
    ctx.textBaseline = 'middle';
    ctx.font = `800 38px ${CERT_FONT}`;
    const brandText = '각할모 · 무언의 몰입방';
    const brandW = ctx.measureText(brandText).width;
    const markSize = 66;
    const gap = 20;
    const startX = (W - (markSize + gap + brandW)) / 2;
    roundRectPath(ctx, startX, brandY - markSize / 2, markSize, markSize, 18);
    ctx.fillStyle = pal.moss;
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.mossInk;
    ctx.font = `800 36px ${CERT_FONT}`;
    ctx.fillText('각', startX + markSize / 2, brandY + 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.ink;
    ctx.font = `800 38px ${CERT_FONT}`;
    ctx.fillText(brandText, startX + markSize + gap, brandY + 2);

    // 5) 아바타 — 실물 질감 캐릭터 원본을 원형으로
    const cx = W / 2;
    const cy = 445;
    const R = 145;
    glow(cx, cy, R * 2.2, pal.mossSoft);
    ctx.beginPath();
    ctx.arc(cx, cy, R + 16, 0, Math.PI * 2);
    ctx.fillStyle = pal.mossSoft;
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = pal.moss;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    const scale = Math.max((R * 2) / img.width, (R * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();

    // 6) 몰입 시간(분)
    const num = String(session.minutes);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 220px ${CERT_FONT}`;
    const numW = ctx.measureText(num).width;
    ctx.font = `800 66px ${CERT_FONT}`;
    const unitW = ctx.measureText('분').width;
    const unitGap = 14;
    const nx = (W - (numW + unitGap + unitW)) / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.ink;
    ctx.font = `800 220px ${CERT_FONT}`;
    ctx.fillText(num, nx, 800);
    ctx.fillStyle = pal.ink2;
    ctx.font = `800 66px ${CERT_FONT}`;
    ctx.fillText('분', nx + numW + unitGap, 790);

    // 7) 오늘 할 일 (최대 2줄, 넘치면 말줄임)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.ink;
    ctx.font = `700 54px ${CERT_FONT}`;
    const lines = wrapCanvasText(ctx, session.task || '오늘의 몰입', W - 250, 2);
    let ty = 888;
    lines.forEach((lineText) => {
      ctx.fillText(lineText, W / 2, ty);
      ty += 70;
    });

    // 8) 날짜 · 방
    const d = new Date(session.at);
    const metaY = ty + 8;
    ctx.font = `600 32px ${CERT_FONT}`;
    ctx.fillStyle = pal.ink3;
    ctx.fillText(`${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. · ${roomLabel(session.room)}`, W / 2, metaY);

    // 9) 점선 구분선 + 한 줄 문구
    const divY = metaY + 48;
    ctx.save();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.moveTo(190, divY);
    ctx.lineTo(W - 190, divY);
    ctx.stroke();
    ctx.restore();

    ctx.font = `600 32px ${CERT_FONT}`;
    ctx.fillStyle = pal.ink2;
    ctx.fillText('"결과보다 과정을 남기는 중"', W / 2, divY + 52);

    // 10) 워터마크 — 각할모 + 지금 테마
    ctx.font = `800 46px ${CERT_FONT}`;
    ctx.fillStyle = pal.moss;
    ctx.fillText('각할모', W / 2, H - 158);
    ctx.font = `600 26px ${CERT_FONT}`;
    ctx.fillStyle = pal.ink3;
    ctx.fillText(`${theme.emoji} ${theme.name}`, W / 2, H - 110);
  }

  function buildCertCard(session) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.reject(new Error('no canvas'));
    const themeKey = document.documentElement.getAttribute('data-theme');
    const theme = THEMES[themeKey] || THEMES.midnight;
    const pal = CERT_PALETTES[themeKey] || CERT_PALETTES.midnight;
    const av = avatarById(session.avatar);
    return loadImage(AVATAR_SRC(av.file, false))
      .catch(() => loadImage(AVATAR_SRC(av.file, true)))
      .then((img) => {
        drawCertCard(ctx, W, H, pal, theme, img, session);
        return new Promise((resolve, reject) => {
          canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), 'image/png');
        });
      });
  }

  async function saveCertImage() {
    if (!lastCertSession) return;
    const btn = el.btnSaveImage;
    const prevLabel = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '카드 만드는 중…'; }
    try {
      const blob = await buildCertCard(lastCertSession);
      const url = URL.createObjectURL(blob);
      const d = new Date(lastCertSession.at);
      const filename = `gakhalmo-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.png`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
      toast(`인증 카드 이미지를 저장했어요 · ${filename}`);
    } catch (e) {
      toast('이미지 저장에 실패했어요. 잠시 뒤 다시 눌러 주세요');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = prevLabel; }
    }
  }

  /* ---------------- 화면 전환 ---------------- */
  function showRecords() {
    if (!state.profile) { showSetup(); return; }
    state.view = 'records';
    el.viewSetup.hidden = true;
    el.viewRoom.hidden = true;
    el.viewRecords.hidden = false;
    el.tabbar.hidden = false;
    el.app.classList.add('has-tabs');
    el.tabRoom.classList.remove('is-active');
    el.tabRecords.classList.add('is-active');
    renderHistory();
    document.title = '내 몰입 기록 · 각할모';
    window.scrollTo({ top: 0 });
  }

  function showRoom() {
    state.view = 'room';
    el.viewSetup.hidden = true;
    el.viewRoom.hidden = false;
    el.viewRecords.hidden = true;
    el.tabRoom.classList.add('is-active');
    el.tabRecords.classList.remove('is-active');
    renderTimer();
    document.title = state.timer && state.timer.status === 'running'
      ? `${fmtClock(timerRemaining())} · 각할모`
      : '각할모 · 무언의 몰입방';
    window.scrollTo({ top: 0 });
  }

  /* ---------------- 방 링크 ---------------- */
  function roomLink(code) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?room=${encodeURIComponent(code)}`;
  }

  async function copyRoomLink() {
    const ok = await copyText(roomLink(state.profile.room));
    if (!ok) { toast('복사가 막혔어요. 주소창의 링크를 보내 주세요'); return; }
    toast(state.profile.room === LOBBY
      ? '로비 링크를 복사했어요. 그냥 눌러서 들어오면 같은 방이에요!'
      : '방 링크를 복사했어요. 친구에게 붙여넣기!');
  }

  /* ---------------- 이벤트 ---------------- */
  function bindEvents() {
    el.setupForm.addEventListener('submit', submitSetup);
    el.targetSeg.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (btn) setTarget(Number(btn.dataset.target));
    });
    el.genRoom.addEventListener('click', () => {
      el.room.value = roomCode();
      toast('새 방 코드를 만들었어요');
    });
    el.roomMode.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-btn');
      if (btn && btn.dataset.mode) setRoomMode(btn.dataset.mode);
    });

    el.btnCopy.addEventListener('click', copyRoomLink);
    el.btnLeave.addEventListener('click', () => {
      if (!window.confirm('방에서 나갈까요? 오늘 기록은 그대로 남아요.')) return;
      const p = state.profile;
      disconnectRealtime(false);
      Sound.stop();
      renderSound();
      store.remove(KEYS.timer);
      state.timer = null;
      state.demoMates = [];
      state.cheerAt = {};
      if (el.cheerGet) el.cheerGet.hidden = true;
      syncUrl(null);
      showSetup({
        nick: p.nick,
        task: p.task,
        target: p.target,
        avatar: p.avatar,
        mode: p.room === LOBBY ? 'lobby' : 'private',
        room: p.room === LOBBY ? '' : p.room
      });
    });

    el.btnStart.addEventListener('click', toggleTimer);
    el.btnAdd.addEventListener('click', addFive);
    el.btnDone.addEventListener('click', () => finishSession());

    // v0.4: 방 안에서 할 일 바로 수정
    if (el.btnTaskEdit) el.btnTaskEdit.addEventListener('click', startTaskEdit);
    if (el.meTaskInput) {
      el.meTaskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); endTaskEdit(true); }
        else if (e.key === 'Escape') { e.preventDefault(); endTaskEdit(false); }
      });
      el.meTaskInput.addEventListener('blur', () => endTaskEdit(true));
    }

    // v0.4: 5분 휴식 모드
    if (el.btnBreak) el.btnBreak.addEventListener('click', () => {
      if (state.timer && state.timer.mode === 'break') endBreak(timerElapsed(state.timer) >= BREAK_SEC);
      else startBreak();
    });

    // v0.4: 메이트 카드의 조용한 응원 버튼 (이벤트 위임)
    el.mateGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.cheer-btn');
      if (!btn) return;
      const m = mateViews()[Number(btn.dataset.i)];
      if (m) sendCheer(m, btn.dataset.cheer);
    });

    // 몰입 사운드
    el.soundChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.snd');
      if (!btn || !btn.dataset.sound) return;
      const k = btn.dataset.sound;
      Sound.unlock();
      if (k === 'off' || k === Sound.getKind()) {
        Sound.stop();
        toast('사운드를 껐어요');
        renderSound();
        return;
      }
      renderSound();            // 먼저 '불러오는 중…' 으로 바뀌어 손맛이 있다
      Sound.play(k).then((ok) => {
        if (ok) toast(`${SOUND_LABEL[k]} 켜짐 · 볼륨 ${Math.round(Sound.getVolume() * 100)}`);
        else toast('사운드를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요');
        renderSound();
      });
    });
    el.soundVol.addEventListener('input', () => {
      Sound.unlock();
      const v = Number(el.soundVol.value) / 100;
      Sound.setVolume(v);
      store.set(KEYS.sound, Sound.getVolume());
      el.soundVolVal.textContent = String(Math.round(v * 100));
    });

    el.tabRoom.addEventListener('click', showRoom);
    el.tabRecords.addEventListener('click', showRecords);
    el.btnBackRoom.addEventListener('click', showRoom);

    el.btnShare.addEventListener('click', async () => {
      if (!lastCertSession) return;
      const text = shareText(lastCertSession);
      if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
        try {
          await navigator.share({ text });
          return;
        } catch (e) { /* 사용자가 취소했거나 미지원 → 복사로 대체 */ }
      }
      const ok = await copyText(text);
      toast(ok ? '공유 문구를 복사했어요' : '복사가 막혔어요');
    });
    el.btnCertClose.addEventListener('click', () => closeCert(true));
    if (el.btnSaveImage) el.btnSaveImage.addEventListener('click', saveCertImage);
    if (el.btnCertBreak) el.btnCertBreak.addEventListener('click', () => { closeCert(false); startBreak(); });
    $$('[data-close]', el.certSheet).forEach((n) => n.addEventListener('click', () => closeCert(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !el.certSheet.hidden) closeCert(false);
    });

    // 탭이 다시 보이면 시간을 다시 계산 (백그라운드 타이머 오차 보정)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        if (state.timer && state.timer.status === 'running' && state.timer.targetSec
            && timerElapsed() >= state.timer.targetSec) {
          if (state.timer.mode === 'break') endBreak(true);
          else finishSession({ auto: true });
        } else {
          renderTimer();
        }
        renderMates();
        pushPresence();
      }
    });

    // 탭을 닫을 때 내 자리를 조용히 비운다
    window.addEventListener('pagehide', () => {
      if (RT.channel) { try { RT.channel.untrack(); } catch (e) {} }
    });
  }

  /* ---------------- 부팅 ---------------- */
  function boot() {
    cacheDom();
    state.sessions = store.get(KEYS.sessions, []) || [];
    state.profile = store.get(KEYS.profile, null);
    state.timer = store.get(KEYS.timer, null);
    if (state.timer && !state.timer.mode) state.timer.mode = 'focus';

    // 앱을 닫아 둔 채 몇 시간이 지난 타이머는 자동 완료시키지 않고 조용히 초기화한다.
    if (state.timer && state.timer.status === 'running' && state.timer.startedAt
        && Date.now() - state.timer.startedAt > 3 * 60 * 60 * 1000) {
      state.timer = { status: 'idle', mode: 'focus', targetSec: state.timer.targetSec || 0, elapsed: 0, startedAt: 0 };
      store.set(KEYS.timer, state.timer);
    }
    initTheme();
    initSound();

    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

    if (state.profile) {
      state.avatar = state.profile.avatar;
      state.target = state.profile.target ?? 25;
      if (urlRoom && urlRoom !== state.profile.room) {
        // 다른 방 링크로 들어온 경우: 같은 내 자리로 새 방에 입장
        state.profile.room = urlRoom;
        store.set(KEYS.profile, state.profile);
        state.timer = null;
        store.remove(KEYS.timer);
      }
      buildAvatarGrid();
      setTarget(state.target);
      el.nick.value = state.profile.nick;
      el.task.value = state.profile.task;
      setRoomMode(state.profile.room === LOBBY ? 'lobby' : 'private', {
        code: state.profile.room === LOBBY ? '' : state.profile.room
      });
      enterRoom({ fresh: !state.demoMates.length });
    } else {
      buildAvatarGrid();
      setTarget(25);
      showSetup({
        room: urlRoom,
        mode: urlRoom && urlRoom !== LOBBY ? 'private' : 'lobby'
      });
    }

    bindEvents();
    renderStats();
    renderHistory();
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
