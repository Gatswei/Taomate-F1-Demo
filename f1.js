(() => {
  const story = window.F1_STORY;
  const root = document.querySelector('#story');
  const video = document.querySelector('#story-video');
  const background = document.querySelector('#hero-background-video');
  const motionButton = document.querySelector('#hero-motion');
  const rail = document.querySelector('#chapter-rail');
  const previewButton = document.querySelector('#handoff-preview');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = value => `${Math.floor(value / 60).toString().padStart(2, '0')}:${Math.floor(value % 60).toString().padStart(2, '0')}`;
  let chapter = -1, phase = 0, preview = false, visible = false, phaseTimer;
  let backgroundAllowed = !reduced.matches, heroVisible = true;
  video.src = story.video;
  background.src = story.video;
  document.querySelector('#hero-story-preview').src = story.video;
  document.querySelectorAll('[data-hero-demo]').forEach(preview => {
    preview.src = window.DEMO.videos.find(item => item.id === preview.dataset.heroDemo).video;
  });
  const heroVideos = [...document.querySelectorAll('.f1-hero-surface video')];
  heroVideos.forEach(preview => {preview.muted = true; if (reduced.matches) preview.pause();});

  function showChapter(index) {
    if (chapter === index) return;
    chapter = index;
    const part = story.segments[index];
    document.querySelector('#chapter-number').textContent = `CHAPTER ${String(index + 1).padStart(2, '0')}`;
    document.querySelector('#chapter-range').textContent = `${clock(part.start)}–${clock(part.end)}`;
    document.querySelector('#carry-image').src = part.first;
    document.querySelector('#carry-image').alt = index ? `Actual generated boundary from chapter ${index}` : 'First chapter input image';
    document.querySelector('#target-image').src = part.last;
    document.querySelector('#target-image').alt = `Target input image for chapter ${index + 1}`;
    document.querySelector('#carry-label').textContent = index ? 'Carry the generated boundary' : 'Begin with a first frame';
    document.querySelector('.target-anchor').style.setProperty('--target-frame', `url("${part.last}")`);
    document.querySelector('#story-prompt').textContent = part.prompts.join('\n\n────────────────────\n\n');
    [...rail.children].forEach((button, i) => button.setAttribute('aria-current', String(i === index)));
    phase = 0; paintPhase();
  }
  function paintPhase() {
    root.dataset.phase = reduced.matches ? 'static' : String(phase);
    document.querySelectorAll('.flow-steps span').forEach((node, i) => node.classList.toggle('active', i === phase));
  }
  function setPreview(enabled) {
    preview = enabled;
    previewButton.textContent = enabled ? 'Ⅱ Stop handoff preview' : '↻ Preview the handoffs';
    previewButton.setAttribute('aria-pressed', String(enabled));
  }
  function paintTime(seconds) {
    document.querySelector('#story-clock').textContent=`${clock(seconds)} / 03:00`;
    [...rail.children].forEach((button,i)=>button.style.setProperty('--chapter-progress',`${Math.max(0,Math.min(100,(seconds-i*30)/30*100))}%`));
  }
  function seekChapter(index, keepPreview = false) {
    if (!keepPreview) setPreview(false);
    const seek = () => { video.currentTime = story.segments[index].start; paintTime(video.currentTime); };
    if (video.readyState > 0) seek();
    else { video.addEventListener('loadedmetadata', seek, {once:true}); video.load(); }
    showChapter(index);
  }
  story.segments.forEach((part, index) => {
    const button = document.createElement('button'); button.className = 'chapter-tab';
    button.setAttribute('aria-label', `Chapter ${index + 1}: ${part.title}, ${clock(part.start)}`);
    const time = document.createElement('span');time.textContent = `${clock(part.start)} — ${clock(part.end)}`;
    const title = document.createElement('strong');title.textContent = part.title;
    const progress = document.createElement('i');progress.setAttribute('aria-hidden', 'true');
    button.append(time, title, progress); button.addEventListener('click', () => seekChapter(index));rail.append(button);
  });
  showChapter(0);
  const play = document.querySelector('#story-play');
  function playLabel() {play.textContent = video.paused ? '▶ Play the story' : 'Ⅱ Pause the story';}
  play.addEventListener('click', () => {
    setPreview(false);
    if (!video.paused) {video.pause(); return;}
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => {document.querySelector('#story-status').textContent='Use the video controls or open the full video.';});
  });
  video.addEventListener('play', () => {
    setPreview(false);
    document.querySelectorAll('video').forEach(other => {if (other !== video) other.pause();});
    document.querySelector('#story-status').textContent='';playLabel();
  });
  video.addEventListener('pause', playLabel);
  video.addEventListener('ended', playLabel);
  video.addEventListener('timeupdate', () => {
    paintTime(video.currentTime);
    showChapter(Math.min(5, Math.floor(video.currentTime / 30)));
  });
  video.addEventListener('error', () => {document.querySelector('#story-status').textContent='This preview could not load. Open the full video using the link above.';});
  previewButton.addEventListener('click', () => {
    const enabled = !preview;
    video.pause();setPreview(enabled);phase=0;paintPhase();
    if (enabled && chapter===5) seekChapter(0,true);
    restartPhases();
  });
  function restartPhases() {
    clearInterval(phaseTimer);
    if (!visible || document.hidden || reduced.matches) return;
    phaseTimer = setInterval(() => {
      phase=(phase+1)%3;
      if (phase===0 && preview) {
        if (chapter===5) {setPreview(false);return;}
        seekChapter(chapter+1,true);
      }
      paintPhase();
    }, 2600);
  }
  new IntersectionObserver(entries => {
    visible=entries[0].isIntersecting; restartPhases();
    if (!visible) setPreview(false);
  }, {threshold: .12}).observe(root);
  function updateBackground() {
    const shouldPlay=backgroundAllowed && heroVisible && !document.hidden && !document.querySelector('#demo-dialog').open;
    heroVideos.forEach(preview => {
      if (shouldPlay) preview.play().catch(()=>{});
      else preview.pause();
    });
    motionButton.textContent=backgroundAllowed ? 'Ⅱ Pause previews' : '▶ Play previews';
    motionButton.setAttribute('aria-label',backgroundAllowed ? 'Pause hero video previews' : 'Play hero video previews');
  }
  new IntersectionObserver(entries=>{heroVisible=entries[0].isIntersecting;updateBackground();},{threshold:.05}).observe(document.querySelector('.f1-hero-surface'));
  motionButton.addEventListener('click',()=>{backgroundAllowed=!backgroundAllowed;updateBackground();});
  document.querySelector('#demo-dialog').addEventListener('close', updateBackground);
  document.addEventListener('visibilitychange',()=>{updateBackground();restartPhases();});
  reduced.addEventListener('change',()=>{backgroundAllowed=!reduced.matches;updateBackground();restartPhases();paintPhase();});
})();
