// Keyboard + mouse input for Ember Isle. The game reads a plain object:
// {up,down,left,right} held keys and one-shot actions the loop consumes.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    up: false, down: false, left: false, right: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    actions: [], // one-shot strings: 'gather','swing','build-fire','build-shelter',
    // 'eat-berry','eat-meat','eat-cooked','cook','pause','restart','toggle-build'
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    const dir = KEYMAP[e.code];
    if (dir) { keys.add(dir); e.preventDefault(); return; }
    switch (e.code) {
      case 'KeyE': state.actions.push('gather'); break;
      case 'Space': state.actions.push('swing'); e.preventDefault(); break;
      case 'KeyB': state.actions.push('toggle-build'); break;
      case 'Digit1': state.actions.push('build-fire'); break;
      case 'Digit2': state.actions.push('build-shelter'); break;
      case 'KeyQ': state.actions.push('eat-berry'); break;
      case 'KeyF': state.actions.push('cook'); break;
      case 'KeyR': state.actions.push('restart'); break;
      case 'KeyP':
      case 'Escape': state.actions.push('pause'); break;
      default: break;
    }
  }

  function onKeyUp(e) {
    const dir = KEYMAP[e.code];
    if (dir) keys.delete(dir);
  }

  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    state.mouseX = e.clientX - r.left;
    state.mouseY = e.clientY - r.top;
  }

  function onMouseDown(e) {
    onMouseMove(e);
    state.mouseDown = true;
    state.actions.push('click');
  }

  function onMouseUp() {
    state.mouseDown = false;
  }

  function onBlur() {
    keys.clear();
    state.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  state.read = () => ({
    up: keys.has('up'),
    down: keys.has('down'),
    left: keys.has('left'),
    right: keys.has('right'),
    mouseX: state.mouseX,
    mouseY: state.mouseY,
    mouseDown: state.mouseDown,
  });

  state.drainActions = () => {
    const out = state.actions;
    state.actions = [];
    return out;
  };

  return state;
}
