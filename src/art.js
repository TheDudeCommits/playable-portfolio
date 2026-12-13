// In-room illustration. All textures are drawn locally. The same images
// appear on the light boxes and instruction decals without network access.
window.roomArt = function (T) {
  let seed = 811;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pale = '#fff3cd',
    ink = '#181529';
  function canvas(w, h, paint) {
    const page = document.createElement('canvas');
    page.width = w;
    page.height = h;
    const c = page.getContext('2d');
    paint(c, w, h);
    const map = new T.CanvasTexture(page);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  function rect(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function disk(c, color, x, y, r) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function line(c, color, width, ...p) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.stroke();
  }
  function gradient(c, h, ...colors) {
    const g = c.createLinearGradient(0, 0, 0, h);
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
    return g;
  }
  function glow(c, x, y, r, color, power = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    c.save();
    c.globalAlpha = power;
    rect(c, g, x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  function type(c, msg, x, y, size, max, color, italic = false) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = (italic ? 'italic ' : '') + '1000 ' + size + 'px "Arial Black",Impact,Arial,sans-serif';
    c.fillStyle = color;
    c.fillText(msg, x, y, max);
  }
  function noise(c, w, h, count) {
    for (let i = 0; i < count; i++)
      rect(c, i % 2 ? '#eefeff13' : '#11051a28', rnd() * w, rnd() * h, 1 + rnd() * 1.7, 1 + rnd());
  }
  function skyline(c, w, h) {
    rect(c, gradient(c, h, '#0d0b27', '#1a1a48', '#794774', '#ed7865'), 0, 0, w, h);
    glow(c, 0.75 * w, 0.42 * h, 0.37 * h, '#ff9871', 0.35);
    disk(c, '#ffd38a', 0.75 * w, 0.42 * h, h * 0.093);
    for (let k = 0; k < 3; k++) {
      for (let x = -10; x < w; ) {
        const ww = 20 + rnd() * 85,
          y = h * (0.16 + 0.38 * rnd() + k * 0.195),
          color = ['#2c2348', '#191836', '#0b1121'][k];
        rect(c, color, x, y, ww, h);
        rect(c, color, x + ww * 0.27, y - 16, ww * 0.42, 25);
        if (rnd() > 0.72) {
          rect(c, color, x + 9, y - 48, 3, 56);
          disk(c, '#ff634c', x + 10, y - 48, 2);
        }
        for (let j = y + 7; j < h; j += 11)
          for (let a = x + 4; a < x + ww - 7; a += 9) {
            if (rnd() < 0.66) continue;
            rect(
              c,
              ['#ffd1a5', '#be6670', '#95aedb', '#ffc457', '#514471'][Math.floor(rnd() * 5)],
              a,
              j,
              5,
              5,
            );
          }
        if (rnd() < 0.5) {
          const tint = rnd() < 0.5 ? '#ff374d' : '#0ed1e2';
          c.shadowBlur = 11;
          c.shadowColor = tint;
          rect(c, tint, x + ww - 9, y + 15, 4, 58);
          c.shadowBlur = 0;
        }
        x += ww + 3;
      }
    }
    for (let y of [30, 110, 122]) {
      c.strokeStyle = '#0c0d21';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, y);
      c.quadraticCurveTo(w * 0.37, y + 180, w, y - 50);
      c.stroke();
    }
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * w,
        y = rnd() * h;
      line(c, '#c8f4ff18', 1, x, y, x - 3, y + 9 + rnd() * 20);
    }
    noise(c, w, h, 12000);
  }
  const city = canvas(1536, 640, skyline);
  const street = city.clone();
  street.repeat.x = 0.56;
  street.offset.x = 0.08;
  function flyer(i) {
    return canvas(352, 500, (c, w, h) => {
      const a = i ? '#f24528' : '#194579';
      rect(c, '#c78d57', 0, 0, w, h);
      rect(c, pale, 5, 5, w - 10, h - 10);
      rect(c, a, 15, 15, w - 30, h - 30);
      if (i) {
        disk(c, '#ffc951', 174, 220, 127);
        for (let k = 0; k < 6; k++)
          line(
            c,
            k % 2 ? ink : pale,
            16,
            20,
            353 - 21 * k,
            112,
            234 - 21 * k,
            244,
            334 - 21 * k,
            336,
            195 - 21 * k,
          );
      } else {
        for (let k = 0; k < 7; k++)
          disk(c, [ink, '#da482c', '#ffc951', pale][k % 4], 160, 209, 134 - k * 19);
        line(c, '#181528', 17, 308, 88, 308, 212, 231, 288);
      }
      type(c, i ? 'NIGHT RALLY' : '45 RPM', 176, 391, 54, 296, pale, true);
      type(c, i ? 'F R I D A Y   •   2 2 0 0' : 'V I N Y L   N I G H T', 176, 447, 20, 288, pale);
      noise(c, w, h, 24000);
      for (let k = 0; k < 4; k++) disk(c, '#4a352d', 16 + (k % 2) * 320, 17 + (k >> 1) * 466, 6);
    });
  }
  const flyers = [flyer(0), flyer(1)];
  const soft = canvas(128, 128, (c) => {
    glow(c, 64, 64, 64, '#ffffff', 0.33);
    glow(c, 64, 64, 42, '#ffffff', 0.42);
    glow(c, 64, 64, 22, '#ffffff', 0.48);
  });
  const shadow = canvas(128, 128, (c) => glow(c, 64, 64, 64, '#000000'));
  function sign(name) {
    return canvas(1536, 300, (c, w, h) => {
      const msg = name.toUpperCase();
      rect(c, '#170e1c', 0, 0, w, h);
      for (const x of [0, 1305])
        for (let y of [114, 150, 186]) {
          glow(c, x + 110, y, 110, '#ff302e', 0.22);
          line(c, '#e23129', 12, x, y, x + 229, y);
          line(c, '#ffce80', 4, x, y, x + 229, y);
        }
      c.font = 'italic 900 166px "Arial Black",Arial,sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.shadowColor = '#ff251f';
      for (const blur of [72, 36, 19, 5]) {
        c.shadowBlur = blur;
        c.strokeStyle = blur === 5 ? '#ffe8aa' : '#ff4731';
        c.lineWidth = blur === 5 ? 4 : 11;
        c.strokeText(msg, 765, 156, 976);
      }
      c.shadowBlur = 0;
    });
  }
  function label(p, i) {
    const a = p.color,
      b = i % 3 === 1 ? ink : pale;
    return canvas(768, 158, (c, w, h) => {
      rect(c, gradient(c, h, b, i % 3 === 1 ? '#252337' : '#ffe4ad'), 0, 0, w, h);
      const accent = i % 3 === 1 ? pale : ink;
      for (let q = 0; q < 2; q++) {
        c.save();
        if (q) {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        if (i % 3 === 0) {
          c.transform(1, 0, -0.38, 1, 0, 0);
          for (let t = 0; t < 6; t++)
            for (let j = 0; j < 6; j++) rect(c, (j + t) % 2 ? a : ink, t * 24, j * 28, 25, 29);
        } else if (i % 3 === 1) {
          for (let t = 0; t < 6; t++) {
            c.strokeStyle = t % 2 ? a : '#28676b';
            c.lineWidth = 7;
            c.beginPath();
            c.arc(-15, 80, t * 20, 0, Math.PI * 2);
            c.stroke();
          }
        } else {
          for (let t = 0; t < 4; t++) line(c, t % 2 ? a : ink, 18, t * 31 - 48, 175, t * 31 + 37, -10);
        }
        c.restore();
      }
      let title = p.title.toUpperCase();
      if (title.length > 26) title = title.slice(0, 25) + '…';
      type(c, title, 386, 80, 108, 508, a, true);
      type(c, title, 381, 73, 108, 508, accent, true);
      for (let y of [4, 149]) rect(c, a, 112, y, 544, 4);
      noise(c, w, h, 3600);
    });
  }
  function image(p, i) {
    const a = p.color;
    return canvas(560, 420, (c, w, h) => {
      rect(c, gradient(c, 290, '#0b1041', '#56365c', a), 0, 0, w, h);
      for (let j = 0; j < 105; j++) disk(c, pale, rnd() * w, rnd() * 166, rnd() * 1.5);
      if (i % 3 === 0) {
        disk(c, '#fff2ae', 278, 170, 94);
        for (let y = 155; y < 265; y += 10) rect(c, a, 175, y, 204, 1 + (y - 150) * 0.06);
        for (let j = 0; j < 85; j++) {
          const x = rnd() * w,
            y = 212 - rnd() * (28 + Math.abs(x - 280) / 2);
          rect(c, ink, x, y, 20, 220);
          for (let r = y + 4; r < 207; r += 8)
            if (rnd() > 0.55) rect(c, rnd() > 0.33 ? a : '#ffe57d', x + 3, r, 7, 4);
        }
        rect(c, '#161329', 0, 207, w, 218);
        for (const x of [0, 110, 200, 361, 450, 560]) line(c, '#e34b88', 4, 280, 201, x, 420);
        for (let t = 1; t < 13; t++) rect(c, '#a13362', 0, 210 + t * t * 2, w, 2);
        for (let s of [-1, 1]) {
          line(c, '#ffc654', 9, 280 + s * 60, 209, 280 + s * 340, 361);
          line(c, pale, 5, 280 + s * 65, 209, 280 + s * 340, 345);
        }
        rect(c, '#201225', 189, 298, 182, 53);
        rect(c, '#a82046', 193, 290, 174, 45);
        rect(c, '#ff4739', 213, 266, 134, 34);
        rect(c, '#1c1d3c', 220, 272, 120, 21);
        rect(c, '#140e21', 201, 300, 158, 24);
        for (let x of [207, 299]) {
          glow(c, x + 24, 314, 66, '#ff3029', 0.7);
          rect(c, '#ffe788', x, 306, 54, 10);
        }
        rect(c, '#ffdbc4', 264, 321, 30, 9);
      } else if (i % 3 === 1) {
        rect(c, '#090f20', 0, 0, w, h);
        glow(c, 255, 180, 247, a, 0.32);
        for (let n = 0; n < 66; n++) {
          c.strokeStyle = n % 4 === 0 ? pale : a;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(
            280 + Math.cos(n * 0.19) * 57,
            194 + Math.sin(n * 0.19) * 44,
            79,
            140,
            n * 0.1,
            0,
            Math.PI * 2,
          );
          c.stroke();
        }
      } else {
        disk(c, '#ffd5af', 350, 173, 110);
        glow(c, 350, 158, 174, '#ffebca', 0.5);
        for (let j = 0; j < 3; j++) {
          for (let x = 0; x < w; x += 2) {
            const y = 230 + 46 * j + Math.sin(x * 0.017 + j) * 37 + Math.sin(x * 0.074) * 4 + rnd() * 5;
            rect(c, ['#533668', '#27234c', '#14132b'][j], x, y, 2, h - y);
          }
        }
        line(c, pale, 3, 119, 260, 284, 97);
        disk(c, pale, 284, 97, 9);
        glow(c, 283, 97, 45, '#ffd064');
      }
      rect(c, '#150a1fbe', 0, 360, w, 60);
      type(c, p.kind === 'game' ? 'P U S H   S T A R T' : 'O P E N   A P P', 280, 389, 19, 340, pale);
      type(c, p.title.toUpperCase(), 280, 49, 38, 475, pale, true);
      noise(c, w, h, 3900);
    });
  }
  const glass = canvas(384, 288, (c, w, h) => {
    for (let y = 0; y < h; y += 3) rect(c, '#0f10322d', 0, y, w, 1);
    c.save();
    c.transform(1, 0, -0.68, 1, 0, 0);
    rect(c, '#fff5d615', 30, 0, 106, 160);
    rect(c, '#eef1ff13', 146, 0, 24, 182);
    c.restore();
    const g = c.createRadialGradient(192, 144, 89, 192, 144, 235);
    g.addColorStop(0, '#14071400');
    g.addColorStop(1, '#0b0611aa');
    rect(c, g, 0, 0, w, h);
  });
  const coin = canvas(224, 108, (c, w, h) => {
    rect(c, '#f2dba7', 0, 0, w, h);
    rect(c, '#9f291d', 5, 5, w - 10, 29);
    type(c, '1  P L A Y', 112, 21, 23, 194, pale);
    type(c, '100 ¥', 112, 70, 71, 200, ink, true);
    noise(c, w, h, 1100);
  });
  const grille = canvas(256, 88, (c, w, h) => {
    rect(c, '#110e18', 0, 0, w, h);
    for (let x = 5; x < w; x += 9)
      for (let y = 6; y < h; y += 10) {
        disk(c, '#514040', x, y, 3.8);
        disk(c, '#070610', x, y - 1, 3.6);
      }
  });
  const stripe = canvas(512, 278, (c, w, h) => {
    rect(c, '#130f1c', 0, 0, w, h);
    for (let x = 0; x < w; x += 12) rect(c, '#28232c', x, 0, 7, h);
    for (let j = 0; j < 3; j++)
      line(
        c,
        ['#c53e2a', '#ed8b3e', pale][j],
        12,
        0,
        123 + j * 18,
        232,
        123 + j * 18,
        360,
        60 + j * 18,
        w,
        60 + j * 18,
      );
    noise(c, w, h, 3200);
  });
  return { city, street, flyers, sign, image, label, glass, grille, soft, shadow, coin, stripe, rnd };
};
