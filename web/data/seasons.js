const TIME_TRANS = {
  fi: {
    dawn: {label:"Aamuhämärä", tip:"Yksi vuorokauden parhaista hetkistä. Kala liikkuu usein matalammalla ja on rohkeampi - kokeile ensin nopeampaa, äänekästä tai pinnan lähellä kulkevaa viehettä."},
    day: {label:"Päivä", tip:"Kirkas päivänvalo painaa kalan usein syvemmälle tai varjoihin. Pienempi, luonnonvärinen viehe ja rauhallisempi vetotyyli toimii yleensä paremmin."},
    dusk: {label:"Iltahämärä", tip:"Toinen vahva syöntihetki. Vaihda tarvittaessa hieman tummempaan tai ärsykkeellisempään väriin auringon laskiessa ja hidasta vetoa illan pimetessä."},
    night: {label:"Yö", tip:"Isot kalat, kuten kuha ja hauki, voivat liikkua matalikoilla yöllä. Tumma silhuetti, ääntä tai värinää tekevä viehe ja hidas, tasainen veto toimivat parhaiten."}
  },
  en: {
    dawn: {label:"Dawn", tip:"One of the best windows of the day. Fish often sit shallower and bite more aggressively - try a faster, noisier, or shallow-running lure first."},
    day: {label:"Daytime", tip:"Bright daylight often pushes fish deeper or into shade. A smaller, natural-colored lure with a calmer retrieve usually works better."},
    dusk: {label:"Dusk", tip:"Another strong feeding window. Switch to a slightly darker or more attractor-style color as the sun sets, and slow the retrieve as it gets darker."},
    night: {label:"Night", tip:"Larger fish like zander and pike can move onto shallow flats at night. A dark silhouette lure with sound or vibration and a slow, steady retrieve works best."}
  }
};

const FISH_INFO_TRANS = {
  fi: {
    hauki: {title:"Hauki", mood:"Väijyvä petokala", where:"Ruovikot, matalat lahdet, karikon reunat, kasvillisuuden aukot ja pudotusten yläreunat.", when:"Kevät ja syksy ovat vahvoja. Kesähelteellä etsi viileämpää vettä ja kalasta aamu/ilta.", start:"Iso vaappu, lusikka, shad-jigi, spinnerbait tai jerkbait. Käytä aina puruperuketta.", color:"#78a857", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Esox_lucius1.jpg"},
    kuha: {title:"Kuha", mood:"Hämärän saalistaja", where:"Syvänteiden reunat, kovapohjaiset penkat, salmet ja pikkukalaparvien ympäristö.", when:"Iltahämärä, yö ja pilvinen päivä. Lämmin kesävesi aktivoi kuhaa, mutta kirkas aurinko painaa sen syvemmälle.", start:"Jigi pohjan tuntumaan, kuhan vaappu vetoon tai pystypilkki veneestä.", color:"#c9b36a", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Sander_lucioperca_1.jpg"},
    ahven: {title:"Ahven", mood:"Parvena liikkuva opportunisti", where:"Laiturit, kivikot, kasvillisuuden reunat, penkat ja pikkukalojen pinnassa näkyvät ajot.", when:"Kesällä usein koko päivän, mutta paras piikki tulee aamulla ja illalla. Kevyt tuuli auttaa.", start:"Mikrojigi, pieni lippa, pieni lusikka tai dropshot.", color:"#d88b3d", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Perca_fluviatilis2.jpg"},
    taimen: {title:"Taimen / lohi", mood:"Viileän waterline-voimanpesä", where:"Virran saumat, niskat, suvannot, rantamatalat kylmällä vedellä ja hapekkaat selkävedet.", when:"Viileä vesi, pilvinen keli, tuuli ja hämärä ovat eduksi. Noudata aina rauhoituksia ja alamittoja.", start:"Kapea lusikka, vaappu, perho tai pieni jigi virran mukaan uitettuna.", color:"#b8c7d0", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Brown_trout_Salmo_trutta.jpg"},
    sarki: {title:"Särkikalat", mood:"Kevyen ongen varma ilo", where:"Lämpimät lahdet, laiturit, ruovikon reunat ja pohjan tasaiset ruokailupaikat.", when:"Lämmin kausi ja tyyni tai leuto keli. Ruokinta kokoaa parvea.", start:"Koho-onki, pieni koukku, mato, toukka, maissi tai leipä.", color:"#d9d3ad", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Common_Roach.JPG"},
    karppi: {title:"Karppi", mood:"Varovainen, älykäs pohjankaluaja", where:"Syvät pohjakuopat, kasvillisuuden reunat, lämpimät matalikot ja syöttöpaikat, joita on esisyötetty.", when:"Lämmin vesi keväästä syksyyn, erityisesti aamuyö ja ilta. Ukkosta edeltävä ilmanpaineen lasku aktivoi karppia.", start:"Boili tai maissi hiuskoukussa, pitkä syöttöaika ja kärsivällisyys.", color:"#a67c4a", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Common_carp.jpg"},
    monni: {title:"Monni", mood:"Yön suurpeto syvänteissä", where:"Syvät joenmutkat, patojen alusvedet, suurten järvien syvänteet ja upotetut puurakenteet.", when:"Lämmin kesäyö on parasta aikaa. Ukkosen jälkeinen ilmanpaineen muutos saa monnin liikkeelle.", start:"Iso luonnonsyötti tai clonking-houkutus, tukeva varustus.", color:"#5a4a3a", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Silurus_glanis_white2.JPG"},
    mustebassi: {title:"Mustebassi", mood:"Väijyvä kasvillisuuden kuningas", where:"Vesikasvillisuuden reunat, upotetut puut, laiturit ja varjoisat pudotukset lämpimissä järvissä.", when:"Lämmin vesi keväästä syksyyn, parhaat hetket aamu- ja iltahämärässä sekä pilvisellä säällä.", start:"Soft plastic -syötti texas-riggauksella tai pintaviehe kasvillisuuden reunalla.", color:"#3d5a3d", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Largemouth_Bass_(Micropterus_salmoides).jpg"},
    barbo: {title:"Toutain", mood:"Virtaan sopeutunut pohjankaluaja", where:"Virtaavat joet, patojen alavedet, sorapohjat ja virran hidastumakohdat.", when:"Lämmin vesi keväästä syksyyn, erityisesti hämärän aikaan ja sateen jälkeen kohonneessa virtaamassa.", start:"Kastemato tai maissi pohjasiimalla, tarjoile aivan pohjan tuntumassa.", color:"#b09468", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Barbel.jpg"}
  },
  en: {
    hauki: {title:"Pike", mood:"Predator that strikes in almost any weather", where:"Reed edges, shallow bays, rocky reefs, and steep drop-offs.", when:"Best on cloudy and windy days. Midday can be surprisingly productive.", start:"Large spoons, big wobblers, and specialized pike soft baits.", color:"#5b7553", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Esox_lucius1.jpg"},
    kuha: {title:"Zander", mood:"Twilight hunter, lover of warm waters", where:"Open lake areas, deep water during the day, shallower rock piles and narrows in the evening.", when:"Best during dusk, night, and early morning. Calm and warm conditions are ideal.", start:"Soft plastic jigs (10-12 cm), zander wobblers, and deadbaits.", color:"#989069", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Sander_lucioperca_Sverige.jpg"},
    ahven: {title:"Perch", mood:"Lively school hunter and national favorite", where:"Reed lines, bridge pilings, rocky shoals, and weed beds.", when:"Active daytime feeder. Feeding often intensifies in the afternoon and early evening on calm days.", start:"Micro & small jigs (5-8 cm), spinners (size 2-3), and small wobblers.", color:"#4a6750", image:"https://commons.wikimedia.org/wiki/Special:FilePath/European_perch_Perca_fluviatilis.jpg"},
    taimen: {title:"Trout / Salmon", mood:"Streamlined powerhouse of cold waters", where:"Rocky currents, river pools, fast rapids, and wave-swept shores of the outer archipelago.", when:"When water temperature drops in autumn or spring. Windy and cloudy days are best at sea.", start:"Slender spoons, sea trout wobblers, and streamer flies.", color:"#7a6a57", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Salmo_trutta_pictu.jpg"},
    sarki: {title:"Coarse Fish / Roach", mood:"Surefire fun on a light float rig", where:"Warm bays, harbors, reed edges, and flat muddy bottoms where they feed.", when:"Warm season and calm or gentle weather. Groundbaiting helps gather the school.", start:"Float rod, tiny hook, earthworm, maggot, sweetcorn, or bread.", color:"#d9d3ad", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Common_Roach.JPG"},
    karppi: {title:"Carp", mood:"Wary, intelligent bottom feeder", where:"Deep bottom holes, weed edges, warm shallows, and pre-baited swims.", when:"Warm water from spring to autumn, especially early morning and evening. A pressure drop before a thunderstorm often triggers feeding.", start:"Boilie or sweetcorn on a hair rig, a long baiting period, and patience.", color:"#a67c4a", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Common_carp.jpg"},
    monni: {title:"Wels Catfish", mood:"Nocturnal giant of the depths", where:"Deep river bends, tailwaters below dams, deep holes in large lakes, and submerged timber.", when:"Warm summer nights are best. A pressure change after a thunderstorm often triggers activity.", start:"A large natural bait or the clonking technique, with sturdy tackle.", color:"#5a4a3a", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Silurus_glanis_white2.JPG"},
    mustebassi: {title:"Black Bass", mood:"Ambush predator of the weed beds", where:"Weed edges, submerged timber, docks, and shaded drop-offs in warm lakes.", when:"Warm water from spring to autumn, best around dawn and dusk and on cloudy days.", start:"Soft plastic bait on a Texas rig or a topwater lure along weed edges.", color:"#3d5a3d", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Largemouth_Bass_(Micropterus_salmoides).jpg"},
    barbo: {title:"Barbel", mood:"Current-loving bottom grazer", where:"Flowing rivers, tailwaters below dams, gravel bottoms, and slower current seams.", when:"Warm water from spring to autumn, especially at dusk and after rain when flow picks up.", start:"Earthworm or sweetcorn on a bottom rig, presented right on the riverbed.", color:"#b09468", image:"https://commons.wikimedia.org/wiki/Special:FilePath/Barbel.jpg"}
  }
};

const FISH_SEASONS_TRANS = {
  fi: {
    hauki: [
      {label:"Kevät", text:"Jäidenlähdön jälkeen hauki hakeutuu matalille, aurinkoisille lahdenpohjukoille kutemaan huhti-toukokuussa. Vesi on kylmää, joten viehettä kannattaa uittaa hitaasti - pieni vaappu tai matalalla kulkeva jerkkiviehe toimii parhaiten aurinkoisella ja tyynellä säällä, kun matala vesi lämpenee nopeimmin."},
      {label:"Kesä", text:"Helteellä hauki vetäytyy viileämpään veteen, kasvillisuuden suojaan tai syvempien pudotusten reunoille. Parhaat hetket ovat aamu- ja iltahämärä, jolloin pintaviehe tai matalalla kulkeva shad toimii. Tuulinen, pilvinen kesäpäivä pitää hauen aktiivisena myös keskipäivällä."},
      {label:"Syksy", text:"Veden viiletessä syys-lokakuussa hauki syö voimakkaasti valmistautuessaan talveen. Isot vaaput, lusikat ja spinnerbaitit tehoavat erityisesti tuulisella säällä, joka sekoittaa vettä ja tuo happea ja ravintokaloja rantavyöhykkeelle."},
      {label:"Talvi", text:"Jään alla hauki liikkuu hitaammin, mutta pysyy usein aktiivisena kasvillisuuden aukoissa ja syvänteiden reunoilla, varsinkin aamu- ja iltahämärässä. Pilkkikalastuksessa isompi, hitaasti liikuteltava viehe tai eläväsyötti toimii parhaiten, kun kirkas pakkaskeli vaihtuu lauhempaan."}
    ],
    kuha: [
      {label:"Kevät", text:"Kutuaikaan touko-kesäkuussa kuha liikkuu matalampiin, lämpimämpiin lahtiin. Kalastus onnistuu parhaiten iltahämärässä ja yöllä pienellä jigillä tai vaapulla, koska kylmä kevätvesi hidastaa kalan aineenvaihduntaa päivällä."},
      {label:"Kesä", text:"Lämmin kesävesi aktivoi kuhan, mutta kirkas päivänvalo painaa sen syvänteisiin tai sameaan veteen. Parhaat saalismahdollisuudet ovat pilvisellä säällä, iltahämärässä ja yöllä - jigi pohjan tuntumassa tai kuhan vaappu vetouistelussa."},
      {label:"Syksy", text:"Syksyllä kuha kokoontuu syvänteiden reunoille ja kovapohjaisille penkoille ravintokalojen perässä. Pystypilkintä veneestä ja hitaasti aukovat jigit toimivat hyvin, erityisesti tyyninä, pilvisinä päivinä."},
      {label:"Talvi", text:"Jään alla kuha viihtyy syvänteissä ja liikkuu hitaasti. Pilkki tai pieni tuulastin lähellä pohjaa, hidas nostoliike ja pitkät tauot - parhaat hetket ovat usein hämärän tunnit ja ilmanpaineen ollessa vakaa."}
    ],
    ahven: [
      {label:"Kevät", text:"Kutuaikaan huhti-toukokuussa ahvenparvet kokoontuvat matalille, kasvillisuuden reunustamille alueille. Pieni jigi tai lippa toimii hyvin lämpimimpään aikaan päivästä, kun aurinko on lämmittänyt matalan veden."},
      {label:"Kesä", text:"Kesällä ahven syö usein koko päivän, mutta parhaat piikit ovat aamulla ja illalla. Kevyt tuuli ja pieni pintakuohu auttavat peittämään vieheen liikkeen - mikrojigi, pieni lusikka tai dropshot toimivat laitureilla ja kivikoilla."},
      {label:"Syksy", text:"Syksyllä ahven parveutuu suuremmiksi joukoiksi ja seuraa pikkukalaparvia avoimilla penkoilla. Tuulinen, pilvinen päivä tuo kalan lähemmäs pintaa - kokeile pieniä vaappuja ja lusikoita."},
      {label:"Talvi", text:"Jään alla ahven liikkuu hitaammin mutta on usein hyvin tavoitettavissa syvänteiden reunoilta. Pieni pilkki tai vaappupilkki, hidas ja tasainen liike, toimii parhaiten aamu- ja iltahämärässä."}
    ],
    taimen: [
      {label:"Kevät", text:"Keväällä kylmä, hapekas vesi houkuttelee taimenta virran saumoihin ja niskoille. Kapea lusikka tai vaappu, uitettuna virran mukana, toimii parhaiten pilvisellä ja viileällä säällä."},
      {label:"Kesä", text:"Lämpimällä kesäsäällä taimen hakeutuu viileämpään, hapekkaaseen veteen - virtapaikkoihin, syvempiin suvantoihin tai ulkosaariston tuulen puolelle. Parhaat hetket ovat aamu- ja iltahämärä."},
      {label:"Syksy", text:"Syksyllä nousukalat liikkuvat jokisuille ja virtapaikkoihin. Pilvinen, tuulinen sää ja hämärän tunnit ovat parhaita - perho, pieni jigi tai kapea lusikka virran mukaan uitettuna."},
      {label:"Talvi", text:"Talvella taimen liikkuu hitaasti kylmässä vedessä, mutta avovesialueilla ja sulissa virtapaikoissa kalastus voi onnistua leudompina päivinä. Muista aina tarkistaa paikalliset rauhoitukset ja alamitat."}
    ],
    sarki: [
      {label:"Kevät", text:"Kutuaikaan touko-kesäkuussa särkikalat kokoontuvat matalille, kasvillisuuden reunustamille alueille syömään. Pieni koukku, mato tai toukka koho-ongella toimii hyvin lämpimänä, tyynenä päivänä."},
      {label:"Kesä", text:"Lämpimänä kesänä särkikalat viihtyvät lämpimissä lahdissa ja laitureilla koko päivän. Ruokinta kokoaa parven paikalleen - maissi, leipä tai toukka toimivat syöttinä tyynellä säällä."},
      {label:"Syksy", text:"Veden viiletessä särkikalat vetäytyvät syvemmälle, mutta lämpimät, aurinkoiset päivät voivat tuoda parven takaisin matalaan."},
      {label:"Talvi", text:"Talvella särkikalat liikkuvat hitaasti ja syövät vähän. Pilkkikalastuksessa pieni koukku ja hidas, herkkä vapa auttavat havaitsemaan aristelevat otit."}
    ],
    karppi: [
      {label:"Kevät", text:"Veden lämmetessä keväällä karppi aktivoituu ja hakeutuu matalille, aurinkoisille alueille. Esisyöttäminen ja kärsivällisyys kannattavat, kun vesi ylittää noin 12 astetta."},
      {label:"Kesä", text:"Lämmin kesävesi on karpin parasta aikaa - aamuyö ja ilta ovat tehokkaimpia hetkiä. Boili tai maissi hiuskoukussa syöttöpaikalla, joka on esisyötetty säännöllisesti."},
      {label:"Syksy", text:"Syksyllä karppi syö voimakkaasti valmistautuessaan talveen, ja ilmanpaineen lasku ennen ukkosta tai sadetta aktivoi kalaa entisestään."},
      {label:"Talvi", text:"Talvella karpin aineenvaihdunta hidastuu merkittävästi ja se syö harvoin. Kalastus onnistuu parhaiten leudoimpina päivinä syvemmissä talvehtimiskuopissa."}
    ],
    monni: [
      {label:"Kevät", text:"Alkukeväällä monni on vielä hidas kylmässä vedessä, mutta veden lämpenemisen myötä toukokuun lopulla se alkaa aktivoitua syvänteiden ja jokien mutkien tuntumassa."},
      {label:"Kesä", text:"Lämpimät kesäyöt ovat monnin parasta aikaa. Ukkosen jälkeinen ilmanpaineen muutos ja lämmin, tyyni yö saavat ison monnin liikkeelle - iso luonnonsyötti tai clonking-tekniikka toimii."},
      {label:"Syksy", text:"Syksyllä monni syö vielä aktiivisesti lämpimien päivien iltoina ennen kuin siirtyy talvehtimispaikkoihin syvänteisiin."},
      {label:"Talvi", text:"Talvella monni on lähes liikkumaton syvänteiden pohjalla ja kalastus on harvoin kannattavaa - paras aika palaa jälleen kevään lämpenemisen myötä."}
    ],
    mustebassi: [
      {label:"Kevät", text:"Veden lämpenemisen myötä keväällä mustebassi hakeutuu matalille kutupaikoille kasvillisuuden reunoille. Hidas soft plastic -syötti texas-riggauksella toimii hyvin."},
      {label:"Kesä", text:"Lämpimällä kesäsäällä mustebassi viihtyy varjoisilla pudotuksilla ja upotettujen puiden luona. Aamu- ja iltahämärä sekä pilvinen sää tuovat kalan lähemmäs pintaa - pintaviehe toimii tyynellä säällä."},
      {label:"Syksy", text:"Syksyllä mustebassi seuraa pikkukalaparvia avoimemmilla alueilla ennen siirtymistä talvehtimispaikkoihin syvemmälle."},
      {label:"Talvi", text:"Talvella mustebassi on hitaampi ja pysyttelee syvemmässä vedessä - hidas, pieni viehe lähellä pohjaa toimii parhaiten leudompina päivinä."}
    ],
    barbo: [
      {label:"Kevät", text:"Kevään tulviin ja kohonneeseen virtaamaan toutain reagoi aktiivisesti - mato tai maissi pohjasiimalla virran hidastumakohdissa toimii hyvin."},
      {label:"Kesä", text:"Lämpimällä kesäsäällä toutain syö parhaiten hämärän aikaan ja sateen jälkeen, kun virtaama kasvaa hetkellisesti."},
      {label:"Syksy", text:"Syksyllä toutain kerääntyy syvempiin virran hidastumakohtiin ja patojen alavesiin ennen talvea."},
      {label:"Talvi", text:"Talvella toutain on hidas ja viettää ajan syvimmissä virran suvantopaikoissa - kalastus on harvinaisempaa mutta mahdollista leudompina jaksoina."}
    ]
  },
  en: {
    hauki: [
      {label:"Spring", text:"After ice-out, pike moves onto shallow, sun-warmed bays to spawn in April-May. The water is still cold, so work lures slowly - a small wobbler or a shallow-running jerkbait works best on calm, sunny days when the shallows warm up fastest."},
      {label:"Summer", text:"In hot weather pike retreats to cooler water, weed cover, or the edges of deeper drop-offs. The best windows are dawn and dusk, when a topwater lure or a shallow-running shad works well. Windy, overcast summer days keep pike active even at midday."},
      {label:"Autumn", text:"As the water cools in September-October, pike feeds aggressively ahead of winter. Large spoons, wobblers, and spinnerbaits are effective, especially on windy days that mix the water and bring oxygen and baitfish to the shoreline."},
      {label:"Winter", text:"Under the ice, pike moves more slowly but often stays active near weed gaps and the edges of deep basins, especially at dawn and dusk. For ice fishing, a larger, slow-moving lure or live bait works best, particularly when a clear cold spell gives way to milder weather."}
    ],
    kuha: [
      {label:"Spring", text:"During the May-June spawning period, zander moves into shallower, warmer bays. Fishing works best at dusk and at night with a small jig or wobbler, since cold spring water slows the fish's metabolism during the day."},
      {label:"Summer", text:"Warm summer water activates zander, but bright daylight pushes it into deep water or turbid areas. The best chances come on cloudy days, at dusk, and at night - a jig worked near the bottom or a zander-style trolling lure."},
      {label:"Autumn", text:"In autumn, zander gathers along deep edges and hard-bottomed ridges, following baitfish. Vertical jigging from a boat and slow-worked soft plastics do well, especially on calm, overcast days."},
      {label:"Winter", text:"Under the ice, zander stays in deep basins and moves slowly. A jig or small lure fished close to the bottom with a slow lift and long pauses works best, often during twilight hours and when air pressure is stable."}
    ],
    ahven: [
      {label:"Spring", text:"During the April-May spawning period, perch schools gather in shallow areas lined with vegetation. A small jig or spinner works well during the warmest part of the day, once the sun has warmed the shallows."},
      {label:"Summer", text:"In summer, perch often feeds all day, but the strongest bites come in the morning and evening. A light breeze and a bit of surface chop help mask lure movement - micro jigs, small spoons, and drop-shot rigs work well around docks and rocky shoals."},
      {label:"Autumn", text:"In autumn, perch forms larger schools and follows baitfish shoals in open areas. A windy, overcast day brings the fish closer to the surface - try small wobblers and spoons."},
      {label:"Winter", text:"Under the ice, perch moves more slowly but is often easy to find along the edges of deep basins. A small ice jig or wobbler with a slow, steady motion works best at dawn and dusk."}
    ],
    taimen: [
      {label:"Spring", text:"In spring, cold, oxygen-rich water draws trout to current seams and the heads of rapids. A slender spoon or wobbler worked with the current works best on overcast, cool days."},
      {label:"Summer", text:"In hot summer weather, trout seeks cooler, oxygenated water - current areas, deeper pools, or the windward side of the outer archipelago. The best windows are dawn and dusk."},
      {label:"Autumn", text:"In autumn, migrating fish move into river mouths and current areas. Overcast, windy weather and twilight hours are best - a fly, small jig, or slender spoon fished with the current."},
      {label:"Winter", text:"In winter, trout moves slowly in cold water, but open-water areas and unfrozen current spots can still produce fish on milder days. Always check local closed seasons and minimum size limits."}
    ],
    sarki: [
      {label:"Spring", text:"During the May-June spawning period, roach schools gather in shallow, weed-lined areas to feed. A small hook with a worm or maggot on a float rig works well on warm, calm days."},
      {label:"Summer", text:"In warm summer weather, roach favor warm bays and docks throughout the day. Groundbaiting keeps the school in place - sweetcorn, bread, or maggot work well as bait in calm conditions."},
      {label:"Autumn", text:"As the water cools, roach retreat to deeper water, though warm, sunny days can still draw the school back into the shallows."},
      {label:"Winter", text:"In winter, roach moves slowly and feeds sparingly. Ice fishing calls for a small hook and a sensitive, slow presentation to detect cautious bites."}
    ],
    karppi: [
      {label:"Spring", text:"As the water warms in spring, carp becomes active and moves into shallow, sunlit areas. Pre-baiting and patience pay off once the water passes roughly 12°C."},
      {label:"Summer", text:"Warm summer water is carp's prime season - early morning and evening are the most productive windows. A boilie or sweetcorn on a hair rig at a regularly pre-baited swim works well."},
      {label:"Autumn", text:"In autumn, carp feeds heavily ahead of winter, and a pressure drop before a thunderstorm or rain often triggers extra activity."},
      {label:"Winter", text:"In winter, carp's metabolism slows drastically and it feeds rarely. Fishing works best on the mildest days in deeper wintering holes."}
    ],
    monni: [
      {label:"Spring", text:"In early spring, catfish is still sluggish in cold water, but as the water warms toward the end of May it starts becoming active near deep holes and river bends."},
      {label:"Summer", text:"Warm summer nights are catfish's prime time. A pressure change after a thunderstorm combined with a warm, calm night brings big catfish on the move - a large natural bait or the clonking technique works well."},
      {label:"Autumn", text:"In autumn, catfish still feeds actively on warm evenings before moving to deep wintering spots."},
      {label:"Winter", text:"In winter, catfish is nearly motionless on the bottom of deep holes and fishing is rarely worthwhile - the best time returns with spring warming."}
    ],
    mustebassi: [
      {label:"Spring", text:"As the water warms in spring, black bass moves onto shallow spawning areas along weed edges. A slow soft-plastic bait on a Texas rig works well."},
      {label:"Summer", text:"In warm summer weather, black bass favors shaded drop-offs and submerged timber. Dawn, dusk, and cloudy weather bring fish closer to the surface - a topwater lure works well in calm conditions."},
      {label:"Autumn", text:"In autumn, black bass follows baitfish shoals into more open areas before moving to deeper wintering spots."},
      {label:"Winter", text:"In winter, black bass slows down and stays in deeper water - a slow, small lure fished near the bottom works best on milder days."}
    ],
    barbo: [
      {label:"Spring", text:"Barbel responds actively to spring floods and rising flow - a worm or sweetcorn on a bottom rig in slower current seams works well."},
      {label:"Summer", text:"In warm summer weather, barbel feeds best at dusk and after rain, when the flow briefly picks up."},
      {label:"Autumn", text:"In autumn, barbel gathers in deeper, slower current areas and tailwaters below dams ahead of winter."},
      {label:"Winter", text:"In winter, barbel is sluggish and spends its time in the deepest, slowest current pools - fishing is less common but possible during milder spells."}
    ]
  }
};

export { TIME_TRANS, FISH_INFO_TRANS, FISH_SEASONS_TRANS };
