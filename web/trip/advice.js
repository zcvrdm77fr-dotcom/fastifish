import { CITY_FISHING_SPOTS } from '../data/city-spots.js';
import { isSeaLocation } from '../forecast/score.js';
import { LOCATIONS } from '../data/locations.js';

export const methods = {
  jig: ['Jigi', 'Jigging'],
  spoon: ['Lusikka', 'Spoon'],
  troll: ['Vetouistelu', 'Trolling'],
  bottom: ['Pohjaonki', 'Bottom fishing'],
  float: ['Koho-onki', 'Float fishing'],
  spinner: ['Lippa', 'Spinner'],
  plug: ['Vaappu', 'Plug'],
  fly: ['Perho', 'Fly fishing'],
  drop: ['Dropshot', 'Drop shot'],
  jerk: ['Jerkki', 'Jerkbait'],
  top: ['Pintaviehe', 'Topwater'],
  vertical: ['Vertikaali', 'Vertical jig'],
  blade: ['Spinnerbait', 'Spinnerbait'],
  feeder: ['Feeder', 'Feeder fishing']
};
export const waters = {
  lake: ['Järvi', 'Lake'],
  sea: ['Meri', 'Sea'],
  river: ['Joki', 'River'],
  other: ['Muu vesistö', 'Other water']
};
export function waterFor(place) {
  if (!LOCATIONS.includes(place)) return 'other';
  const name = place.name.split(' - ').at(-1);
  if (/joki|koski|virta/i.test(name) && !/meri/i.test(name)) return 'river';
  return isSeaLocation(place) ? 'sea' : 'lake';
}
const profiles = {
  ahven: [7, /ahven|ahventa/i],
  hauki: [14, /hauki|haukea/i],
  kuha: [10, /kuha/i],
  taimen: [8, /taimen|taimenta|lohi|lohta/i],
  sarki: [3, /särki|särkeä/i],
  karppi: [4, /karppi/i],
  monni: [16, /monni/i],
  mustebassi: [9, /mustebassi/i],
  barbo: [4, /barbo/i]
};
function defaultMethod(fish, area, best) {
  if (['sarki', 'karppi', 'barbo'].includes(fish))
    return area === 'river' || best?.wind >= 5 || fish === 'karppi' ? 'bottom' : 'float';
  if (fish === 'taimen') return area === 'river' ? 'fly' : 'spoon';
  if (fish === 'hauki') return area === 'river' ? 'plug' : 'spoon';
  if (fish === 'kuha' && best?.dim && area !== 'river') return 'troll';
  if (fish === 'ahven' && area === 'river' && best?.score >= 56) return 'spinner';
  return 'jig';
}

// These are starting suggestions, never measurements of visibility, depth or fish presence.
export function advice({ fish, method, area, best, place, lang }) {
  const t = (fi, en) => (lang === 'en' ? en : fi);
  const [size, pattern] = profiles[fish];
  const windy = best?.wind >= 5;
  const quiet = !!best && best.score < 56;
  const dim = best?.dim;
  const river = area === 'river';
  const coarse = ['karppi', 'barbo', 'sarki'].includes(fish);
  const target = defaultMethod(fish, area, best);
  const chosen = Object.hasOwn(methods, method) ? method : target;
  const name = (m) => t(...methods[m]);
  const solid = windy || river;
  const natural = dim ? t('keltavihreä', 'chartreuse') : t('hopea', 'silver');
  const cm = Math.max(3, size - (quiet ? 2 : 0));
  const color = best ? natural : '';
  const bait =
    {
      sarki: t('Madonpätkä tai pari toukkaa', 'Worm tip or two maggots'),
      karppi: t('Maissi tai pieni boilie', 'Sweetcorn or a small boilie'),
      monni: t('Matonippu', 'Bunch of worms'),
      barbo: t('Juustopala tai mato', 'Cheese or worm'),
      hauki: t('Kuollut täkykala ja puruperuke', 'Deadbait and bite leader'),
      kuha: t('Pieni kuollut täkykala', 'Small deadbait')
    }[fish] ||
    (quiet
      ? t('Pieni mato tai toukka', 'Small worm or maggot')
      : t('Kastemato tai madonpätkä', 'Earthworm or worm segment'));
  const spoon = fish === 'hauki' ? (solid ? 28 : 20) : size >= 8 ? (solid ? 18 : 12) : solid ? 12 : 7;
  const body = (fi, en) => [cm + ' cm ' + t(fi, en), color].filter(Boolean).join(' · ');
  const fallbackColor = dim ? t('tummaa siluettia', 'a dark silhouette') : t('kuparia', 'copper');
  const jigMove = quiet
    ? t('Yksi kierros. Odota pohjakosketusta.', 'One turn. Wait for bottom contact.')
    : t('Kaksi kierrosta. Pieni tauko.', 'Two turns. A short pause.');
  const setups = {
    jig: [
      body('jigi', 'shad'),
      jigMove,
      solid
        ? t('Lisää painoa, jos tuntuma katoaa.', 'Add weight if you lose contact.')
        : t('Vaihda kapeaan matojigiin.', 'Switch to a slim worm jig.')
    ],
    spoon: [
      [spoon + ' g ' + t('lusikka', 'spoon'), color].filter(Boolean).join(' · '),
      quiet
        ? t('Kelaa hitaasti. Anna vajota välillä.', 'Reel slowly and let it flutter down.')
        : t('Kelaa tasaisesti. Pysäytä hetkeksi.', 'Steady retrieve with a brief stop.'),
      t('Kokeile ' + fallbackColor + '.', 'Try ' + fallbackColor + '.')
    ],
    troll: [
      body(dim ? 'matalauintinen vaappu' : 'vaappu', dim ? 'shallow plug' : 'plug'),
      quiet
        ? t('Vedä hitaasti niin, että vaappu ui vielä.', 'Troll slowly while keeping the plug working.')
        : t('Tee loivia kaarroksia penkan suuntaisesti.', 'Make gentle turns along the drop-off.'),
      t('Kokeile toista uintisyvyyttä.', 'Try another running depth.')
    ],
    bottom: [
      bait,
      river
        ? t('Heitä ylävirtaan. Kiristä siima kevyesti.', 'Cast upstream. Gently tighten the line.')
        : t('Anna painon laskea. Seuraa vavan kärkeä.', 'Let the lead settle. Watch the rod tip.'),
      quiet
        ? t('Puolita syötin koko.', 'Halve the bait size.')
        : t('Siirrä syöttiä muutama metri.', 'Move the bait a few metres.')
    ],
    float: [
      bait,
      river
        ? t('Uita kohoa virran reunassa.', 'Drift the float along the current seam.')
        : t('Aloita syötti juuri pohjan yllä.', 'Start with the bait just off bottom.'),
      t('Nosta syöttiä 30 cm.', 'Raise the bait 30 cm.')
    ],
    spinner: [
      t('Lippa nro ', 'Spinner #') + (size > 10 ? 4 : cm >= 7 ? 2 : 1) + (color ? ' · ' + color : ''),
      river
        ? t('Heitä viistoon ja pidä lippa pyörimässä.', 'Cast across and keep the blade spinning.')
        : t('Kelaa juuri niin, että lippa pyörii.', 'Reel just fast enough to turn the blade.'),
      t('Kokeile yhtä kokoa pienempää.', 'Go down one size.')
    ],
    plug: [
      body('vaappu', 'plug'),
      quiet
        ? t('Kelaa hitaasti ja pidä pitkiä taukoja.', 'Reel slowly with long pauses.')
        : t('Kaksi nykäisyä ja pysäytys.', 'Twitch twice and pause.'),
      t('Vaihda leijuvaan vaappuun.', 'Switch to a suspending plug.')
    ],
    fly: [
      river && fish !== 'hauki'
        ? t('Pieni painotettu nymfi', 'Small weighted nymph')
        : body('kalajäljitelmä', 'streamer'),
      river
        ? t('Anna perhon kulkea virran mukana.', 'Let the fly drift with the current.')
        : t('Lyhyet vedot, sitten pysäytys.', 'Short strips followed by a pause.'),
      t('Vaihda pienempään perhoon.', 'Try a smaller fly.')
    ],
    drop: [
      body('matojigi', 'worm'),
      t('Pidä paino pohjassa. Väristä kevyesti.', 'Keep the sinker down. Quiver the tip.'),
      t('Nosta viehettä 15 cm ylemmäs.', 'Move the lure up 15 cm.')
    ],
    jerk: [
      body('jerkki', 'jerkbait'),
      quiet
        ? t('Nykäise kerran ja odota.', 'Twitch once and wait.')
        : t('Kaksi nykäisyä sivulle, sitten tauko.', 'Two sideways taps and a pause.'),
      t('Vaihda hitaasti uppoavaan.', 'Try a slow-sinking model.')
    ],
    top: [
      body(windy ? 'popperi' : 'pintavaappu', windy ? 'popper' : 'surface plug'),
      t('Lyhyitä nykäisyjä. Pysäytä väliin.', 'Short twitches with pauses.'),
      windy
        ? t('Kokeile tyynempää reunaa.', 'Try a calmer edge.')
        : t('Anna renkaiden hävitä ennen vetoa.', 'Wait for the ripples to fade.')
    ],
    vertical: [
      body('haarapyrstöjigi', 'fork-tail jig'),
      t('Pidä siima pystyssä. Nosta vain vähän.', 'Keep the line vertical. Lift slightly.'),
      t('Pidä jigi hetki aivan paikallaan.', 'Hold it perfectly still for a moment.')
    ],
    blade: [
      (size >= 10 ? 18 : 10) + ' g spinnerbait' + (color ? ' · ' + color : ''),
      t('Kelaa kasvuston reunaa pitkin.', 'Retrieve along weed edges.'),
      t('Anna vieheen vajota välillä.', 'Let the bait sink between turns.')
    ],
    feeder: [
      bait,
      t('Heitä pieni syöttökori samaan kohtaan.', 'Cast a small feeder to the same spot.'),
      t('Vähennä houkutusrehua.', 'Reduce the groundbait.')
    ]
  };
  const unsuitable =
    (coarse && !['bottom', 'float', 'feeder', 'fly'].includes(chosen)) ||
    (chosen === 'feeder' && ['hauki', 'kuha', 'taimen'].includes(fish));
  const use = unsuitable ? target : chosen;
  const [lure, action, alt] = setups[use];
  const edge = {
    lake:
      fish === 'hauki'
        ? t('Kasvuston ulkoreuna', 'Outer weed edge')
        : fish === 'kuha'
          ? t('Syvänteen reuna', 'Drop-off')
          : t('Kivikon tai kasvuston reuna', 'Rocks or weed edge'),
    sea:
      fish === 'hauki'
        ? t('Ruovikon aukko', 'Gap in the reeds')
        : fish === 'kuha'
          ? t('Salmen penkka', 'Channel edge')
          : t('Saaren kivikkoranta', 'Rocky island shore'),
    river: t('Virran ja suvannon raja', 'Current seam'),
    other: t('Rannan tai kasvuston reuna', 'Shore or weed edge')
  }[area];
  const spot =
    area === waterFor(place) &&
    LOCATIONS.includes(place) &&
    CITY_FISHING_SPOTS[place.name]?.find((s) => pattern.test(s.note));
  const start = [spot?.name, edge].filter(Boolean).join(' · ');
  const condition = !best
    ? ''
    : windy
      ? t('Tuulee – etsi suojan puolta.', 'Windy – look for shelter.')
      : quiet
        ? t('Varovaista – pidennä taukoja.', 'Slow bite – pause longer.')
        : dim
          ? t('Hämärää tai pilvistä – kokeile kontrastia.', 'Low light or cloud – try contrast.')
          : t('Valoisaa – aloita luonnonvärillä.', 'Bright – start with natural tones.');
  const baited = ['feeder', 'float', 'bottom'].includes(use);
  const why =
    baited && quiet && !windy
      ? t('Varovaista – kokeile pientä syöttiä.', 'Slow bite – try a small bait.')
      : baited && best && !windy && !quiet
        ? dim
          ? t('Kokeile syöttiä lähempänä rantaa.', 'Try bait closer to shore.')
          : t('Valoisalla kokeile varjon puolta.', 'In bright light try shade.')
        : condition;
  const note = unsuitable
    ? t(
        name(chosen) + ' sopii huonosti kohdelajille. Kokeile tätä.',
        name(chosen) + ' is a poor match for this fish. Try this instead.'
      )
    : '';
  return { method: use, name: name(use), lure, action, alt, start, why, note };
}
