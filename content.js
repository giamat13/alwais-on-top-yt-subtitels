const button = document.createElement('button');
button.type = 'button';
button.dir = 'rtl';
button.textContent = 'כתוביות צפות';
button.title = 'פתיחת חלון כתוביות צף';
button.style.cssText = `
  position: fixed;
  bottom: 16px;
  right: 16px;
  z-index: 9999;
  box-sizing: border-box;
  width: 144px;
  height: 44px;
  padding: 0 16px;
  border: 1px solid #565656;
  border-radius: 10px;
  background: #212121;
  color: #fff;
  box-shadow: 0 3px 12px #0005;
  font: 600 14px/1 Arial, sans-serif;
  text-align: center;
  white-space: nowrap;
  cursor: grab;
  touch-action: none;
  user-select: none;
`;
document.body.append(button);

const positionKey = 'floating-yt-subtitles.button-position';
let drag = null;
let suppressClick = false;

function moveButton(left, top) {
  const maxLeft = Math.max(0, window.innerWidth - button.offsetWidth);
  const maxTop = Math.max(0, window.innerHeight - button.offsetHeight);
  button.style.left = `${Math.max(0, Math.min(left, maxLeft))}px`;
  button.style.top = `${Math.max(0, Math.min(top, maxTop))}px`;
  button.style.right = 'auto';
  button.style.bottom = 'auto';
}

try {
  const position = JSON.parse(window.localStorage.getItem(positionKey));
  if (position && Number.isFinite(position.left) && Number.isFinite(position.top)) {
    moveButton(position.left, position.top);
  }
} catch {
  // The button still works when storage is unavailable.
}

button.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  event.stopPropagation();
  suppressClick = false;
  const bounds = button.getBoundingClientRect();
  drag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    left: bounds.left,
    top: bounds.top,
    moved: false,
  };
};

button.ondblclick = (event) => {
  event.stopPropagation();
  event.preventDefault();
};

window.addEventListener('pointermove', (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;

  event.stopPropagation();
  if (!drag.moved) button.setPointerCapture(event.pointerId);
  drag.moved = true;
  suppressClick = true;
  button.style.cursor = 'grabbing';
  moveButton(drag.left + dx, drag.top + dy);
}, true);

function finishDrag(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const moved = drag.moved;
  if (moved) {
    event.stopPropagation();
    try {
      const { left, top } = button.getBoundingClientRect();
      window.localStorage.setItem(positionKey, JSON.stringify({ left, top }));
    } catch {
      // Dragging does not depend on storage.
    }
  }
  drag = null;
  button.style.cursor = 'grab';

  if (!moved && event.type === 'pointerup' && button.contains(event.target)) {
    // Open on the trusted pointer release, before the page can handle the click
    // and consume the transient activation required by Document Picture-in-Picture.
    event.stopPropagation();
    suppressClick = true;
    return openSubtitles();
  }
}

window.addEventListener('pointerup', finishDrag, true);
window.addEventListener('pointercancel', finishDrag, true);
window.addEventListener('resize', () => {
  if (!button.style.left) return;
  const { left, top } = button.getBoundingClientRect();
  moveButton(left, top);
});

let pipWindow = null;
let opening = false;

function setButtonActive(active) {
  button.textContent = 'כתוביות צפות';
  button.title = active ? 'מעבר לחלון הכתוביות' : 'פתיחת חלון כתוביות צף';
  button.style.borderColor = active ? '#ff6969' : '#565656';
  button.style.backgroundColor = active ? '#402629' : '#212121';
}

function showOpeningError(error) {
  const reason = `${error.name || 'Error'}: ${error.message || String(error)}`;
  button.textContent = 'נסו שוב לפתוח';
  button.title = `פתיחת הכתוביות נכשלה. ${reason}`;
  button.style.borderColor = '#ff6969';
  console.warn(`Unable to open floating subtitles: ${reason}`);
}

button.onclick = (event) => {
  event.stopPropagation();
  if (suppressClick && event.detail !== 0) {
    suppressClick = false;
    return;
  }
  return openSubtitles();
};

async function openSubtitles() {
  if (pipWindow && !pipWindow.closed) {
    pipWindow.focus();
    return;
  }
  if (opening) return;

  opening = true;
  let pip;
  try {
    pip = await documentPictureInPicture.requestWindow({
      width: 720,
      height: 176,
      disallowReturnToOpener: true,
    });
  } catch (error) {
    showOpeningError(error);
    return;
  } finally {
    opening = false;
  }

  if (pip.closed) {
    showOpeningError(new Error('Chrome closed the window before it could be initialized'));
    return;
  }
  pipWindow = pip;
  setButtonActive(true);
  pip.document.title = 'כתוביות צפות';

  const body = pip.document.body;
  body.style.cssText = `
    box-sizing: border-box;
    margin: 0;
    height: 100vh;
    padding: 16px 12px;
    overflow: hidden;
    background: #151515;
    color: #f5f5f5;
    color-scheme: dark;
  `;

  const text = pip.document.createElement('div');
  text.dir = 'auto';
  text.style.cssText = `
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    padding: 0 8px;
    overflow-y: auto;
    scrollbar-width: none;
    font: 500 28px/40px Arial, sans-serif;
    text-align: start;
    white-space: pre-line;
    overflow-wrap: anywhere;
    unicode-bidi: plaintext;
  `;
  body.append(text);

  let displayedCaption = '';
  let clearTimer = null;

  const render = (caption) => {
    if (caption === displayedCaption) return;
    displayedCaption = caption;
    text.textContent = caption;
  };
  text.textContent = displayedCaption;

  const update = () => {
    const lines = [...document.querySelectorAll('.caption-visual-line')];
    const caption = lines.map((line) => line.textContent.trim()).filter(Boolean).join('\n');

    if (caption) {
      if (clearTimer !== null) {
        pip.clearTimeout(clearTimer);
        clearTimer = null;
      }
      render(caption);
    } else if (displayedCaption && clearTimer === null) {
      // YouTube sometimes removes the previous caption before inserting the next one.
      // Use the visible PiP window's timer to ignore brief gaps between captions.
      clearTimer = pip.setTimeout(() => {
        clearTimer = null;
        render('');
      }, 400);
    }
  };

  // Observe mutations instead of polling, since Chrome throttles background tabs.
  const observer = new MutationObserver(update);
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  pip.addEventListener('pagehide', () => {
    observer.disconnect();
    if (clearTimer !== null) pip.clearTimeout(clearTimer);
    if (pipWindow === pip) {
      pipWindow = null;
      setButtonActive(false);
    }
  });
  update();
}
