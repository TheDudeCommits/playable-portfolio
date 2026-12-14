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
  let grain;
  function noise(c, w, h, count) {
    if (!grain) {
      grain = document.createElement('canvas');
      grain.width = grain.height = 192;
      const g = grain.getContext('2d');
      for (let i = 0; i < 3720; i++)
        rect(g, i % 2 ? '#eefeff13' : '#11051a28', rnd() * 192, rnd() * 192, 1 + rnd() * 1.7, 1 + rnd());
    }
    c.save();
    c.globalAlpha = Math.min(1, (count * 10) / (w * h));
    c.fillStyle = c.createPattern(grain, 'repeat');
    c.fillRect(0, 0, w, h);
    c.restore();
  }
  function image(p, i) {
    const a = p.color;
    return canvas(560, 420, (c, w, h) => {
      rect(c, gradient(c, 290, '#0b1041', '#56365c', a), 0, 0, w, h);
      for (let j = 0; j < 105; j++) disk(c, pale, rnd() * w, rnd() * 166, rnd() * 1.5);
      if (i === 3) {
        // A title-specific star field for stick cabinets with no cover.
        glow(c, 241, 231, 209, a, 0.79);
        const radius = 116;
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.lineWidth = k % 2 ? 3 : 6;
          c.strokeStyle = k % 2 ? pale : a;
          c.arc(280, 204, radius + k * 10, 0.464 * k, Math.PI * 1.37 + 0.474 * k);
          c.stroke();
        }
        for (let j = 0; j < 112; j++) {
          const r = 163 + rnd() * 156,
            angle = rnd() * Math.PI * 2;
          const x = 280 + r * Math.cos(angle),
            y = 204 + r * Math.sin(angle);
          line(c, j % 2 ? pale : a, 1.6, x, y, x + 20 * Math.cos(angle), y + 20 * Math.sin(angle));
        }
        type(c, Array.from(p.title)[0].toUpperCase(), 286, 201, 208, 197, ink, true);
        type(c, Array.from(p.title)[0].toUpperCase(), 277, 192, 208, 197, pale, true);
      } else if (i % 3 === 0) {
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
      type(c, short(p.title).toUpperCase(), 280, 49, 38, 475, pale, true);
      noise(c, w, h, 3900);
    });
  }
  const short = (s) => (s.length > 28 ? s.slice(0, 27) + '…' : s);
  function sign(title) {
    return canvas(1536, 320, (c, w, h) => {
      rect(c, '#160d0d', 0, 0, w, h);
      for (let i = 0; i < h; i += 13) rect(c, '#281015', 0, i, w, 4);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      let lineText = short(title);
      c.font = 'italic 900 204px "Georgia",serif';
      for (const [width, shade, blur] of [
        [15, '#7e0918', 36],
        [10, '#ff2135', 14],
        [6, '#ff4c64', 9],
        [2.5, '#ffe7b2', 4],
      ]) {
        c.lineWidth = width;
        c.shadowBlur = blur;
        c.strokeStyle = shade;
        c.shadowColor = '#ff1225';
        c.strokeText(lineText, w / 2, 128, 1320);
      }
      c.font = 'bold 42px sans-serif';
      c.fillStyle = '#ffbe67';
      c.shadowColor = '#ff3614';
      c.shadowBlur = 18;
      c.fillText('ゲ  ー  ム    セ  ン  タ  ー', w / 2, 270);
      for (const y of [264, 275]) {
        line(c, '#ff562f', 4, 230, y, 500, y);
        line(c, '#ff562f', 4, 1036, y, 1306, y);
      }
    });
  }
  function marquee(p, index, picture) {
    const k = index % 4;
    return canvas(1024, 238, (c, w, h) => {
      const a = p.color,
        warm = k === 0 || k === 3,
        base = warm ? '#f4deae' : '#151528';
      rect(c, gradient(c, h, base, warm ? '#ffe8bd' : '#38295e', base), 0, 0, w, h);
      for (let s = 0; s < 2; s++) {
        c.save();
        if (s) {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(242, 0);
        c.lineTo(140, h);
        c.lineTo(0, h);
        c.closePath();
        c.clip();
        if (s) {
          c.scale(-1, 1);
          c.translate(-244, 0);
        }
        c.drawImage(
          picture,
          0,
          picture.height * 0.207,
          picture.width,
          picture.height * 0.622,
          0,
          0,
          274,
          238,
        );
        c.restore();
        c.save();
        if (s) {
          c.translate(w, 0);
          c.scale(-1, 1);
        }
        for (let i = 0; i < 3; i++) line(c, [ink, a, '#f7b249'][i], 9, 239 + i * 9, 0, 137 + i * 9, h);
        if (k === 0)
          for (let j = 0; j < 14; j++)
            for (let i = 0; i < 3; i++) rect(c, (j + i) % 2 ? ink : pale, j * 15, 191 + i * 15, 15, 15);
        c.restore();
      }
      for (let y of [3, h - 9]) rect(c, warm ? '#552a18' : a, 0, y, w, 6);
      const title = short(p.title).toUpperCase();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.font =
        (k === 0 ? 'italic ' : '') +
        '1000 ' +
        (title.length > 10 ? 111 : 139) +
        'px "Arial Black", Impact, Arial, sans-serif';
      const max = title.length > 10 ? 714 : 616;
      const print = (x, y, col, r = 0) => {
        c.fillStyle = c.strokeStyle = col;
        c.lineWidth = r;
        if (r) c.strokeText(title, x, y, max);
        else c.fillText(title, x, y, max);
      };
      print(520, 132, ink, 13);
      print(514, 121, warm ? ink : a, 14);
      print(514, 121, warm ? pale : '#12132b', 6);
      print(514, 121, warm ? '#a92522' : '#fff2cc');
      type(
        c,
        '★   ' +
          (p.kind === 'game' ? 'A R C A D E   S E R I E S' : 'S T U D I O   S E R I E S') +
          '     ' +
          String(index + 1).padStart(2, '0') +
          '   ★',
        512,
        26,
        16,
        407,
        warm ? ink : pale,
      );
      noise(c, w, h, 23360);
    });
  }
  function jacket(p, i, cover) {
    return canvas(384, 768, (c, w, h) => {
      rect(c, '#171425', 0, 0, w, h);
      c.save();
      c.beginPath();
      c.moveTo(0, 140);
      c.lineTo(w, 22);
      c.lineTo(w, 391);
      c.lineTo(0, 594);
      c.closePath();
      c.clip();
      c.drawImage(cover, -135, 28, 648, 534);
      c.restore();
      for (let j = 0; j < 4; j++) {
        const y = 611 + 22 * j;
        line(c, [p.color, pale, '#bd5a27', p.color][j], 14, -10, y, w + 12, y - 205);
      }
      type(c, short(p.title).toUpperCase(), 184, 674, 52, 322, pale, true);
      type(c, '0' + (1 + i) + '  •  100  YEN', 184, 723, 17, 220, p.color);
      for (let j = 0; j < 1000; j++) {
        const x = rnd() * w,
          y = rnd() * h;
        rect(c, '#efdfbd19', x, y, 1, rnd() * 13);
      }
      noise(c, w, h, 18711);
    });
  }
  const slogans = {
    hifi: ['S T E R E O    •    H I – F I', '#2e2726', '#dcbc85'],
    rail: ['東  京   •   み  ど  り  の  窓  口', '#265044', '#dbc997'],
    hobby: ['星 空  ホ ビ ー   •   H O B B Y   C L U B', '#eef0d4', '#203465'],
    price: ['玩 具    ¥  2 8 0 0', '#f7dd99', '#af2c16'],
    gacha: ['★   カ プ セ ル   •   100 円   ★', '#c02419', '#ffe8be'],
    monitor: [
      'POWER     ▪     RGB      MONITOR    15.7 kHz          ◉   HOLD        ◉   COLOR',
      '#131112',
      '#dfbc93',
    ],
    exit: ['←   出 口      E X I T', '#14352a', '#ffeec9'],
    number: ['営業中', '#a5291c', '#ffdda1'],
    warning: ['⚡', '#fbc055', ink],
    plate: ['T O K Y O', '#efd4ac', ink],
    dial: ['120', '#171526', '#ffda8a'],
    push: ['PUSH', '#fd4b15', '#fff6bc'],
    mark: ['R', '#1e181b', '#fab946'],
    house: ['お忘れ物にご注意', '#164041', '#f6e5b8'],
    notice: ['両 替 機   ▸    C H A N G E', '#7d241b', '#fff0d0'],
    soda: ['アイスコールド    冷たい', '#c32321', pale],
    digits: ['¥   1 2 0', '#130e0c', '#ef6d1d'],
    exchange: ['¥    C H A N G E', '#ffa059', '#5b2015'],
    spine: ['●    GAME   JOURNAL       1993.  07       ■    VOL.  3', '#ded2a1', '#39292c'],
    serial: ['JP   •   3921-14      15.7 kHz', '#16141b', '#e1c395'],
  };

  function label(name) {
    if (name === 'cloth')
      return canvas(420, 584, (c, w, h) => {
        rect(c, '#122335', 0, 0, w, h);
        for (let i = 0; i < 61; i++) rect(c, i % 6 ? '#aeaeae' : '#555473', i * 7, 0, i % 6 ? 2 : 5, h);
        noise(c, w, h, 18000);
      });
    if (name === 'soda2')
      return canvas(364, 442, (c, w, h) => {
        rect(c, '#ad251b', 0, 0, w, h);
        disk(c, '#ffe2ac', 170, 210, 123);
        for (let j = 0; j < 13; j++)
          line(c, j % 2 ? '#ff9526' : '#ee2c1c', 19, 0, 185 + 32 * j, 354, -23 + 32 * j);
        c.save();
        c.translate(190, 221);
        c.rotate(-0.291);
        type(c, 'SODA', 2, 8, 115, 330, '#731721', true);
        type(c, 'SODA', 0, 0, 115, 326, pale, true);
        c.restore();
        type(c, 'ミ ッ ク ス ソ ー ダ', 182, 364, 30, 320, pale);
        type(c, '1 9 8 9      /      東  京', 182, 409, 18, 215, pale);
        noise(c, w, h, 9314);
      });
    if (name.startsWith('can'))
      return canvas(64, 128, (c, w, h) => {
        rect(c, ['#c82616', '#ef9a27', '#17498b', '#e8ddb6', '#267449'][+name.at(-1)], 0, 0, w, h);
        disk(c, pale, 32, 55, 27);
        type(c, ['梅', '橙', '氷', '茶', '緑'][+name.at(-1)], 31, 56, 36, 53, ink);
        type(c, 'SAKE', 32, 102, 12, 57, pale);
      });
    if (name.startsWith('deck'))
      return canvas(768, 282, (c, w, h) => {
        const k = +name.at(-1);
        rect(c, ['#cc893d', '#152842', '#b6b8a2', '#175345'][k], 0, 0, w, h);
        for (let i = 0; i < 4; i++) {
          line(
            c,
            [ink, pale, '#b32c16', ink][i],
            9,
            -5,
            263 - i * 12,
            182,
            263 - i * 12,
            266,
            202 - i * 12,
            w,
            202 - i * 12,
          );
          line(c, [ink, pale, '#b32c16', ink][i], 6, 0, 16 + i * 8, w, 16 + i * 8);
        }
        for (let s = 0; s < 2; s++) {
          type(c, s ? 'P L A Y E R   2' : 'P L A Y E R   1', 174 + s * 393, 69, 16, 193, pale);
          if (k === 0)
            for (let j = 0; j < 18; j++)
              for (let x = 0; x < 2; x++)
                rect(c, (j + x + s) % 2 ? pale : ink, 2 + j * 43, 111 + x * 32, 43, 32);
        }
        noise(c, w, h, 8720);
      });
    if (name === 'dialRadio')
      return canvas(480, 98, (c, w, h) => {
        rect(c, '#291711', 0, 0, w, h);
        for (let k = 1; k < 100; k++) rect(c, '#e6b86c', k * 4.8, 16, 2, k % 5 ? 14 : 28);
        type(c, 'FM   76   80    84    88     90  MHz', 240, 71, 26, 430, '#feb656');
        rect(c, '#fa4416', 342, 9, 4, 77);
      });
    if (name === 'coin' || name === 'service' || name.startsWith('guide')) {
      const coin = name === 'coin',
        guide = name.startsWith('guide');
      return canvas(512, guide ? 92 : 218, (c, w, h) => {
        rect(c, '#f2d9a4', 0, 0, w, h);
        rect(c, '#9d2f21', 5, 6, w - 10, h * 0.29);
        type(
          c,
          coin
            ? '1    P   L   A   Y'
            : guide
              ? '遊 び 方     P L A Y    G U I D E'
              : '製 造 番 号     •     S E R V I C E',
          256,
          h * 0.177,
          h * 0.2,
          468,
          pale,
        );
        type(
          c,
          coin
            ? '100 円'
            : guide
              ? [
                  '◀   DRIVE   ▶    GAS    /    BRAKE',
                  '◀   MOVE   ▶     1   2   3   ACTION',
                  'TRACK BALL   •   SELECT   •   START',
                  '1P     PUSH   START      2P',
                ][+name.at(-1)]
              : 'AC 100V    •   50 / 60 Hz',
          256,
          h * 0.66,
          h * (coin ? 0.64 : 0.31),
          455,
          ink,
          true,
        );
        if (!coin && !guide) type(c, 'NO.    1 8 1 9 3     –     S E R I E S  4', 256, 194, 23, 401, ink);
        noise(c, w, h, 8000);
      });
    }
    const [word, bg, fg] = slogans[name] || ['TOKYO', '#1e1729', pale];
    if (name === 'manga' || name === 'coffee')
      return canvas(72, 432, (c, w, h) => {
        const str = name === 'coffee' ? '珈琲' : '漫画文庫';
        rect(c, name === 'coffee' ? '#7a2813' : '#bf1a15', 0, 0, w, h);
        for (let i = 0; i < str.length; i++)
          type(c, str[i], 36, ((i + 0.5) * h) / str.length, 65, 65, pale);
      });
    if (name === 'redLamp')
      return canvas(208, 310, (c) => {
        rect(c, '#ed5423', 0, 0, 208, 310);
        type(c, '祭', 106, 143, 190, 187, '#3c1110');
        line(c, '#481316', 5, 26, 253, 180, 253);
      });
    const v = name === 'number';
    const w = v ? 206 : 486,
      h = v ? 351 : name === 'monitor' ? 36 : 145;
    return canvas(w, h, (c) => {
      rect(c, bg, 0, 0, w, h);
      c.lineWidth = 4;
      c.strokeStyle = fg;
      c.strokeRect(7, 7, w - 14, h - 14);
      if (v) {
        for (let k = 0; k < 3; k++) type(c, word[k], 103, 66 + 107 * k, 91, 147, fg);
      } else type(c, word, w / 2, h * 0.51, h * 0.61, w * 0.88, fg);
      noise(c, w, h, 2911);
    });
  }
  function mount(img) {
    // Keep the whole cover visible, including portrait screenshots.
    return canvas(960, 693, (c, w, h) => {
      const s = Math.min(w / img.width, h / img.height);
      rect(c, '#0b0912', 0, 0, w, h);
      c.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
    });
  }
  return { label, marquee, jacket, sign, image, mount };
};
