const button = document.createElement('button');
button.type = 'button';
button.dir = 'rtl';
button.textContent = 'כתוביות צפות';
button.title = 'פתיחת חלון כתוביות צף';
button.setAttribute('aria-pressed', 'false');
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
  cursor: pointer;
`;
document.body.append(button);

let pipWindow = null;

function setButtonActive(active) {
  button.setAttribute('aria-pressed', String(active));
  button.title = active ? 'סגירת חלון הכתוביות' : 'פתיחת חלון כתוביות צף';
  button.style.borderColor = active ? '#ff6969' : '#565656';
  button.style.backgroundColor = active ? '#402629' : '#212121';
}

button.onclick = async () => {
  if (pipWindow && !pipWindow.closed) {
    pipWindow.close();
    return;
  }
  if (button.disabled) return;

  button.disabled = true;
  let pip;
  try {
    pip = await documentPictureInPicture.requestWindow({ width: 720, height: 176 });
  } catch (error) {
    console.warn('Unable to open floating subtitles:', error);
    return;
  } finally {
    button.disabled = false;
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
};
