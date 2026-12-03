// Keep gallery and player controls usable while suppressing native save and drag actions on media.
for (const eventName of ['contextmenu', 'dragstart']) {
  document.addEventListener(eventName, event => {
    if (event.target.closest?.('img, video')) event.preventDefault();
  }, true);
}
