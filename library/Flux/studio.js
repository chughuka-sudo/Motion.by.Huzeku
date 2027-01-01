/* Local controls for the example. Only flux.js is needed to embed a scene. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const icons = {
    undo: '<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12" transform="translate(0 -1)"/>',
    redo: '<path d="m15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12" transform="translate(0 -1)"/>',
    shuffle: '<path d="M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 5-4m4-5q2-3 4-3h3m-3-3 3 3-3 3"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
    collapse: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
    focus: '<path d="M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3"/><circle cx="12" cy="12" r="4"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7h-1c-3 0-4-1-6-4l-3-5c-1-2.5 1.5-3 3-1l2 2"/>',
    play: '<path d="M6 4v16l13-8z" fill="currentColor"/>',
    pause: '<path d="M8.5 5v14m7-14v14" stroke-width="4"/>',
    restart: '<path d="M5 5v14m13-13L8 12l10 6z" fill="currentColor"/>',
    cycle: '<path d="m15 2 4 4-4 4m4-4H7a4 4 0 0 0-4 4v2m6 10-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-2"/>',
    reset: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
    edit: '<path d="m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1zm10-10 5 5"/>',
    particles: '<path d="M5 5h.1M12 5h.1M19 5h.1M5 12h.1M12 12h.1M19 12h.1M5 19h.1M12 19h.1M19 19h.1" stroke-width="3"/>',
    spread: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    speed: '<path d="M3 18a10 10 0 1 1 18 0ZM12 14l5-6"/><circle cx="12" cy="14" r="1"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    code: '<path d="m7 6-5 6 5 6m10-12 5 6-5 6m-3-15-4 18"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m5 20 9-9 7 7"/>',
    film: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/>'
  };
  function icon(name) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
  }
  document.querySelectorAll('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));

  const names = ['Узел', 'Сфера', 'Волна', 'Галактика', 'Спираль', 'Текст'];
  const palettes = {
    'Закат': Flux.defaults.colors,
    'Океан': ['#9fffee','#32dbff','#2682ff','#3150ff','#9f6bff'],
    'Аврора': ['#fbff92','#73fc93','#1decb2','#14cad6','#586dff'],
    'Пламя': ['#fff8a8','#ffce46','#ff7928','#fa4023','#ec0b43'],
    'Ирис': ['#ffa7de','#eb74ff','#a778ff','#804cff','#536aea'],
    'Серебро': ['#ffffff','#edeef8','#aeb6c4','#9a9daf','#eeecff']
  };
  const tracks = {
    count: n => n.toLocaleString('ru-RU'),
    spread: n => n + '%',
    speed: n => Number(n.toFixed(2)) + '×'
  };
  const scene = new Flux($('scene')).mount();
  const buttons = new Map(), swatches = new Map();
  let cycling = false, previousTime = 0, noticeTimer;
  const history = [scene.options];
  let cursor = 0;

  function notify(message) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    noticeTimer = setTimeout(() => $('notice').textContent = '', 2000);
  }

  function record() {
    if (JSON.stringify(history[cursor]) === JSON.stringify(scene.options)) return;
    history.splice(++cursor);
    history.push(scene.options);
    if (history.length > 50) { history.shift(); cursor--; }
    $('undo').disabled = cursor === 0;
    $('redo').disabled = true;
  }

  function change(patch) {
    scene.set(patch);
    record();
    sync();
  }

  function restore(step) {
    if (!history[cursor + step]) return;
    cursor += step;
    scene.set(history[cursor]);
    sync();
  }

  function fill(input) {
    input.style.setProperty('--fill', (input.value - input.min) / (input.max - input.min) * 100 + '%');
  }

  function sync() {
    const o = scene.options;
    const index = Flux.shapes.indexOf(o.shape);
    $('number').textContent = 'СЦЕНА 0' + (index + 1);
    $('title').textContent = names[index];
    $('undo').disabled = cursor === 0;
    $('redo').disabled = cursor === history.length - 1;
    $('text-field').hidden = o.shape !== 'text';
    if ($('text').value !== o.text) $('text').value = o.text;
    $('length').textContent = o.text.length + '/16';
    buttons.forEach((button, shape) => button.setAttribute('aria-pressed', o.shape === shape));
    $('palette-name').textContent = 'Своя';
    swatches.forEach((button, name) => {
      const match = palettes[name].join() === o.colors.join();
      button.setAttribute('aria-pressed', match);
      if (match) $('palette-name').textContent = name;
    });
    [...$('custom').children].forEach((input,i) => input.value = o.colors[i]);
    for (const [id, format] of Object.entries(tracks)) {
      $(id).value = o[id];
      $(id).labels[0].querySelector('output').value = format(o[id]);
      fill($(id));
    }
    $('zoom').textContent = Math.round(o.zoom*100) + '%';
    $('smaller').disabled = o.zoom <= .5;
    $('bigger').disabled = o.zoom >= 2;
    clock(scene.time);
  }

  Flux.shapes.forEach((shape,i) => {
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    canvas.width = 180; canvas.height = 130;
    new Flux(canvas, {
      shape, count: shape === 'text' ? 20500 : 9500, text: 'Aa', spread: 5, colors: ['#ffffff','#b0b0ba'],
      zoom: 1.07, background: null
    }).render(0);
    button.append(canvas, names[i]);
    button.onclick = () => {
      change({ shape, yaw: 0, pitch: 0 });
      if (shape === 'text') {
        $('text').focus();
        $('text').select();
      }
    };
    $('shapes').append(button);
    buttons.set(shape, button);
  });

  for (const [name, colors] of Object.entries(palettes)) {
    const button = document.createElement('button');
    button.style.setProperty('--stops', colors.join(','));
    button.title = name;
    button.setAttribute('aria-label', name);
    button.onclick = () => change({ colors });
    swatches.set(name, button);
    $('palettes').append(button);
  }

  $('edit').onclick = () => {
    $('custom').hidden = !$('custom').hidden;
    $('edit').setAttribute('aria-expanded', !$('custom').hidden);
  };
  scene.options.colors.forEach((_,i) => {
    const input = document.createElement('input');
    input.type = 'color';
    input.setAttribute('aria-label', 'Цвет ' + (i+1));
    input.oninput = () => {
      const colors = scene.options.colors.slice();
      colors[i] = input.value;
      scene.set({ colors });
      sync();
    };
    input.onchange = record;
    $('custom').append(input);
  });
  for (const id of Object.keys(tracks)) {
    $(id).oninput = () => {
      scene.set({ [id]: $(id).valueAsNumber });
      sync();
    };
    $(id).onchange = record;
  }
  $('text').oninput = () => {
    scene.set({ text: $('text').value });
    $('length').textContent = scene.options.text.length + '/16';
  };
  $('text').onchange = record;
  $('text').onkeydown = event => { if (event.key === 'Enter') event.target.blur(); };
  $('undo').onclick = () => restore(-1);
  $('redo').onclick = () => restore(1);
  $('reset').onclick = () => {
    change(Flux.defaults);
    toggleCycle(false);
    scene.seek(0);
    $('custom').hidden = true;
    $('edit').setAttribute('aria-expanded', false);
  };
  $('shuffle').onclick = () => {
    const pick = arr => arr[Math.floor(Math.random()*arr.length)];
    change({
      shape: pick(Flux.shapes.filter(s => s !== scene.options.shape)),
      colors: pick(Object.values(palettes).filter(p => p !== scene.options.colors)),
      spread: Math.floor(5 + Math.random()*55),
      count: Math.floor(30 + Math.random()*61) * 1000,
      yaw: 0, pitch: 0
    });
  };

  function zoom(step) {
    change({ zoom: Math.min(2, Math.max(.5, Math.round(scene.options.zoom*10 + step)/10)) });
  }
  $('smaller').onclick = () => zoom(-1);
  $('bigger').onclick = () => zoom(1);
  $('zoom').onclick = () => change({ zoom: 1 });
  $('home').onclick = () => change({ zoom: 1, yaw: 0, pitch: 0 });
  scene.onRotate = record;
  $('scene').onkeydown = event => {
    const direction = { ArrowRight: [1,0], ArrowLeft: [-1,0], ArrowUp: [0,1], ArrowDown: [0,-1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    change({ yaw: scene.options.yaw + direction[0]*.1, pitch: scene.options.pitch + direction[1]*.1 });
  };

  function clock(t) {
    const seconds = Flux.duration / scene.options.speed;
    const stamp = n => '00:' + String(Math.floor(n)).padStart(2,'0');
    if ($('elapsed').textContent !== stamp(t*seconds)) $('elapsed').textContent = stamp(t*seconds);
    if ($('duration').textContent !== stamp(seconds)) $('duration').textContent = stamp(seconds);
    $('timeline').value = t;
    fill($('timeline'));
  }

  function play(active) {
    if (active) scene.play();
    else scene.pause();
    const label = active ? 'Пауза' : 'Воспроизвести';
    $('play').title = label + ' (Пробел)';
    $('play').setAttribute('aria-label', label);
    $('play').innerHTML = icon(active ? 'pause' : 'play');
  }
  function toggleCycle(active) {
    cycling = active;
    $('cycle').setAttribute('aria-pressed', active);
  }
  $('cycle').onclick = () => {
    toggleCycle(!cycling);
    notify(cycling ? 'Форма меняется в конце каждого цикла' : 'Автосмена выключена');
  };
  scene.onFrame = t => {
    if (cycling && scene.playing && previousTime > .95 && t < .05) {
      const next = (Flux.shapes.indexOf(scene.options.shape)+1) % Flux.shapes.length;
      change({ shape: Flux.shapes[next], yaw: 0, pitch: 0 });
    }
    previousTime = t;
    clock(t);
  };
  $('restart').onclick = () => { previousTime = 0; scene.seek(0); };
  $('play').onclick = () => play(!scene.playing);
  let resume = false;
  $('timeline').onpointerdown = () => { resume = scene.playing; play(false); };
  $('timeline').oninput = () => { previousTime = 0; scene.seek($('timeline').valueAsNumber); };
  $('timeline').onlostpointercapture = () => { if (resume) play(true); resume = false; };

  $('expand').onclick = () => {
    const focus = document.body.classList.toggle('focus');
    $('expand').innerHTML = icon(focus ? 'collapse' : 'expand');
    $('expand').title = focus ? 'Вернуть панели (Esc)' : 'На весь экран (F)';
    $('expand').setAttribute('aria-label', $('expand').title);
  };
  document.addEventListener('keydown', e => {
    if ($('save').open || e.target.matches('input[type=text],input[type=color]')) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ') { e.preventDefault(); restore(e.shiftKey ? 1 : -1); }
      return;
    }
    if (e.code === 'Space' && !e.target.closest('button')) {
      e.preventDefault();
      if (!e.repeat) play(!scene.playing);
    }
    if (e.code === 'KeyF' || (e.key === 'Escape' && document.body.classList.contains('focus'))) $('expand').click();
  });
  sync();
  play(scene.playing);

  // Export a clean frame from the same geometry, independent of the UI size.
  const formats = document.querySelectorAll('[data-format]');
  const dialog = $('save');
  const mimeType = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream &&
    ['video/mp4;codecs=avc1.42001f', 'video/webm;codecs=vp9', 'video/webm', 'video/mp4']
      .find(type => MediaRecorder.isTypeSupported(type));
  let fixedRate = false;
  const canRecord = () => fixedRate || !!mimeType;
  const videoExtension = () => (fixedRate || mimeType?.includes('mp4')) ? 'mp4' : 'webm';
  let format = 'html', wasPlaying, recording;

  function exportSettings() {
    const transparent = $('alpha').checked && format !== 'video';
    return { ...scene.options, background: transparent ? null : Flux.defaults.background };
  }

  function dimensions() {
    const size = format === 'video' ? 720 : 1080;
    const ratio = Number($('ratio').value);
    return [Math.round(size * Math.max(1,ratio)), Math.round(size / Math.min(1,ratio))];
  }

  function preview() {
    const isVideo = format === 'video';
    const [w,h] = dimensions();
    $('error').hidden = true;
    $('ratio-field').hidden = format === 'html';
    $('alpha-field').hidden = isVideo;
    $('download').disabled = isVideo && !canRecord();
    formats.forEach(el => el.setAttribute('aria-pressed', el.dataset.format === format));
    const descriptions = {
      html: 'Анимация с вращением в одном HTML-файле. Подстраивается под размер окна и работает без интернета.',
      png: `Текущий кадр без панелей управления, ${w} × ${h} px.`,
      video: canRecord() ? `Один цикл в ${videoExtension().toUpperCase()}, ${w} × ${h} px. ${fixedRate ? '30 кадров в секунду.' : 'Оставьте вкладку открытой на время записи.'}`
        : 'Браузер не поддерживает запись видео. Можно сохранить анимацию в HTML.'
    };
    $('description').textContent = descriptions[format];
    const label = isVideo ? videoExtension() : format;
    $('download').querySelector('span').textContent = 'Скачать ' + label.toUpperCase();
    const canvas = $('still');
    canvas.width = format === 'html' ? 680 : w/2;
    canvas.height = format === 'html' ? 372 : h/2;
    new Flux(canvas, exportSettings()).render(scene.time);
  }

  Promise.all([[720,720], [1280,720], [720,1280]].map(([w,h]) => FluxMP4.supported(w,h)))
    .then(results => {
      fixedRate = results.every(Boolean);
      if (dialog.open && !recording) preview();
    });
  $('export').onclick = () => {
    wasPlaying = scene.playing;
    play(false);
    preview();
    dialog.showModal();
  };
  $('close').onclick = () => dialog.close();
  dialog.onclose = () => {
    recording?.abort();
    if (wasPlaying) play(true);
  };
  formats.forEach(el => el.onclick = () => { format = el.dataset.format; preview(); });
  $('alpha').onchange = $('ratio').onchange = preview;

  function download(blob, suffix) {
    if (!blob?.size) throw new Error('Empty export');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `flux-${scene.options.shape}.${suffix}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  function video(renderer, signal) {
    return new Promise((resolve, reject) => {
      const stream = renderer.canvas.captureStream(30);
      const pieces = [];
      let done = false;
      const finish = error => {
        if (done) return;
        done = true;
        cancelAnimationFrame(frame);
        stream.getTracks().forEach(track => track.stop());
        if (error) reject(error);
        else resolve(new Blob(pieces, { type: mimeType }));
      };
      let frame, recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 10000000 });
        recorder.ondataavailable = e => pieces.push(e.data);
        recorder.onerror = event => finish(event.error || new Error('Video error'));
        recorder.onstop = () => finish();
        signal.onabort = () => {
          if (recorder.state === 'recording') recorder.stop();
          finish(new DOMException('Cancelled', 'AbortError'));
        };
        const duration = 1000 * Flux.duration / renderer.options.speed;
        let start;
        function tick(now) {
          if (start === undefined) start = now;
          const time = (now-start)/duration;
          $('progress').value = time;
          if (time >= 1) {
            recorder.stop();
          } else {
            renderer.render((scene.time+time)%1);
            frame = requestAnimationFrame(tick);
          }
        }
        recorder.start();
        frame = requestAnimationFrame(tick);
      } catch (error) {
        finish(error);
      }
    });
  }

  function busy(value) {
    for (const control of [...formats, $('ratio'), $('alpha'), $('download')]) control.disabled = value;
    $('progress').hidden = !(value && format === 'video');
    $('progress').value = 0;
  }
  $('download').onclick = async () => {
    $('error').hidden = true;
    busy(true);
    recording = new AbortController();
    const { signal } = recording;
    try {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = dimensions();
      const renderer = new Flux(canvas, exportSettings());
      renderer.time = scene.time;
      if (format === 'html') {
        download(new Blob([renderer.toHTML()], { type: 'text/html;charset=utf-8' }), 'html');
      } else if (format === 'png') {
        renderer.render();
        const png = await new Promise(resolve => canvas.toBlob(resolve));
        if (!signal.aborted) download(png, 'png');
      } else {
        let movie;
        if (fixedRate) {
          try {
            movie = await FluxMP4.encode(renderer, Flux.duration/renderer.options.speed,
              signal, value => $('progress').value = value);
          } catch (error) {
            if (signal.aborted || !mimeType) throw error;
            fixedRate = false;
            $('description').textContent = 'Браузер перешёл на запись в реальном времени. Оставьте вкладку открытой.';
          }
        }
        if (!movie) movie = await video(renderer, signal);
        if (!signal.aborted) download(movie, videoExtension());
      }
      if (!signal.aborted) dialog.close();
    } catch (error) {
      if (!signal.aborted) {
        $('error').textContent = 'Браузер не смог сохранить файл. Попробуйте другой формат.';
        $('error').hidden = false;
      }
    } finally {
      recording = null;
      busy(false);
    }
  };
})();
