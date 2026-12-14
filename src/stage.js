window.makeStage = function (canvas, catalog, api) {
  'use strict';
  const T = RoomEngine,
    { projects: items } = catalog,
    clamp = T.MathUtils.clamp;
  const compact = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 650;
  const renderer = new T.WebGLRenderer({ canvas, alpha: false, powerPreference: 'high-performance' });
  const scene = new T.Scene(),
    eye = new T.PerspectiveCamera(54, 1, 0.047, 35);
  const lens = roomLens(T, renderer, scene, eye, compact);
  const art = roomArt(T),
    plan = nightPlan(T);
  const { locations, angles } = plan;
  const depth = 2.68,
    bays = Math.ceil(items.length / 4),
    extra = (bays - 1) * depth;
  const textures = {},
    loader = new T.TextureLoader(),
    files = JSON.parse(document.getElementById('stock').textContent);
  let dirty = true,
    reflected = true,
    ready = false,
    probe = true;
  scene.background = new T.Color(0x0d0e16);
  scene.fog = new T.FogExp2(0x140e1c, 0.043);
  const images = Object.entries(files).map(
    ([key, uri]) =>
      new Promise((resolve) => {
        const map = (textures[key] = loader.load(uri, resolve, undefined, () => {
          console.warn('Missing texture', key);
          resolve();
        }));
        if (!/N$|^(metal|oil|wear|light)$/.test(key)) map.colorSpace = T.SRGBColorSpace;
        if (key === 'light') {
          map.generateMipmaps = false;
          map.minFilter = T.LinearFilter;
        } else {
          map.wrapS = map.wrapT = T.RepeatWrapping;
          map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        }
      }),
  );
  const { stock, cabinet } = finishes(T, textures, lens, art, catalog.title);
  // No scene rendering with incomplete lightmaps. Images are data URLs inside the file.
  Promise.all(images).then(() => {
    ready = true;
    dirty = true;
  });
  // Build each unique section only once; repeated bays share the same GPU buffers.
  const templates = new Map(),
    units = new Map(),
    groups = new Map();
  function drawing(name) {
    if (templates.has(name)) return templates.get(name);
    const parts = new Map(),
      result = new Map();
    for (const part of plan.spaces[name]) {
      const g = plan.expand(part),
        n = g.attributes.position.count;
      const a = new Float32Array(n * 3),
        rgb = new T.Color(part.c);
      for (let i = 0; i < n; i++) rgb.toArray(a, i * 3);
      g.setAttribute('color', new T.BufferAttribute(a, 3));
      if (!parts.has(part.key)) parts.set(part.key, []);
      parts.get(part.key).push(g);
    }
    for (const [key, arr] of parts) result.set(key, arr.length === 1 ? arr[0] : T.mergeGeometries(arr));
    templates.set(name, result);
    return result;
  }
  function construct(parent, name, unit) {
    const group = new T.Group();
    for (const [key, buffer] of drawing(name)) {
      let mat;
      if (unit && key.startsWith('tube')) mat = unit.screenMat;
      else if (unit && key.startsWith('lamp:title')) mat = unit.marquee;
      else if (unit && key.startsWith('label:side')) mat = unit.side;
      else mat = stock(key);
      const mesh = new T.Mesh(buffer, mat);
      if (key === 'floor') lens.floors.push(mesh);
      if (unit && mat === unit.screenMat) unit.screen = mesh;
      group.add(mesh);
    }
    parent.add(group);
    return group;
  }
  const spots = items.map((p, i) => {
    const floor = Math.floor(i / 4),
      room = items.length - floor * 4;
    const k = room === 3 ? [0, 2, 1][i % 4] : i % 4;
    const [x, z] = locations[k];
    const byName = { racing: 0, orbit: 1, keyboard: 2, joystick: 3 };
    const drive =
      /\b(redline|racer|drive|drift|kart|rally|turbo|racing|race|gp|overtake|road|motor|speedway)\b/i;
    const model =
      byName[p.cabinet] ?? (p.kind === 'app' ? 2 : drive.test(p.title) ? 0 : k === 1 || k === 2 ? 1 : 3);
    return { p, i, k, model, x, z: z - depth * floor, angle: angles[k], floor };
  });
  construct(scene, 'front');
  if (items.length > 1) construct(scene, 'shirt');
  if (spots[0].model === 0) construct(scene, 'coffee');
  construct(scene, 'back').position.z = -extra;
  let playing = null;
  // Rotate from the model's workshop station to its real aisle position.
  function placeAt(group, source, target) {
    if (source === target) return group;
    group.rotation.y = angles[target] - angles[source];
    const offset = new T.Vector3(locations[source][0], 0, locations[source][1]).applyEuler(group.rotation);
    group.position.set(locations[target][0], 0, locations[target][1]).sub(offset);
    return group;
  }
  function install(g, spot) {
    const { i, p, k, model } = spot;
    const poster = art.image(p, model === 0 ? 0 : model === 2 ? 1 : model === 1 ? 2 : 3);
    const { tube, marquee, side } = cabinet(p, i, poster);
    const unit = { spot, p, screenMat: tube, poster, marquee, side };
    unit.group = placeAt(construct(g, 'slot' + model, unit), model, k);
    construct(g, 'seat' + k);
    units.set(i, unit);
    if (p.poster)
      loader.load(
        p.poster,
        (map) => {
          if (units.get(i) !== unit) {
            map.dispose();
            return;
          }
          const mounted = art.mount(map.image);
          if (tube.emissiveMap === unit.poster) tube.emissiveMap = mounted;
          unit.poster.dispose();
          unit.poster = mounted;
          for (const label of [marquee, side]) label.map.dispose();
          marquee.map = art.marquee(p, i, map.image);
          side.map = art.jacket(p, i, map.image);
          map.dispose();
          dirty = reflected = true;
        },
        undefined,
        () => console.warn('Using the printed fallback for', p.title),
      );
  }
  function drop(b) {
    const group = groups.get(b);
    for (const [i, u] of units) {
      if (u.spot.floor !== b) continue;
      if (playing === u) stop();
      for (const obj of [u.marquee.map, u.side.map, u.poster, u.screenMat, u.marquee, u.side])
        obj.dispose();
      units.delete(i);
    }
    group.traverse((mesh) => {
      const index = lens.floors.indexOf(mesh);
      if (index >= 0) lens.floors.splice(index, 1);
    });
    groups.delete(b);
    scene.remove(group);
  }
  let lastBay = -1;
  function populate(z) {
    const here = clamp(Math.round((-z - 0.5) / depth), 0, bays - 1);
    if (lastBay === here) return;
    lastBay = here;
    for (const b of groups.keys()) if (bays > 4 && Math.abs(b - here) > 2) drop(b);
    const range = bays <= 4 ? bays : 2;
    for (let b = Math.max(0, here - range); b <= Math.min(here + range, bays - 1); b++) {
      if (groups.has(b)) continue;
      const g = new T.Group();
      g.position.z = -b * depth;
      groups.set(b, g);
      scene.add(g);
      construct(g, 'bay');
      const occupied = new Set();
      for (const spot of spots.slice(b * 4, b * 4 + 4)) {
        install(g, spot);
        occupied.add(spot.k);
      }
      for (let k = 0; k < 4; k++)
        if (!occupied.has(k)) {
          const machine = construct(g, k === 1 ? 'spareToys' : k === 2 ? 'sparePrizes' : 'soda');
          placeAt(machine, 3, k);
        }
    }
    dirty = reflected = true;
  }
  scene.add(new T.HemisphereLight(0xd2def6, 0xd2a180, 0.355));
  function bulb(x, y, z, c, p, d = 4.7) {
    const l = new T.PointLight(c, p, d, 2);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  }
  const rails = [];
  for (const s of [-1, 1])
    for (let j = -1; j <= 1; j++) {
      const lamp = bulb(s * 1.358, 2.74, 0, s < 0 ? 0xa2e6ff : 0xffbc7c, 3.26);
      rails.push({ lamp, j });
    }
  bulb(0, 2.18, -5.8 - extra, 0xff3727, 2.79);
  bulb(0, 1.75, 3.78, 0x769eff, 2.41);
  for (let s of [-1, 1]) bulb(1.31 * s, 1.32, -0.025, 0xa1bbff, 0.22, 1.36);
  function lights() {
    for (const { lamp, j } of rails) {
      const i = lastBay + j;
      lamp.position.z = i < 0 ? 1.79 : i >= bays ? -2.776 - extra : -0.705 - i * depth;
    }
  }
  // Capture the actual furnished room once for filtered glass, brass and plastic reflections.
  function capture() {
    const cube = new T.WebGLCubeRenderTarget(compact ? 128 : 256, {
      type: lens.type,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
    const probeCamera = new T.CubeCamera(0.052, 24, cube);
    probeCamera.position.set(0, 1.43, -0.285);
    lens.floors.forEach((m) => (m.visible = false));
    probeCamera.update(renderer, scene);
    lens.floors.forEach((m) => (m.visible = true));
    scene.environment = cube.texture;
    scene.environmentIntensity = 0.69;
    probe = false;
  }
  function stop() {
    if (!playing) return;
    const unit = playing,
      { video, map } = unit.media;
    playing = unit.media = null;
    unit.screenMat.emissiveMap = unit.poster;
    unit.screenMat.needsUpdate = true;
    video.onerror = video.onplaying = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    map.dispose();
    dirty = reflected = true;
  }
  function preview(unit) {
    if (playing === unit) return;
    stop();
    if (!unit?.p.clip || unit.failed || reduced || navigator.connection?.saveData) return;
    const video = document.createElement('video');
    video.loop = video.muted = video.playsInline = true;
    // Repaint still views only as the decoder supplies new frames.
    const onFrame = () => {
      if (unit.media?.video !== video) return;
      dirty = true;
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback?.(onFrame);
    const map = new T.VideoTexture(video);
    map.colorSpace = T.SRGBColorSpace;
    unit.media = { video, map };
    playing = unit;
    const fail = () => {
      if (unit.media?.video !== video) return;
      unit.failed = true;
      stop();
    };
    video.onplaying = () => {
      if (unit.media?.video === video) {
        unit.screenMat.emissiveMap = map;
        unit.screenMat.needsUpdate = true;
        dirty = true;
      }
    };
    video.onerror = fail;
    video.src = unit.p.clip;
    video.play().catch(fail);
  }
  const keys = new Set(),
    pointer = new T.Vector2(),
    ray = new T.Raycaster();
  let running = false,
    reduced = false,
    drag = null,
    focused = true,
    selected = 0;
  let frame = 0,
    raf = 0,
    last = 0,
    marked = 0,
    atEntrance = true;
  const cam = {},
    target = {};
  const nearestAngle = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function view(i) {
    const s = spots[i],
      narrow = innerWidth < innerHeight * 0.8;
    const r = narrow ? 2.35 : 2.444;
    const off = s.x < 0 ? -0.291 : 0.291;
    const yaw = s.angle + Math.atan2(off, r);
    return {
      x: s.x + r * Math.sin(s.angle) + off * Math.cos(s.angle),
      y: 1.391,
      z: s.z + r * Math.cos(s.angle) - off * Math.sin(s.angle),
      pitch: -0.054,
      yaw,
      focus: r - 0.27,
    };
  }
  function seek(i) {
    atEntrance = false;
    focused = true;
    selected = i;
    marked = performance.now();
    stop();
    Object.assign(target, view(i));
    target.yaw = nearestAngle(target.yaw, cam.yaw);
  }
  function home() {
    atEntrance = true;
    focused = true;
    selected = 0;
    api.select(0);
    stop();
    marked = performance.now();
    Object.assign(
      target,
      innerWidth < innerHeight * 0.94
        ? view(0)
        : { x: 0, y: 1.418, z: 3.69, yaw: 0, pitch: -0.046, focus: 3.98 },
    );
    target.yaw = nearestAngle(target.yaw, cam.yaw || 0);
  }
  function resize() {
    const ratio = innerWidth / innerHeight;
    const scale = Math.min(
      Math.max(devicePixelRatio, compact ? 1 : 1.18),
      compact ? 2 : 1.6,
      Math.sqrt((compact ? 1280000 : 3100000) / (innerWidth * innerHeight)),
    );
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale);
    renderer.setSize(w, h, false);
    eye.aspect = ratio;
    eye.fov = clamp(Math.max(54, (2 * Math.atan(0.802 / ratio) * 180) / Math.PI), 52, 78);
    if (ratio < 0.94) eye.fov = clamp((2 * Math.atan(0.326 / ratio) * 180) / Math.PI, 60, 91);
    eye.updateProjectionMatrix();
    lens.resize(w, h);
    if (atEntrance) {
      home();
      Object.assign(cam, target);
    }
    dirty = reflected = true;
  }
  resize();
  populate(cam.z);
  lights();
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', api.flat);
  addEventListener('keydown', (e) => {
    if (!running || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      keys.add(e.code);
      focused = atEntrance = false;
      e.preventDefault();
    }
    if (e.key === 'Home' || e.key === 'Escape') {
      e.preventDefault();
      home();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    if (!running || !e.isPrimary) return;
    drag = { x: e.clientX, y: e.clientY, yaw: target.yaw, pitch: target.pitch, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 5) return;
    atEntrance = focused = false;
    target.yaw = drag.yaw + dx * 0.004;
    target.pitch = clamp(drag.pitch + dy * 0.003, -0.883, 0.78);
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || !e.isPrimary) return;
    const d = drag;
    drag = null;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (
      e.pointerType === 'touch' &&
      Math.abs(dx) > 55 &&
      Math.abs(dx) > Math.abs(dy) * 1.5 &&
      performance.now() - d.t < 450
    ) {
      api.shift(dx < 0 ? 1 : -1);
      return;
    }
    if (Math.abs(dx) + Math.abs(dy) > 8) return;
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, eye);
    const hit = ray.intersectObjects([...units.values()].map((u) => u.group))[0];
    if (!hit) return;
    for (const [i, u] of units)
      if (hit.object.parent === u.group) {
        api.select(i);
        if (hit.object === u.screen || (i === selected && focused && !atEntrance)) api.launch(i);
        else seek(i);
        break;
      }
  });
  function nearest(now) {
    let best = Infinity,
      index = selected;
    for (const { spot: s } of units.values()) {
      const dx = cam.x - s.x,
        dz = cam.z - s.z;
      const angle = Math.abs(nearestAngle(Math.atan2(dx, dz), cam.yaw) - cam.yaw);
      const score = angle + Math.hypot(dx, dz) * 0.149;
      if (score < best) {
        best = score;
        index = s.i;
      }
    }
    if (index !== selected) {
      selected = index;
      api.select(index);
      stop();
    }
    target.focus = clamp(Math.hypot(cam.x - spots[index].x, cam.z - spots[index].z) - 0.325, 1.1, 4.25);
    marked = now;
  }
  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) * 0.001, 0.051);
    last = now;
    if (!ready) return;
    const forward =
      Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    if (forward || side) {
      const step = (dt * 2.33) / Math.max(1, Math.hypot(forward, side));
      const c = Math.cos(target.yaw),
        s = Math.sin(target.yaw);
      target.z = clamp(target.z - step * (forward * c + side * s), -4.605 - extra, 3.69);
      const bound = target.z > 1.45 ? 1.376 : 0.803;
      target.x = clamp(target.x + step * (side * c - forward * s), -bound, bound);
    }
    let moved = false;
    for (const k of ['x', 'y', 'z', 'pitch', 'yaw', 'focus']) {
      const delta = target[k] - cam[k];
      if (delta === 0) continue;
      cam[k] += reduced || Math.abs(delta) < 0.0001 ? delta : delta * (1 - Math.exp(-dt * 11));
      moved = true;
    }
    if (dirty || moved) {
      populate(cam.z);
      lights();
      eye.position.set(cam.x, cam.y, cam.z);
      eye.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ');
      if (!focused) nearest(now);
    }
    if (now - marked > 310 && !reduced && units.get(selected)?.p.clip) preview(units.get(selected));
    if (!moved && !dirty && !reflected && (!playing || playing.media.video.requestVideoFrameCallback))
      return;
    try {
      if (probe) capture();
      lens.draw(reflected || moved || (!!playing && frame % 6 === 0), cam.focus);
      dirty = reflected = false;
      frame++;
    } catch (error) {
      console.warn('Graphics unavailable', error);
      api.flat();
    }
  }
  return {
    seek,
    update(active, reduce) {
      reduced = reduce;
      if (!active || reduced) stop();
      if (running === active) return;
      running = active;
      keys.clear();
      drag = null;
      cancelAnimationFrame(raf);
      if (running) {
        dirty = reflected = true;
        last = marked = performance.now();
        raf = requestAnimationFrame(tick);
      }
    },
  };
};
