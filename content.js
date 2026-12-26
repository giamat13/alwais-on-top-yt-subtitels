const button = document.createElement('button');
button.textContent = 'כתוביות צפות';
button.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:9999;padding:8px 14px;border:0;border-radius:18px;background:#c00;color:#fff;cursor:pointer';
document.body.append(button);

button.onclick = async () => {
  const pip = await documentPictureInPicture.requestWindow({ width: 700, height: 140 });
  const body = pip.document.body;
  body.style.cssText = 'margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:6vw/1.4 Arial,sans-serif;text-align:center';
  const text = pip.document.createElement('div');
  text.style.cssText = 'white-space:pre-line;unicode-bidi:plaintext;padding:0 12px';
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
};
