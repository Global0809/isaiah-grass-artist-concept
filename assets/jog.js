(() => {
  'use strict';

  const stepAngle = Math.PI / 5;
  const fullTurn = 2 * Math.PI;

  document.querySelectorAll('[data-release-deck]').forEach((deck, index) => {
    const stage = deck.querySelector('[data-release-stage]');
    const controls = deck.querySelector('.release-controls');
    const nav = deck.querySelector('[data-deck-nav]');
    const previous = nav?.querySelector('[data-release-shift="-1"]');
    const next = nav?.querySelector('[data-release-shift="1"]');
    if (!stage || !controls || !previous || !next || deck.querySelector('.release-jog')) return;

    stage.id ||= `release-stage-${index + 1}`;
    const jog = document.createElement('div');
    jog.className = 'release-jog';
    jog.hidden = nav.hidden;
    jog.innerHTML = `
      <button class="release-jog-wheel" type="button" aria-label="Release wheel, activate for next release"
              aria-keyshortcuts="ArrowLeft ArrowRight">
        <span class="release-jog-disc" aria-hidden="true"><span class="release-jog-label"></span></span>
      </button>
      <p class="release-jog-hint">Drag the record to browse <span>or use the arrow keys</span></p>`;
    controls.before(jog);

    const wheel = jog.querySelector('button');
    const hint = jog.querySelector('p');
    hint.id = `release-jog-hint-${index + 1}`;
    wheel.setAttribute('aria-controls', stage.id);
    wheel.setAttribute('aria-describedby', hint.id);

    new MutationObserver(() => {
      jog.hidden = nav.hidden;
    }).observe(nav, { attributeFilter: ['hidden'] });

    let rotation = 0;
    let drag;
    let suppressClick = false;
    let wheelDistance = 0;
    let lastWheelTime = 0;

    function rotate(delta) {
      rotation += delta;
      wheel.style.setProperty('--jog-angle', `${rotation}rad`);
    }

    function browse(direction, animate = true) {
      const button = direction > 0 ? next : previous;
      if (button.disabled || nav.hidden) return;
      button.click();
      if (animate) rotate(direction * stepAngle);
    }

    function angleAt(event, box) {
      const x = event.clientX - box.left - box.width / 2;
      const y = event.clientY - box.top - box.height / 2;
      return Math.hypot(x, y) >= box.width * .12 ? Math.atan2(y, x) : null;
    }

    wheel.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || !event.isPrimary) return;
      const box = wheel.getBoundingClientRect();
      suppressClick = false;
      drag = {
        pointer: event.pointerId,
        box,
        angle: angleAt(event, box),
        startX: event.clientX,
        startY: event.clientY,
        intent: event.pointerType === 'touch' ? null : true,
        remaining: 0,
      };
      wheel.setPointerCapture(event.pointerId);
    });

    wheel.addEventListener('pointermove', (event) => {
      if (drag?.pointer !== event.pointerId) return;
      const distanceX = Math.abs(event.clientX - drag.startX);
      const distanceY = Math.abs(event.clientY - drag.startY);
      if (Math.hypot(distanceX, distanceY) >= 7) {
        suppressClick = true;
        // Wait for a horizontal start on touch, so a vertical scroll cannot turn the record.
        drag.intent ??= distanceX > distanceY;
      }
      if (!suppressClick || !drag.intent) return;

      wheel.classList.add('is-turning');
      const angle = angleAt(event, drag.box);
      if (angle !== null && drag.angle !== null) {
        const delta = (angle - drag.angle + 3 * Math.PI) % fullTurn - Math.PI;
        rotate(delta);
        drag.remaining += delta;
        while (Math.abs(drag.remaining) >= stepAngle) {
          const direction = Math.sign(drag.remaining);
          drag.remaining -= direction * stepAngle;
          browse(direction, false);
        }
      }
      drag.angle = angle;
    });

    function endDrag(event) {
      if (drag?.pointer !== event.pointerId) return;
      drag = undefined;
      wheel.classList.remove('is-turning');
    }

    wheel.addEventListener('pointerup', (event) => {
      if (event.pointerType === 'touch' && drag?.pointer === event.pointerId && !suppressClick) {
        suppressClick = true;
        browse(1);
      }
      endDrag(event);
    });
    wheel.addEventListener('pointercancel', endDrag);
    wheel.addEventListener('lostpointercapture', endDrag);

    wheel.addEventListener('click', (event) => {
      if (event.detail === 0 || !suppressClick) browse(1);
    });

    wheel.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      browse(event.key === 'ArrowLeft' ? -1 : 1);
    });

    wheel.addEventListener('wheel', (event) => {
      if (document.activeElement !== wheel || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const unit = [1, 16, wheel.clientWidth][event.deltaMode] ?? 1;
      const delta = event.deltaX * unit;
      if (event.timeStamp - lastWheelTime > 180 || Math.sign(delta) !== Math.sign(wheelDistance)) {
        wheelDistance = 0;
      }
      lastWheelTime = event.timeStamp;
      wheelDistance += delta;
      if (Math.abs(wheelDistance) >= 62) {
        browse(Math.sign(wheelDistance));
        wheelDistance = 0;
      }
    }, { passive: true });
  });
})();
