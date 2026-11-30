// Input is state, not events: handlers write into this object, the update step reads it.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    run: false,
    gatherPressed: false,
    swingPressed: false,
    buildPressed: false,
    eatPressed: false,
    flarePressed: false,
    pausePressed: false,
    mutePressed: false,
    slotPressed: -1,
    buildChoicePressed: -1,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    anyKeyPressed: false,
  };

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'run', ShiftRight: 'run',
  };

  function onKeyDown(event) {
    const held = keyMap[event.code];
    if (held) {
      input[held] = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    input.anyKeyPressed = true;
    switch (event.code) {
      case 'KeyE': input.gatherPressed = true; break;
      case 'Space': input.swingPressed = true; event.preventDefault(); break;
      case 'KeyB': input.buildPressed = true; break;
      case 'KeyQ': input.eatPressed = true; break;
      case 'KeyF': input.flarePressed = true; break;
      case 'KeyP': case 'Escape': input.pausePressed = true; break;
      case 'KeyM': input.mutePressed = true; break;
      case 'Digit1': case 'Digit2': case 'Digit3':
      case 'Digit4': case 'Digit5': case 'Digit6':
        input.slotPressed = Number(event.code.slice(-1)) - 1;
        break;
      default: break;
    }
  }

  function onKeyUp(event) {
    const held = keyMap[event.code];
    if (held) input[held] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.mouseDown = true;
    input.swingPressed = true;
  }

  function onMouseUp() {
    input.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  // Edge-triggered flags are consumed once per simulation step.
  input.consumeFrame = function consumeFrame() {
    input.gatherPressed = false;
    input.swingPressed = false;
    input.buildPressed = false;
    input.eatPressed = false;
    input.flarePressed = false;
    input.pausePressed = false;
    input.mutePressed = false;
    input.slotPressed = -1;
    input.buildChoicePressed = -1;
    input.anyKeyPressed = false;
  };

  return input;
}
