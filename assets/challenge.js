(() => {
  'use strict';

  const challenge = document.querySelector('[data-challenge]');
  const dialog = challenge?.querySelector('[data-challenge-dialog]');
  if (typeof dialog?.showModal !== 'function') return;

  const getPart = (name) => challenge.querySelector(`[data-challenge-${name}]`);
  const open = getPart('open');
  const roundPanel = getPart('round');
  const progress = getPart('progress');
  const detail = getPart('detail');
  const photo = getPart('photo');
  const description = getPart('description');
  const options = getPart('options');
  const feedback = getPart('feedback');
  const next = getPart('next');
  const nextLabel = getPart('next-label');
  const result = getPart('result');
  const scoreMessage = getPart('score');
  const replay = getPart('replay');

  const frames = {
    'stage-lights': ['Under the Lights', 'A figure seated among blue stage lights'],
    'red-session': ['The Red Room', 'A singer leans back beside a microphone against vivid red'],
    'studio-mic': ['At the Mic', 'A black-and-white profile at a suspended microphone'],
    'press-lenses': ['In the Flash', 'A face surrounded by photographers'],
    'analog-tv': ['Analog', 'A reclining figure beside a vintage television'],
    'rose-hero-desktop': ['Among the Roses', 'A seated portrait amid flowers'],
  };

  const rounds = [
    {
      answer: 'stage-lights',
      choices: ['red-session', 'stage-lights', 'studio-mic'],
      focus: ['53%', '34%', '440%'],
      clue: 'A cool white glow cuts through a deep blue shadow.',
    },
    {
      answer: 'press-lenses',
      choices: ['press-lenses', 'analog-tv', 'studio-mic'],
      focus: ['75.5%', '22%', '470%'],
      clue: 'Curved glass catches a bright reflection inside dark concentric rings.',
    },
    {
      answer: 'rose-hero-desktop',
      choices: ['red-session', 'analog-tv', 'rose-hero-desktop'],
      focus: ['19%', '38%', '460%'],
      clue: 'Folded scarlet petals and green leaves catch the edge of a warm light.',
    },
  ];

  let roundIndex = 0;
  let score = 0;
  let answered = false;

  function imageSource(key, size) {
    return `assets/images/${key}-${size}.webp`;
  }

  function createOption(key) {
    const [name, alt] = frames[key];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'challenge-option';
    button.dataset.choice = key;

    const thumbnail = new Image(960, 720);
    thumbnail.src = imageSource(key, 960);
    thumbnail.alt = alt;
    thumbnail.decoding = 'async';

    const label = document.createElement('span');
    label.textContent = name;
    button.append(thumbnail, label);
    return button;
  }

  function renderRound() {
    const round = rounds[roundIndex];
    const [x, y, zoom] = round.focus;
    answered = false;
    roundPanel.hidden = false;
    result.hidden = true;
    progress.textContent = `Round ${roundIndex + 1} of ${rounds.length}`;
    detail.style.setProperty('--detail-x', x);
    detail.style.setProperty('--detail-y', y);
    detail.style.setProperty('--detail-zoom', zoom);
    photo.src = imageSource(round.answer, 1600);
    description.textContent = round.clue;
    options.replaceChildren(...round.choices.map(createOption));
    feedback.textContent = '';
    nextLabel.textContent = roundIndex === rounds.length - 1 ? 'See score' : 'Next detail';
    next.hidden = true;
  }

  function startGame() {
    roundIndex = 0;
    score = 0;
    renderRound();
    if (!dialog.open) dialog.showModal();
    progress.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function recordGuess(event) {
    const choice = event.target.closest('[data-choice]');
    if (!choice || answered) return;

    answered = true;
    const { answer } = rounds[roundIndex];
    const matched = choice.dataset.choice === answer;
    if (matched) score += 1;

    for (const button of options.children) {
      button.disabled = true;
      if (button.dataset.choice === answer) {
        button.dataset.outcome = 'match';
      } else if (button === choice) {
        button.dataset.outcome = 'pick';
      }
    }

    feedback.textContent = matched ? 'Correct.' : `The matching frame was ${frames[answer][0]}.`;
    next.hidden = false;
    next.focus();
  }

  function advance() {
    if (!answered) return;

    if (roundIndex + 1 === rounds.length) {
      result.hidden = false;
      roundPanel.hidden = true;
      scoreMessage.textContent = `${score} / ${rounds.length} matched`;
      scoreMessage.focus({ preventScroll: true });
      dialog.scrollTop = 0;
      return;
    }

    roundIndex += 1;
    renderRound();
    progress.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  open.addEventListener('click', startGame);
  replay.addEventListener('click', startGame);
  options.addEventListener('click', recordGuess);
  next.addEventListener('click', advance);
  dialog.addEventListener('close', () => open.focus({ preventScroll: true }));
  challenge.hidden = false;
})();
