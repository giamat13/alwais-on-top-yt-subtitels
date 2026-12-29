const stage = document.getElementById('demo-stage');
const launcher = document.getElementById('demo-launcher');
const preview = document.getElementById('caption-preview');
const captionHandle = document.getElementById('caption-handle');
const views = [...document.querySelectorAll('.app-view')];
const navLinks = [...document.querySelectorAll('[data-view]')];
const workspaceTabs = [...document.querySelectorAll('[data-workspace]')];
const workspaces = [...document.querySelectorAll('[data-work]')];
const workspaceTitle = document.getElementById('work-title');
const workspaceTitles = {
  notes: 'מחברת · סיכום השיעור',
  code: 'עורך קוד · notes.js',
  reading: 'דפדפן · למידה ועבודה',
};
const timeline = document.getElementById('demo-timeline');
const caption = document.getElementById('demo-caption');
const playButton = document.getElementById('demo-play');
const timeLabel = document.getElementById('demo-time');
const cues = [...document.querySelectorAll('.caption-cues button')];
const sourceProgress = document.querySelector('.source-progress span');
const captions = [
  'עובדים בחלון אחר,\nוהכתוביות ממשיכות איתכם.',
  'גם כשעוברים בין חלונות,\nאפשר לעקוב אחרי הסרטון.',
  'הטקסט מתעדכן במקום קבוע,\nוהחלון נשאר יציב.',
  'גררו את החלון ואת הכפתור\nלמקום שנוח לכם.',
];

let drag = null;
let suppressLauncherClick = false;
let currentView = 'demo';
let elapsed = 0;
let frame = null;
let previousTime = 0;
let currentCaption = -1;
let playing = true;
const duration = Number(timeline.max);

function moveWithinStage(element, left, top) {
  const maxLeft = Math.max(0, stage.clientWidth - element.offsetWidth);
  const maxTop = Math.max(0, stage.clientHeight - element.offsetHeight);
  element.style.left = Math.max(0, Math.min(left, maxLeft)) + 'px';
  element.style.top = Math.max(0, Math.min(top, maxTop)) + 'px';
  element.style.right = 'auto';
  element.style.bottom = 'auto';
}

function clampDraggedElements() {
  if (currentView !== 'demo') return;
  for (const element of [launcher, preview]) {
    if (element.style.left && !element.hidden) {
      moveWithinStage(element, element.offsetLeft, element.offsetTop);
    }
  }
}

function beginDrag(element, handle, event) {
  if (!event.isPrimary || event.button !== 0) return;
  if (element === launcher) suppressLauncherClick = false;
  drag = {
    element,
    handle,
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    left: element.offsetLeft,
    top: element.offsetTop,
    moved: false,
  };
}

launcher.addEventListener('pointerdown', (event) => beginDrag(launcher, launcher, event));
captionHandle.addEventListener('pointerdown', (event) => {
  if (event.target.closest('button')) return;
  beginDrag(preview, captionHandle, event);
});

window.addEventListener('pointermove', (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  if (!drag.moved) drag.handle.setPointerCapture(event.pointerId);
  drag.moved = true;
  if (drag.element === launcher) suppressLauncherClick = true;
  drag.element.classList.add('dragging');
  moveWithinStage(drag.element, drag.left + dx, drag.top + dy);
});

function finishDrag(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  drag.element.classList.remove('dragging');
  drag = null;
}
window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);
window.addEventListener('resize', clampDraggedElements);

function showCaption() {
  preview.hidden = false;
  clampDraggedElements();
}

launcher.addEventListener('click', (event) => {
  if (suppressLauncherClick && event.detail !== 0) {
    suppressLauncherClick = false;
    return;
  }
  showCaption();
  preview.focus({ preventScroll: true });
});

document.getElementById('demo-close').addEventListener('click', () => {
  preview.hidden = true;
  launcher.focus({ preventScroll: true });
});

workspaceTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const name = tab.dataset.workspace;
    workspaces.forEach((workspace) => {
      workspace.hidden = workspace.dataset.work !== name;
    });
    workspaceTabs.forEach((item) => {
      item.setAttribute('aria-pressed', String(item === tab));
    });
    workspaceTitle.textContent = workspaceTitles[name];
  });
});

function renderTimeline() {
  const index = Math.min(captions.length - 1, Math.floor(elapsed / (duration / captions.length)));
  if (currentCaption !== index) {
    caption.textContent = captions[index];
    currentCaption = index;
    cues.forEach((cue, cueIndex) => {
      const active = cueIndex === index;
      cue.classList.toggle('active', active);
      cue.setAttribute('aria-pressed', String(active));
    });
  }
  timeline.value = elapsed;
  sourceProgress.style.width = (elapsed / duration * 100) + '%';
  timeLabel.textContent = '0:' + String(Math.floor(elapsed)).padStart(2, '0') + ' / 0:12';
}

function stopAnimation() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}

function playFrame(time) {
  elapsed = (elapsed + (time - previousTime) / 1000) % duration;
  previousTime = time;
  renderTimeline();
  frame = requestAnimationFrame(playFrame);
}

function syncAnimation() {
  const active = playing && currentView === 'demo' && !document.hidden;
  if (active && frame === null) {
    previousTime = performance.now();
    frame = requestAnimationFrame(playFrame);
  } else if (!active) {
    stopAnimation();
  }
  playButton.textContent = playing ? 'Ⅱ  השהיה' : '▶  המשך';
  playButton.setAttribute('aria-label', playing ? 'השהיית ההדגמה' : 'המשך ההדגמה');
}

function seek(time) {
  elapsed = Math.min(time, duration - 0.001);
  previousTime = performance.now();
  showCaption();
  renderTimeline();
}

playButton.addEventListener('click', () => {
  playing = !playing;
  syncAnimation();
});
timeline.addEventListener('input', () => seek(Number(timeline.value)));
cues.forEach((cue) => {
  cue.addEventListener('click', () => seek(Number(cue.dataset.time)));
});
document.addEventListener('visibilitychange', syncAnimation);

function showView() {
  const requested = location.hash.slice(1);
  currentView = views.some((view) => view.id === requested) ? requested : 'demo';
  views.forEach((view) => {
    view.hidden = view.id !== currentView;
  });
  navLinks.forEach((link) => {
    const active = link.dataset.view === currentView;
    link.classList.toggle('selected', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  clampDraggedElements();
  syncAnimation();
}
window.addEventListener('hashchange', showView);
renderTimeline();
showView();

const copy = document.getElementById('copy-address');
const address = document.getElementById('extensions-address');
const message = document.getElementById('copy-message');
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(address.textContent);
    message.textContent = 'הכתובת הועתקה. הדביקו אותה בשורת הכתובת.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message.textContent = 'הכתובת סומנה להעתקה.';
  }
});