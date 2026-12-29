// 첫 화면이 그려지기 전에 테마를 적용해 깜빡임을 막는다.
(function () {
  try { var t = localStorage.getItem('f45log.theme'); if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t; } catch (e) { /* 저장소 차단 환경 */ }
})();
