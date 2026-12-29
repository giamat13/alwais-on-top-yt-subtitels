const pendingTabs = new Set();

chrome.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id;
  if (pendingTabs.has(tabId)) return;
  pendingTabs.add(tabId);
  let error;
  try {
    if (tab.url?.startsWith('https://www.youtube.com/')) {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId },
        func: openCaptions,
      });
      error = frame.result;
    } else {
      error = 'עברו לכרטיסיית YouTube ולחצו שוב על התוסף';
    }
  } catch (cause) {
    error = cause.message;
  } finally {
    pendingTabs.delete(tabId);
  }
  await chrome.action.setBadgeText({ tabId, text: error ? '!' : '' });
  await chrome.action.setTitle({ tabId, title: error || chrome.runtime.getManifest().action.default_title });
});

// Chrome runs this function in the active tab, independently of the service worker.
async function openCaptions() {
  if (location.origin !== 'https://www.youtube.com') return 'פתחו סרטון ב־YouTube';
  const current = documentPictureInPicture.window;
  if (current && !current.closed && current.document.title === 'כתוביות צפות') {
    current.focus();
    return;
  }

  let pip;
  try {
    pip = await documentPictureInPicture.requestWindow({ width: 720, height: 176 });
  } catch (cause) {
    return cause.name + ' — ' + cause.message;
  }
  if (pip.closed) return 'חלון הכתוביות נסגר בזמן הפתיחה';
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

  const update = () => {
    const lines = [...document.querySelectorAll('.caption-visual-line')];
    text.textContent = lines.map((line) => line.textContent).join('\n');
  };
  // MutationObserver, not a timer: Chrome throttles timers in background tabs
  const observer = new MutationObserver(update);
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  pip.addEventListener('pagehide', () => observer.disconnect());
  update();
}
