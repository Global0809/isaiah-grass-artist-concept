(() => {
  'use strict';

  const gallery = document.getElementById('gallery');
  if (!gallery) return;

  const viewer = gallery.querySelector('[data-gallery-viewer]');
  if (typeof viewer?.showModal !== 'function') return;

  const strip = gallery.querySelector('[data-gallery-strip]');
  const featured = gallery.querySelector('[data-gallery-featured]');
  const openLink = gallery.querySelector('[data-gallery-open]');
  const counter = gallery.querySelector('[data-gallery-counter]');
  const title = gallery.querySelector('[data-gallery-title]');
  const viewerImage = gallery.querySelector('[data-gallery-viewer-image]');
  const viewerStatus = gallery.querySelector('[data-gallery-viewer-status]');
  const frames = Array.from(strip.querySelectorAll('[data-gallery-frame]'), (link) => {
    const image = link.querySelector('img');

    return {
      link,
      full: link.href,
      small: image.src,
      alt: image.alt,
      title: link.dataset.title,
      position: link.dataset.position,
    };
  });

  if (frames.length < 2) return;

  const formatIndex = (index) => String(index).padStart(2, '0');
  const formatCount = (index) => `${formatIndex(index + 1)} / ${formatIndex(frames.length)}`;
  let current = 0;
  let viewed = -1;
  let gesture;

  function showViewerImage() {
    if (viewed === current) return;

    const frame = frames[current];
    const image = new Image(1600, 1200);
    image.decoding = 'async';
    image.alt = frame.alt;
    image.sizes = '(min-width: 1100px) 1030px, 97vw';
    image.srcset = `${frame.small} 960w, ${frame.full} 1600w`;
    image.src = frame.full;
    image.draggable = false;

    viewerImage.replaceChildren(image);
    viewerStatus.textContent = `${formatCount(current)} — ${frame.title}`;
    viewed = current;
  }

  function selectFrame(index) {
    const next = (index + frames.length) % frames.length;
    if (next === current) return;

    frames[current].link.removeAttribute('aria-current');
    frames[current].link.setAttribute('aria-pressed', 'false');
    current = next;

    const frame = frames[current];
    frame.link.setAttribute('aria-current', 'true');
    frame.link.setAttribute('aria-pressed', 'true');
    openLink.href = frame.full;
    openLink.setAttribute('aria-label', `View frame: ${frame.title}`);
    featured.style.objectPosition = frame.position;
    featured.srcset = `${frame.small} 960w, ${frame.full} 1600w`;
    featured.src = frame.small;
    featured.alt = frame.alt;
    counter.textContent = formatCount(current);
    title.textContent = frame.title;

    if (viewer.open) showViewerImage();
  }

  function isPlainClick(event) {
    return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
  }

  function activateWithSpace(event) {
    if (event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) event.currentTarget.click();
  }

  frames.forEach(({ link }, index) => {
    link.setAttribute('role', 'button');
    link.setAttribute('aria-pressed', String(index === current));
    link.addEventListener('keydown', activateWithSpace);
    link.addEventListener('click', (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      selectFrame(index);
    });
  });

  openLink.setAttribute('role', 'button');
  openLink.setAttribute('aria-haspopup', 'dialog');
  openLink.setAttribute('aria-controls', viewer.id);
  openLink.addEventListener('keydown', activateWithSpace);
  openLink.addEventListener('click', (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    showViewerImage();
    viewer.showModal();
  });

  gallery.querySelectorAll('[data-gallery-step]').forEach((button) => {
    button.addEventListener('click', () => selectFrame(current + Number(button.dataset.galleryStep)));
  });

  strip.addEventListener('keydown', (event) => {
    const focusedIndex = frames.findIndex(({ link }) => link === event.target);
    if (focusedIndex === -1) return;

    const destinations = {
      ArrowLeft: focusedIndex - 1,
      ArrowRight: focusedIndex + 1,
      Home: 0,
      End: frames.length - 1,
    };
    if (!Object.hasOwn(destinations, event.key)) return;

    event.preventDefault();
    selectFrame(destinations[event.key]);
    frames[current].link.focus();
  });

  viewer.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    selectFrame(current + (event.key === 'ArrowRight' ? 1 : -1));
  });

  viewer.addEventListener('click', (event) => {
    if (event.target !== viewer) return;
    const { left, right, top, bottom } = viewer.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      viewer.close();
    }
  });

  viewer.addEventListener('close', () => {
    gesture = undefined;
    openLink.focus({ preventScroll: true });
  });

  viewerImage.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  viewerImage.addEventListener('pointerup', (event) => {
    if (gesture?.id !== event.pointerId) return;
    const horizontal = event.clientX - gesture.x;
    const vertical = event.clientY - gesture.y;
    gesture = undefined;

    if (Math.abs(horizontal) < 46 || Math.abs(horizontal) < Math.abs(vertical) * 1.4) return;
    selectFrame(current + (horizontal < 0 ? 1 : -1));
  });

  viewerImage.addEventListener('pointercancel', () => {
    gesture = undefined;
  });

  gallery.dataset.galleryReady = '';
})();
