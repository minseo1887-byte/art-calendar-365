const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const maxZoom = 3;

export function mountImageViewer(frame, image, controls) {
  const { decrease, increase, reset, level } = controls;
  let scale = 1;
  let x = 0;
  let y = 0;
  let mouse = null;
  let touch = null;

  function draw() {
    const { width, height } = frame.getBoundingClientRect();
    const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    if (!Number.isFinite(fit) || fit <= 0 || !image.naturalWidth) return;
    const fittedWidth = image.naturalWidth * fit;
    const fittedHeight = image.naturalHeight * fit;
    const maxX = Math.max(0, (fittedWidth * scale - width) / 2);
    const maxY = Math.max(0, (fittedHeight * scale - height) / 2);
    x = clamp(x, -maxX, maxX);
    y = clamp(y, -maxY, maxY);
    image.style.width = `${fittedWidth}px`;
    image.style.height = `${fittedHeight}px`;
    image.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
    frame.dataset.zoomed = String(scale > 1);
    frame.dataset.pannable = String(maxX > .5 || maxY > .5);
    const label = Math.round(scale * 100) + '%';
    if (level.textContent !== label) level.textContent = label;
    decrease.disabled = scale <= 1;
    increase.disabled = scale >= maxZoom;
    reset.disabled = scale === 1 && x === 0 && y === 0;
  }

  function point(clientX, clientY) {
    const bounds = frame.getBoundingClientRect();
    return { x: clientX - bounds.left - bounds.width / 2, y: clientY - bounds.top - bounds.height / 2 };
  }

  function zoom(value, anchor = { x: 0, y: 0 }, target = anchor) {
    const next = clamp(value, 1, maxZoom);
    const ratio = next / scale;
    x = target.x - (anchor.x - x) * ratio;
    y = target.y - (anchor.y - y) * ratio;
    scale = next;
    draw();
  }

  decrease.addEventListener('click', () => zoom((Math.ceil(scale * 4 - .001) - 1) / 4));
  increase.addEventListener('click', () => zoom((Math.floor(scale * 4 + .001) + 1) / 4));
  reset.addEventListener('click', () => {
    scale = 1;
    x = 0;
    y = 0;
    draw();
  });

  frame.addEventListener('dblclick', event => {
    if (event.target.closest('.image-tools')) return;
    event.preventDefault();
    zoom(scale >= maxZoom ? 1 : scale + .25, point(event.clientX, event.clientY));
  });
  frame.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 ||
        frame.dataset.pannable !== 'true' || event.target.closest('.image-tools')) return;
    event.preventDefault();
    frame.setPointerCapture(event.pointerId);
    mouse = { id: event.pointerId, x: event.clientX, y: event.clientY };
    frame.dataset.panning = '';
  });
  frame.addEventListener('pointermove', event => {
    if (event.pointerId !== mouse?.id) return;
    x += event.clientX - mouse.x;
    y += event.clientY - mouse.y;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    draw();
  });
  frame.addEventListener('lostpointercapture', () => {
    mouse = null;
    delete frame.dataset.panning;
  });

  function gesture(touches) {
    const [a, b] = touches;
    if (!a) return null;
    const center = b ? point((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2) : point(a.clientX, a.clientY);
    return { center, distance: b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0 };
  }

  frame.addEventListener('touchstart', event => {
    if (event.target.closest('.image-tools')) return;
    touch = gesture(event.targetTouches);
    if (touch?.distance || scale > 1) event.preventDefault();
  }, { passive: false });
  frame.addEventListener('touchmove', event => {
    if (!touch || event.target.closest('.image-tools')) return;
    const next = gesture(event.targetTouches);
    if (!next) return;
    if (next.distance && touch.distance) {
      event.preventDefault();
      zoom(scale * next.distance / touch.distance, touch.center, next.center);
    } else if (!next.distance && !touch.distance && scale > 1) {
      event.preventDefault();
      x += next.center.x - touch.center.x;
      y += next.center.y - touch.center.y;
      draw();
    }
    touch = next;
  }, { passive: false });
  frame.addEventListener('touchend', event => { touch = gesture(event.targetTouches); });
  frame.addEventListener('touchcancel', () => { touch = null; });

  const observer = new ResizeObserver(draw);
  observer.observe(frame);
  image.addEventListener('load', draw);
  image.draggable = false;
  draw();
  return () => observer.disconnect();
}
