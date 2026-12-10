/* ==========================================================================
   각할모 · 무언의 몰입방 v0.1
   순수 바닐라 JS. 서버 없이 localStorage로만 동작하고,
   실시간 방 기능은 supabase-config.js 스켈레톤으로 분리해 두었다.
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

  const KEYS = {
    profile: 'gakhalmo.profile',
    sessions: 'gakhalmo.sessions',
    timer: 'gakhalmo.timer',
    theme: 'gakhalmo.theme'
  };
  const RING_C = 2 * Math.PI * 98;

  const DEMO_MATES = [
    { name: '책벌레',   avatar: 'dog',   task: '소설 30쪽 읽기',      target: 50, left: 31 * 60, status: 'focus' },
    { name: '코딩하는 밤', avatar: 'alien', task: '리액트 강의 1강 듣기', target: 25, left: 12 * 60, status: 'focus' },
    { name: '느린 러너', avatar: 'bunny', task: '트레드밀 3km',        target: 25, left: 18 * 60, status: 'pause' }
  ];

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
    lastTickSecond: null,
    lastMateTick: 0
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

    el.roomCode = $('#room-code');
    el.btnCopy = $('#btn-copy');
    el.btnTheme = $('#btn-theme');
    el.btnLeave = $('#btn-leave');
    el.presence = $('#presence');
    el.presenceStack = $('#presence-stack');
    el.presenceText = $('#presence-text');

    el.meAvatar = $('#me-avatar');
    el.meNick = $('#me-nick');
    el.meTask = $('#me-task');
    el.meStatus = $('#me-status');
    el.timer = $('.timer');
    el.ring = $('#ring-progress');
    el.time = $('#time');
    el.timerLabel = $('#timer-label');
    el.btnStart = $('#btn-start');
    el.btnAdd = $('#btn-add');
    el.btnDone = $('#btn-done');
    el.deskFoot = $('#desk-foot');

    el.mateGrid = $('#mate-grid');
    el.mateCount = $('#mate-count');
    el.demoNote = $('#demo-note');

    el.statsToday = $('#stat-today');
    el.statsStreak = $('#stat-streak');
    el.statsCount = $('#stat-count');
    el.history = $('#history');
    el.tabRoom = $('#tab-room');
    el.tabRecords = $('#tab-records');
    el.btnBackRoom = $('#btn-back-room');

    el.certSheet = $('#cert-sheet');
    el.certAvatar = $('#cert-avatar');
    el.certMinutes = $('#cert-minutes');
    el.certTask = $('#cert-task');
    el.certMeta = $('#cert-meta');
    el.btnShare = $('#btn-share');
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

  /* ---------------- 테마 ---------------- */
  function applyTheme(pref) {
    const root = document.documentElement;
    if (pref === 'dark' || pref === 'light') root.setAttribute('data-theme', pref);
    else root.removeAttribute('data-theme');
    const meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) {
      const dark = pref === 'dark' || (pref !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      meta.setAttribute('content', dark ? '#0D1114' : '#F7F5F0');
    }
  }
  function initTheme() {
    applyTheme(store.get(KEYS.theme, 'auto'));
    el.btnTheme.addEventListener('click', () => {
      const cur = store.get(KEYS.theme, 'auto');
      const resolved = cur === 'auto'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : cur;
      const next = resolved === 'dark' ? 'light' : 'dark';
      store.set(KEYS.theme, next);
      applyTheme(next);
      toast(next === 'dark' ? '다크 모드' : '라이트 모드');
    });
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

    const code = (el.room.value.trim().toUpperCase() || roomCode()).replace(/[^A-Z0-9]/g, '').slice(0, 8);

    state.profile = {
      nick,
      task,
      avatar: state.avatar,
      target: state.target,
      room: code || roomCode()
    };
    store.set(KEYS.profile, state.profile);

    // 새 방에 들어가면 타이머는 초기화
    state.timer = null;
    store.remove(KEYS.timer);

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

    el.roomCode.textContent = p.room;
    el.meNick.textContent = p.nick;
    el.meTask.textContent = p.task;
    el.meAvatar.src = AVATAR_SRC(avatarById(p.avatar).file);

    if (!state.timer) {
      state.timer = {
        status: 'idle',
        targetSec: p.target * 60,
        elapsed: 0,
        startedAt: 0
      };
    }
    if (!state.demoMates.length) {
      state.demoMates = DEMO_MATES.map((m) => ({ ...m }));
    }
    if (opts.fresh) {
      state.demoMates = DEMO_MATES.map((m) => ({ ...m }));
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
      status: t ? t.status : 'idle',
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

    el.time.textContent = fmtClock(display);
    el.meStatus.textContent = STATUS_LABEL[t.status] || '준비됨';
    el.meStatus.dataset.state = STATUS_ATTR[t.status] || 'idle';
    el.timer.classList.toggle('is-free', !t.targetSec);
    el.timer.classList.toggle('is-pause', t.status === 'paused');

    if (t.targetSec) {
      el.ring.style.strokeDashoffset = String(RING_C * (1 - timerRatio(t)));
    } else {
      el.ring.style.strokeDashoffset = '';
    }

    if (t.status === 'running') {
      el.btnStart.textContent = '일시정지';
      el.timerLabel.textContent = t.targetSec ? '몰입 중' : '자유 몰입 중';
      el.deskFoot.textContent = '말하지 않아도 괜찮아요. 지금 이 시간은 내 것이에요.';
    } else if (t.status === 'paused') {
      el.btnStart.textContent = '이어서';
      el.timerLabel.textContent = '잠깐 멈춤';
      el.deskFoot.textContent = '숨 한 번 고르고 다시 이어가요.';
    } else {
      el.btnStart.textContent = t.elapsed > 0 ? '이어서' : '몰입 시작';
      el.timerLabel.textContent = t.targetSec ? '몰입 준비' : '자유 몰입';
      el.deskFoot.textContent = '말하지 않아도 괜찮아요. 타이머만 켜 두세요.';
    }
    el.btnAdd.hidden = !t.targetSec;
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
          finishSession({ auto: true });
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
    if (!t || !t.targetSec) return;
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
    buzz([40, 60, 40]);
    showCert(session);
  }

  function resetAll() {
    const p = state.profile;
    state.timer = { status: 'idle', targetSec: p.target * 60, elapsed: 0, startedAt: 0 };
    persistTimer();
    renderTimer();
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

  function renderHistory() {
    renderStats();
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
            <div class="entry-meta">${timeLabel(s.at)} · ${escapeHtml(s.room || '')}방</div>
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
    if (s === 'paused' || s === 'pause') return 'pause';
    if (s === 'done') return 'done';
    return 'idle';
  }

  function mateStatusLabel(s) {
    if (s === 'running' || s === 'focus') return '몰입 중';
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
        <article class="mate${m.status === 'done' ? ' is-done' : ''}${m.live ? ' is-live' : ''}" data-i="${i}">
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

  /* ---------------- 인증 카드 ---------------- */
  let lastCertSession = null;
  function showCert(session) {
    lastCertSession = session;
    el.certAvatar.src = AVATAR_SRC(avatarById(session.avatar).file);
    el.certMinutes.textContent = session.minutes;
    el.certTask.textContent = session.task;
    const d = new Date(session.at);
    el.certMeta.textContent = `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. · ${session.room}방`;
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
      `⏱ ${session.minutes}분 · ${session.room}방`,
      `🗓 ${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`,
      '',
      '결과보다 과정을 남기는 중 — 각할모(무언의 몰입방)'
    ].join('\n');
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
    toast(ok ? '방 링크를 복사했어요. 친구에게 붙여넣기!' : '복사가 막혔어요. 주소창의 링크를 보내 주세요');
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

    el.btnCopy.addEventListener('click', copyRoomLink);
    el.btnLeave.addEventListener('click', () => {
      if (!window.confirm('방에서 나갈까요? 오늘 기록은 그대로 남아요.')) return;
      const p = state.profile;
      disconnectRealtime(false);
      store.remove(KEYS.timer);
      state.timer = null;
      state.demoMates = [];
      syncUrl(null);
      showSetup({ nick: p.nick, task: p.task, target: p.target, avatar: p.avatar });
    });

    el.btnStart.addEventListener('click', toggleTimer);
    el.btnAdd.addEventListener('click', addFive);
    el.btnDone.addEventListener('click', () => finishSession());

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
    $$('[data-close]', el.certSheet).forEach((n) => n.addEventListener('click', () => closeCert(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !el.certSheet.hidden) closeCert(false);
    });

    // 탭이 다시 보이면 시간을 다시 계산 (백그라운드 타이머 오차 보정)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        if (state.timer && state.timer.status === 'running' && state.timer.targetSec
            && timerElapsed() >= state.timer.targetSec) {
          finishSession({ auto: true });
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

    // 앱을 닫아 둔 채 몇 시간이 지난 타이머는 자동 완료시키지 않고 조용히 초기화한다.
    if (state.timer && state.timer.status === 'running' && state.timer.startedAt
        && Date.now() - state.timer.startedAt > 3 * 60 * 60 * 1000) {
      state.timer = { status: 'idle', targetSec: state.timer.targetSec || 0, elapsed: 0, startedAt: 0 };
      store.set(KEYS.timer, state.timer);
    }
    initTheme();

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
      el.room.value = state.profile.room;
      enterRoom({ fresh: !state.demoMates.length });
    } else {
      buildAvatarGrid();
      setTarget(25);
      showSetup({ room: urlRoom });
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
