// Amounts are play money. Each spot includes its lure and the correct rod type.
// The three tackle upgrades describe different, independent assists.
export const spots = {
  dock: {
    title: 'Mökkilaituri',
    price: 0,
    lure: 'Mato-onki',
    target: 'ahven',
    water: 'dock',
    fish: {
      sarki: 28,
      ahven: 35,
      kiiski: 14,
      hauki: 7,
      siika: 6,
      jari: 1,
      saapas: 3,
      tolkki: 3,
      katiska: 3
    }
  },
  bay: {
    title: 'Huurtunut lahti',
    price: 70,
    lure: 'Pystypilkki',
    target: 'siika',
    water: 'ice',
    fish: { ahven: 30, kiiski: 14, siika: 25, made: 15, kaksi: 6, jari: 1, saapas: 5, tolkki: 4 }
  },
  rapid: {
    title: 'Taimenkoski',
    price: 180,
    lure: 'Lippa',
    target: 'taimen',
    water: 'river',
    fish: { taimen: 33, lohi: 18, kuha: 15, ahven: 21, jari: 2, tukki: 7, tolkki: 4 }
  },
  north: {
    title: 'Revontuliavanto',
    price: 360,
    lure: 'Tasapainopilkki',
    target: 'rautu',
    water: 'ice',
    fish: { rautu: 32, made: 24, siika: 22, kaksi: 10, jari: 3, saapas: 4, tukki: 5 }
  },
  pike: {
    title: 'Haukispotti',
    price: 850,
    lure: 'Minnow Spoon',
    target: 'suurhauki',
    water: 'boat',
    fish: { hauki: 49, kuha: 18, suurhauki: 20, jari: 8, katiska: 3, tukki: 2 }
  }
};
export const slots = {
  body: 'Kalastaja',
  skin: 'Iho',
  hair: 'Hiukset',
  hat: 'Päähine',
  coat: 'Takki',
  rod: 'Vapa',
  reel: 'Kela',
  line: 'Siima'
};
export const items = {
  man: ['body', 'Mies', 0],
  woman: ['body', 'Nainen', 0],
  honey: ['skin', 'Hunaja', 0, '#fab471'],
  tan: ['skin', 'Kupari', 0, '#c27a50'],
  umber: ['skin', 'Pähkinä', 0, '#854b38'],
  auburn: ['hair', 'Kupari', 0, '#863e2e'],
  sand: ['hair', 'Vaalea', 0, '#f8bc52'],
  night: ['hair', 'Tumma', 0, '#312535'],
  wool: ['hat', 'Tupsupipo', 0, '#ff5533'],
  cap: ['hat', 'Kipparilakki', 45, '#49dbed'],
  crown: ['hat', 'Jarin kruunu', 320, '#ffcd37'],
  oilskin: ['coat', 'Sadetakki', 0, '#ffad29'],
  berry: ['coat', 'Puolukka', 35, '#f45072'],
  wave: ['coat', 'Tyrsky', 85, '#16d1c2'],
  polar: ['coat', 'Revontuli', 190, '#9b78fc'],
  basic: ['rod', 'Perusvapa', 0, '#f6b560'],
  flex: ['rod', 'Joustovapa', 95, '#63efa9', 'Vihreä alue +8'],
  carbon: ['rod', 'Hiilikuitu', 280, '#f490ff', 'Vihreä alue +16'],
  crank: ['reel', 'Peruskela', 0, '#54c1b6'],
  swift: ['reel', 'Pikakela', 120, '#feac47', 'Väsytys +15 %'],
  turbo: ['reel', 'Turbiini', 310, '#fa6d95', 'Väsytys +30 %'],
  nylon: ['line', 'Monofiili', 0, '#fff8cd'],
  braid: ['line', 'Kuitusiima', 75, '#80ffe4', 'Lisäaika punaisella 0,25 s'],
  steel: ['line', 'Teräsperuke', 230, '#f4baff', 'Lisäaika punaisella 0,5 s']
};
export function starter() {
  const owned = Object.keys(items).filter((id) => items[id][2] === 0);
  return {
    gold: 0,
    rev: 0,
    basket: {},
    owned,
    open: ['dock'],
    spot: 'dock',
    trophies: [],
    gear: {
      body: 'man',
      skin: 'honey',
      hair: 'auburn',
      hat: 'wool',
      coat: 'oilskin',
      rod: 'basic',
      reel: 'crank',
      line: 'nylon'
    }
  };
}
export function boosts(gear) {
  return {
    widen: gear.rod === 'carbon' ? 8 : gear.rod === 'flex' ? 4 : 0,
    speed: gear.reel === 'turbo' ? 1.3 : gear.reel === 'swift' ? 1.15 : 1,
    grace: gear.line === 'steel' ? 500 : gear.line === 'braid' ? 250 : 0
  };
}
export function contents(basket) {
  return Object.values(basket).reduce(
    (a, b) => ({ count: a.count + b.count, value: a.value + b.value }),
    { count: 0, value: 0 }
  );
}
