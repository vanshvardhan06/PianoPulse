// 1. Musical Notes & Keyboard Mapping (C3 to C5)
const NOTES = [
  { note: 'C3',  freq: 130.81, type: 'white', key: 'a', shift: true },
  { note: 'C#3', freq: 138.59, type: 'black', key: 'w', shift: true },
  { note: 'D3',  freq: 146.83, type: 'white', key: 's', shift: true },
  { note: 'D#3', freq: 155.56, type: 'black', key: 'e', shift: true },
  { note: 'E3',  freq: 164.81, type: 'white', key: 'd', shift: true },
  { note: 'F3',  freq: 174.61, type: 'white', key: 'f', shift: true },
  { note: 'F#3', freq: 185.00, type: 'black', key: 't', shift: true },
  { note: 'G3',  freq: 196.00, type: 'white', key: 'g', shift: true },
  { note: 'G#3', freq: 207.65, type: 'black', key: 'y', shift: true },
  { note: 'A3',  freq: 220.00, type: 'white', key: 'h', shift: true },
  { note: 'A#3', freq: 233.08, type: 'black', key: 'u', shift: true },
  { note: 'B3',  freq: 246.94, type: 'white', key: 'j', shift: true },
  { note: 'C4',  freq: 261.63, type: 'white', key: 'a' },
  { note: 'C#4', freq: 277.18, type: 'black', key: 'w' },
  { note: 'D4',  freq: 293.66, type: 'white', key: 's' },
  { note: 'D#4', freq: 311.13, type: 'black', key: 'e' },
  { note: 'E4',  freq: 329.63, type: 'white', key: 'd' },
  { note: 'F4',  freq: 349.23, type: 'white', key: 'f' },
  { note: 'F#4', freq: 369.99, type: 'black', key: 't' },
  { note: 'G4',  freq: 392.00, type: 'white', key: 'g' },
  { note: 'G#4', freq: 415.30, type: 'black', key: 'y' },
  { note: 'A4',  freq: 440.00, type: 'white', key: 'h' },
  { note: 'A#4', freq: 466.16, type: 'black', key: 'u' },
  { note: 'B4',  freq: 493.88, type: 'white', key: 'j' },
  { note: 'C5',  freq: 523.25, type: 'white', key: 'k' }
];

// 2. Built-in Famous Songs Library
const DEFAULT_SONGS = {
  "Twinkle Twinkle Little Star": ["C4", "C4", "G4", "G4", "A4", "A4", "G4", "F4", "F4", "E4", "E4", "D4", "D4", "C4"],
  "Happy Birthday": ["C4", "C4", "D4", "C4", "F4", "E4", "C4", "C4", "D4", "C4", "G4", "F4"],
  "Bella Ciao": ["E4", "A4", "B4", "C5", "A4", "E4", "A4", "B4", "C5", "A4"],
  "Harry Potter Theme": ["B4", "E4", "G4", "F#4", "E4", "B4", "A4", "F#4"]
};

// 3. Application State
let audioCtx = null;
let masterGain = null;
let compressor = null;
let convolver = null;
let dryGain = null;
let wetGain = null;
let sustainActive = false;
let hintsVisible = true;
let mode = 'menu'; // 'classic' | 'song' | 'practice' | 'free'
let isComputerPlaying = false;
let sequence = [];
let fullSongNotes = [];
let playerIndex = 0;
let level = 1;
let maxLevels = 10;
let score = 0;
let streak = 0;
let highScore = Number(localStorage.getItem('vpc_high_score') || 0);
let playbackTimers = [];

function getSequenceNote(entry) {
  return typeof entry === 'string' ? entry : entry.note;
}

function getSequenceDuration(entry) {
  return typeof entry === 'string' ? 0.36 : entry.duration;
}

// Custom Song Creator State
let isRecordingModalOpen = false;
let recordedNotes = [];

// DOM Elements
const pianoEl = document.getElementById('piano');
const statusEl = document.getElementById('status-text');
const dotsEl = document.getElementById('sequence-dots');
const scoreEl = document.getElementById('score-val');
const highScoreEl = document.getElementById('highscore-val');
const progressLabelEl = document.getElementById('progress-label');
const progressEl = document.getElementById('progress-val');
const streakEl = document.getElementById('streak-val');
const modeBadgeEl = document.getElementById('active-mode-badge');
const menuBtn = document.getElementById('menu-btn');
const songSelectEl = document.getElementById('song-select');
const visualizerEl = document.getElementById('visualizer');

// Initialize UI
function init() {
  buildPiano();
  buildVisualizer();
  loadSongDropdown();
  bindAudioControls();
  highScoreEl.textContent = highScore;

  document.getElementById('toggle-hints-btn').addEventListener('click', () => {
    hintsVisible = !hintsVisible;
    pianoEl.classList.toggle('hide-hints', !hintsVisible);
    document.getElementById('toggle-hints-btn').textContent = `Hints: ${hintsVisible ? 'ON' : 'OFF'}`;
  });

  menuBtn.addEventListener('click', () => {
    clearAllTimers();
    clearPracticeHighlight();
    showScreen('start-screen');
  });

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
}

function bindAudioControls() {
  const volumeControl = document.getElementById('volume-control');
  const volumeValue = document.getElementById('volume-value');
  const reverbControl = document.getElementById('reverb-control');
  const reverbValue = document.getElementById('reverb-value');

  volumeControl.addEventListener('input', () => {
    volumeValue.textContent = `${volumeControl.value}%`;
    if (masterGain) {
      masterGain.gain.setTargetAtTime(Number(volumeControl.value) / 100, audioCtx.currentTime, 0.015);
    }
  });
  reverbControl.addEventListener('input', () => {
    reverbValue.textContent = `${reverbControl.value}%`;
    if (wetGain) {
      wetGain.gain.setTargetAtTime(Number(reverbControl.value) / 100, audioCtx.currentTime, 0.015);
    }
  });
}

function buildPiano() {
  pianoEl.innerHTML = '';
  let octaveRow = null;
  let whiteKeyCount = 0;
  let previousWhiteKeys = 0;

  NOTES.forEach(item => {
    if (item.note === 'C3' || item.note === 'C4') {
      octaveRow = document.createElement('div');
      octaveRow.className = 'octave-row';
      octaveRow.dataset.octave = item.note.slice(-1);
      const rowStart = NOTES.indexOf(item);
      const nextRow = NOTES.findIndex((note, index) =>
        index > rowStart && (note.note === 'C3' || note.note === 'C4')
      );
      const rowNotes = NOTES.slice(rowStart, nextRow < 0 ? NOTES.length : nextRow);
      whiteKeyCount = rowNotes.filter(note => note.type === 'white').length;
      previousWhiteKeys = 0;
      pianoEl.appendChild(octaveRow);
    }

    const keyDiv = document.createElement('div');
    keyDiv.className = `key ${item.type}`;
    keyDiv.dataset.note = item.note;
    if (item.type === 'black') {
      keyDiv.style.setProperty('--black-key-position', `${(previousWhiteKeys / whiteKeyCount) * 100}%`);
    } else {
      previousWhiteKeys++;
    }
    keyDiv.innerHTML = `
      <span class="note-label">${item.note}</span>
      <span class="kbd-hint${item.shift ? ' extended-hint' : ''}">${item.shift ? 'Shift+' : ''}${item.key.toUpperCase()}</span>
    `;
    keyDiv.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      keyDiv.setPointerCapture?.(event.pointerId);
      keyDiv.classList.add('pressed');
      handleUserNoteInput(item.note);
    });
    keyDiv.addEventListener('pointerup', () => keyDiv.classList.remove('pressed'));
    keyDiv.addEventListener('pointercancel', () => keyDiv.classList.remove('pressed'));
    keyDiv.addEventListener('pointerleave', (event) => {
      if (!event.buttons) keyDiv.classList.remove('pressed');
    });
    octaveRow.appendChild(keyDiv);
  });
}

function buildVisualizer() {
  visualizerEl.innerHTML = '';
  for (let i = 0; i < 16; i++) {
    const bar = document.createElement('div');
    bar.className = 'viz-bar';
    visualizerEl.appendChild(bar);
  }
}

function animateVisualizer(freq) {
  const bars = visualizerEl.querySelectorAll('.viz-bar');
  const norm = Math.min(1, Math.max(0.2, (freq - 240) / 300));
  bars.forEach((bar, idx) => {
    const wave = Math.sin((idx + 1) * 0.6) * 0.4 + 0.6;
    const height = Math.round(8 + norm * wave * 28);
    bar.style.height = `${height}px`;
    setTimeout(() => { bar.style.height = '8px'; }, 220);
  });
}

// Web Audio API Sound Engine
function initAudioEngine() {
  if (audioCtx) return;

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-18, audioCtx.currentTime);
  compressor.knee.setValueAtTime(18, audioCtx.currentTime);
  compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
  compressor.attack.setValueAtTime(0.006, audioCtx.currentTime);
  compressor.release.setValueAtTime(0.22, audioCtx.currentTime);

  masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(Number(document.getElementById('volume-control').value) / 100, audioCtx.currentTime);
  dryGain = audioCtx.createGain();
  dryGain.gain.setValueAtTime(0.82, audioCtx.currentTime);
  wetGain = audioCtx.createGain();
  wetGain.gain.setValueAtTime(Number(document.getElementById('reverb-control').value) / 100, audioCtx.currentTime);
  convolver = audioCtx.createConvolver();

  const length = Math.floor(audioCtx.sampleRate * 1.25);
  const impulse = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 3.2);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
  }
  convolver.buffer = impulse;

  dryGain.connect(compressor);
  convolver.connect(wetGain);
  wetGain.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(audioCtx.destination);
}

function createNoiseBurst(now, duration, filterFrequency, gainAmount) {
  const bufferLength = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, bufferLength, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferLength; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferLength);
  }

  const source = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFrequency, now);
  filter.Q.setValueAtTime(1.2, now);
  gain.gain.setValueAtTime(gainAmount, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter).connect(gain).connect(dryGain);
  source.start(now);
  source.stop(now + duration);
}

function playTone(noteName, duration = 0.42, velocity = 0.72) {
  const noteObj = NOTES.find(n => n.note === noteName);
  if (!noteObj) return;

  initAudioEngine();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const instrument = document.getElementById('instrument-select').value;
  const now = audioCtx.currentTime;
  const releaseTime = sustainActive ? Math.max(duration, 1.2) : duration;
  const sources = [];

  if (instrument === 'piano') {
    const partials = [
      [1, 1.0, 'triangle'],
      [2.01, 0.34, 'sine'],
      [3.01, 0.16, 'sine'],
      [4.07, 0.07, 'sine'],
      [5.98, 0.035, 'sine']
    ];
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.exponentialRampToValueAtTime(0.24 * velocity, now + 0.008);
    voiceGain.gain.exponentialRampToValueAtTime(0.11 * velocity, now + 0.12);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseTime + 0.55);
    voiceGain.connect(dryGain);
    voiceGain.connect(convolver);

    partials.forEach(([multiple, level, type]) => {
      const osc = audioCtx.createOscillator();
      const partialGain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(noteObj.freq * multiple, now);
      osc.detune.setValueAtTime((Math.random() - 0.5) * 2.5, now);
      partialGain.gain.setValueAtTime(level, now);
      osc.connect(partialGain).connect(voiceGain);
      osc.start(now);
      osc.stop(now + releaseTime + 0.7);
      sources.push(osc);
    });
    createNoiseBurst(now, 0.018, Math.min(6000, noteObj.freq * 7), 0.045 * velocity);
  } else if (instrument === 'synth') {
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.exponentialRampToValueAtTime(0.17 * velocity, now + 0.025);
    voiceGain.gain.exponentialRampToValueAtTime(0.08 * velocity, now + 0.16);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseTime + 0.25);
    voiceGain.connect(dryGain);
    voiceGain.connect(convolver);

    [['sawtooth', 1], ['triangle', 1.005], ['square', 0.5]].forEach(([type, ratio]) => {
      const osc = audioCtx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(noteObj.freq * ratio, now);
      osc.connect(voiceGain);
      osc.start(now);
      osc.stop(now + releaseTime + 0.35);
      sources.push(osc);
    });
  } else if (instrument === 'retro') {
    const voiceGain = audioCtx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.exponentialRampToValueAtTime(0.12 * velocity, now + 0.008);
    voiceGain.gain.setValueAtTime(0.12 * velocity, now + Math.max(0.04, duration * 0.7));
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseTime + 0.08);
    voiceGain.connect(dryGain);
    voiceGain.connect(convolver);

    [0, 1].forEach(offset => {
      const osc = audioCtx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(noteObj.freq * (offset ? 2 : 1), now);
      osc.connect(voiceGain);
      osc.start(now);
      osc.stop(now + releaseTime + 0.12);
      sources.push(osc);
    });
  } else {
    const voiceGain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(noteObj.freq * 5, now);
    filter.Q.setValueAtTime(2.2, now);
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.exponentialRampToValueAtTime(0.13 * velocity, now + 0.09);
    voiceGain.gain.exponentialRampToValueAtTime(0.09 * velocity, now + 0.22);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseTime + 0.18);
    voiceGain.connect(filter).connect(dryGain);
    voiceGain.connect(convolver);

    [1, 2.02].forEach(ratio => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteObj.freq * ratio, now);
      osc.detune.setValueAtTime(ratio === 1 ? -3 : 3, now);
      osc.connect(voiceGain);
      osc.start(now);
      osc.stop(now + releaseTime + 0.25);
      sources.push(osc);
    });
  }

  highlightKey(noteName, 240);
  animateVisualizer(noteObj.freq);
}

function highlightKey(noteName, duration = 240, isWrong = false) {
  const keyEl = pianoEl.querySelector(`[data-note="${noteName}"]`);
  if (!keyEl) return;
  keyEl.classList.add(isWrong ? 'wrong' : 'active');
  setTimeout(() => {
    keyEl.classList.remove('active', 'wrong');
  }, duration);
}

function clearPracticeHighlight() {
  pianoEl.querySelectorAll('.practice-target').forEach(k => k.classList.remove('practice-target'));
}

function highlightPracticeTarget(noteName) {
  clearPracticeHighlight();
  const keyEl = pianoEl.querySelector(`[data-note="${noteName}"]`);
  if (keyEl) keyEl.classList.add('practice-target');
}

// Screen Navigation
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
  menuBtn.style.display = screenId === 'start-screen' ? 'none' : 'inline-block';
  if (screenId === 'start-screen') {
    mode = 'menu';
    modeBadgeEl.textContent = 'Menu';
  }
}

function clearAllTimers() {
  playbackTimers.forEach(id => clearTimeout(id));
  playbackTimers = [];
  isComputerPlaying = false;
}

// --- MODE 1: CLASSIC MEMORY MODE ---
function startClassicMode() {
  clearAllTimers();
  clearPracticeHighlight();
  mode = 'classic';
  modeBadgeEl.textContent = 'Classic Memory';
  document.getElementById('hud-bar').style.display = 'grid';
  progressLabelEl.textContent = 'Level';
  score = 0;
  streak = 0;
  level = 1;
  maxLevels = 10;
  sequence = [];
  updateHUD();
  showScreen('game-screen');
  nextClassicRound();
}

function nextClassicRound() {
  playerIndex = 0;
  const randomNote = NOTES[Math.floor(Math.random() * NOTES.length)].note;
  sequence.push(randomNote);
  updateHUD();
  renderDots(sequence.length, 0);
  playSequence(sequence);
}

// --- MODE 2: SONG CHALLENGE MODE (FULL TUNE) ---
function getAllSongs() {
  const custom = JSON.parse(localStorage.getItem('vpc_custom_songs') || '{}');
  return { ...DEFAULT_SONGS, ...custom };
}

function loadSongDropdown() {
  const songs = getAllSongs();
  songSelectEl.innerHTML = '';
  Object.keys(songs).forEach(title => {
    const opt = document.createElement('option');
    opt.value = title;
    opt.textContent = `${title} (${songs[title].length * 2} challenge notes)`;
    songSelectEl.appendChild(opt);
  });
}

function startSongMode() {
  clearAllTimers();
  clearPracticeHighlight();
  const selectedTitle = songSelectEl.value;
  const songs = getAllSongs();
  const songNotes = songs[selectedTitle] || DEFAULT_SONGS[Object.keys(DEFAULT_SONGS)[0]];
  fullSongNotes = [...songNotes, ...songNotes];

  mode = 'song';
  modeBadgeEl.textContent = selectedTitle;
  document.getElementById('hud-bar').style.display = 'grid';
  progressLabelEl.textContent = 'Notes';
  score = 0;
  streak = 0;
  playerIndex = 0;
  sequence = [...fullSongNotes];
  maxLevels = fullSongNotes.length;
  updateHUD();
  showScreen('game-screen');
  renderDots(sequence.length, 0);
  playSequence(sequence, 480);
}

// --- SONG PRACTICE MODE (GUIDED STEP-BY-STEP) ---
function startSongPracticeMode() {
  clearAllTimers();
  clearPracticeHighlight();
  const selectedTitle = songSelectEl.value;
  const songs = getAllSongs();
  fullSongNotes = songs[selectedTitle] || DEFAULT_SONGS[Object.keys(DEFAULT_SONGS)[0]];

  mode = 'practice';
  modeBadgeEl.textContent = `Practice: ${selectedTitle}`;
  document.getElementById('hud-bar').style.display = 'none';
  playerIndex = 0;
  sequence = [...fullSongNotes];
  renderDots(sequence.length, 0);
  showScreen('game-screen');
  promptNextPracticeNote();
}

function promptNextPracticeNote() {
  const nextNote = getSequenceNote(sequence[playerIndex]);
  const noteObj = NOTES.find(n => n.note === nextNote);
  const keyHint = noteObj ? `${noteObj.shift ? 'Shift+' : ''}${noteObj.key.toUpperCase()}` : '';
  highlightPracticeTarget(nextNote);
  setStatus(`Practice (${playerIndex + 1}/${sequence.length}): Press ${nextNote} [Key ${keyHint}]`, 'status-turn');
}

// --- MODE 3: FREE PLAY / JAM MODE ---
function startFreePlayMode() {
  clearAllTimers();
  clearPracticeHighlight();
  mode = 'free';
  modeBadgeEl.textContent = 'Free Play / Jam';
  document.getElementById('hud-bar').style.display = 'none';
  dotsEl.innerHTML = '';
  setStatus('Free Play Mode — Play any melody you like!', 'status-turn');
  showScreen('game-screen');
}

// Sequence Playback
function playSequence(seq, stepDelay = 600) {
  isComputerPlaying = true;
  setStatus('Listen closely to the full tune...', 'status-listen');

  let elapsed = stepDelay;
  seq.forEach((entry, index) => {
    const noteName = getSequenceNote(entry);
    const duration = getSequenceDuration(entry);
    const t = setTimeout(() => {
      playTone(noteName, duration);
      renderDots(seq.length, index + 1, true);
    }, elapsed);
    playbackTimers.push(t);
    elapsed += stepDelay;
  });

  const endTimer = setTimeout(() => {
    isComputerPlaying = false;
    renderDots(seq.length, 0, false);
    setStatus('Your turn! Repeat the complete tune.', 'status-turn');
  }, elapsed + 300);
  playbackTimers.push(endTimer);
}

// User Input Handling
function handleUserNoteInput(noteName) {
  if (isRecordingModalOpen) {
    playTone(noteName, 0.3);
    recordNoteToModal(noteName);
    return;
  }

  if (mode === 'menu' || isComputerPlaying) return;

  if (mode === 'free') {
    playTone(noteName, 0.45);
    setStatus(`Playing Note: ${noteName}`, 'status-turn');
    return;
  }

  // Guided Practice Mode Validation (No Game Over)
  if (mode === 'practice') {
    const expectedNote = getSequenceNote(sequence[playerIndex]);
    if (noteName === expectedNote) {
      playTone(noteName, 0.38);
      playerIndex++;
      renderDots(sequence.length, playerIndex, false);

      if (playerIndex === sequence.length) {
        clearPracticeHighlight();
        setStatus('Practice Complete! Ready for the real challenge?', 'status-turn');
        setTimeout(() => {
          endGame(true, `You finished practicing "${songSelectEl.value}"!`);
        }, 650);
      } else {
        promptNextPracticeNote();
      }
    } else {
      playTone(noteName, 0.25);
      highlightKey(noteName, 250, true);
      const noteObj = NOTES.find(n => n.note === expectedNote);
      const keyHint = `${noteObj.shift ? 'Shift+' : ''}${noteObj.key.toUpperCase()}`;
      setStatus(`Try again! Press the glowing ${expectedNote} key [Key ${keyHint}]`, 'status-listen');
    }
    return;
  }

  // Classic or Song Mode validation
  const expectedNote = getSequenceNote(sequence[playerIndex]);

  if (noteName === expectedNote) {
    playTone(noteName, 0.38);
    playerIndex++;
    streak++;
    score += 10 + Math.min(streak * 2, 20);
    updateHUD();
    renderDots(sequence.length, playerIndex, false);

    if (playerIndex === sequence.length) {
      isComputerPlaying = true;
      score += 50;
      updateHUD();

      if (mode === 'classic') {
        if (level >= maxLevels) {
          setTimeout(() => endGame(true, 'You mastered all 10 memory levels!'), 650);
          return;
        }
        level++;
        setStatus('Great job! Next level...', 'status-turn');
        const t = setTimeout(nextClassicRound, 950);
        playbackTimers.push(t);
      } else if (mode === 'song') {
        setStatus('Full tune matched! Bravo!', 'status-turn');
        setTimeout(() => endGame(true, `You played the complete "${modeBadgeEl.textContent}" tune!`), 700);
      }
    }
  } else {
    playTone(noteName, 0.55);
    highlightKey(noteName, 450, true);
    setStatus(`Wrong key! Expected ${expectedNote}, you pressed ${noteName}.`, 'status-error');
    isComputerPlaying = true;
    setTimeout(() => {
      endGame(false, `Expected ${expectedNote}, but ${noteName} was pressed at note #${playerIndex + 1}.`);
    }, 850);
  }
}

function endGame(isWin, subtitleText) {
  clearAllTimers();
  clearPracticeHighlight();
  const statsBox = document.getElementById('result-stats');

  if (mode === 'practice') {
    statsBox.style.display = 'none';
    document.getElementById('result-title').textContent = 'Practice Complete!';
    document.getElementById('result-title').style.color = 'var(--success)';
    document.getElementById('result-subtitle').textContent = subtitleText;
    const playBtn = document.getElementById('play-again-btn');
    playBtn.textContent = 'Challenge Now';
    playBtn.onclick = () => startSongMode();
    showScreen('result-screen');
    return;
  }

  statsBox.style.display = 'flex';
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('vpc_high_score', highScore);
  }

  document.getElementById('result-title').textContent = isWin ? 'Victory!' : 'Game Over';
  document.getElementById('result-title').style.color = isWin ? 'var(--success)' : 'var(--danger)';
  document.getElementById('result-subtitle').textContent = subtitleText;
  document.getElementById('final-score').textContent = score;
  document.getElementById('final-best').textContent = highScore;
  document.getElementById('final-level').textContent =
    mode === 'classic' ? `Level ${level}` : `${playerIndex}/${fullSongNotes.length} Notes`;

  const playBtn = document.getElementById('play-again-btn');
  playBtn.textContent = 'Play Again';
  playBtn.onclick = () => {
    if (mode === 'classic') startClassicMode();
    else startSongMode();
  };

  showScreen('result-screen');
}

function updateHUD() {
  scoreEl.textContent = score;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('vpc_high_score', highScore);
  }
  highScoreEl.textContent = highScore;
  streakEl.textContent = `${streak}x`;

  if (mode === 'classic') {
    progressEl.textContent = `${level} / ${maxLevels}`;
  } else if (mode === 'song') {
    progressEl.textContent = `${playerIndex} / ${fullSongNotes.length}`;
  }
}

function setStatus(text, className) {
  statusEl.textContent = text;
  statusEl.className = `status-text ${className}`;
}

function renderDots(total, activeCount, isPlayback = false) {
  dotsEl.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const dot = document.createElement('div');
    dot.className = 'dot';
    if (i < activeCount) {
      dot.classList.add(isPlayback ? 'active' : 'done');
    }
    dotsEl.appendChild(dot);
  }
}

// Keyboard Listeners
function handleKeyDown(e) {
  if (e.repeat) return;
  if (e.target.tagName === 'INPUT') return;

  if (e.code === 'Space') {
    sustainActive = true;
    return;
  }

  const keyChar = e.key.toLowerCase();
  const matched = NOTES.find(n => n.key === keyChar && Boolean(n.shift) === e.shiftKey);
  if (matched) {
    handleUserNoteInput(matched.note);
  }
}

function handleKeyUp(e) {
  if (e.code === 'Space') {
    sustainActive = false;
  }
}

// --- Custom Song Creator Logic ---
function openSongCreator() {
  isRecordingModalOpen = true;
  recordedNotes = [];
  document.getElementById('custom-song-name').value = '';
  renderRecordedNotes();
  document.getElementById('creator-modal').classList.add('open');
}

function closeSongCreator() {
  isRecordingModalOpen = false;
  document.getElementById('creator-modal').classList.remove('open');
}

function recordNoteToModal(noteName) {
  if (recordedNotes.length >= 40) return;
  recordedNotes.push(noteName);
  renderRecordedNotes();
}

function clearRecordedNotes() {
  recordedNotes = [];
  renderRecordedNotes();
}

function renderRecordedNotes() {
  const box = document.getElementById('recorded-notes-box');
  if (recordedNotes.length === 0) {
    box.innerHTML = '<span style="color: var(--text-muted); font-size: 0.82rem;">Press A–K (hold Shift for the lower octave) to record notes...</span>';
    return;
  }
  box.innerHTML = recordedNotes.map(n => `<span class="note-chip">${n}</span>`).join('');
}

function saveCustomSong() {
  const title = document.getElementById('custom-song-name').value.trim();
  if (!title) {
    alert('Please enter a song title.');
    return;
  }
  if (recordedNotes.length < 3) {
    alert('Please record at least 3 notes.');
    return;
  }
  const custom = JSON.parse(localStorage.getItem('vpc_custom_songs') || '{}');
  custom[title] = recordedNotes;
  localStorage.setItem('vpc_custom_songs', JSON.stringify(custom));
  loadSongDropdown();
  songSelectEl.value = title;
  closeSongCreator();
}

init();