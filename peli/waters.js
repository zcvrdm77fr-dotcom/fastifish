import { draw, ink, local } from './art.js?v=2';

const { sin, cos } = Math;
const skies = {
  bay: ['#225597', '#67c6eb', '#fff0cd', '#ecc0c5'],
  north: ['#0c193c', '#233d81', '#984aa2', '#f09794'],
  pike: ['#3b246c', '#bd4a8f', '#ff8062', '#ffd37e'],
  rapid: ['#136891', '#72d9dc', '#f9f7b3', '#ffc994']
};
export function sky(c, spot, shore) {
  const { grad, rect, p, o } = draw(c);
  const twilight = spot === 'north' || spot === 'pike';
  rect(0, 0, 960, shore + 1, grad(0, shore, ...skies[spot]));
  if (twilight) {
    for (let i = 0; i < 78; i++)
      o((i * 177.37) % 960, (((i * 127) % 503) * shore) / 530, 1.3 + (i % 3) * 0.45, 1.9, '#fffed9ac');
  }
  if (spot === 'north') {
    for (let i = 0; i < 220; i++) {
      const n = i / 220,
        x = n * 970,
        h = shore * (0.39 + 0.15 * sin(n * 6 + 0.5) + 0.06 * cos(n * 17));
      c.globalAlpha = 0.25 + 0.45 * sin(n * 11) ** 2;
      const curtain = grad(h - 224, h, '#67f0ff00', '#4ef9bf6e', '#5afcbe', '#b3ffdb00');
      rect(x, h - 224, 5, 226, curtain);
    }
    c.globalAlpha = 1;
  }
  const x = 737,
    y = shore - 109;
  const g = c.createRadialGradient(x, y, 20, x, y, 185);
  g.addColorStop(0, twilight ? '#ffe9e89e' : '#fffee0');
  g.addColorStop(1, '#ffb88600');
  rect(x - 185, y - 185, 370, 370, g);
  o(x, y, spot === 'pike' ? 83 : 46, spot === 'pike' ? 83 : 46, '#fff3c2');
  if (spot === 'north') o(x - 16, y - 10, 42, 42, '#69579c');
  if (spot !== 'pike') {
    local(c, 0, shore, 1, 0, () => {
      p(
        'M0 -120L129 -229L202 -167L304 -264L490 -114L624 -173L788 -84L960 -216V0H0Z',
        spot === 'north' ? '#56528b' : '#70acba'
      );
      p(
        'M60 -170L129 -229L172 -191L132 -202L124 -190L110 -197ZM225 -187L304 -264L385 -198L311 -227L298 -203L276 -223Z',
        spot === 'north' ? '#a1a1d9' : '#efffff'
      );
    });
  }
}
export function otherWater(c, spot, water, h, shore) {
  const { p, l, rect, o, grad } = draw(c);
  const ice = spot === 'north' || spot === 'bay',
    boat = spot === 'pike',
    night = spot === 'north';
  const colors = ice
    ? night
      ? ['#a8bdf7', '#8a81c5', '#6b7ebe', '#17355d']
      : ['#fffefa', '#a8e8f4', '#7abbdf', '#27688b']
    : boat
      ? ['#ffd081', '#ef6f64', '#844083', '#292351', '#141938']
      : ['#bdebd2', '#26bca8', '#0a7e8d', '#003d5a'];
  rect(0, shore, 960, h - shore, grad(shore, h, ...colors));
  for (let i = 0; i < 110; i++) {
    const x = (i * 313.52) % 960,
      y = shore + ((i * 153.6) % (h - shore));
    rect(x, y, 7 + 54 * cos(i) ** 2, 2 + (i % 4), i % 2 ? '#172d531f' : '#ffffff36');
    if (boat)
      rect(734 + sin(i * 3.2) * 88 - 24, shore + i * 1.77, 12 + (i % 49), 2 + (i % 5), '#ffdb8794');
  }
  if (ice) {
    local(c, 0, shore, 1, 0, () => {
      p('M0 0H960V14Q703 33 492 17T0 33Z', night ? '#96afd6' : '#f3ffff');
      // distant ice fishing tent
      p('M743 8L772 -48H842L878 8Z', night ? '#b34066' : '#e9603c', ink, 4);
      p('M812 8L839 -48L878 8Z', '#ffb844', ink, 4);
      rect(776, -35, 21, 18, '#ffdf67');
      l('M842 -45v-36l27 10-25 9', '#ffb333', 5);
    });
    local(c, 0, water, 1, 0, () => {
      p('M0 -70Q178 -136 482 -75L604 -7L523 12L446 30L0 23Z', night ? '#b7c8ec' : '#e8ffff');
      p('M0 -45L243 -18L451 -27L336 -12L465 17L0 28Z', night ? '#8597d1' : '#a3def2');
      o(558, 3, 121, 40, '#efffff');
      o(558, 4, 103, 30, '#337e9d', ink, 4);
      o(558, 9, 92, 21, '#083d63');
      l(
        'M514 13q28 8 64 1M576 -7h41M445 27l-44 24 31 16-85 28M667 -12l49 -23 71 4 58 -12',
        '#d7feff',
        5
      );
      // auger and tackle box
      l('M79 -70v-152h38v-40h-38', '#1c4268', 10);
      l('M65 -261h26M70 -223H47', ink, 16);
      for (let i = 0; i < 5; i++) l('M54 ' + (-82 - i * 22) + 'q45 5 49 -20', '#138a9b', 12);
      rect(88, -113, 75, 63, '#194354');
      rect(92, -108, 66, 50, '#e95144');
      rect(82, -122, 85, 18, '#283756');
      rect(117, -113, 13, 16, '#ffe178');
    });
  } else if (!boat) {
    local(c, 0, water, 1, 0, () => {
      for (const [x, y, k] of [
        [807, -119, 0.65],
        [947, -100, 1],
        [202, -117, 1.4],
        [438, 112, 0.8],
        [817, 82, 0.62],
        [-16, 22, 1.6],
        [246, -66, 1.8]
      ]) {
        local(c, x, y, k, 0, () => {
          p('M-100 5L-81 -32L-46 -54H18L60 -39L99 3Z', '#283e50', ink, 3);
          p('M-79 -28L-44 -52H18L57 -37L-17 -32L-39 -8Z', '#62858b');
          p('M-44 -55L13 -56L51 -43L-13 -44L-34 -40L-78 -33Z', '#93bb75');
          l('M-124 0q68 16 127 4t119 -6M-84 16h52m29 -1h37', '#ecffe5', 6);
        });
      }
      p('M117 -57L181 -92H295L351 -64L336 -47L126 -42Z', '#60888a', ink, 4);
      l('M132 -59H327', '#94bc6b', 9);
    });
  }
}
export function skiff(c, y, t) {
  const { l, o, p, rect, grad } = draw(c);
  local(c, 0, y, 1, 0, () => {
    o(259, 17, 243, 29, '#1b103479');
    p('M58 -76Q203 -133 498 -100L447 -48L83 -36Z', '#b76847', ink, 7);
    p('M65 -68Q170 -98 436 -88L376 -40H70Z', '#ffd089');
    l('M86 -56H393M95 -68H429M144 -82H414', '#b36946', 4);
    rect(28, -103, 33, 106, '#203049');
    p('M8 -125Q35 -137 63 -123L70 -82H8Z', '#3c4259', ink, 5);
    l('M10 -110H59', '#fead4a', 6);
    p(
      'M51 -74Q306 -45 504 -105Q479 -27 382 9H106Q63 -8 51 -74Z',
      grad(-75, 5, '#fef4bd', '#ffd768', '#f6862c'),
      ink,
      7
    );
    p('M61 -47Q269 -19 478 -72L455 -48Q251 -7 75 -29Z', '#ec4f39', ink, 3);
    l('M51 -74Q306 -45 504 -105', '#fffddf', 8);
    l('M78 8q44 12 95 4t87 2q50 11 133 -4t77 -4', '#ffe9b6', 5);
    for (let i = 0; i < 5; i++)
      o(99 + 74 * i + 6 * cos(t * 4 + i), 20 + 5 * sin(i + t * 2), 25, 2, '#fec8c1');
  });
}
export function movingWater(c, spot, t, water, shore) {
  const { l, o } = draw(c);
  if (spot === 'bay' || spot === 'north') {
    for (let i = 0; i < 37; i++) {
      const x = (i * 83 + 21 * t + sin(t + i) * 11) % 960,
        y = (i * 173 + t * (21 + (i % 17))) % (water + 100);
      o(x, y, 1.3 + (i % 3), 1.3 + (i % 3), '#ffffffaa');
    }
  } else if (spot === 'rapid') {
    for (let i = 0; i < 34; i++) {
      const x = ((((-t * 166 + i * 79) % 1130) + 1130) % 1130) - 71,
        y = shore + 20 + ((i * 43) % 275);
      l('M' + x + ' ' + y + 'q30 -5 58 2t32 0', '#e6fff996', 3 + (i % 4));
    }
  } else if (spot === 'pike') {
    for (let i = 0; i < 24; i++)
      o(
        15 + ((i * 123) % 940) + 17 * sin(i + t),
        shore + 6 + cos(t * 1.31 + i * 4) * 60,
        2,
        2,
        '#ffef9f'
      );
  }
}
// Point 0,0 is the eye of the lure where the line ends.
export function lure(c, spot, x, y, angle, size = 1) {
  const { o, p, l, grad } = draw(c);
  local(c, x, y, size, angle, () => {
    if (spot === 'pike') {
      l('M0 4Q13 38 7 59T-15 51l2 -14', ink, 6);
      p('M0 0C24 7 21 45 4 56C-20 45 -19 8 0 0Z', grad(0, 50, '#fffdb1', '#a8eb47', '#ff9e13'), ink, 4);
      p('M-9 12L9 18L-12 21ZM-10 26L12 33L-10 35ZM-6 39L10 45L-4 48Z', '#215946');
      o(1, 9, 5, 5, '#ff8543', ink, 3);
      l('M-13 47L-13 12', '#ffd881', 2);
    } else if (spot === 'north') {
      l('M0 1v21M-36 17q1 23 14 9h43q16 4 16 -9', ink, 4);
      p('M-32 19Q-2 0 27 16L38 8V30L28 22Q-7 36 -32 19Z', '#ff9d41', ink, 4);
      o(-17, 18, 4, 4, ink);
    } else {
      l('M0 0v46q-8 17 -16 -2M0 46q12 12 15 -2', ink, 4);
      o(0, 18, spot === 'bay' ? 7 : 13, 20, '#ffc549', ink, 4, -0.23);
      o(-2, 33, 6, 6, '#ff413b', ink, 2);
      l('M-5 7l4 15', '#fff3bf', 3);
    }
  });
}
