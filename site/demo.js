const stage = document.getElementById('demo-stage');
const launcher = document.getElementById('demo-launcher');
const preview = document.getElementById('caption-preview');
let drag = null;
let suppressClick = false;

function moveLauncher(left, top) {
  const maxLeft = Math.max(0, stage.clientWidth - launcher.offsetWidth);
  const maxTop = Math.max(0, stage.clientHeight - launcher.offsetHeight);
  launcher.style.left = `${Math.max(0, Math.min(left, maxLeft))}px`;
  launcher.style.top = `${Math.max(0, Math.min(top, maxTop))}px`;
  launcher.style.right = 'auto';
}

launcher.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  drag = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    left: launcher.offsetLeft,
    top: launcher.offsetTop,
  };
});

window.addEventListener('pointermove', (event) => {
  if (!drag || drag.pointerId !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!suppressClick && Math.hypot(dx, dy) < 5) return;
  if (!suppressClick) launcher.setPointerCapture(event.pointerId);
  suppressClick = true;
  launcher.classList.add('dragging');
  moveLauncher(drag.left + dx, drag.top + dy);
});

function finishDrag(event) {
  if (!drag || drag.pointerId !== event.pointerId) return;
  drag = null;
  launcher.classList.remove('dragging');
}

window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);
launcher.addEventListener('click', (event) => {
  if (suppressClick && event.detail !== 0) {
    suppressClick = false;
    return;
  }
  preview.hidden = false;
  preview.focus({ preventScroll: true });
});

window.addEventListener('resize', () => {
  if (launcher.style.left) moveLauncher(launcher.offsetLeft, launcher.offsetTop);
});

const timeline = document.getElementById('demo-timeline');
const caption = document.getElementById('demo-caption');
const playButton = document.getElementById('demo-play');
const timeLabel = document.getElementById('demo-time');
const cues = [...document.querySelectorAll('.caption-cues button')];
const sourceProgress = document.querySelector('.source-progress span');
const captions = [
  'אפשר לעבוד בחלון אחר,\nוהכתוביות נשארות ממש כאן.',
  'גם כאן אפשר להמשיך לקרוא\nבאותו מקום ובאותו גודל.',
  'הכתוביות מתעדכנות בזמן אמת,\nוהחלון נשאר יציב.',
  'גררו את הכפתור בנוחות,\nוהמשיכו לעבוד בראש שקט.',
];
const duration = Number(timeline.max);
let elapsed = 0;
let frame = null;
let previousTime = 0;
let currentCaption = -1;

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
  sourceProgress.style.width = `${elapsed / duration * 100}%`;
  timeLabel.textContent = `0:${String(Math.floor(elapsed)).padStart(2, '0')} / 0:12`;
}

function stopPlayback() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  playButton.textContent = '▶';
  playButton.setAttribute('aria-label', 'ניגון הדגמת כתוביות');
}

function playFrame(time) {
  elapsed = Math.min(duration, elapsed + (time - previousTime) / 1000);
  previousTime = time;
  renderTimeline();
  if (elapsed < duration) {
    frame = requestAnimationFrame(playFrame);
  } else {
    stopPlayback();
  }
}

playButton.addEventListener('click', () => {
  if (frame !== null) {
    stopPlayback();
    return;
  }
  if (elapsed >= duration) elapsed = 0;
  preview.hidden = false;
  playButton.textContent = 'Ⅱ';
  playButton.setAttribute('aria-label', 'השהיית הדגמת כתוביות');
  previousTime = performance.now();
  frame = requestAnimationFrame(playFrame);
});

function seek(time) {
  elapsed = time;
  previousTime = performance.now();
  preview.hidden = false;
  renderTimeline();
}

timeline.addEventListener('input', () => seek(Number(timeline.value)));
cues.forEach((cue) => {
  cue.addEventListener('click', () => seek(Number(cue.dataset.time)));
});

document.getElementById('demo-close').addEventListener('click', () => {
  preview.hidden = true;
  stopPlayback();
  launcher.focus({ preventScroll: true });
});

renderTimeline();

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
