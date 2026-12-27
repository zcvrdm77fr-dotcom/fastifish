// Local coordinate systems keep fins, hooks and the crown attached during jumps.
export const ink = '#102f3a',
  tau = Math.PI * 2;
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export function draw(c) {
  const fill = (f, s, w) => {
    if (f) {
      c.fillStyle = f;
      c.fill();
    }
    if (s) {
      c.strokeStyle = s;
      c.lineWidth = w;
      c.stroke();
    }
  };
  const p = (d, f, s, w = 2) => {
    const path = new Path2D(d);
    if (f) {
      c.fillStyle = f;
      c.fill(path);
    }
    if (s) {
      c.strokeStyle = s;
      c.lineWidth = w;
      c.stroke(path);
    }
  };
  const l = (d, s, w = 2) => p(d, null, s, w);
  const o = (x, y, a, b, f, s, w = 2, r = 0) => {
    c.beginPath();
    c.ellipse(x, y, a, b, r, 0, tau);
    fill(f, s, w);
  };
  const rect = (x, y, w, h, f) => {
    c.fillStyle = f;
    c.fillRect(x, y, w, h);
  };
  const grad = (y, h, ...colors) => {
    const g = c.createLinearGradient(0, y, 0, h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  return { p, l, o, rect, grad };
}
export function local(c, x, y, scale, angle, fn) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  fn();
  c.restore();
}
export function crown(c, x, y, size, angle) {
  local(c, x, y, size, angle, () => {
    const { p, l, o, grad } = draw(c);
    p(
      'M-28 1L-42 -37L-14 -24L-1 -54L15 -24L42 -38L28 1Z',
      grad(-53, 2, '#fff78a', '#ffbb1a', '#fb7a2c'),
      ink,
      5
    );
    for (const [a, b] of [
      [-42, -37],
      [-1, -54],
      [42, -38]
    ])
      o(a, b, 5.5, 5.5, '#ffde53', ink, 3);
    l('M-28 -7H28', '#fff4a8', 4);
    p('M-7 -21L0 -32L8 -21L0 -13Z', '#ff5343', ink, 2);
  });
}
const palettes = {
  kiiski: ['#615947', '#c9ad6a', '#bf8740'],
  taimen: ['#664849', '#ebb960', '#c87734'],
  rautu: ['#296587', '#ff7951', '#db3f45'],
  suurhauki: ['#18634c', '#77ca55', '#ef7737'],
  sarki: ['#8195a3', '#e5f4ec', '#ff7740'],
  ahven: ['#407f48', '#d0e85d', '#ff6b25'],
  hauki: ['#30654c', '#9cbd53', '#d6a440'],
  kuha: ['#5b6352', '#e1bf72', '#b28545'],
  siika: ['#6288a0', '#ecf6e5', '#84b4c5'],
  made: ['#503943', '#a88045', '#d18d41'],
  lohi: ['#546184', '#f69f94', '#9d6271'],
  kaksi: ['#4364b1', '#c4f6fd', '#ffb434'],
  jari: ['#075b67', '#55c885', '#ff6a30']
};
function scrap(c, id) {
  const { p, l, o, rect, grad } = draw(c);
  if (id === 'saapas') {
    p(
      'M-59 -70L28 -70L20 9C67 22 89 12 88 53L85 72L-69 72L-67 34Z',
      grad(-50, 50, '#436752', '#113c40'),
      ink,
      5
    );
    rect(-64, -72, 99, 15, '#edbb41');
    rect(-70, 58, 162, 16, ink);
    l('M-46 -38L-49 14', '#8ea57c', 7);
  } else if (id === 'tolkki') {
    p(
      'M-48 -65Q0 -79 49 -65L56 61Q0 77 -56 61L-30 20L-58 -5Z',
      grad(-77, 62, '#be9c7d', '#cb592e', '#813b2d'),
      ink,
      6
    );
    o(0, -65, 50, 12, '#dabb86', ink, 4);
    o(23, -65, 14, 7, ink);
    p('M-36 4L-1 -35L39 3L6 46Z', '#f4e3b2');
    l('M-23 23L32 0', '#923e29', 6);
    o(29, 35, 10, 12, '#6e3627');
    o(-22, -29, 6, 11, '#823523');
  } else if (id === 'tukki') {
    p('M-119 -42H101Q149 -4 102 39H-119Z', '#905336', ink, 5);
    o(-110, 0, 29, 41, '#e79150', ink, 5);
    o(-110, 0, 16, 28, null, '#955536', 4);
    l('M-57 -12L36 -20M0 16L84 12M-66 24L-33 21', '#412c2a', 7);
    p('M42 -35L70 -66L77 -59L67 -34', '#985035', ink, 5);
  } else {
    p('M-102 44L-49 -62L54 -64L109 45Q0 68 -102 44Z', '#4a9899bb', ink, 6);
    for (let i = 0; i < 7; i++)
      l('M' + (-96 + i * 24) + ' 42l49 -96M' + (-54 + i * 22) + ' -52l46 94', ink, 3);
    o(6, 5, 39, 23, '#18414c', ink, 6);
    l('M-24 -66Q0 -99 24 -66', ink, 5);
  }
}
export function fish(c, id, x, y, width, angle = 0, beat = 0) {
  local(c, x, y, width / 300, angle, () => {
    c.lineCap = c.lineJoin = 'round';
    if (!palettes[id]) return scrap(c, id);
    const { p, l, o, grad } = draw(c),
      [dark, mid, fin] = palettes[id];
    const boss = id === 'jari',
      tiger = boss || id === 'ahven' || id === 'kuha';
    const pike = id === 'suurhauki' || id === 'hauki';
    const thin = ['suurhauki', 'taimen', 'rautu', 'hauki', 'siika', 'kaksi', 'lohi', 'made'].includes(
      id
    );
    if (thin) c.scale(1, pike ? 0.79 : 0.76);
    const body = pike
      ? 'M-100 -12Q-86 -58 41 -52L80 -43L117 -17L151 -16L151 -5L117 3L156 5Q154 33 77 48Q26 74 -99 14Z'
      : 'M-89 -10C-43 -72 72 -97 126 -36Q144 -22 145 -8L124 3L142 16C118 64 18 90 -87 18L-112 12L-112 0Z';
    local(c, -92, 3, 1, 0.21 * Math.sin(beat), () => {
      p('M-3 -8Q-29 -45 -61 -41Q-63 -15 -48 3Q-65 19 -60 49Q-21 39 3 12Z', fin, ink, 6);
      l('M-52 -30L-25 -9M-35 22L-51 36', '#ffbc56', 4);
    });
    p(
      pike
        ? 'M-89 -28Q-127 -83 -85 -65L-34 -37Z'
        : tiger || id === 'kiiski'
          ? 'M-64 -33L-43 -70L-34 -58L-12 -90L-2 -72L28 -98L34 -75L61 -90L65 -49Z'
          : 'M-61 -36Q-25 -94 13 -84L32 -56Z',
      grad(-95, -31, '#ffbe40', fin),
      ink,
      5
    );
    p('M-46 27L-53 76Q-27 79 -9 48M27 50Q26 84 1 85L-8 52', fin, ink, 5);
    p(body, grad(-62, 58, dark, mid, '#ffefb0'), ink, 6);
    c.save();
    c.clip(new Path2D(body));
    p('M-116 -6Q-15 35 47 17Q118 12 156 -21L150 83L-53 79Z', '#fff2c0cc');
    if (tiger)
      for (let i = 0; i < 5; i++)
        local(c, -73 + 28 * i, -37 - 10 * i, 1, 0, () =>
          p('M-11 -7L12 -7Q9 36 -1 50Q-7 16 -11 -7', '#092e3d90')
        );
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 7; i++)
        o(-70 + 16 * i + j * 4, -7 + 10 * j, 3, 2.4, thin ? dark : '#ffffbbad');
    if (['taimen', 'rautu', 'kiiski', 'suurhauki', 'hauki'].includes(id)) {
      for (let i = 0; i < 26; i++)
        o(
          -80 + (i % 9) * 17 + (i % 2) * 6,
          -32 + Math.floor(i / 9) * 14 + 5 * Math.sin(i),
          pike ? 5 : 3.4,
          3,
          pike
            ? '#fff39c'
            : id === 'rautu'
              ? '#ffebc1'
              : id === 'taimen' && i % 3 === 1
                ? '#e73720'
                : ink
        );
    }
    l('M-55 -33Q15 -76 86 -53', '#fffde078', 4);
    p('M118 6L160 -23V31Z', '#763543');
    c.restore();
    l('M124 3Q98 25 86 8', ink, 5);
    l('M55 -6Q37 18 62 39', '#164343a8', 4);
    local(c, 23, 14, 1, 0.1 * Math.cos(beat), () => {
      p('M13 0Q-5 -2 -47 23Q-15 54 15 13', fin, ink, 4);
      l('M5 8L-26 24', '#ffca66', 4);
    });
    if (pike) c.translate(-12, 5);
    o(87, -19, 25, 26, '#fffeeb', ink, 5);
    o(93, -18, 14, 17, ink);
    o(97, -25, 5, 6, 'white');
    if (pike) c.translate(12, -5);
    if (id === 'suurhauki') {
      l('M64 -44L105 -48', ink, 7);
      p('M108 12L121 27L128 11L135 21L143 8Z', '#fff2c7', ink, 2);
    } else if (boss) {
      l('M68 -45L105 -51', ink, 8);
      p('M115 5Q133 3 151 25Q130 30 114 17Q90 42 73 19Q90 23 98 9Z', '#233443', ink, 3);
      crown(c, 72, -69, 0.96, 0.23);
    } else if (id === 'made') l('M120 32Q147 52 129 78', ink, 4);
    else if (id === 'kaksi') crown(c, 67, -67, 0.78, 0.14);
  });
}
export function picture(canvas, id) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, 320, 244);
  fish(c, id, 160, 139, 277, -0.14, 0.4);
}
