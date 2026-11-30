var LT = window.LT || (window.LT = {});

LT.input = (function () {
  const keys = {};
  const pressed = {};
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const GAME_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];

  function keyName(e) {
    return e.key.toLowerCase();
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if (GAME_KEYS.indexOf(k) >= 0) e.preventDefault();
    if (!keys[k]) pressed[k] = true;
    keys[k] = true;
    if (k === ' ' || k === 'enter') { LT.audio.noteGesture(); LT.audio.ensure(); }
  }

  function onKeyUp(e) {
    keys[keyName(e)] = false;
  }

  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', function () {
      for (const k in keys) keys[k] = false;
      mouse.down = false;
    });
    canvas.addEventListener('pointerdown', function (e) {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.down = true;
      mouse.clicked = true;
      mouse.clickX = mouse.x;
      mouse.clickY = mouse.y;
      LT.audio.noteGesture();
      LT.audio.ensure();
    });
    canvas.addEventListener('pointermove', function (e) {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    window.addEventListener('pointerup', function () { mouse.down = false; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function axis() {
    let x = 0;
    let y = 0;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    if (keys['w'] || keys['arrowup']) y -= 1;
    if (keys['s'] || keys['arrowdown']) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x: x, y: y };
  }

  function wasPressed(k) {
    return !!pressed[k];
  }

  function isDown(k) {
    return !!keys[k];
  }

  function endFrame() {
    for (const k in pressed) delete pressed[k];
    mouse.clicked = false;
  }

  return {
    attach: attach,
    keys: keys,
    mouse: mouse,
    axis: axis,
    wasPressed: wasPressed,
    isDown: isDown,
    endFrame: endFrame,
  };
})();
