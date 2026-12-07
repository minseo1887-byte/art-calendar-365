const gap = 8;
const minimumWidth = 400;
const minimumHeight = 300;
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

export function windowBounds(rect, edge, dx, dy, viewport) {
  const right = viewport.width - gap;
  const bottom = viewport.height - gap;
  const minWidth = Math.min(minimumWidth, right - gap);
  const minHeight = Math.min(minimumHeight, bottom - gap);
  const width = clamp(rect.width, minWidth, right - gap);
  const height = clamp(rect.height, minHeight, bottom - gap);
  let x = clamp(rect.x, gap, right - width);
  let y = clamp(rect.y, gap, bottom - height);
  let xEnd = x + width;
  let yEnd = y + height;

  if (edge === 'move') {
    return { x: clamp(x + dx, gap, right - width), y: clamp(y + dy, gap, bottom - height), width, height };
  }
  if (edge.includes('w')) x = clamp(x + dx, gap, xEnd - minWidth);
  if (edge.includes('e')) xEnd = clamp(xEnd + dx, x + minWidth, right);
  if (edge.includes('n')) y = clamp(y + dy, gap, yEnd - minHeight);
  if (edge.includes('s')) yEnd = clamp(yEnd + dy, y + minHeight, bottom);
  return { x, y, width: xEnd - x, height: yEnd - y };
}

export function installDetailWindow(dialog, resetButton) {
  const desktop = matchMedia('(min-width: 761px) and (hover: hover) and (pointer: fine)');
  const viewport = () => ({ width: innerWidth, height: innerHeight });
  let active;
  let outsidePress = false;

  function apply(rect) {
    dialog.dataset.positioned = '';
    dialog.style.setProperty('--detail-window-height', `${rect.height}px`);
    Object.assign(dialog.style, {
      left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px`,
    });
  }

  function reset() {
    delete dialog.dataset.positioned;
    dialog.style.removeProperty('--detail-window-height');
    for (const property of ['left', 'top', 'width', 'height']) dialog.style[property] = '';
  }

  function finish() {
    active = null;
    delete dialog.dataset.dragging;
  }

  function outside(event) {
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX >= rect.right ||
      event.clientY < rect.top || event.clientY >= rect.bottom;
  }

  dialog.addEventListener('pointerdown', event => {
    outsidePress = event.target === dialog && outside(event);
    const handle = event.target.closest('[data-window-edge]');
    if (!desktop.matches || event.pointerType !== 'mouse' || event.button !== 0 || !handle) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    active = {
      id: event.pointerId, edge: handle.dataset.windowEdge,
      x: event.clientX, y: event.clientY, rect: dialog.getBoundingClientRect(),
    };
    dialog.dataset.dragging = '';
  });

  dialog.addEventListener('pointermove', event => {
    if (event.pointerId !== active?.id) return;
    apply(windowBounds(active.rect, active.edge, event.clientX - active.x, event.clientY - active.y, viewport()));
  });
  dialog.addEventListener('lostpointercapture', finish);
  dialog.addEventListener('pointercancel', finish);
  dialog.addEventListener('click', event => {
    if (outsidePress && event.target === dialog && outside(event)) dialog.close();
    outsidePress = false;
  });
  dialog.addEventListener('close', () => {
    finish();
    reset();
  });
  resetButton.addEventListener('click', reset);
  desktop.addEventListener('change', () => {
    finish();
    reset();
  });
  window.addEventListener('resize', () => {
    if (dialog.open && 'positioned' in dialog.dataset) {
      finish();
      apply(windowBounds(dialog.getBoundingClientRect(), 'move', 0, 0, viewport()));
    }
  });
}
