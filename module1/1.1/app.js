// 1. Reading progress bar & active TOC highlight
const progressFill = document.getElementById('progressFill');
const tocLinks = Array.from(document.querySelectorAll('.toc-link'));
const sections = tocLinks
  .map((link) => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

function updateScrollUI() {
  const scrollTop = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
  progressFill.style.width = `${pct}%`;

  let currentId = sections[0]?.id;
  for (const section of sections) {
    const rect = section.getBoundingClientRect();
    if (rect.top <= 140) {
      currentId = section.id;
    }
  }

  tocLinks.forEach((link) => {
    const isMatch = link.getAttribute('href') === `#${currentId}`;
    link.classList.toggle('active', isMatch);
  });
}

window.addEventListener('scroll', updateScrollUI, { passive: true });
updateScrollUI();

// 2. Mark as complete (persisted in localStorage)
const STORAGE_KEY = 'module1_lesson_1_1_complete';
const completeBtn = document.getElementById('completeBtn');
const completeBtnText = document.getElementById('completeBtnText');

function renderCompleteState(done) {
  completeBtn.classList.toggle('completed', done);
  completeBtnText.textContent = done ? 'Completed (1.1)' : 'Mark 1.1 as complete';
}

let isCompleted = localStorage.getItem(STORAGE_KEY) === 'true';
renderCompleteState(isCompleted);

completeBtn.addEventListener('click', () => {
  isCompleted = !isCompleted;
  localStorage.setItem(STORAGE_KEY, String(isCompleted));
  renderCompleteState(isCompleted);
});

// 3. Interactive Choice Simulator
const state = {
  shape: 'monolith',
  tracking: 'polling',
  notify: 'sync',
};

const complexityBar = document.getElementById('complexityBar');
const speedBar = document.getElementById('speedBar');
const resilienceBar = document.getElementById('resilienceBar');
const complexityVal = document.getElementById('complexityVal');
const speedVal = document.getElementById('speedVal');
const resilienceVal = document.getElementById('resilienceVal');
const simVerdictText = document.getElementById('simVerdictText');

function labelFor(score) {
  if (score <= 35) return 'Low';
  if (score <= 65) return 'Moderate';
  return 'High';
}

function updateSimulator() {
  let complexity = 20;
  let speed = 50;
  let resilience = 40;

  if (state.shape === 'microservices') {
    complexity += 45;
    resilience += 15;
  } else {
    complexity += 5;
    speed += 10;
  }

  if (state.tracking === 'websockets') {
    complexity += 20;
    speed += 25;
  } else {
    complexity += 5;
    speed -= 10;
  }

  if (state.notify === 'queue') {
    complexity += 15;
    speed += 20;
    resilience += 35;
  } else {
    speed -= 10;
    resilience -= 15;
  }

  complexity = Math.max(10, Math.min(95, complexity));
  speed = Math.max(15, Math.min(95, speed));
  resilience = Math.max(15, Math.min(95, resilience));

  complexityBar.style.width = `${complexity}%`;
  speedBar.style.width = `${speed}%`;
  resilienceBar.style.width = `${resilience}%`;

  complexityVal.textContent = labelFor(complexity);
  speedVal.textContent = labelFor(speed);
  resilienceVal.textContent = labelFor(resilience);

  const notes = [];
  if (state.shape === 'monolith') {
    notes.push('A modular monolith keeps deployment and debugging simple for a small team.');
  } else {
    notes.push('Microservices let teams scale independently, but add network hops and operational overhead.');
  }

  if (state.tracking === 'websockets') {
    notes.push('Live WebSockets make courier movement feel instant, at the cost of managing persistent connections.');
  } else {
    notes.push('10-second polling is trivial to build and cache, though the map updates in jumps.');
  }

  if (state.notify === 'queue') {
    notes.push('A background queue isolates checkout from slow email or restaurant APIs—improving both speed and reliability.');
  } else {
    notes.push('Synchronous notifications mean if the email or SMS provider stalls, the customer’s checkout stalls too.');
  }

  simVerdictText.textContent = notes.join(' ');
}

document.querySelectorAll('.toggle-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const group = btn.dataset.group;
    const value = btn.dataset.value;
    state[group] = value;

    document
      .querySelectorAll(`.toggle-btn[data-group="${group}"]`)
      .forEach((b) => b.classList.toggle('active', b === btn));

    updateSimulator();
  });
});

updateSimulator();

// 4. Quick Check Quiz
const feedbackCopy = {
  0: {
    correct: 'Correct! Starting with a clean monolith keeps complexity low while preserving clear boundaries for later.',
    wrong: 'Not quite. Early-stage startups rarely need distributed microservices—simplicity lets you iterate and learn.',
  },
  1: {
    correct: 'Exactly! System design is about how components depend on each other—especially when one slows down.',
    wrong: 'Think about reliability: if checkout waits on a slow email API, customers cannot finish ordering.',
  },
};

document.querySelectorAll('.quiz-item').forEach((item, idx) => {
  const correctOpt = item.dataset.answer;
  const feedbackEl = item.querySelector('.quiz-feedback');
  const buttons = item.querySelectorAll('.quiz-opt');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.opt;
      const isRight = chosen === correctOpt;

      buttons.forEach((b) => {
        b.classList.remove('correct', 'wrong');
        if (b.dataset.opt === correctOpt) b.classList.add('correct');
      });

      if (!isRight) {
        btn.classList.add('wrong');
      }

      feedbackEl.textContent = isRight ? feedbackCopy[idx].correct : feedbackCopy[idx].wrong;
      feedbackEl.className = `quiz-feedback ${isRight ? 'ok' : 'err'}`;
    });
  });
});
