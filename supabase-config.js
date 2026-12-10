/* ==========================================================================
   각할모 · Supabase Realtime 설정 (v0.2)
   --------------------------------------------------------------------------
   같은 방 코드를 연 사람들의 "지금 상태"만 조용히 공유합니다.
   별도 테이블 없이 Realtime Presence 만 사용해요.

   - url / anonKey 는 브라우저에 공개되어도 되는 값입니다.
   - service_role 키는 절대 넣지 마세요.
   ========================================================================== */
window.GAKHALMO_SUPABASE = {
  url: 'https://qdwjxfgpoflrmsijkrdm.supabase.co',
  anonKey: 'sb_publishable_jXqbJmwzRQUNpIuGjd5DyQ_vbtEXmDT',
  channelPrefix: 'gakhalmo:room:'
};

(function () {
  'use strict';

  const cfg = window.GAKHALMO_SUPABASE || {};

  function isConfigured() {
    return Boolean(cfg.url && cfg.anonKey);
  }

  let client = null;
  function getClient() {
    if (!isConfigured()) return null;
    // supabase-js v2 UMD CDN 이 먼저 로드되어 window.supabase 를 만들어야 한다.
    const lib = window.supabase;
    if (!lib || typeof lib.createClient !== 'function') {
      console.warn('[각할모] supabase-js가 없습니다. index.html의 CDN 스크립트를 확인하세요.');
      return null;
    }
    if (!client) {
      client = lib.createClient(cfg.url, cfg.anonKey, {
        realtime: { params: { eventsPerSecond: 8 } }
      });
    }
    return client;
  }

  function channelName(room) {
    return `${cfg.channelPrefix || 'gakhalmo:room:'}${room}`;
  }

  window.GakhalmoRealtime = { isConfigured, getClient, channelName };
})();
