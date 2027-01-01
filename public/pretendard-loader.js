// Pretendard 웹폰트 지연 로더 (#89: CSP script-src 'self' 허용을 위해 index.html 인라인 스크립트에서 분리)
// 첫 scroll/click/keypress/touch 이후에만 CDN 스타일시트를 붙여 첫 로드 지표에 폰트 요청이 잡히지 않게 한다.
// 폰트가 바뀌면 줄바꿈이 달라져 화면이 밀린다. 누르는 도중에 밀리면 손을 떼는 위치가 단추를 벗어나
// 클릭이 사라지므로, 포인터를 누르고 있는 동안에는 붙이지 않고 클릭이 전달된 뒤에 붙인다.
(function () {
  var HREF = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
  // 터치에서는 click 이 pointerup 보다 늦게 온다.
  var CLICK_SETTLE_MS = 300;
  var options = { passive: true };
  var pressed = false;
  var settleTimer = 0;
  var handlers = {
    pointerdown: function () {
      pressed = true;
      clearTimeout(settleTimer);
    },
    pointerup: release,
    pointercancel: release,
    scroll: loadUnlessPressed,
    keydown: loadUnlessPressed,
  };
  function release() {
    pressed = false;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(loadPretendard, CLICK_SETTLE_MS);
  }
  function loadUnlessPressed() {
    if (!pressed) loadPretendard();
  }
  function loadPretendard() {
    clearTimeout(settleTimer);
    Object.keys(handlers).forEach(function (eventName) {
      window.removeEventListener(eventName, handlers[eventName], options);
    });
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = HREF;
    document.head.appendChild(link);
  }
  Object.keys(handlers).forEach(function (eventName) {
    window.addEventListener(eventName, handlers[eventName], options);
  });
})();
