/* ==========================================================================
   각할모 · Supabase Realtime 설정 (v0.1 스켈레톤)
   --------------------------------------------------------------------------
   v0.1은 서버 없이 localStorage 데모로만 동작합니다.
   아래 값을 채우고 supabase/schema.sql을 적용하면, 같은 방 코드를 연
   사람들의 "지금 상태"만 조용히 공유하는 실시간 방으로 바뀝니다.

   1) https://supabase.com 에서 프로젝트 생성 (GitHub 로그인 가능)
   2) Project Settings → API 에서 Project URL 과 anon public key 복사
   3) 아래 두 값에 붙여넣기
   4) SQL Editor 에서 supabase/schema.sql 실행
   5) index.html 에 supabase-js 추가 (아래 주석 참고)

   anon key는 공개되어도 되는 키입니다. service_role 키는 절대 넣지 마세요.
   ========================================================================== */
window.GAKHALMO_SUPABASE = {
  url: '',          // 예: 'https://abcdefghijklmn.supabase.co'
  anonKey: '',      // 예: 'eyJhbGciOi...'
  table: 'gakhalmo_presence',
  channelPrefix: 'gakhalmo-room-'
};

/* --------------------------------------------------------------------------
   사용 예 (앱 코드에서):
     const rt = window.GakhalmoRealtime;
     if (rt.isConfigured()) {
       rt.join(room, { nick, task, avatar, status, minutesLeft }, {
         onSync(mates) { ... },        // 방 전체 상태 배열
         onLeave(id) { ... }
       });
       rt.update({ status: 'focus', minutesLeft: 1520 });
       rt.leave();
     }
   -------------------------------------------------------------------------- */
(function () {
  'use strict';

  const cfg = window.GAKHALMO_SUPABASE || {};

  function isConfigured() {
    return Boolean(cfg.url && cfg.anonKey);
  }

  let client = null;
  function getClient() {
    if (!isConfigured()) return null;
    // supabase-js v2 (ESM CDN) 를 쓰는 경우 window.supabase 가 준비되어 있어야 한다.
    const lib = window.supabase;
    if (!lib || typeof lib.createClient !== 'function') {
      console.warn('[각할모] supabase-js가 없습니다. index.html에 CDN 스크립트를 추가하세요.');
      return null;
    }
    if (!client) client = lib.createClient(cfg.url, cfg.anonKey);
    return client;
  }

  window.GakhalmoRealtime = {
    isConfigured,
    getClient,
    join() {
      console.info('[각할모] Supabase 미연결 상태입니다. v0.1은 데모 메이트로 동작해요.');
      return null;
    },
    update() {},
    leave() {}
  };
})();
