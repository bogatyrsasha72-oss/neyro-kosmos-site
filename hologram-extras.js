(() => {
  const search = document.getElementById('poiSearch');
  const list = document.getElementById('poiSuggestions');
  const soundButton = document.getElementById('globeSound');
  const points = [
    { category:'books', label:'Книги и аудиогиды', region:'Европа · узел знаний', terms:'книги книга аудио аудиокниги' },
    { category:'articles', label:'Статьи и разборы', region:'Атлантический узел', terms:'статьи гайды разборы' },
    { category:'tools', label:'Карта нейросетей', region:'Восточная сеть', terms:'карта ии нейросети инструменты' },
    { category:'prompts', label:'Промпты и сценарии', region:'Южный узел', terms:'промпты запросы сценарии' }
  ];
  let audioContext = null;
  let ambient = null;
  let soundOn = false;
  const categoryNotes = { books:392, articles:440, tools:523, prompts:659 };

  function playTone(frequency, duration=.18, volume=.025) {
    if (!soundOn || !audioContext || audioContext.state !== 'running') return;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, audioContext.currentTime + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration + .03);
    oscillator.addEventListener('ended', () => { oscillator.disconnect(); gain.disconnect(); }, { once:true });
  }

  function renderSuggestions(query) {
    if (!list) return;
    list.replaceChildren();
    const normalized = query.trim().toLocaleLowerCase('ru');
    const matches = normalized ? points.filter(point =>
      (point.label + ' ' + point.region + ' ' + point.terms).toLocaleLowerCase('ru').includes(normalized)
    ) : [];
    matches.forEach(point => {
      const option = document.createElement('button');
      option.type = 'button';
      option.setAttribute('role', 'option');
      const title = document.createElement('strong');
      title.textContent = point.label;
      const subtitle = document.createElement('span');
      subtitle.textContent = point.region;
      option.append(title, subtitle);
      option.addEventListener('click', () => {
        search.value = point.label;
        list.hidden = true;
        window.dispatchEvent(new CustomEvent('holo:search-poi', { detail:{ category:point.category } }));
      });
      list.append(option);
    });
    list.hidden = !matches.length;
  }

  if (search && list) {
    search.addEventListener('input', () => renderSuggestions(search.value));
    search.addEventListener('keydown', event => {
      if (event.key === 'Escape') { list.hidden = true; return; }
      if (event.key === 'Enter' && !list.hidden) {
        event.preventDefault();
        list.querySelector('button')?.click();
      }
      if (event.key === 'ArrowDown' && !list.hidden) {
        event.preventDefault();
        list.querySelector('button')?.focus();
      }
    });
    document.addEventListener('click', event => {
      if (!event.target.closest('.poi-search')) list.hidden = true;
    });
  }

  function startAmbient() {
    if (!audioContext || ambient) return;
    const master = audioContext.createGain();
    master.gain.setValueAtTime(.0001, audioContext.currentTime);
    master.gain.exponentialRampToValueAtTime(.009, audioContext.currentTime + 1.2);
    master.connect(audioContext.destination);
    const low = audioContext.createOscillator();
    const high = audioContext.createOscillator();
    low.type = high.type = 'sine';
    low.frequency.value = 110;
    high.frequency.value = 164.81;
    high.detune.value = 4;
    low.connect(master);
    high.connect(master);
    low.start();
    high.start();
    ambient = { low, high, master };
  }

  function stopAmbient() {
    if (!audioContext || !ambient) return;
    const old = ambient;
    ambient = null;
    old.master.gain.cancelScheduledValues(audioContext.currentTime);
    old.master.gain.setTargetAtTime(.0001, audioContext.currentTime, .1);
    window.setTimeout(() => {
      try { old.low.stop(); old.high.stop(); } catch (_) {}
      old.low.disconnect(); old.high.disconnect(); old.master.disconnect();
    }, 650);
  }

  if (soundButton) {
    soundButton.addEventListener('click', async () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        soundButton.disabled = true;
        soundButton.textContent = 'Звук недоступен';
        return;
      }
      try {
        if (!audioContext) audioContext = new AudioContextClass({ latencyHint:'interactive' });
        if (!soundOn && audioContext.state !== 'running') await audioContext.resume();
        soundOn = !soundOn;
        soundButton.setAttribute('aria-pressed', String(soundOn));
        soundButton.textContent = soundOn ? 'Звук: вкл.' : 'Звук: выкл.';
        if (soundOn) startAmbient();
        else stopAmbient();
      } catch (error) {
        soundOn = false;
        soundButton.setAttribute('aria-pressed', 'false');
        soundButton.textContent = 'Звук: ошибка';
        console.warn('Audio is unavailable:', error);
      }
    });
  }

  document.addEventListener('visibilitychange', async () => {
    if (!audioContext) return;
    try {
      if (document.hidden && audioContext.state === 'running') await audioContext.suspend();
      else if (!document.hidden && soundOn && audioContext.state === 'suspended') await audioContext.resume();
    } catch (_) { /* The browser may deny background audio transitions. */ }
  });
  window.addEventListener('pagehide', () => {
    if (audioContext?.state === 'running') audioContext.suspend().catch(() => {});
  });
  window.addEventListener('holo:point-selected', event => {
    playTone(categoryNotes[event.detail.category] || 440);
  });
})();
