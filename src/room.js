(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const catalog = JSON.parse($('data').textContent);
  if (!catalog) return;
  const projects = catalog.projects;
  const menu = $('menu'),
    session = $('session'),
    go = $('go');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#ff6048', '#4bead6', '#ff92bf', '#eeb04b', '#8fa3ff', '#bdd858'];
  let current = 0,
    stage,
    closing = false;
  const active = () => !session.open && !menu.open && !document.hidden;
  projects.forEach((p, i) => {
    p.swatch = p.color || colors[i % colors.length];
    // Only the bundled single-file demo supplies these trusted inline pages.
    if (p.local && p.example)
      p.url = URL.createObjectURL(new Blob([p.example], { type: 'text/html;charset=utf-8' }));
  });
  const motion = () => stage?.update(active(), reduced.matches);
  function select(i) {
    current = (i + projects.length) % projects.length;
    const p = projects[current];
    go.querySelector('span').textContent =
      (p.kind === 'app' ? 'Open ' : 'Play ') + p.title + (p.local ? '' : ' ↗');
    go.title = p.title;
  }
  function shift(d) {
    select(current + d);
    stage?.seek(current);
  }
  $('prev').onclick = () => shift(-1);
  $('next').onclick = () => shift(1);
  if (projects.length < 2) $('prev').hidden = $('next').hidden = true;

  function launch(i) {
    const p = projects[i];
    if (menu.open) menu.close();
    if (session.open || closing) return;
    select(i);
    if (!p.local) {
      window.open(p.url, '_blank', 'noopener,noreferrer');
      return;
    }
    session.querySelector('strong').textContent = p.title;
    $('open').href = p.url;
    const frame = document.createElement('iframe');
    frame.title = p.title;
    frame.setAttribute('allow', 'fullscreen; gamepad; autoplay');
    // Local exports are trusted user projects. Remote URLs never get a frame.
    // srcdoc keeps Escape connected to the parent when the demo opens from disk.
    if (p.example) frame.srcdoc = p.example;
    else frame.src = p.url;
    frame.onload = () => {
      if (!session.open || !frame.isConnected) return;
      frame.focus({ preventScroll: true });
      try {
        frame.contentWindow.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Escape') exit();
          },
          true,
        );
        frame.contentWindow.focus();
      } catch {
        /* Cross-origin navigation still has a persistent exit control. */
      }
    };
    try {
      history.pushState({ cabinet: i }, '');
    } catch {
      /* file: origin */
    }
    session.showModal();
    motion();
    session.append(frame);
    frame.focus({ preventScroll: true });
  }
  function dismiss() {
    if (!session.open) return;
    session.querySelector('iframe')?.remove();
    session.close();
    $('open').removeAttribute('href');
    motion();
  }
  function exit() {
    if (!session.open) return;
    dismiss();
    if (Number.isInteger(history.state?.cabinet)) {
      closing = true;
      history.back();
    }
  }
  window.addEventListener('popstate', () => {
    closing = false;
    dismiss();
    // Forward should not auto-start a stopped project.
    if (Number.isInteger(history.state?.cabinet)) history.replaceState(null, '');
  });
  if (Number.isInteger(history.state?.cabinet)) history.replaceState(null, '');
  $('exit').onclick = exit;
  session.oncancel = (e) => {
    e.preventDefault();
    exit();
  };
  go.onclick = () => launch(current);
  function directory(target) {
    projects.forEach((p, i) => {
      const link = document.createElement(p.local ? 'button' : 'a');
      const lamp = document.createElement('b'),
        kind = document.createElement('i');
      lamp.style.setProperty('--ink', p.swatch);
      kind.textContent = p.kind + (p.local ? '' : ' ↗');
      link.append(lamp, document.createTextNode(p.title), kind);
      if (p.local) link.onclick = () => launch(i);
      else Object.assign(link, { href: p.url, target: '_blank', rel: 'noopener noreferrer' });
      target.append(link);
    });
  }
  directory($('items'));
  function show(help) {
    $('help').hidden = !help;
    $('items').hidden = help;
    $('count').textContent = help
      ? 'Controls'
      : projects.length + (projects.length === 1 ? ' cabinet' : ' cabinets');
    menu.querySelector('h1').textContent = catalog.title;
    menu.showModal();
    motion();
  }
  menu.onclose = motion;
  menu.onclick = (e) => {
    if (
      e.target === menu &&
      (e.clientX < menu.offsetLeft ||
        e.clientX > menu.offsetLeft + menu.offsetWidth ||
        e.clientY < menu.offsetTop ||
        e.clientY > menu.offsetTop + menu.offsetHeight)
    )
      menu.close();
  };
  $('list').onclick = () => show(false);
  $('info').onclick = () => show(true);
  function flat() {
    if (!$('flat').hidden) return;
    stage?.update(false, true);
    stage = null;
    for (const id of ['stage', 'shade', 'nav', 'dock']) $(id).hidden = true;
    const h = document.createElement('h1');
    h.textContent = catalog.title;
    $('flat').append(h);
    directory($('flat'));
    $('flat').hidden = false;
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || !active() || !stage) return;
    if (e.key === 'Enter' && !e.repeat && !e.target.closest('button,a')) {
      e.preventDefault();
      launch(current);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      shift(e.key === 'ArrowLeft' ? -1 : 1);
      go.focus({ preventScroll: true });
    } else if (e.key === '?' && !e.repeat) show(true);
    else if (e.key.toLowerCase() === 'g' && !e.repeat) show(false);
  });
  document.addEventListener('visibilitychange', motion);
  window.addEventListener('pagehide', () => {
    dismiss();
    stage?.update(false, true);
  });
  window.addEventListener('pageshow', motion);
  reduced.addEventListener?.('change', motion);
  select(0);
  try {
    if (!window.RoomEngine || !window.makeStage || !window.WebGL2RenderingContext) return flat();
    stage = makeStage($('stage'), catalog, { select, launch, shift, flat });
    motion();
  } catch (err) {
    console.warn('Directory view', err);
    flat();
  }
})();
