const F1_VIDEO_BASE = 'https://huggingface.co/datasets/Gatswei/Taomate-F1-Demo/resolve/43618f0ccd6f1a71afcab24486da41f0c1338110/videos/';
for (const item of [...window.DEMO.videos, window.F1_STORY]) {
  item.video = new URL(item.video, F1_VIDEO_BASE).href;
}

const records = window.DEMO.videos;
const byId = new Map(records.map(v => [v.id, v]));
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const collectionLabel = v => v.collection === 'portrait' ? 'Portrait collection' : 'General scenes';
const durationLabel = v => v.mode === '60s' ? '1min' : v.mode === '5s' ? '5.17s' : '10s';
const promptsText = v => v.prompts.map((p, i) => `${v.prompts.length > 1 ? `REQUEST ${String(i + 1).padStart(2, '0')}\n\n` : ''}${p}`).join('\n\n────────────────────\n\n');

function setVideo(video, row) {
  video.pause();
  video.src = row.video;
  video.poster = row.poster;
  video.muted = true;
  video.dataset.record = row.id;
  video.setAttribute('aria-label', `${row.method === 'h3_base' ? 'H3 Base' : 'Taomate-F1 iter1500'} — ${row.title}, ${durationLabel(row)}`);
}

function anchors(container, row) {
  container.replaceChildren();
  for (const [role, label] of [['first', 'First frame'], ['last', 'Last frame']]) {
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = row[role]; image.alt = `Input ${label.toLowerCase()} — ${row.title}`; image.loading = 'lazy';
    image.width = row.width; image.height = row.height;
    const caption = document.createElement('figcaption'); caption.textContent = `Input · ${label}`;
    figure.append(image, caption); container.append(figure);
  }
}

function pauseExcept(keepers = []) {
  $$('video').forEach(video => { if (!keepers.includes(video)) video.pause(); });
}

function tabState(container, selected) {
  [...container.querySelectorAll('[role=tab]')].forEach(tab => {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
}

function enableTabKeyboard(container) {
  container.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...container.querySelectorAll('[role=tab]')];
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
      (current + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus(); tabs[next].click();
  });
}

// The decorative previews use the same original images as the actual players.
$$('.hero-card').forEach(card => { card.querySelector('img').src = byId.get(card.dataset.open).poster; });


const ours = $('#ours-video'), base = $('#base-video');
const syncButton = $('#sync-play');
let synced = false;
let comparisonIndex = 0;
const comparisonRows = records.filter(v => v.group === 'comparison' && v.method === 'iter1500');
const comparisonTabs = $('#comparison-tabs');

function syncLabel() { syncButton.textContent = synced && (!ours.paused || !base.paused) ? 'Ⅱ Pause together' : '▶ Play together'; }
function chooseComparison(index) {
  synced = false; comparisonIndex = index;
  const row = comparisonRows[index];
  const baseline = byId.get(row.id.replace('-iter1500', '-h3_base'));
  setVideo(ours, row); setVideo(base, baseline);
  $('#comparison-case').textContent = `${row.title} · ${durationLabel(row)}`;
  anchors($('#comparison-anchors'), row);
  $('#comparison-prompt').textContent = promptsText(row);
  $('#comparison-status').textContent = '';
  tabState(comparisonTabs, comparisonTabs.children[index]);
  $('#comparison-panel').setAttribute('aria-labelledby', comparisonTabs.children[index].id);
  syncLabel();
}
comparisonRows.forEach((row, i) => {
  const tab = document.createElement('button');
  tab.id = `comparison-tab-${i}`; tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', 'comparison-panel');
  tab.textContent = ['Racing', 'Parkour', 'Dragonfly'][i];
  tab.addEventListener('click', () => chooseComparison(i)); comparisonTabs.append(tab);
});
enableTabKeyboard(comparisonTabs);
chooseComparison(0);

syncButton.addEventListener('click', async () => {
  if (synced && (!ours.paused || !base.paused)) {
    ours.pause(); base.pause(); syncLabel(); return;
  }
  pauseExcept([ours, base]); synced = true;
  const index = comparisonIndex;
  if (ours.ended || base.ended) { ours.currentTime = 0; base.currentTime = 0; }
  else base.currentTime = ours.currentTime;
  const result = await Promise.allSettled([ours.play(), base.play()]);
  if (index !== comparisonIndex) return;
  $('#comparison-status').textContent = result.some(r => r.status === 'rejected') ?
    'Playback could not start. Use either player’s controls.' : '';
  syncLabel();
});
$('#sync-reset').addEventListener('click', () => {
  synced = false; ours.pause(); base.pause(); ours.currentTime = 0; base.currentTime = 0; syncLabel();
});
ours.addEventListener('timeupdate', () => {
  if (synced && !ours.paused && !base.paused && !ours.seeking && !base.seeking && Math.abs(ours.currentTime - base.currentTime) > .16)
    base.currentTime = ours.currentTime;
});
for (const video of [ours, base]) {
  video.addEventListener('ended', syncLabel);
  video.addEventListener('pause', syncLabel);
  video.addEventListener('error', () => { $('#comparison-status').textContent = 'This preview could not load. Please try again.'; });
}

function makeCard(row) {
  const article = document.createElement('article'); article.className = 'demo-card'; article.dataset.category = row.category;
  const button = document.createElement('button'); button.className = 'card-preview'; button.dataset.open = row.id;
  button.setAttribute('aria-label', `Play ${row.title} — ${collectionLabel(row)}, ${durationLabel(row)}`);
  const image = document.createElement('img'); image.src = row.poster; image.alt = row.title; image.loading = 'lazy'; image.decoding = 'async';
  image.width = row.width; image.height = row.height;
  button.append(image);
  const tag = document.createElement('span'); tag.className = 'card-tag'; tag.textContent = row.category;
  const play = document.createElement('span'); play.className = 'card-play'; play.textContent = '▶'; play.setAttribute('aria-hidden', 'true');
  const time = document.createElement('span'); time.className = 'card-time'; time.textContent = durationLabel(row);
  button.append(tag, play, time);
  const copy = document.createElement('div'); copy.className = 'card-copy';
  const inner = document.createElement('div');
  const title = document.createElement('h3'); title.textContent = row.title;
  const meta = document.createElement('p'); meta.textContent = 'ITER1500 · FIRST & LAST FRAME GUIDED';
  inner.append(title, meta);
  const arrow = document.createElement('span'); arrow.textContent = '↗'; arrow.setAttribute('aria-hidden', 'true');
  copy.append(inner, arrow);
  const refs = document.createElement('div'); refs.className = 'card-anchors';
  refs.setAttribute('aria-label', `Input first and last frame — ${row.title}`);
  anchors(refs, row);
  article.append(button, copy, refs); return article;
}
const shortWorlds = records.filter(v => v.group === 'generic' && v.mode !== '60s');
shortWorlds.forEach(row => $('#world-gallery').append(makeCard(row)));
const filters = ['All scenes', ...new Set(shortWorlds.map(row => row.category))];
filters.forEach((label, index) => {
  const button = document.createElement('button'); button.textContent = label; button.setAttribute('aria-pressed', String(index === 0));
  button.addEventListener('click', () => {
    $('#world-filters').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    let visible = 0;
    $$('#world-gallery .demo-card').forEach(card => { card.hidden = index !== 0 && card.dataset.category !== label; if (!card.hidden) visible++; });
    $('#world-count').textContent = `${visible} selected scenes`;
  });
  $('#world-filters').append(button);
});
$('#world-count').textContent = `${shortWorlds.length} selected scenes`;
records.filter(v => v.group === 'portrait' && v.mode === '10s').forEach(row => $('#portrait-gallery').append(makeCard(row)));

const longRows = records.filter(v => v.mode === '60s');
const longVideo = $('#long-video'), longTabs = $('#long-scenes');
function chooseLong(index) {
  const row = longRows[index];
  setVideo(longVideo, row);
  $('#long-name').textContent = row.title;
  $('#long-collection').textContent = `${collectionLabel(row)} / ITER1500`;
  $('#long-prompt').textContent = promptsText(row);
  anchors($('#long-anchors'), row);
  tabState(longTabs, longTabs.children[index]);
  $$('.time-navigation button').forEach(b => b.classList.remove('active'));
}
longRows.forEach((row, index) => {
  const button = document.createElement('button'); button.className = 'long-tab'; button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', 'long-video');
  const image = document.createElement('img'); image.src = row.poster; image.alt = ''; image.loading = 'lazy';
  const text = document.createElement('span');
  const title = document.createElement('strong'); title.textContent = row.title;
  const meta = document.createElement('small'); meta.textContent = `${row.collection === 'portrait' ? 'Portraits' : 'General'} · First & last frame`;
  text.append(title, meta);
  const arrow = document.createElement('span'); arrow.textContent = '↗'; arrow.setAttribute('aria-hidden', 'true');
  button.append(image, text, arrow); button.addEventListener('click', () => chooseLong(index)); longTabs.append(button);
});
enableTabKeyboard(longTabs);
chooseLong(0);
longVideo.addEventListener('play', () => { pauseExcept([longVideo]); synced = false; syncLabel(); });
$$('.time-navigation button').forEach(button => button.addEventListener('click', () => {
  const seek = () => { longVideo.currentTime = Math.min(Number(button.dataset.time), longVideo.duration - 1 / 24); };
  if (longVideo.readyState > 0) seek();
  else { longVideo.addEventListener('loadedmetadata', seek, { once: true }); longVideo.load(); }
  $$('.time-navigation button').forEach(b => b.classList.toggle('active', b === button));
}));

const dialog = $('#demo-dialog'), modalVideo = $('#modal-video');
function openDemo(id) {
  const row = byId.get(id);
  pauseExcept(); synced = false; syncLabel();
  $('#modal-title').textContent = row.title;
  $('#modal-eyebrow').textContent = `${collectionLabel(row)} / ${row.method === 'h3_base' ? 'H3 Base' : 'Taomate-F1 / ITER1500'}`;
  $('#modal-info').textContent = `${durationLabel(row)} · ${row.width} × ${row.height} · 24fps`;
  $('#modal-prompt').textContent = promptsText(row);
  $('#modal-audio').textContent = row.audio_source === 'native' ? 'H3 Base native audio. Unmute the player to listen.' : 'Teacher-conditioned audio. Unmute the player to listen.';
  $('#modal-status').textContent = '';
  anchors($('#modal-anchors'), row);
  setVideo(modalVideo, row);
  dialog.querySelector('details').open = false;
  dialog.showModal(); document.body.classList.add('modal-open');
  modalVideo.play().catch(() => { $('#modal-status').textContent = 'Press play in the player.'; });
}
document.addEventListener('click', event => { const button = event.target.closest('[data-open]'); if (button) openDemo(button.dataset.open); });
$('#modal-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  const rect = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
});
dialog.addEventListener('close', () => { modalVideo.pause(); modalVideo.removeAttribute('src'); modalVideo.load(); document.body.classList.remove('modal-open'); });
modalVideo.addEventListener('error', () => { if (dialog.open) $('#modal-status').textContent = 'This preview could not load. Please try again.'; });
