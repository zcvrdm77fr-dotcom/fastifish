// These fish have no species-specific forecast model. Keep the guidance separate
// from trip.js so a selected forecast never supplies a score for a different fish.
const fish = {
  kirjolohi: {
    name: 'Kirjolohi',
    forms:
      /\b(?:kirjolo(?:hi|hta|hen|helle|hella|het|hia|hesta|henkalastus)|kirre|kirrea|kirrelle|kirren)\b/,
    where: 'Kokeile lammen rantapenkan ulkoreunaa ja kohtaa, jossa puro tuo lampeen vettä.',
    how: 'Heitä ensin rannan suuntaisesti ja pidennä vieheen vajotusta joka toisella heitolla.',
    lure: 'Kokeile pientä lusikkaa tai lippaa. Pintakäyntien aikaan tarjoa hyönteistä jäljittelevää perhoa.',
    diet: 'Ravintoon kuuluu hyönteisiä, niiden toukkia ja pikkukaloja.',
    when: 'Kokeile aamua tai iltaa. Jos hyönteisiä kuoriutuu ja pinnassa näkyy tuikkeja, hyödynnä hetki keskellä päivääkin.'
  },
  lohi: {
    name: 'Lohi',
    forms: /\b(?:meri|jarvi)?lo(?:hi|hta|hen|helle|hella|het|hia|hesta|henkalastus)\b/,
    where:
      'Joella etsi virran saumoja ja suvannon yläpäätä. Selkävedellä etsi pikkukalaparvien laitoja.',
    how: 'Joella anna virran kuljettaa viehe kaarta pitkin virran reunaan. Selkävedellä kokeile uistelua parven ylälaidan tasolla.',
    lure: 'Joella kokeile lohiperhoa tai virtaveteen sopivaa lusikkaa. Uisteluun valitsisin kapean pikkukalaa jäljittelevän vaapun.',
    diet: 'Merellä lohi syö esimerkiksi silakkaa ja kilohailia. Kudulle jokeen noussut lohi ei juuri ruokaile, vaikka se saattaakin iskeä vieheeseen.',
    when: 'Jokikalastuksessa seuraa nousukalojen liikkeitä ja vedenkorkeuden muutoksia. Kokeile tutun virranreunan eri kohtia aamulla ja illalla.'
  },
  made: {
    name: 'Made',
    forms:
      /\b(?:made|madetta|madettaan|matee(?:n|lle|lla|t|sta|nkalastus)|mateita|mateille|madekoukku|madepilkki)\b/,
    where:
      'Etsi kivikkoisen matalikon ja syvän veden rajaa. Tunnustele erityisesti kohtaa, jossa pohjan laatu vaihtuu.',
    how: 'Kopauta painoa kevyesti pohjaan, nosta syöttiä hieman ja pidä pitkä tauko.',
    lure: 'Käytä kalansyötiksi pientä palaa tuoretta kalaa ja jätä koukun kärki esiin. Kokeile myös syötitettyä madepilkkiä.',
    diet: 'Made etsii pohjan läheltä pikkukaloja, äyriäisiä ja muuta pohjaeläimistöä.',
    when: 'Aloita hämärtyessä ja kokeile myös pimeän tultua. Kylmän veden aikaan kannattaa testata myös matalampia kivikkoreunoja.'
  },
  lahna: {
    name: 'Lahna',
    forms: /\blah(?:na|naa|nan|nalle|nalla|nat|noja|nasta|nanonginta|nankalastus)\b/,
    where:
      'Etsi pehmeäpohjaisen lahden kasvuston ulkoreunaa. Pohjasta nousevat pienet kuplaryhmät voivat paljastaa ruokailevan parven.',
    how: 'Säädä koho niin, että syötti lepää pohjalla. Kun lahna nostaa syötin ja alimman painon, koho voi nousta tai kääntyä kyljelleen.',
    lure: 'Kokeile pientä matonippua tai muutamaa kärpäsentoukkaa. Jos pikkukalat nyppivät ne heti irti, kokeile maissinjyvää.',
    diet: 'Lahna tonkii pohjasta hyönteisten toukkia, matoja ja pieniä nilviäisiä.',
    when: 'Lämpimän veden aikaan kokeile matalaa lahtea aamunkoitteessa tai illalla. Keskipäivällä kokeile lahden syvempää reunaa.'
  },
  siika: {
    name: 'Siika',
    forms:
      /\b(?:siika|siikaa|siian|siialle|siialla|siiasta|siiat|siikoja|siianonginta|siianongintaa|siianpyynti|siiankalastus)\b/,
    where:
      'Rantaonginnassa etsi hiekan tai soran ja kivikon rajaa. Kokeile sekä matalan puolta että syvenevää rinnettä.',
    how: 'Heitä pohjaongella vuorotellen lyhyelle ja pitkälle. Kun saat tärpin, kokeile samaa etäisyyttä hieman sivummalta.',
    lure: 'Kokeile pientä koukkua ja ohutta matoa pohjan tuntumassa. Jätä madon päähän lyhyt liikkuva osa.',
    diet: 'Osa siioista syö enimmäkseen eläinplanktonia. Pohjalta ravintoa hakevat siiat syövät muun muassa hyönteisten toukkia ja pieniä äyriäisiä.',
    when: 'Keväällä jäiden lähdettyä kannattaa kokeilla rannalta ongintaa. Jos vesi lämpenee matalassa nopeasti, testaa myös ulompaa reunaa.'
  },
  harjus: {
    name: 'Harjus',
    forms:
      /\b(?:harjus|harjusta|harjukse(?:n|lle|lla|t|sta|nkalastus)|harjuksia|harri|harria|harrille)\b/,
    where:
      'Etsi virrasta kivien taakse jääviä rauhallisia kohtia ja niiden vieressä kulkevia virtajuotteja.',
    how: 'Heitä viistosti ylävirtaan ja ohjaa siimaa niin, että perho kulkee pintakuplien vauhtia. Kokeile viereistä virranjuovaa jo muutaman uiton jälkeen.',
    lure: 'Jos pinnassa näkyy tuikkeja, kokeile pientä pintaperhoa. Muuten tarjoa nymfiä lähellä pohjaa.',
    diet: 'Harjus syö veden hyönteisiä ja niiden toukkia. Se voi poimia myös pinnalle pudonneita maahyönteisiä.',
    when: 'Seuraa hyönteisten kuoriutumista. Jos pintakäyntejä alkaa näkyä samassa virtajuovassa, kokeile sitä heti.'
  },
  silakka: {
    name: 'Silakka',
    forms: /\bsilak(?:ka|kaa|an|alle|alla|at|oita|asta|ankalastus|kalitka|kalitkaa)\b/,
    where:
      'Etsi rannikon salmista ja syvään veteen rajautuvilta rannoilta kohtia, joista parvet voivat kulkea ohi.',
    how: 'Käy vesikerrokset läpi silakkalitkalla lyhyin nostoin. Laske kelankierrokset tärpin jälkeen, jotta löydät saman kerroksen uudelleen.',
    lure: 'Kokeile silakkalitkaa, jossa on pieniä kiiltäviä koukkuja. Valitse paino, jolla tunnet litkan liikkeen virrassa.',
    diet: 'Silakka syö paljon eläinplanktonia, kuten pieniä hankajalkaisia. Suuret silakat syövät myös pikkukaloja.',
    when: 'Rannikolla kannattaa seurata parvien saapumista keväällä. Jos tärpit loppuvat äkisti, kokeile ensin eri syvyyttä ja palaa samaan kohtaan myöhemmin.'
  },
  toutain: {
    name: 'Toutain',
    forms: /\btoutai(?:n|nta|men|melle|mella|met|mesta|menkalastus|mia)\b/,
    where:
      'Tarkkaile jokien virransaumoja, salmia ja suvantojen reunoja. Pintaan hajoava pikkukalaparvi on hyvä vihje.',
    how: 'Heitä hieman pintaiskun ohi ja kelaa viehe parven laitaa pitkin reippaasti. Kokeile toisella heitolla eri kulmaa virtaan nähden.',
    lure: 'Valitsisin kapean hopeakylkisen vaapun tai lusikan, joka ui suorassa myös nopeassa kelauksessa.',
    diet: 'Aikuinen toutain saalistaa pikkukaloja, esimerkiksi salakoita.',
    when: 'Kokeile lämpimän veden aikaan aamua ja iltaa. Jos pinnassa näkyy toistuvia iskuja, kokeile heti niiden linjaa.'
  },
  sayne: {
    name: 'Säyne',
    forms: /\bsayn(?:e|etta|een|eelle|eella|eet|eita|eesta|ava|avaa|avan|avalle|eenkalastus)\b/,
    where:
      'Kokeile jokisuiden, siltojen lähistön virtarajojen ja kasvillisuuden reunojen rauhallisempaa puolta.',
    how: 'Anna koho-ongen syötin kulkea virran mukana. Toista uitto ensin samaa linjaa eri syvyydellä ja siirry sitten sivummalle.',
    lure: 'Kokeile matoa tai leivänpalaa. Jos näet säyneen jahtaavan pikkukalaa, tarjoa pientä lippaa.',
    diet: 'Säyne syö esimerkiksi hyönteisiä, pohjaeläimiä ja kasviainesta. Isot yksilöt voivat napata myös pikkukaloja.',
    when: 'Kesäiltana tarkkaile veden pintaa rantapuiden alla. Jos näet pintakäyntejä, nosta syötti lähelle pintaa.'
  },
  suutari: {
    name: 'Suutari',
    forms: /\bsuutar(?:i|ia|in|ille|illa|it|eita|ista|inonginta|inkalastus)\b/,
    where:
      'Etsi suojaisan lahden lumpeikon aukkopaikkoja ja kaislikon edessä kulkevaa avoveden kaistaa.',
    how: 'Säädä onki niin, että syötti on aivan pohjan tuntumassa. Laske se varovasti kasvuston aukkoon ja anna sen olla hetki rauhassa.',
    lure: 'Kokeile madonpätkää tai maissinjyvää. Jos syötti katoaa pehmeään pohjaan, siirrä alin paino hieman ylemmäs.',
    diet: 'Suutari etsii pehmeästä pohjasta muun muassa hyönteisten toukkia, matoja ja kotiloita.',
    when: 'Kokeile kesällä aikaisin aamulla tai illan hämärtyessä. Tarkkaile hitaasti etenevää kuplavanaa kasvuston laidassa.'
  },
  ruutana: {
    name: 'Ruutana',
    forms: /\bruutan(?:a|aa|an|alle|alla|at|oita|asta|anonginta)\b/,
    where:
      'Kokeile rehevän lammen tai lahden kasvillisuuden reunaa, erityisesti pieniä aukkoja lumpeiden välissä.',
    how: 'Käytä herkkää kohoa ja aloita pohjan tuntumasta. Nosta syöttiä hiukan, jos se painuu pohjamutaan.',
    lure: 'Kokeile pientä madonpalaa, kärpäsentoukkaa tai pehmeää leipänokaretta. Jätä koukun kärki näkyviin.',
    diet: 'Ruutana syö muun muassa pieniä selkärangattomia, planktonia ja kasviainesta.',
    when: 'Kokeile matalia kasvuston aukkoja lämpimään vuodenaikaan. Aloita tyynenä aamuna paikasta, jossa näkyy liikettä kasvuston välissä.'
  },
  sorva: {
    name: 'Sorva',
    forms: /\bsorv(?:a|aa|an|alle|alla|at|ia|asta|anonginta)\b/,
    where:
      'Katso ensin lumpeikon ulkoreunaa ja ruokokasvuston aukkoja. Tarkkaile erityisesti pintakerrosta.',
    how: 'Aloita lyhyellä onkisyvyydellä ja tee syötin vajoamisesta hidasta siirtämällä alinta painoa kohti kohoa.',
    lure: 'Kokeile pientä leivänpalaa tai kärpäsentoukkaa kevyellä koukulla. Tarjoa syötti kasvuston vieressä lähellä pintaa.',
    diet: 'Sorva syö kasviainesta ja pieniä selkärangattomia. Se poimii myös pintaan pudonneita hyönteisiä.',
    when: 'Kokeile lämpimänä kesäiltana, kun kasvuston reunaan ilmestyy pieniä pintarenkaita.'
  },
  salakka: {
    name: 'Salakka',
    forms: /\bsalak(?:ka|kaa|an|alle|alla|at|oita|asta|anonginta)\b/,
    where:
      'Etsi pintaa rikkovia pikkukalaparvia laiturin kupeesta, suojaisasta poukamasta tai virran reunasta.',
    how: 'Aloita matalalta pienellä koholla. Pidä vavan ja kohon välinen siima lähes suorana, jotta ehdit reagoida lyhyeen tärppiin.',
    lure: 'Tarjoa pienen koukun kärjellä yhtä toukkaa tai hyvin pientä leipämurua. Jos kala vain nyppii, pienennä syöttiä.',
    diet: 'Salakka syö eläinplanktonia ja pinnasta löytyviä hyönteisiä.',
    when: 'Kokeile lämpimällä säällä, kun hyönteisiä liikkuu pinnassa. Seuraa parven suuntaa ja tarjoa syöttiä hieman sen eteen.'
  },
  kuore: {
    name: 'Kuore',
    forms:
      /\b(?:kuore|kuoretta|kuoreen|kuoreelle|kuoreella|kuoreet|kuoreita|kuoreesta|kuoreenpyynti|norssi|norssia|norssin|norssille)\b/,
    where:
      'Etsi väliveden parvia syvänteen laidoilta. Keväällä kuore eli norssi voi kerääntyä myös jokisuihin.',
    how: 'Laske pieni pilkki parven tasolle ja kokeile kevyttä värinää sekä taukoja. Jos tärpit loppuvat, käy läpi myös ylemmät vesikerrokset.',
    lure: 'Kokeile hyvin pientä kiiltävää pilkkiä tai morria, jonka koukkuun laitat pienen toukan.',
    diet: 'Pieni kuore syö etenkin eläinplanktonia. Isompi voi saalistaa myös pikkukaloja.',
    when: 'Kokeile hämärtyessä eri vesikerroksia. Seuraa, nouseeko parvi lähemmäs pintaa valon vähentyessä.'
  },
  nieria: {
    name: 'Nieriä',
    forms: /\b(?:nieri(?:a|aa|an|alle|alla|at|oita|asta|ankalastus)|rautu|rautua|raudun|raudulle)\b/,
    where: 'Etsi kirkkaan, viileän järven kivikkoisen matalan ja syvän veden rajaa.',
    how: 'Heitä penkan suuntaisesti ja kokeile eri vajotusaikoja. Pidä kelaus rauhallisena ja katkaise se lyhyillä tauoilla.',
    lure: 'Kokeile pientä lusikkaa tai kapeaa vaappua. Kun kala poimii hyönteisiä pinnalta, kokeile pintaperhoa.',
    diet: 'Nieriä eli rautu syö muun muassa hyönteisiä ja äyriäisiä. Suuret yksilöt voivat saalistaa pikkukaloja.',
    when: 'Viileän veden aikaan kokeile myös rantakivikoita. Pintaveden lämmetessä etsi viileämpää kerrosta syvemmältä.'
  },
  kiiski: {
    name: 'Kiiski',
    forms: /\bkiis(?:ki|kea|ken|kelle|kella|ket|kia|kesta)\b/,
    where: 'Kokeile pehmeän pohjan ja kivikon rajaa tai laiturin alla olevaa syvempää kohtaa.',
    how: 'Laske syötti pohjaan ja nosta sitä vain hieman. Tee välillä pieni väristys ja odota rauhassa.',
    lure: 'Aloita pienellä koukulla ja lyhyellä madonpätkällä. Myös toukalla syötitetty morri sopii pohjan tuntumaan.',
    diet: 'Kiiski etsii pohjasta erityisesti hyönteisten toukkia ja pieniä äyriäisiä.',
    when: 'Kokeile illan hämärtyessä lähempänä rantaa. Kirkkaalla päivällä kokeile syvempää tai varjoisaa kohtaa.'
  },
  muikku: {
    name: 'Muikku',
    forms: /\bmuik(?:ku|kua|un|ulle|ulla|ut|kuja|usta)\b/,
    where:
      'Etsi parvia järvenselän välivedestä. Parven uintisyvyys voi vaihtua, vaikka pohjan syvyys pysyisi samana.',
    how: 'Jos tavoittelet muikkua pilkillä, kokeile hyvin pientä viehettä parven korkeudella. Aloita lyhyillä väristyksillä ja pitkillä tauoilla.',
    lure: 'Kokeile pientä morria ja aivan pientä toukanpalaa. Pidä esitys hillittynä ja säädä syvyyttä parven mukaan.',
    diet: 'Muikun tärkeää ravintoa on eläinplankton, esimerkiksi vesikirput ja hankajalkaiset.',
    when: 'Kokeile pintaa lähempänä olevia kerroksia hämärän tullen. Päivällä tarkista myös syvempi välivesi.'
  },
  pasuri: {
    name: 'Pasuri',
    forms: /\bpasur(?:i|ia|in|ille|illa|it|eita|ista)\b/,
    where: 'Etsi matalan lahden kasvillisuuden reunaa tai hitaasti virtaavaa suvantoa.',
    how: 'Aloita koho-ongella hieman pohjan yläpuolelta. Jos syöttiin tartutaan jo sen vajotessa, lyhennä onkisyvyyttä.',
    lure: 'Kokeile pientä madonpalaa tai muutamaa kärpäsentoukkaa kevyellä koukulla.',
    diet: 'Pasuri syö pieniä pohjaeläimiä, hyönteisten toukkia ja eläinplanktonia.',
    when: 'Kokeile kesällä iltaa kasvillisuuden reunassa. Jos pintavedessä näkyy vain pieniä kaloja, testaa syvempi puoli.'
  }
};

const next = {
  where: 'Millä syötillä?',
  lure: 'Miten sitä kalastetaan?',
  how: 'Milloin se syö?',
  when: 'Mitä se syö?',
  diet: 'Mistä sitä kannattaa etsiä?'
};

function intent(q) {
  if (
    /\b(?:milloin|millon|koska|monelta|kellonai|mihin aikaan|paras aika|syontia|ajankoh|aamulla|illalla|yolla)/.test(
      q
    )
  )
    return 'when';
  if (/\b(?:ravin(?:to|no)|ruoka|mita.*\bsyo(?:vat|kseen)?\b)/.test(q)) return 'diet';
  if (/\b(?:vieh|uisti|syot|jigi|vaappu|lippa|lusik|perho|mat[o]|koukku|milla\b)/.test(q)) return 'lure';
  if (
    /\b(?:missa|mista|mist\b|minne|mihin|paik|kalapaik|loy[dt]|etsi|syv[ay]|viihty|asuu|esiintyy)/.test(
      q
    )
  )
    return 'where';
  if (
    /kalast|pyyn|pyy[dt]|pilk|ongi|onge|vink|neuvo|tavoitt|nappaa|tarttuu|\b(?:saan|saisin|saada|onki|saaliiksi|kerro)\b/.test(
      q
    )
  )
    return 'how';
}

// Only continue a previous fish on a short, clearly related question. In particular,
// never answer a new species or a question about buying or cooking fish this way.
const contextWord =
  /^(?:(?:enta|entas|entapa|mites|mitas|milla|mita|missa|mista|mihin|minne|milloin|millon|koska|monelta|miten|kuinka|mika|se|ne|sita|sille|sen|niita|niille|kenen|paras|hyva|saa|saan|kannattaa|voisi|pitaisi|ja|on|kala|kalalle|syovat|syo|sopii|sopisi|toimii|aikaan|aika|vain|syokseen)|(?:mink|syot|vieh|ravin|kalapaik|paik|uisti|kalast|etsi|pyy|loy[dt]|syv[ay]|perho|jigi|vaap|viihty|kellonai|syontia|pilk|ong[ie])\w*)$/;

export function speciesAdvice(q, previous) {
  if (
    !q ||
    /alamitt|ylamitt|lupa|rajoitu|rauhoi|sallitt|laillis|saako pitaa|tunnist|erotan|tuntomer|kuinka (?:iso|pitka|vanha)|fileoi|savust|paist|keitto|resepti|\bosta|maksa|hinta|kauppa|pizz|myydaan|syoda|ennuste|kalakeli/.test(
      q
    )
  )
    return;
  const found = Object.keys(fish).filter((id) => fish[id].forms.test(q));
  if (found.length > 1) return;
  const explicit = found[0];
  if (!explicit) {
    const words = q.split(' ');
    if (
      !Object.hasOwn(fish, previous) ||
      words.length > 7 ||
      !words.every((word) => contextWord.test(word))
    )
      return;
  }
  const id = explicit || previous;
  const info = fish[id];
  const rest = q.replace(info.forms, '').trim().replace(/ +/g, ' ');
  const short = /^(?:enta|entas|entapa|mitas|mites|miten|kuinka|ja)(?: sitten)?$/.test(rest);
  const topic = intent(q) || (explicit && (!rest || short) ? 'how' : undefined);
  if (!topic) return;
  const text = topic === 'how' ? info.where + ' ' + info.how : info[topic];
  return { answer: info.name + ' · ' + text, extraSpecies: id, follow: next[topic] };
}
