// Y-up room units are metres. Bake static fittings into a handful of
// buffers per bay. Only the occupied bay and its neighbours need meshes.
window.makeStage = function (canvas, catalog, api) {
  'use strict';
  const T = RoomEngine,
    { projects: items } = catalog;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const scene = new T.Scene(),
    eye = new T.PerspectiveCamera(48, 1, 0.045, 32);
  scene.background = new T.Color('#160f1e');
  scene.fog = new T.FogExp2(0x200f21, 0.038);
  const art = roomArt(T),
    tau = Math.PI * 2,
    clamp = T.MathUtils.clamp;
  const black = '#17131c',
    bronze = '#cc8853',
    ivory = '#f3dcc1',
    chrome = '#a2a5af';
  const mats = new Map(),
    buffers = new Map();
  const live = new Map(),
    bays = new Map(),
    spots = [];
  let dirty = true,
    reflected = true;
  function solid(color, lit = false) {
    const key = (lit ? 'glow' : 'mat') + color;
    if (!mats.has(key))
      mats.set(
        key,
        lit
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.27 }),
      );
    return mats.get(key);
  }
  function print(map) {
    if (!mats.has(map)) mats.set(map, new T.MeshBasicMaterial({ map }));
    return mats.get(map);
  }
  // Use vertex colours for trim and screws. No new shader for each finish.
  const hardware = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.32 });
  function at(group, geom, m, x, y, z, r = 0) {
    let mesh = new T.Mesh(geom, typeof m === 'string' ? solid(m) : m);
    mesh.position.set(x, y, z);
    mesh.rotation.x = r;
    group.add(mesh);
    return mesh;
  }
  function unit(key, fn) {
    if (!buffers.has(key)) buffers.set(key, fn());
    return buffers.get(key);
  }
  function box(g, m, x, y, z, w, h, d, r = 0, angle = 0) {
    const geo = r
      ? unit([w, h, d, r].join(), () => new T.RoundedBoxGeometry(w, h, d, 1, r))
      : unit('box', () => new T.BoxGeometry());
    const b = at(g, geo, m, x, y, z, angle);
    if (!r) b.scale.set(w, h, d);
    return b;
  }
  function panel(g, m, x, y, z, w, h, rx = 0, ry = 0) {
    const plane = at(
      g,
      unit('panel', () => new T.PlaneGeometry()),
      m,
      x,
      y,
      z,
      rx,
    );
    plane.scale.set(w, h, 1);
    plane.rotation.y = ry;
    return plane;
  }
  function drum(g, m, x, y, z, r, h, rot = 0, bottom = r) {
    const cyl = at(
      g,
      unit('c' + bottom / r, () => new T.CylinderGeometry(1, bottom / r, 1, 22)),
      m,
      x,
      y,
      z,
      rot,
    );
    cyl.scale.set(r, h, r);
    return cyl;
  }
  function ball(g, m, x, y, z, r) {
    const b = at(
      g,
      unit('ball', () => new T.SphereGeometry(1, 24, 16)),
      m,
      x,
      y,
      z,
    );
    b.scale.setScalar(r);
    return b;
  }
  function light(g, color, x, y, z, w, h, power, rx = 0, ry = 0) {
    const key = 'haze' + color + power;
    if (!mats.has(key))
      mats.set(
        key,
        new T.MeshBasicMaterial({
          map: art.soft,
          color,
          transparent: true,
          opacity: power,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
    return panel(g, mats.get(key), x, y, z, w, h, rx, ry);
  }
  function bake(g) {
    const batch = new Map();
    for (const part of [...g.children]) {
      if (!part.isMesh || part.userData.keep) continue;
      part.updateMatrix();
      const src = part.geometry;
      const geometry = src.index ? src.toNonIndexed() : src.clone();
      geometry.applyMatrix4(part.matrix);
      const m = part.material;
      const material = m.isMeshStandardMaterial ? hardware : m;
      if (material === hardware) {
        const colors = new Float32Array(geometry.attributes.position.count * 3);
        for (let v = 0; v < colors.length; v += 3) m.color.toArray(colors, v);
        geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
      }
      if (!batch.has(material)) batch.set(material, []);
      batch.get(material).push(geometry);
      g.remove(part);
    }
    for (const [mat, geoms] of batch) {
      const combined = T.mergeGeometries(geoms);
      g.add(new T.Mesh(combined, mat));
      geoms.forEach((x) => x.dispose());
    }
    return g;
  }
  // Glossy ceramic floor. One low-resolution reflection refreshed on
  // camera moves. Its roughness varies across the grout and surface.
  const rt = new T.WebGLRenderTarget(640, 360);
  const mirror = eye.clone();
  const tiles = new T.ShaderMaterial({
    uniforms: { reflection: { value: rt.texture }, size: { value: new T.Vector2(1, 1) } },
    vertexShader: `varying vec3 f;
      void main(){vec4 v=modelMatrix*vec4(position,1.);f=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
    fragmentShader: `uniform sampler2D reflection;
      uniform vec2 size;
      varying vec3 f;
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.131,73.751)))*3536.515);}
      void main(){
        vec2 surface=(f.xz+vec2(.21,.12))*1.84;
        vec2 tile=fract(surface);
        vec2 uv=gl_FragCoord.xy/size;
        uv.y=1.-uv.y;
        float g=hash(floor(surface*191.));
        float edge=min(min(tile.x,tile.y),min(1.-tile.x,1.-tile.y));
        float stone=hash(floor(surface));
        float k=smoothstep(.001,.009,edge);
        uv+=vec2(stone-.5,g-.5)*vec2(.002,.014);
        vec3 blur=vec3(0.);
        for(int i=-4;i<=4;i++)
          blur+=texture2D(reflection,uv+vec2(.001,.009)*float(i)).rgb/9.;
        vec3 col=vec3(.010,.007,.014)*(.42+stone*.8+g*.45);
        col+=blur*(.13+stone*.09)*(.64+.5*g);
        gl_FragColor=vec4(col*(.25+.75*k),1.);
        #include <colorspace_fragment>
      }`,
  });
  const floor = panel(scene, tiles, 0, 0, 0, 2000, 18, -Math.PI / 2);
  const shadow = new T.MeshBasicMaterial({
    map: art.shadow,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const glass = new T.MeshBasicMaterial({ map: art.glass, transparent: true, depthWrite: false });
  scene.add(new T.HemisphereLight(0xffdccb, 0x7a677c, 1.04));
  const sun = new T.DirectionalLight(0xffedd9, 1.48);
  sun.position.set(-4, 7, 3);
  scene.add(sun);
  const fill = new T.DirectionalLight(0x75dfff, 0.77);
  fill.position.set(4, 2, 1);
  scene.add(fill);
  const lights = [
    [0xff4426, 0, 2.55, 0.85, 4.8],
    [0x14e4ff, -2.28, 1.9, 1.12, 5.2],
    [0xff5b31, 2.3, 1.7, 0.98, 4.9],
    [0xffc176, 0.3, 2.85, 2.25, 3.35],
  ].map(([color, x, y, z, energy]) => {
    const lamp = new T.PointLight(color, energy, 4.6, 1.7);
    lamp.position.set(x, y, z);
    lamp.userData.x = x;
    scene.add(lamp);
    return lamp;
  });
  const sign = print(art.sign(catalog.title));
  const pitch = 5.1,
    count = Math.ceil(items.length / 3);
  const positions = [
    [0, 0, 0],
    [-1.32, 0.117, 0.164],
    [1.32, 0.117, -0.164],
  ];
  items.forEach((p, i) => {
    const bay = Math.floor(i / 3),
      [x, z, yaw] = positions[i % 3];
    spots.push({ i, bay, x: bay * pitch + x, z, yaw });
  });
  function lantern(g, x, z, h) {
    const e = solid('#ff6534', true);
    drum(g, black, x, h + 0.62, z, 0.009, 0.92);
    drum(g, black, x, h, z, 0.101, 0.49);
    ball(g, e, x, h, z, 0.19).scale.y = 0.23;
    for (let i = -6; i <= 6; i++)
      drum(
        g,
        i % 4 === 2 ? '#913424' : '#cc3f21',
        x,
        h + i * 0.032,
        z,
        0.192 * Math.sqrt(1 - ((i * 0.032) / 0.235) ** 2),
        0.006,
      );
    light(g, '#ff4716', x, h, z + 0.2, 1.84, 1.92, 0.66);
  }
  function shell(n) {
    const g = new T.Group();
    g.position.x = n * pitch;
    panel(g, print(art.city), 0, 1.79, -1.15, 5.11, 3.46);
    box(g, '#23151a', 0, 0.45, -1.02, 5.1, 0.9, 0.18);
    box(g, bronze, 0, 0.91, -0.9, 5.11, 0.044, 0.23);
    for (let a = -3; a <= 3; a++) {
      box(g, '#37252b', a * 0.85, 1.76, -0.88, 0.055, 3.52, 0.11);
      box(g, '#090e1a', a * 0.85, 1.74, -0.815, 0.018, 3.45, 0.02);
    }
    for (let y of [1, 2.11, 2.98, 3.31]) box(g, black, 0, y, -0.86, 5.1, 0.044, 0.11);
    box(g, '#37252b', 0, 3.42, 1.85, 5.11, 0.2, 6);
    for (let z = -0.7; z < 5; z += 0.73) {
      box(g, '#271a22', 0, 3.29, z, 5.1, 0.165, 0.19);
      box(g, '#654028', 0, 3.212, z, 5.1, 0.022, 0.15);
    }
    for (let s of [-1, 1]) {
      box(g, '#412127', s * 2.45, 1.62, -0.31, 0.19, 3.32, 0.47);
      for (let d = -1; d < 2; d++)
        drum(
          g,
          d === 0 ? '#762417' : '#493640',
          s * (1.61 + d * 0.14),
          3.14,
          1.93,
          0.061,
          5.67,
          Math.PI / 2,
        );
      box(g, solid(s === -1 ? '#63fce6' : '#ff5a43', true), s * 2.29, 1.47, -0.19, 0.036, 2.9, 0.04);
      light(g, s === -1 ? '#00caca' : '#ff210f', s * 2.29, 1.5, -0.1, 0.87, 4, 0.58);
      lantern(g, s * 2.04, 0.36, 2.42);
      // Cabinets sit on a black rubber plinth with cast shadows at the feet.
      box(g, black, s * 2.23, 0.27, -0.15, 0.37, 0.54, 0.36, 0.021);
      box(g, bronze, s * 2.23, 0.54, -0.15, 0.38, 0.031, 0.36);
    }
    for (let s of [-1, 1]) drum(g, black, s * 0.89, 2.93, -0.071, 0.014, 0.73);
    box(g, '#171118', 0, 2.68, -0.125, 3.45, 0.66, 0.16, 0.036);
    box(g, bronze, 0, 2.68, -0.038, 3.41, 0.62, 0.014);
    const board = panel(g, sign, 0, 2.68, -0.025, 3.38, 0.61);
    board.userData.sign = board.userData.keep = true;
    board.scale.x = Math.min(3.38, eye.aspect * 4.05);
    box(g, black, 0, 2.68, -0.03, 3.386, 0.611, 0.004);
    light(g, '#ff281a', 0, 2.64, 0.04, 4.84, 1.59, 0.17);
    for (let s of [-1, 1]) {
      box(g, '#422930', s * 1.99, 2.99, 1.37, 0.085, 0.09, 2.45);
      box(g, solid('#ffdda6', true), s * 1.99, 2.938, 1.37, 0.044, 0.035, 2.3);
    }
    for (let s of [-1, 1]) {
      // A padded stool has a stitched edge, chromed tubular legs and a foot rail.
      const x = 1.52 * s,
        z = 1.43;
      panel(g, shadow, x, 0.008, z, 0.94, 1.12, -Math.PI / 2);
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2 + 0.6;
        const px = x + 0.193 * Math.cos(a),
          pz = z + 0.193 * Math.sin(a);
        drum(g, chrome, px, 0.29, pz, 0.014, 0.524);
        drum(g, black, px, 0.03, pz, 0.02, 0.06);
      }
      for (let j = 0; j < 24; j++) {
        const a = (j * tau) / 24;
        const rail = drum(
          g,
          chrome,
          x + 0.215 * Math.cos(a),
          0.194,
          z + 0.215 * Math.sin(a),
          0.011,
          0.059,
          Math.PI / 2,
        );
        rail.rotation.order = 'YXZ';
        rail.rotation.y = -a;
      }
      drum(g, black, x, 0.537, z, 0.24, 0.062);
      drum(g, bronze, x, 0.56, z, 0.255, 0.029);
      drum(g, '#842128', x, 0.613, z, 0.251, 0.087, 0, 0.258);
      drum(g, '#db6241', x, 0.651, z, 0.251, 0.006);
      drum(g, '#a22f2e', x, 0.659, z, 0.238, 0.015, 0, 0.251);
    }
    // Window seats and a row of 45 rpm sleeves under the rear ledge.
    box(g, '#37262d', 0, 0.42, 5.15, 5.15, 0.87, 0.48);
    box(g, bronze, 0, 0.88, 5.15, 5.15, 0.065, 0.6);
    panel(g, print(art.city), 0, 1.88, 5.52, 5.12, 3.8, 0, Math.PI);
    for (let a = 0; a < 16; a++) {
      const x = -2.38 + a * 0.318;
      box(g, a % 4 === 2 ? '#ad4830' : '#43232d', x, 1.078, 5.11, 0.295, 0.314, 0.09);
      drum(g, black, x, 1.08, 5.045, 0.137, 0.025, Math.PI / 2);
      drum(g, a % 2 ? bronze : ivory, x, 1.08, 5.026, 0.054, 0.025, Math.PI / 2);
    }
    scene.add(bake(g));
    bays.set(n, g);
  }
  for (const [x, s] of [
    [-2.56, 1],
    [(count - 1) * pitch + 2.56, -1],
  ]) {
    const wall = new T.Group();
    panel(wall, print(art.street), x, 1.7, 2.11, 6.92, 3.45, 0, (s * Math.PI) / 2);
    box(wall, '#341821', x, 0.51, 2.1, 0.27, 1.02, 6.7);
    for (let z = -1; z < 5.68; z += 0.71) box(wall, black, x, 1.61, z, 0.13, 3.31, 0.055);
    for (let y of [0.99, 2.56, 3.12]) box(wall, black, x, y, 2.1, 0.14, 0.082, 6.9);
    box(wall, solid('#ff854a', true), x + s * 0.11, 1.02, 2.1, 0.09, 0.021, 6.9);
    for (let j = 0; j < 3; j++) {
      const z = 1.25 + j * 1.38;
      box(wall, '#472329', x + s * 0.106, 1.78, z, 0.088, 1.23, 0.91);
      panel(wall, print(art.flyers[j % 2]), x + s * 0.159, 1.78, z, 0.83, 1.16, 0, (s * Math.PI) / 2);
    }
    scene.add(bake(wall));
  }
  function cabinet(spot) {
    const { i, x, z, yaw } = spot,
      p = items[i],
      a = p.color;
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const body = ['#781c24', '#11445a', '#ead0aa', '#663e24', '#393466', '#4d7052'][i % 6];
    const rim = i % 3 === 2 ? '#59273a' : a,
      face = i % 3 === 1 ? '#caa475' : black;
    const marquee = art.label(p, i),
      poster = art.image(p, i);
    const screenMat = new T.MeshBasicMaterial({ map: poster });
    const screen = panel(g, screenMat, 0, 1.447, 0.38, 0.826, 0.62, -0.108);
    screen.userData.keep = true;
    const unit = { spot, group: g, screen, poster, marquee, screenMat, p, media: null };
    live.set(i, unit);

    panel(g, shadow, 0, 0.009, 0, 2.31, 2.75, -Math.PI / 2);
    box(g, black, 0, 0.507, 0.011, 1.075, 0.929, 0.884, 0.027);
    box(g, body, 0, 0.488, 0.464, 1.016, 0.845, 0.052, 0.015);
    box(g, black, 0, 0.466, 0.504, 0.58, 0.705, 0.049, 0.01);
    panel(g, print(art.stripe), 0, 0.328, 0.532, 0.55, 0.295);
    box(g, face, 0, 0.748, 0.516, 0.45, 0.1, 0.049);
    panel(g, print(art.coin), -0.108, 0.748, 0.544, 0.165, 0.081);
    for (let s of [-1, 1]) {
      box(g, chrome, 0.066 + s * 0.039, 0.748, 0.544, 0.024, 0.069, 0.023, 0.004);
      box(g, black, 0.066 + s * 0.039, 0.748, 0.557, 0.009, 0.044, 0.014);
      box(g, black, s * 0.397, 0.549, 0.495, 0.135, 0.18, 0.04, 0.012);
      box(g, solid('#ff4a15', true), s * 0.397, 0.548, 0.519, 0.092, 0.107, 0.017, 0.009);
      box(g, solid('#ffe297', true), s * 0.397, 0.566, 0.529, 0.058, 0.013, 0.006);
      light(g, '#ff360a', s * 0.397, 0.55, 0.535, 0.42, 0.46, 0.73);
      box(g, black, s * 0.416, 0.087, 0.448, 0.146, 0.121, 0.12, 0.019);
    }

    box(g, black, 0, 1.445, -0.115, 1.045, 1.16, 0.827, 0.031);
    box(g, '#241c24', 0, 1.448, 0.258, 0.991, 0.865, 0.165, 0.058, -0.108);
    box(g, '#090811', 0, 1.45, 0.318, 0.897, 0.685, 0.105, 0.045, -0.108);
    panel(g, glass, 0, 1.447, 0.381, 0.829, 0.621, -0.108);
    light(g, a, 0, 1.46, 0.461, 1.17, 1.08, 0.135);
    // Elliptical bezel corner bolts, vent banks and a jewel power lamp.
    for (const s of [-1, 1]) {
      for (const r of [-1, 1]) {
        drum(g, chrome, s * 0.458, 1.45 + r * 0.34, 0.348 - r * 0.037, 0.009, 0.014, Math.PI / 2);
        box(g, black, s * 0.458, 1.45 + r * 0.34, 0.356 - r * 0.037, 0.012, 0.002, 0.002);
      }
      panel(g, print(art.grille), s * 0.302, 1.858, 0.3, 0.259, 0.079, -0.07);
      box(g, body, s * 0.522, 1.44, -0.075, 0.067, 1.038, 0.867, 0.018, -0.108);
      box(g, rim, s * 0.52, 1.437, 0.368, 0.034, 0.94, 0.034, 0.01, -0.108);
      box(g, body, s * 0.535, 0.527, 0.016, 0.053, 0.95, 1.02, 0.015);
    }
    drum(g, solid('#ff401b', true), -0.408, 1.075, 0.413, 0.009, 0.012, Math.PI / 2);
    panel(g, print(art.coin), 0.364, 1.075, 0.414, 0.114, 0.047);
    box(g, bronze, 0, 1.866, 0.312, 0.17, 0.046, 0.018);
    box(g, black, 0, 1.868, 0.323, 0.157, 0.032, 0.006);

    // Marquee light box, extruded shell and rubber t-moulding.
    box(g, body, 0, 2.075, -0.049, 1.16, 0.326, 1.022, 0.038);
    box(g, black, 0, 2.074, 0.462, 1.112, 0.295, 0.043, 0.016);
    panel(g, print(marquee), 0, 2.077, 0.486, 1.055, 0.221);
    light(g, a, 0, 2.091, 0.52, 1.68, 0.67, 0.215);
    for (let s of [-1, 1]) {
      box(g, bronze, 0, 2.075 + s * 0.126, 0.484, 1.142, 0.016, 0.022, 0.006);
      for (let r of [-1, 1]) drum(g, black, r * 0.514, 2.075 + s * 0.126, 0.501, 0.007, 0.008, Math.PI / 2);
    }
    box(g, solid('#ffdfac', true), 0, 1.91, 0.414, 0.881, 0.011, 0.027);
    light(g, '#ff8644', 0, 1.904, 0.462, 1.39, 0.17, 0.65);

    // The sloped deck has a metal lip, independent key caps and a ball top.
    box(g, body, 0, 0.946, 0.484, 1.16, 0.136, 0.496, 0.023);
    box(g, face, 0, 1.013, 0.519, 1.11, 0.055, 0.416, 0.011, 0.087);
    box(g, bronze, 0, 0.954, 0.735, 1.112, 0.016, 0.01);
    for (let s of [-1, 1]) {
      drum(g, chrome, s * 0.5, 0.971, 0.738, 0.011, 0.01, Math.PI / 2);
      box(g, a, s * 0.531, 1.035, 0.51, 0.024, 0.012, 0.398, 0.005, 0.087);
    }
    drum(g, black, -0.283, 1.04, 0.582, 0.089, 0.021);
    drum(g, chrome, -0.283, 1.113, 0.582, 0.017, 0.151);
    ball(g, i % 2 ? '#fb4d28' : '#ffa42c', -0.283, 1.2, 0.582, 0.058);
    for (let m = 0; m < 6; m++) {
      const q = m % 3,
        xx = 0.122 + q * 0.113,
        zz = 0.57 + 0.098 * (m > 2) - q * 0.021,
        yy = 1.038 - (zz - 0.545) * 0.087;
      drum(g, black, xx, yy, zz, 0.051, 0.016);
      drum(g, [a, '#ffb82e', ivory][q], xx, yy + 0.017, zz, 0.041, 0.026, 0, 0.044);
    }
    drum(g, ivory, -0.01, 1.045, 0.557, 0.029, 0.023);
    bake(g);
    scene.add(g);
    if (p.poster) {
      new T.TextureLoader().load(
        p.poster,
        (map) => {
          if (live.get(i) !== unit) {
            map.dispose();
            return;
          }
          map.colorSpace = T.SRGBColorSpace;
          if (screenMat.map === unit.poster) screenMat.map = map;
          unit.poster.dispose();
          unit.poster = map;
          dirty = reflected = true;
        },
        undefined,
        () => {
          /* Keep the cartridge's illustrated cover. */
        },
      );
    }
  }
  let playing = null;
  function stop() {
    if (!playing) return;
    const unit = playing,
      { video, map } = unit.media;
    playing = unit.media = null;
    unit.screenMat.map = unit.poster;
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
        unit.screenMat.map = map;
        dirty = true;
      }
    };
    video.onerror = fail;
    video.src = unit.p.clip;
    video.play().catch(fail);
  }
  function drop(group) {
    scene.remove(group);
    for (const m of group.children) if (!m.userData.keep) m.geometry.dispose();
  }
  let center = -1;
  function populate(b) {
    if (b === center) return;
    center = b;
    for (const [n, g] of bays)
      if (Math.abs(n - b) > 1) {
        drop(g);
        bays.delete(n);
      }
    for (const [i, unit] of live)
      if (Math.abs(unit.spot.bay - b) > 1) {
        if (playing === unit) stop();
        drop(unit.group);
        unit.screenMat.dispose();
        unit.poster.dispose();
        mats.get(unit.marquee).dispose();
        mats.delete(unit.marquee);
        unit.marquee.dispose();
        live.delete(i);
      }
    for (let j = Math.max(0, b - 1); j <= Math.min(b + 1, count - 1); j++) {
      if (!bays.has(j)) shell(j);
      for (let i = j * 3; i < Math.min(items.length, j * 3 + 3); i++) if (!live.has(i)) cabinet(spots[i]);
    }
  }

  let running = false,
    reduced = false,
    raf = 0,
    last = 0,
    frame = 0,
    selected = 0,
    focused = true,
    marked = 0;
  const keys = new Set(),
    ray = new T.Raycaster(),
    pointer = new T.Vector2();
  const target = { x: 0, z: 3.81, yaw: 0, pitch: 0 };
  const cam = { ...target };
  let drag = null;
  function seek(i, opening = false) {
    if (i !== selected) stop();
    selected = i;
    marked = performance.now();
    focused = true;
    const s = spots[i],
      narrow = innerWidth / innerHeight < 0.95;
    target.x = s.x + (opening && items.length > 1 ? (narrow ? 0.11 : 0.56) : Math.sin(s.yaw) * 1.53);
    target.z = opening ? (narrow ? 3.68 : 4.41) : s.z + (narrow ? 3.21 : 3.04);
    target.yaw = Math.atan2(target.x - s.x, target.z - s.z);
    target.pitch = opening ? -0.038 : -0.077;
    if (reduced || opening || Math.abs(target.x - cam.x) > 5.4) Object.assign(cam, target);
    dirty = true;
  }
  function resize() {
    const w = innerWidth,
      h = innerHeight;
    const dpr = Math.min(devicePixelRatio, 1.75, Math.sqrt(2400000 / (w * h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(tiles.uniforms.size.value);
    rt.setSize(Math.min(880, Math.ceil((w * dpr) / 2)), Math.min(640, Math.ceil((h * dpr) / 2)));
    eye.aspect = mirror.aspect = w / h;
    eye.fov = mirror.fov = w / h < 0.95 ? 54 : 49;
    for (const bay of bays.values())
      for (const part of bay.children)
        if (part.userData.sign) part.scale.x = Math.min(3.38, eye.aspect * 4.05);
    eye.updateProjectionMatrix();
    mirror.updateProjectionMatrix();
    dirty = reflected = true;
  }
  resize();
  seek(0, true);
  populate(0);
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextlost', api.flat);
  addEventListener('keydown', (e) => {
    if (!running || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      keys.add(e.code);
      focused = false;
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
    focused = false;
    target.yaw = clamp(drag.yaw + dx * 0.004, -1.4, 1.4);
    target.pitch = clamp(drag.pitch + dy * 0.003, -0.64, 0.59);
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
    const hit = ray.intersectObjects([...live.values()].map((s) => s.group))[0];
    if (!hit) return;
    for (const [i, u] of live)
      if (hit.object.parent === u.group) {
        api.select(i);
        if (i === selected || ray.intersectObject(u.screen).length) api.launch(i);
        else seek(i);
        break;
      }
  });
  function tick(now) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) * 0.001, 0.05);
    last = now;
    const forward =
      Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    if (forward || side) {
      const step = (dt * 2.57) / Math.max(1, Math.hypot(forward, side));
      const c = Math.cos(target.yaw),
        s = Math.sin(target.yaw);
      target.x = clamp(target.x + step * (side * c - forward * s), -2.08, pitch * (count - 1) + 2.08);
      target.z = clamp(target.z - step * (forward * c + side * s), 1.74, 4.53);
    }
    let moved = false;
    for (const prop of ['x', 'z', 'pitch', 'yaw']) {
      const delta = target[prop] - cam[prop];
      if (delta === 0) continue;
      cam[prop] += reduced || Math.abs(delta) < 0.0001 ? delta : delta * (1 - Math.exp(-dt * 13));
      moved = true;
    }
    if (moved || dirty) {
      const b = clamp(Math.round(cam.x / pitch), 0, count - 1);
      populate(b);
      eye.position.set(cam.x, 1.484, cam.z);
      eye.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ');
      const litX = clamp(cam.x, 0, (count - 1) * pitch);
      for (const lamp of lights) lamp.position.x = litX + lamp.userData.x;
      if (!focused) {
        let best = Infinity,
          index = selected;
        for (const { spot: s } of live.values()) {
          const dx = cam.x - s.x,
            dz = cam.z - s.z;
          const score = Math.abs(Math.atan2(dx, dz) - cam.yaw) + Math.hypot(dx, dz) * 0.075;
          if (score < best) {
            best = score;
            index = s.i;
          }
        }
        if (index !== selected) {
          selected = index;
          api.select(selected);
          marked = now;
          stop();
        }
      }
    }
    if (!focused && moved) marked = now;
    if (now - marked > 310 && !reduced && live.get(selected)?.p.clip) preview(live.get(selected));
    if (!moved && !dirty && !reflected && !playing) return;
    try {
      if (reflected || moved || (playing && frame % 6 === 0)) {
        mirror.position.copy(eye.position);
        mirror.position.y *= -1;
        mirror.rotation.set(-cam.pitch, cam.yaw, 0, 'YXZ');
        floor.visible = false;
        renderer.setRenderTarget(rt);
        renderer.render(scene, mirror);
        floor.visible = true;
        renderer.setRenderTarget(null);
        reflected = false;
      }
      renderer.render(scene, eye);
      frame++;
      dirty = false;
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
        last = performance.now();
        marked = last;
        raf = requestAnimationFrame(tick);
      }
    },
  };
};
