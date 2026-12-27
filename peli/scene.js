import { items, starter, spots } from './catalog.js';
import { sky, otherWater, movingWater, skiff, lure } from './waters.js';
import { crown, draw, ink, local, fish, clamp, tau } from './art.js?v=2';
import { level, WINDOW } from './physics.js?v=2';
const { sin, cos, PI } = Math;
const wobble = (s, i) => sin(s * 2 + i * 43);
function tree(c, x, y, size, color, light) {
  local(c, x, y, size, 0, () => {
    const { p, rect } = draw(c);
    rect(-3, -90, 6, 92, color);
    p(
      'M0 -151L-18 -105L-11 -107L-30 -76L-18 -80L-36 -53L-23 -56L-46 -17L-3 -26L42 -19L24 -56L35 -51L19 -83L29 -78L12 -110L18 -104Z',
      color
    );
    p(
      'M0 -148L-18 -105L-11 -107L-30 -76L-18 -80L-36 -53L-23 -56L-46 -17L-22 -30L-30 -31L-8 -63L-24 -58L-4 -87L-15 -84L-3 -113L-9 -110Z',
      light
    );
  });
}
function cabin(c, x, y) {
  local(c, x, y, 0.81, 0, () => {
    const { p, rect, l } = draw(c);
    rect(-71, -74, 15, 37, '#573e48');
    p('M-100 -42L-59 -72H14L50 -38V0H-100Z', '#ab4b34', ink, 3);
    rect(-96, -43, 75, 43, '#d6613a');
    for (let i = 0; i < 5; i++) l('M-98 ' + (-4 - 7 * i) + 'h144', '#793539', 2);
    p('M-110 -40L-78 -81H15L-17 -40Z', '#243443');
    l('M-110 -39H-17L15 -81L57 -39', '#ffe2ab', 6);
    rect(0, -32, 23, 32, '#502f31');
    rect(-77, -34, 32, 24, '#fee39a');
    rect(-74, -31, 26, 18, '#ffb239');
    l('M-61 -31v19M-73 -22h25', '#fffce4', 3);
    l('M-95 -36v35M-20 -36v35M43 -41V0', '#ffde99', 4);
  });
}
export function scenery(c, h, shore, water, spot = 'dock') {
  const { o, rect, p, l, grad } = draw(c);
  c.lineJoin = c.lineCap = 'round';
  rect(0, 0, 960, h, grad(0, shore, '#176480', '#48b9c9', '#ffd982', '#ff9b67'));
  const sx = 758,
    sy = shore - 71;
  const g = c.createRadialGradient(sx, sy, 7, sx, sy, 201);
  g.addColorStop(0, '#fff2a1');
  g.addColorStop(0.4, '#ffe175aa');
  g.addColorStop(1, '#ffb14d00');
  rect(500, 0, 460, shore, g);
  o(sx, sy, 67, 67, '#fff7bd');
  o(sx, sy, 77, 77, null, '#fff4bf72', 2);
  if (spot !== 'dock') sky(c, spot, shore);
  local(c, 0, shore, 1, 0, () => {
    p(
      'M0 -163q80 6 114 -17q35 -28 88 12l106 17H0M568 -126q95 1 152 -10q44 -7 60 -27q40 -22 77 19l103 -1v25Z',
      '#ffedb99c'
    );
    p('M0 -95Q110 -146 250 -80T487 -81Q573 -110 652 -80T820 -97Q924 -118 960 -100V0H0Z', '#7e8993');
    p('M0 -35Q144 -124 337 -67T704 -34T960 -65V0H0Z', '#456a79');
    for (let i = 0; i < 122; i++)
      tree(c, i * 8, 2, 0.19 + 0.1 * cos(i * 0.14) + 0.13 * sin(i * 8) ** 2, '#32636a', '#447676');
    for (let i = 0; i < 25; i++) {
      const x = (i * 53) % 230;
      tree(c, x, 2, 0.42 + 0.45 * sin(i) ** 2 + 0.4 * (1 - x / 230), '#154958', '#235969');
      if (i < 14)
        tree(c, 955 - i * 9, 2, 0.52 + 0.07 * sin(i * 3) + 0.45 * (1 - i / 14), '#214750', '#327375');
    }
    if (spot === 'dock' || spot === 'pike') cabin(c, 860, -6);
    p('M0 -25Q193 -41 265 -4Q310 -14 381 4H0ZM732 4Q850 -23 960 -24V6Z', ink);
  });
  if (spot !== 'dock') return otherWater(c, spot, water, h, shore);
  rect(
    0,
    shore,
    960,
    h - shore,
    grad(shore, h, '#4dd2ca', '#11969f', '#096684', '#06445a', '#042d41', '#052637')
  );
  rect(0, shore, 960, 4, '#fff7bc');
  for (let i = 0; i < 142; i++) {
    const t = (i + 1) / 143;
    const x = sx + sin(i * 18.34) * (26 + 73 * t);
    rect(
      x - 20,
      shore + (water - shore) * t,
      6 + 39 * (0.5 + 0.5 * cos(i * i)),
      1 + (i % 4),
      '#ffed9d' + (i % 2 ? '77' : 'be')
    );
  }
  for (let i = 0; i < 41; i++) {
    const y = shore + 1 + i * 3;
    rect(0, y, 351 - i * 6 + 39 * sin(i), 4, '#17546c7a');
    rect(861 + i * 1.5 + 30 * sin(i), y, 180, 4, '#18445d70');
  }
  for (let i = 0; i < 205; i++) {
    const k = (i * 161.034) % 957,
      y = shore + ((i * 73.33) % (h - shore));
    o(k, y, 6 + ((i * 173) % 51), 1.2 + (i % 3), i % 4 ? '#02354727' : '#98efe72e');
  }
  // Foreground, original plank details and mooring posts.
  local(c, 0, water, 1, 0, () => {
    p('M-10 -52L304 -52L442 5L367 30L0 75Z', '#082e429e');
    for (const x of [44, 284, 390]) {
      rect(x, -66, 26, 108, '#402a30');
      rect(x + 5, -68, 9, 108, '#824129');
      o(x + 12, 39, 29, 5, '#0e8d9b');
      l('M' + (x - 18) + ' 37h15m32 3h10', '#6ed6ce', 3);
    }
    p('M0 -63L407 -46V-17L0 12Z', '#603338', ink, 5);
    p('M0 -101L267 -101L413 -46L0 -16Z', '#da8543', ink, 6);
    for (let i = 0; i < 9; i++) {
      const x = 268 - i * 44;
      l('M' + x + ' -99l' + (141 - i * 9) + ' ' + (54 + i * 3.1), '#813c31', 4);
      l('M' + x + ' -96l' + (136 - i * 9) + ' ' + (51 + i * 3.1), '#ffbf6d', 3);
    }
    l('M0 -16L408 -45', '#ffbc65', 6);
    for (let i = 0; i < 10; i++) o(14 + 39 * i, -24 - 2.7 * i, 3, 2, '#693634');
    p('M17 -105v82l38 -5v-77Z', '#994630', ink, 4);
    o(36, -106, 20, 7, '#ffc471', ink, 4);
    for (let i = 0; i < 3; i++) l('M16 ' + (-89 + i * 7) + 'q20 8 41 0', '#ffcf81', 6);
    // The sauna neighbour in a towel and felt cap.
    local(c, 105, -93, 0.73, 0, () => {
      o(-5, -52, 32, 53, '#ee9460', ink, 5);
      p('M-37 -45H29L25 -2H-33Z', '#e7fff0', ink, 5);
      l('M-24 -40v30M-5 -39v30M14 -39v30', '#30bda8', 6);
      o(-2, -114, 27, 28, '#ffbb7c', ink, 5);
      o(20, -110, 10, 7, '#ff8650', ink, 3);
      o(10, -118, 3, 5, ink);
      p('M-37 -119Q-22 -184 17 -148L29 -125Z', '#ffdfa0', ink, 5);
      l('M-10 -92q21 8 30 -5', ink, 3);
      o(25, -78, 9, 17, '#ffb76a', ink, 4);
    });
  });
}
function reeds(c, x, y, flip, t) {
  local(c, x, y, 1, 0, () => {
    c.scale(flip, 1);
    const { p, l } = draw(c);
    for (let i = 0; i < 13; i++) {
      const j = i * 8,
        k = 37 + 67 * sin(i * 2) ** 2,
        w = 8 * sin(t * 1.3 + i * 0.3);
      p(`M${j} 0q-20 -54 ${-5 + w} ${-k}q-2 62 13 ${k}Z`, i % 3 ? '#073745' : '#18776b');
      if (i % 3 === 0) {
        l(`M${j} 0l${-30 + w} ${-k}`, '#264b35', 4);
        l(`M${j - 30 + w} ${-k}l-9 -25`, '#5e3b2b', 9);
      }
    }
  });
}
const defaultGear = starter().gear;
export function angler(c, x, y, r, gear = defaultGear) {
  const woman = gear.body === 'woman';
  const color = (slot) => items[gear[slot]][3];
  const skin = color('skin'),
    hair = color('hair'),
    coat = color('coat');
  const { p, l, o, grad } = draw(c);
  local(c, x, y, 1, 0, () => {
    // Ground contact stays in deck coordinates. Only the torso pivots above the hips.
    o(2, 1, 91, 13, '#6a292c7d');
    p('M-33 -93L1 -85L-13 -21H-58ZM7 -86L42 -88L57 -19L12 -20Z', '#104053', ink, 6);
    for (const k of [-61, 9])
      local(c, k, 0, 1, 0, () => {
        p('M1 -39H48V-21Q76 -19 68 0H-1Z', '#163345', ink, 5);
        l('M2 -37H48', '#f6bc42', 7);
        l('M1 -4H65', '#497284', 4);
      });
    local(c, 0, -83, 1, r.lean, () => {
      if (woman) {
        p(
          'M-24 -172Q-84 -197 -75 -149C-75 -114 -126 -126 -105 -63Q-101 -79 -90 -79Q-58 -72 -48 -113Z',
          hair,
          ink,
          6
        );
        l('M-75 -134l21 6', coat, 8);
      }
      p('M-39 -123Q-87 -103 -79 -34L-45 -23Z', '#317d76', ink, 6);
      p(
        'M-30 -119C-72 -90 -50 -28 -52 -2Q-4 12 50 -5Q54 -42 29 -94Z',
        grad(-120, 0, '#ffed99', coat, coat),
        ink,
        6
      );
      l('M-44 -20L-35 -82M-8 -1L-14 -86', '#1d365777', 6);
      p('M-57 -92Q-88 -99 -77 -129L-18 -115L-12 -82Z', coat, ink, 5);
      if (gear.coat === 'polar') l('M-48 -57l21 15 23 -19 44 14', '#8ef7ed', 12);
      if (gear.coat === 'wave') l('M-51 -21L43 -22', '#e5ffbd', 8);
      // The face and outfit are the same in the preview and in play.
      o(0, -144, 54, 50, skin, ink, 6);
      if (!woman) {
        p('M-53 -154Q-70 -77 8 -76Q66 -83 60 -134Q15 -116 -20 -143L-33 -168Z', hair, ink, 5);
        l('M-11 -105Q-7 -94 -1 -92M6 -99L10 -93', '#ffefbb52', 5);
      } else {
        p('M-54 -179L26 -191Q8 -160 -12 -151L-27 -116Q-59 -111 -54 -179Z', hair, ink, 4);
        l('M2 -165l-5 -5m42 7-5 -8', ink, 4);
        o(8, -120, 9, 5, '#fb71619c');
      }
      o(-36, -141, 14, 16, skin, ink, 4);
      o(13, -151, 12, 16, '#fff9dc', ink, 3);
      o(18, -149, 5, 9, ink);
      o(42, -151, 9, 15, '#fff9dc', ink, 3);
      o(46, -149, 4, 8, ink);
      o(36, -134, 23, 13, '#ff8555', ink, 4);
      if (!woman)
        p('M6 -122Q21 -132 34 -119Q48 -131 63 -116Q49 -104 34 -115Q22 -103 6 -122Z', hair, ink, 3);
      l('M25 -106q10 9 18 -2', '#fffad8', 4);
      if (gear.hat === 'crown') {
        p('M-55 -158Q-49 -225 0 -208Q46 -207 49 -174Q-3 -166 -8 -177Z', hair, ink, 5);
        crown(c, -5, -183, 1.42, -0.09);
      } else if (gear.hat === 'cap') {
        p('M-59 -168Q-60 -216 -14 -217Q28 -221 46 -180Z', color('hat'), ink, 6);
        p('M-21 -178Q44 -190 93 -169Q84 -154 28 -167Z', '#397bad', ink, 5);
        o(9, -194, 10, 10, '#f9d83d', ink, 3);
      } else {
        p('M-62 -165Q-72 -220 -15 -226Q26 -233 46 -183Z', '#de4530', ink, 6);
        o(-31, -222, 16, 16, '#ffd749', ink, 5);
        p('M-66 -182Q-32 -191 51 -190L54 -166L-62 -158Z', color('hat'), ink, 5);
        for (let i = 0; i < 8; i++) l('M' + (-56 + i * 14) + ' -179l2 11', '#ff9d39', 4);
      }
      l('M-40 -114Q-64 -113 -54 -85L-30 -71', '#ffc355', 6);
      l('M-23 -64Q-19 -16 44 -32L64 -47', ink, 44);
      l('M-23 -64Q-19 -16 44 -32L64 -47', coat, 32);
      l('M-28 -60Q-17 -26 18 -31', '#ffffff69', 7);
    });
    const { hx, hy, tx, ty, cx, cy } = r;
    const stick = `M${hx - 24} ${hy + 26}L${hx} ${hy}Q${cx} ${cy} ${tx} ${ty}`;
    l(stick, ink, 10);
    l(stick, color('rod'), gear.rod === 'basic' ? 4 : 6);
    o(hx + 4, hy + 20, 17, 17, color('reel'), ink, 5);
    o(hx + 4, hy + 20, 7, 7, ink);
    o(hx, hy, 18, 14, skin, ink, 5);
    o(tx, ty, 5, 5, '#fcd575', ink, 3);
  });
}
// Analytic positions make a complete cast and a jump reproducible frame by frame.
export function pose(frame, water) {
  const t = frame.t,
    r = frame.round,
    f = frame.fight;
  const spot = frame.spot || r?.spot || 'dock';
  const ice = spots[spot].water === 'ice';
  const elapsed = r?.phase === 'wait' ? (frame.now - r.cast) / 1000 : 10;
  const cast = r?.phase === 'wait' ? clamp(elapsed / 0.63) : 1;
  const windup = sin(PI * clamp(cast / 0.58));
  const pull = f ? clamp(f.tension / 100) : 0.06;
  const mass = f ? clamp(f.grams / 14000) : 0;
  const lean = windup * -0.31 - pull * 0.17 + 0.035 * sin(t * 2.15);
  const hx = 66 * cos(lean) + 47 * sin(lean),
    hy = -83 + 66 * sin(lean) - 47 * cos(lean);
  const tension = pull * (0.73 + 0.45 * mass);
  const tx = ice ? 278 + 8 * tension - 18 * windup : 302 + 32 * tension - 198 * windup,
    ty = ice ? -126 + 70 * tension - 60 * windup : -269 + 113 * tension - 66 * windup + 3 * sin(t * 3);
  const cx = ice ? hx + 114 : hx + 98 - 101 * windup,
    cy = ice ? -150 + 10 * tension - 40 * windup : -292 + 28 * tension - 48 * windup;
  const foot = water - 55 + (spot === 'pike' ? 4 * sin(t * 2) : 0),
    x = 256;
  const fly = clamp((cast - 0.21) / 0.79);
  const retrieve = spot === 'pike' || spot === 'rapid';
  const target = ice ? 558 : retrieve ? 829 - 189 * clamp(elapsed / 3.3) : 712 + 8 * sin(t * 1.3);
  const bite = r?.phase === 'wait' ? (frame.now - r.bite) / 1000 : -9;
  let bx = target,
    by = water + 5 * sin(t * 4.3);
  if (r?.phase === 'ready') {
    // Rest the float below the rod tip, exactly where the cast starts.
    bx = x + tx;
    by = foot + ty + 70;
  } else if (cast < 1) {
    bx = x + tx + (target - x - tx) * fly;
    by = foot + ty + 70 + (water - foot - ty - 70) * fly - (ice ? 30 : 490) * fly * (1 - fly);
  } else if (bite > -0.82) by += bite >= 0 ? 30 : 14 * sin(bite * 22);
  if (r?.phase === 'wait' && r.teased && cast === 1 && bite < 0)
    by -= sin(PI * clamp((frame.now - r.twitch) / 380)) * 41;
  if (f && !ice) bx = 735 - 146 * level(f) + sin(t * 3) * 25;
  const jumpTime = f ? (((f.at - f.started) % 3040) - 540) / (mass >= 5000 / 14000 ? 1450 : 920) : -1;
  const jump = clamp(jumpTime);
  const jy = water - 4 * jump * (1 - jump) * (139 + mass * 94);
  const jx = bx - (ice ? 20 : 59) * sin(jump * tau);
  const slack = f ? Math.max(1, (54 - f.tension) * 0.91) : cast < 1 || r?.phase === 'ready' ? 12 : 85;
  return {
    x,
    foot,
    hx,
    hy,
    tx,
    ty,
    cx,
    cy,
    lean,
    bx,
    by,
    bite,
    cast,
    jx,
    jy,
    jumpTime,
    jump,
    slack,
    mass
  };
}
export function pond(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  const bg = document.createElement('canvas'),
    b = bg.getContext('2d');
  let h,
    water,
    shore,
    scale,
    shift,
    previous = 0,
    previousJump = -1;
  const fx = [];
  let shake = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previousState,
    spot = 'dock';
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1, 1440 / width);
    canvas.width = bg.width = Math.round(width * ratio);
    canvas.height = bg.height = Math.round(height * ratio);
    h = clamp((960 * height) / width, 475, 1310);
    scale = canvas.height / h;
    if (canvas.width / scale > 960) scale = canvas.width / 960;
    shift = (canvas.width - 960 * scale) / 2;
    h = canvas.height / scale;
    water = h * 0.7;
    shore = water - 157;
    b.setTransform(scale, 0, 0, scale, shift, 0);
    scenery(b, h, shore, water, spot);
    c.lineCap = c.lineJoin = 'round';
    // Avoid a transparent frame if rotation clears the backing store between ticks.
    if (previousState) frame(previousState);
    else c.drawImage(bg, 0, 0);
  }
  function burst(x, y, n, confetti = false) {
    if (reduced) n = 5;
    for (let i = 0; i < n; i++) {
      const speed = Math.random();
      fx.push({
        x,
        y,
        vx: (Math.random() - 0.5) * (confetti ? 685 : 425),
        vy: -82 - speed * (confetti ? 579 : 457),
        color: confetti
          ? ['#ffd12e', '#ff6640', '#8bf566', '#fdf8c4'][i % 4]
          : i % 2
            ? '#f7ffef'
            : '#8af9f4',
        age: 0,
        confetti
      });
    }
    if (fx.length > 130) fx.splice(0, fx.length - 130);
  }
  function hit(big = false, confetti = false, x = 680) {
    if (!reduced) shake = big ? 10 : 4;
    burst(x, water, big ? 62 : 27, confetti);
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const { o, p, l, rect } = draw(c);
  function frame(state) {
    previousState = state;
    if (!water) return;
    const { t, round: r, fight: f } = state,
      dt = clamp(t - previous, 0, 0.06);
    previous = t;
    const pack = state.pack;
    const here = pack?.spot || 'dock';
    if (spot !== here) {
      spot = here;
      scenery(b, h, shore, water, spot);
      fx.length = 0;
    }
    const gear = pack?.gear || defaultGear;
    const ice = spots[spot].water === 'ice';
    const a = pose({ ...state, spot }, water);
    c.drawImage(bg, 0, 0);
    c.save();
    c.setTransform(scale, 0, 0, scale, shift, 0);
    if (shake > 0.2) {
      c.translate(shake * sin(t * 156), shake * cos(t * 135));
      shake *= 0.78;
    }
    if (spot !== 'dock') movingWater(c, spot, t, water, shore);
    if (!ice && !reduced) {
      // Fish move in small shoals below the surface. These never reveal the draw.
      c.save();
      c.fillStyle = '#07394b';
      for (let i = 0; i < 6; i++) {
        const d = i % 2 ? 1 : -1;
        const x = ((t * (32 + (i % 3) * 5) + i * 227) % 1250) - 140;
        const y = water + (h - water) * (0.29 + 0.085 * i) + sin(t * 1.6 + i) * 7;
        c.save();
        c.translate(d === 1 ? x : 960 - x, y);
        c.scale(d * (0.7 + i * 0.08), 0.8);
        c.globalAlpha = 0.22 - i * 0.019;
        c.beginPath();
        c.ellipse(0, 0, 38, 10, 0, 0, tau);
        const flick = sin(t * 7 + i) * 6;
        c.moveTo(-26, 0);
        c.lineTo(-53, -12 + flick);
        c.lineTo(-50, 12 + flick);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();
    }
    if (spot === 'pike') skiff(c, a.foot + 55, t);
    if (spot === 'dock') {
      // Smoke rings and a small flock, behind the cast.
      for (let i = 0; i < 5; i++) {
        const q = (i * 0.21 + t * 0.12) % 1;
        o(
          809 - q * 50 + sin(q * 10) * 6,
          shore - 68 - 99 * q,
          6 + q * 12,
          8 + q * 10,
          'rgba(255,244,218,' + 0.35 * (1 - q) + ')'
        );
      }
      for (let i = 0; i < 3; i++) {
        const x = 120 + ((t * 13 + i * 55) % 640),
          y = shore - 167 + (i % 2) * 20 + sin(t * 0.7 + i) * 8;
        l(`M${x} ${y}q11 ${-10 + sin(t * 4 + i) * 5} 20 1q8 -11 17 -2`, '#254751', 3);
      }
      for (let i = 0; i < 29; i++) {
        const x = 420 + ((i * 137) % 540),
          y = shore + 12 + ((i * 69) % 198);
        c.globalAlpha = 0.4 + 0.37 * wobble(t, i);
        o(x, y, 6 + 5 * sin(t * 2 + i), 2, '#ffffe0');
      }
      c.globalAlpha = 1;
    }
    if ((r?.phase === 'wait' && a.cast === 1) || f)
      for (let i = 0; i < 2; i++) {
        const k = (t * 0.85 + i * 0.5) % 1;
        o(
          a.bx,
          water + 6,
          10 + 85 * k,
          4 + 12 * k,
          null,
          'rgba(173,255,255,' + (0.9 - 0.9 * k) + ')',
          3
        );
      }
    angler(c, a.x, a.foot, a, gear);
    const showing = !r || r.phase === 'done';
    const airborne = f && a.jumpTime >= 0 && a.jumpTime < 1;
    const endX = airborne ? a.jx + 46 * sin(PI * a.jump) : a.bx,
      endY = airborne ? a.jy : a.by;
    if (!showing) {
      const fromX = a.x + a.tx,
        fromY = a.foot + a.ty;
      const line = `M${fromX} ${fromY}Q${(fromX + endX) * 0.5 - a.slack} ${(fromY + endY) * 0.5 + a.slack} ${endX} ${endY}`;
      l(line, '#193542aa', 4);
      l(line, items[gear.line][3], gear.line === 'nylon' ? 1.8 : 3);
    }
    if (showing) {
      const j = sin(t * 1.6);
      o(681, water + 4, 148, 19, '#00354a66');
      for (let k = 0; k < 8; k++)
        o(
          645 + cos(k * 3) * 159,
          water - 36 - ((k * 193) % 110) + 9 * sin(t * 2 + k),
          4 + (k % 4),
          7 + (k % 5),
          '#cffffc',
          null,
          0,
          k * 0.3
        );
      fish(
        c,
        spot === 'dock' ? 'jari' : spots[spot].target,
        683,
        water - 144 + j * 12,
        333,
        -0.28 + 0.07 * cos(t * 1.6),
        t * 3
      );
      for (let k = 0; k < 8; k++) {
        const d = (k - 3.5) * 32,
          side = Math.sign(d),
          lift = 10 + 12 * (1 + sin(k * 5 + t * 4));
        const start = 681 + d;
        l(`M${start} ${water - 3}q${side * 5} -11 ${side * 17} -${lift}`, '#cbfff5', 5);
        o(start + side * 22, water - lift - 11, 4, 6, '#cbfff5', null, 0, side * 0.54);
      }
    } else if (!f) {
      if (spot !== 'dock' && a.bite < 0)
        lure(c, spot, a.bx, a.by, 0.27 * sin(t * 5) + (a.cast < 1 ? -1 : 0), 1.2);
      else if (a.bite < 0)
        local(c, a.bx, a.by, 1, 0.12 * sin(t * 4), () => {
          l('M0 -62V16', ink, 6);
          l('M0 -62V-31', '#ff6429', 3);
          o(0, -13, 15, 23, '#fff5d5', ink, 3);
          p('M-15 -13A15 23 0 0 1 15 -13Z', '#ff4826', ink, 3);
          rect(-15, -10, 30, 7, '#ff5b27');
        });
      if (a.bite >= 0 && a.bite < WINDOW / 1000) {
        for (let i = 0; i < 8; i++)
          local(c, a.bx, water - 65, 1, (i * tau) / 8 + t * 0.3, () => l('M0 -54V-74', '#ffe448', 7));
      }
    } else {
      o(a.bx, water + 22, 75, 16, '#033d56b0');
      if (airborne) fish(c, f.id, a.jx, a.jy, 119 + a.mass * 86, (a.jump - 0.5) * 1.44, t * 8);
      else {
        p(`M${a.bx - 51} ${water + 1}q47 -12 64 -46l-5 45Z`, '#176270', ink, 3);
        l(`M${a.bx - 65} ${water + 2}q33 -6 99 0`, '#c6fff7', 6);
      }
      if (previousJump < 1 && previousJump >= 0 && a.jumpTime >= 1) {
        hit(true, false, a.bx);
        state.splash?.();
      }
    }
    if (f) {
      // A second tension indicator follows the float as the fish changes direction.
      const k = clamp(f.tension / 100, 0, 1),
        w = (f.widen || 0) / 100;
      c.save();
      c.translate(a.bx, water + 12);
      c.scale(1, 0.38);
      for (const [start, end, color, width] of [
        [0, 1, '#03253599', 16],
        [0.3 - w, 0.74 + w, '#68ffbc', 12],
        [k - 0.017, k + 0.017, '#fff5b0', 24]
      ]) {
        c.beginPath();
        c.arc(0, 0, 97, PI * (1 + start), PI * (1 + end));
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      }
      c.restore();
    }
    previousJump = a.jumpTime;
    if (!ice)
      for (let i = 0; i < 3; i++) {
        const x = 156 + 48 * cos(t * 3 + i * 8),
          y = a.foot - 238 + sin(t * 4 + i) * 39;
        o(x, y, 5, 3, ink);
        o(x - 4, y - 4, 5, 3, '#fffcc5');
        o(x + 4, y - 4, 5, 3, '#fefddd');
        l(`M${x + 2} ${y}l5 4`, ink, 1.4);
      }
    for (let i = fx.length - 1; i >= 0; i--) {
      const q = fx[i];
      q.age += dt;
      q.x += q.vx * dt;
      q.vy += 850 * dt;
      q.y += q.vy * dt;
      if (q.y > water + 24 || q.age > 2) {
        fx.splice(i, 1);
        continue;
      }
      if (q.confetti) local(c, q.x, q.y, 1, q.age * 8, () => rect(-5, -8, 10, 16, q.color));
      else o(q.x, q.y, 4, 7, q.color, null, 0, q.vx * 0.008);
    }
    if (!ice) {
      reeds(c, 0, h, 1, t);
      reeds(c, 960, h, -1, t);
    }
    c.restore();
  }
  return { frame, hit, resize };
}
