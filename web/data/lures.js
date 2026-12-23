const LURES_TRANS = {
  fi: {
    hauki: {
      clear:{tag:"Kirkas vesi", name:"Luonnonvärinen haukivaappu", desc:"15-20 cm vaappu, hopea-sininen tai ahvenkuvio. Vedä hitaasti ja pidä pitkiä taukoja."},
      murky:{tag:"Samea / pilvinen", name:"Ärsykeväri ja leveä uinti", desc:"Oranssi, firetiger, keltainen tai musta. Kokeile lusikkaa, spinnerbaitia tai isoa shadia."},
      cold:{tag:"Kylmä vesi (kevätsyksy)", name:"Hidas suspari tai isohko jigi", desc:"Suspending-vaappu pitkillä leijutustauoilla tai tummasävyinen haukijigi syvältä."}
    },
    kuha: {
      clear:{tag:"Kirkas vesi", name:"Luonnollinen salakka/kuore-jigi", desc:"10-12 cm jigi, helmiäisvalkoinen, hopeinen tai vihertävä sävy. Keskity pohjan lähelle."},
      murky:{tag:"Samea vesi", name:"Keltaoranssi ärsykejigi", desc:"Fluori-vihreä tai kirkkaan keltainen v-pyrstöinen jigi. Kalasta iltahämärässä hieman ylempää."},
      cold:{tag:"Kylmä vesi / syvä", name:"Pystyjigi tai tasapainopilkki", desc:"Tarkka tarjoilu kaikuluotaimen avulla tai syvänteen päällä hitaasti uiva jigi."}
    },
    ahven: {
      clear:{tag:"Kirkas vesi", name:"Matojigi tai pikkulippa", desc:"Moottoriöljyn tai vihreän värinen jigi, tai koon 2 kuparilippa. Nopea, eloisa uitto."},
      murky:{tag:"Samea vesi", name:"Kirkas jigi tai värikäs lippa", desc:"Fluori-keltainen jigi tai koon 2-3 hopea-punainen lippa. Ärsytä ahven iskupisteillä."},
      cold:{tag:"Kylmä vesi", name:"Hidas mikrojigi tai tasapaino", desc:"Erittäin kevyt jigipää, tumma lierojigi tai pieni pystypilkki varovaisella liikkeellä."}
    },
    taimen: {
      clear:{tag:"Kirkas vesi", name:"Kapea lusikkauistin", desc:"Kromi, hopea-sininen tai vihertävä kapea lusikka. Nopea kelaus ja äkilliset pysäytykset."},
      murky:{tag:"Samea / tyrsky", name:"Kupari-punainen tai oranssi lusikka", desc:"Messinki, kupari tai ärsyke-oranssi lusikka tai pienehkö vilkasliikkeinen vaappu."},
      cold:{tag:"Kylmä vesi", name:"Hitaasti uppoava perho / putkiperho", desc:"Valkoinen, musta tai oliivi streameri joella, tai hidasliikkeinen vaappu merellä."}
    },
    sarki: {
      clear:{tag:"Kaikki kelit", name:"Kevyt onkilaite", desc:"Pieni herkkä koho, ohut siima, pieni koukku ja syötiksi kärpäsentoukka tai mato."},
      murky:{tag:"Samea vesi", name:"Tuoksuva pohjaonki", desc:"Pohjaonki varustettuna maissilla, madolla tai mäskitahnalla, joka houkuttelee tuoksullaan."},
      cold:{tag:"Kylmä vesi", name:"Erittäin pieni mikrosyötti", desc:"Käytä kaikkein pienimpiä kärpäsentoukkia tai leivänmurua aivan pohjan tuntumassa."}
    },
    karppi: {
      clear:{tag:"Kirkas vesi", name:"Hiuskoukku ja boili", desc:"Pieni 12-16 mm boili tai tiikeripähkinä hiuskoukussa, ohut siima ja pitkä syöttöaika. Karppi on kirkkaassa vedessä varovainen."},
      murky:{tag:"Samea vesi", name:"Tuoksuva pop-up ja mäskitys", desc:"Kirkasvärinen pop-up-boili (esim. ananas tai mansikka) kellutettuna hieman pohjasta, runsas mäskitys houkuttimeksi."},
      cold:{tag:"Kylmä vesi (kevätsyksy)", name:"Pieni syötti ja pitkä odotus", desc:"Pienempi syötti kuten maissi tai pelletti, syvänteen tai auringonpuoleisen rannan läheltä. Karppi syö hitaasti kylmässä vedessä."}
    },
    monni: {
      clear:{tag:"Kirkas vesi", name:"Iso vaappu tai isohko jigi", desc:"15-25 cm tummasävyinen vaappu tai musta/violetti softbait syötettynä hitaasti pohjan tuntumassa syvänteiden reunoilla."},
      murky:{tag:"Samea vesi", name:"Clonk-houkutus ja luonnonsyötti", desc:"Perinteinen clonking-tekniikka (äänihoukutus) yhdistettynä isoon luonnonsyöttiin, kuten kokonaiseen kalaan tai isoon maamatokimppuun."},
      cold:{tag:"Kylmä vesi / talvi", name:"Hidas pohjasyötti", desc:"Monni on kylmässä vedessä hidas ja passiivinen - tarjoile syvänteessä hitaasti liikkuva tai paikallaan pysyvä luonnonsyötti."}
    },
    mustebassi: {
      clear:{tag:"Kirkas vesi", name:"Luonnollinen soft plastic -syötti", desc:"Vihertävä tai luonnonvärinen worm tai creature bait keveällä texas-riggauksella, pitkillä tauoilla kasvillisuuden reunalla."},
      murky:{tag:"Samea vesi", name:"Isokokoinen ärsykevärinen spinnerbait", desc:"Musta-sininen tai firetiger-värinen spinnerbait tai chatterbait, jonka tärinä auttaa bassia löytämään syötin sameassa vedessä."},
      cold:{tag:"Kylmä vesi (kevätsyksy)", name:"Hidas jig ja pieni syötti", desc:"Pieni jig-and-pig tai droptshot-rigattu pienempi soft plastic hitaasti syvänteen pohjaa pitkin, mustebassi on kylmässä vedessä laiska."}
    },
    barbo: {
      clear:{tag:"Kirkas vesi", name:"Pieni luonnonsyötti pohjassa", desc:"Kastemato tai maissi kevyellä pohjasiimalla virtaavan veden alavirran puolella, kun kala näkee syötin kaukaa."},
      murky:{tag:"Samea vesi", name:"Tuoksuva pellettisyötti", desc:"Pellettiseos tai mäskitahna houkuttimena, syötti pysyy pohjassa virran hidastumakohdassa."},
      cold:{tag:"Kylmä vesi (talvi)", name:"Pieni, hidas pohjasyötti", desc:"Luciobarbus vetäytyy syvempiin patoaltaisiin talvella - tarjoile pieni syötti hitaasti aivan pohjan tuntumassa."}
    }
  },
  en: {
    hauki: {
      clear:{tag:"Clear Water", name:"Natural Pike Wobbler", desc:"15-20 cm wobbler, silver-blue or perch pattern. Retrieve slowly with long pauses."},
      murky:{tag:"Murky / Cloudy", name:"Attractor Color & Wide Action", desc:"Orange, firetiger, yellow or black. Try a spoon, spinnerbait, or big soft plastic shad."},
      cold:{tag:"Cold Water (Spring/Autumn)", name:"Slow Suspending Minnow or Big Jig", desc:"Suspending jerkbait with long neutrally-buoyant pauses, or a dark-colored soft bait retrieved deep."}
    },
    kuha: {
      clear:{tag:"Clear Water", name:"Natural Bleak/Smelt Jig", desc:"10-12 cm soft plastic jig, pearlescent white, silver, or greenish shade. Focus near the bottom."},
      murky:{tag:"Murky Water", name:"Yellow-Orange Attractor Jig", desc:"Chartreuse or bright yellow V-tail soft bait. Fish higher in the water column during dusk."},
      cold:{tag:"Cold Water / Deep", name:"Vertical Jig or Balance Jig", desc:"Precise presentation using sonar, or a slow-moving soft plastic swim jig over deep spots."}
    },
    ahven: {
      clear:{tag:"Clear Water", name:"Worm Jig or Small Spinner", desc:"Motor oil or green pumpkin soft bait, or a size 2 copper spinner. Fast, lively retrieve."},
      murky:{tag:"Murky Water", name:"Bright Jig or Colorful Spinner", desc:"Chartreuse jig or size 2-3 silver-red spinner. Irritate perch with high-contrast strike points."},
      cold:{tag:"Cold Water", name:"Slow Micro Jig or Balance", desc:"Very light jig head, dark worm-like soft bait, or a small vertical jig with gentle movements."}
    },
    taimen: {
      clear:{tag:"Clear Water", name:"Slender Spoon Lure", desc:"Chrome, silver-blue, or greenish slender spoon. Fast retrieve with sudden spin stops."},
      murky:{tag:"Murky / Surf", name:"Copper-Red or Orange Spoon", desc:"Brass, copper, or attractor orange spoon, or a small lively wobbler."},
      cold:{tag:"Cold Water", name:"Slowly Sinking Fly / Tube Fly", desc:"White, black, or olive streamer in rivers, or a slow-moving wobbler in the sea."}
    },
    sarki: {
      clear:{tag:"All Conditions", name:"Light Float Rig", desc:"Small sensitive float, thin line, tiny hook baited with a maggot, earthworm, or corn."},
      murky:{tag:"Murky Water", name:"Scented Bottom Ledger", desc:"Bottom ledger rig baited with corn, worm, or groundbait paste that attracts fish by smell."},
      cold:{tag:"Cold Water", name:"Extremely Small Micro Bait", desc:"Use the smallest maggots or breadcrumbs presented right on the bottom."}
    },
    karppi: {
      clear:{tag:"Clear Water", name:"Hair Rig & Small Boilie", desc:"A small 12-16 mm boilie or a tiger nut on a hair rig, light line and a long baiting period. Carp are wary in clear water."},
      murky:{tag:"Murky Water", name:"Scented Pop-up & Groundbait", desc:"A bright pop-up boilie (e.g. pineapple or strawberry) fished just off bottom, with generous groundbaiting to draw fish in."},
      cold:{tag:"Cold Water (Spring/Autumn)", name:"Small Bait & Long Wait", desc:"Smaller bait such as sweetcorn or pellets near a deep hole or a sun-warmed bank. Carp feed slowly in cold water."}
    },
    monni: {
      clear:{tag:"Clear Water", name:"Large Wobbler or Big Jig", desc:"A 15-25 cm dark-colored wobbler or a black/purple soft plastic worked slowly near the bottom along deep edges."},
      murky:{tag:"Murky Water", name:"Clonking & Natural Bait", desc:"Traditional clonking (sound-attraction technique) combined with a large natural bait such as a whole fish or a big bunch of nightcrawlers."},
      cold:{tag:"Cold Water / Winter", name:"Slow Bottom Bait", desc:"Wels catfish become slow and passive in cold water - offer a slow-moving or stationary natural bait in a deep hole."}
    },
    mustebassi: {
      clear:{tag:"Clear Water", name:"Natural Soft Plastic Bait", desc:"A green or natural-colored worm or creature bait on a light Texas rig, with long pauses along weed edges."},
      murky:{tag:"Murky Water", name:"Large Attractor Spinnerbait", desc:"A black-blue or firetiger colored spinnerbait or chatterbait, whose vibration helps bass find the bait in murky water."},
      cold:{tag:"Cold Water (Spring/Autumn)", name:"Slow Jig & Small Bait", desc:"A small jig-and-pig or a drop-shotted small soft plastic worked slowly along a deep bottom - bass are sluggish in cold water."}
    },
    barbo: {
      clear:{tag:"Clear Water", name:"Small Natural Bottom Bait", desc:"An earthworm or sweetcorn on a light bottom rig on the downstream side of the current, since the fish can spot bait from far away in clear water."},
      murky:{tag:"Murky Water", name:"Scented Pellet Bait", desc:"A pellet mix or groundbait paste as an attractor, with the bait held on the bottom where the current slows."},
      cold:{tag:"Cold Water (Winter)", name:"Small, Slow Bottom Bait", desc:"Luciobarbus retreat to deeper pools below dams in winter - offer a small bait worked slowly right on the bottom."}
    }
  }
};

const REAL_LURES_TRANS = {
  fi: {
    hauki: [
      {brand:"Rapala", model:"X-Rap Twitchin' Mullet 10", type:"Pintaviehe", note:"Nykivä \"walk-the-dog\"-uinti aivan pinnassa. Toimii parhaiten tyynellä säällä hämärän aikaan, kun hauki jahtaa parvia pinnassa."},
      {brand:"Savage Gear", model:"3D Line Thru Pike Prey 17 cm", type:"Rikattava uistin", note:"Runko on syötetty vaijerin läpi, joten se kestää ison hauen puraisun eikä katkea koukun kohdalta."},
      {brand:"Rapala", model:"X-Rap Magnum XRMAG20", type:"Suspari (jerkbait)", note:"Uppoaa 1,5-4 metriin ja jää leijumaan tauolla - klassikko haukikelille, missä kala seisoo kasvillisuuden reunalla."},
      {brand:"Illex", model:"Depth Squad 25SR", type:"Nivelvaappu", note:"Uintisyvyys noin 2-3 metriä tasaisella vedolla, laaja sivuttaisliike houkuttelee hauen näkemään vieheen kauempaa."},
      {brand:"Westin", model:"Swim Jig 40 g + softshad", type:"Jigipää + softbait", note:"Pudota pohjaan ja pomputa hitaasti - toimii syvänteen reunalla etenkin kylmällä vedellä keväällä ja syksyllä."},
      {brand:"Rapala", model:"Down Deep Husky Jerk DHJ14", type:"Syvännevaappu", note:"Sukeltaa nopeasti 4-5 metriin ja pysyy siellä tasaisella vedolla - hyvä valinta selkeälle syvänteen reunalle."},
      {brand:"Blue Fox", model:"Vibrax Pike koko 6", type:"Lippa", note:"Voimakkaasti värisevä terä toimii hakuvieheenä sameassakin vedessä, kun paikkaa ei vielä tunneta."},
      {brand:"Savage Gear", model:"3D Suicide Duck 12,5 cm", type:"Pintaviehe", note:"Poikasjäljittelijä kesäisille kasvillisuusalueille - vedä hitaasti lampien ja ruovikon reunaa varhaisaamuna."},
      {brand:"Abu Garcia", model:"Toby 40 g", type:"Lusikka", note:"Painava heittolusikka, jolla kattaa nopeasti isoja avovesialueita ja löytää haukiparven tuntemattomalta järveltä."}
    ],
    kuha: [
      {brand:"Rapala", model:"Shad Rap SR07", type:"Matala vaappu", note:"Uintisyvyys noin 1-1,5 metriä. Kokeile hämärässä, kun kuha nousee matalikolle syömään."},
      {brand:"Westin", model:"Swim 12 cm kevyellä jigipäällä", type:"Softbait", note:"Kevyt 5-8 g jigipää pitää vieheen matalassa avoveden reunalla ilman että se uppoaa liikaa."},
      {brand:"Rapala", model:"X-Rap Jigging Shad Rap", type:"Jigivaappu", note:"Yhdistää jigin ja vaapun liikkeen - toimii hyvin 2-4 metrissä, kun kuha seuraa saalisparvea välivedessä."},
      {brand:"Savage Gear", model:"Cutbait Herring 15 cm", type:"Softbait jigillä", note:"Realistinen silakkamalli keskisyvyyteen, erityisen hyvä syksyn kuhakelillä."},
      {brand:"Berkley", model:"PowerBait Power Grub 5\" + 20-30 g jigipää", type:"Jigi", note:"Tuoksuva softbait aivan pohjan tuntumassa - kaikuluotain auttaa löytämään kuhaparven syvänteestä."},
      {brand:"Rapala", model:"Jigging Rap W7", type:"Pystyjigi", note:"Pudotetaan suoraan alas veneestä tai jäältä, toimii parhaiten kun kuha seisoo tarkasti tietyllä syvyydellä."},
      {brand:"Storm", model:"360GT Searchbait 12 cm", type:"Hakusoftbait", note:"Monikäyttöinen softbait, jolla kattaa nopeasti eri syvyyksiä ja löytää kuhaparven tuntemattomalta alueelta."},
      {brand:"Rapala", model:"CountDown CD9", type:"Uppovaappu", note:"Uppoaa tasaisesti, joten voit laskea vieheen juuri halutulle syvyydelle loivasti viettävän pohjan yllä."},
      {brand:"Westin", model:"Swim Glidebait 17 cm", type:"Liukuvaappu", note:"Hidas, leveä liukuva uinti tehoaa varovaisiin, kirkkaan veden kuhiin loppukesästä ja syksyllä."}
    ],
    ahven: [
      {brand:"Rapala", model:"Ultra Light Shad ULS04", type:"Pikkuvaappu", note:"Kevyt ja pieni, sopii ahvenparville, jotka jahtaavat kalanpoikasia aivan pinnan tuntumassa kesällä."},
      {brand:"Mepps", model:"Aglia koko 2", type:"Lippa", note:"Klassinen pyörivä lippa, nopea uitto tehoaa aktiivisiin, matalassa liikkuviin ahveniin."},
      {brand:"Berkley", model:"PowerBait Power Grub 3\" + 5-8 g jigipää", type:"Jigi", note:"Perusase ahvenelle 2-3 metrissä kivikoiden ja kasvillisuuden reunalla."},
      {brand:"Rapala", model:"Jigging Rap W3", type:"Pystyjigi", note:"Pieni pystyjigi, jota pomputellaan laiturilta tai veneestä - toimii hyvin ahvenparven yläpuolella."},
      {brand:"VMC", model:"Tumbler Jig + Gulp! 2\" Minnow", type:"Jigi", note:"Painava jigipää vie vieheen nopeasti pohjaan - isot ahvenet seisovat usein syvänteen reunalla."},
      {brand:"Rapala", model:"Slab Rap SLR05", type:"Pystyjigi", note:"Tiheä, väriseva liike houkuttelee ahvenen pureskelemaan myös syvässä ja kylmässä vedessä."},
      {brand:"Westin", model:"Swim Bull 6 cm", type:"Softbait", note:"Luonnollinen kalanpoikasjäljittelijä, hyvä hakuviehe ahvenparven paikallistamiseen rakenteiden liepeiltä."},
      {brand:"Blue Fox", model:"Vibrax koko 1", type:"Lippa", note:"Pieni, voimakkaasti värisevä lippa - klassinen hakuviehe kivikkoisilla rannoilla."},
      {brand:"Rapala", model:"Jigging Shad Rap 5 cm", type:"Jigivaappu", note:"Yhdistää pomputuksen ja liukuvan uinnin - tehokas veneestä kalastettaessa syvemmillä ahvenpaikoilla."}
    ],
    taimen: [
      {brand:"Abu Garcia", model:"Toby 12 g", type:"Lusikka", note:"Klassinen taimenlusikka virran niskalle ja koskien läheisyyteen - nopea kelaus, äkkipysäytys tuo osumat."},
      {brand:"Rapala", model:"Original Floater F11", type:"Vaappu", note:"Pintaan nouseva vaappu toimii hyönteisnousun aikaan tai hiljaisella virtauksella."},
      {brand:"Salmo", model:"Slider SD10", type:"Vaappu", note:"Uintisyvyys noin 1-3 metriä, laaja S-mutkainen uinti houkuttelee taimenta virran saumoilla."},
      {brand:"Blue Fox", model:"Vibrax Super Vibrax", type:"Lippa", note:"Värisevä terä toimii sameassakin vedessä, klassikko joki- ja rantakalastuksessa."},
      {brand:"Rapala", model:"Down Deep Husky Jerk DHJ12", type:"Syvännevaappu", note:"Sukeltaa syvälle suvantoihin - toimii etenkin kylmällä vedellä, kun taimen seisoo pohjan tuntumassa."},
      {brand:"Abu Garcia", model:"Toro 30-40 g", type:"Raskas lusikka", note:"Painava lusikka meren syvemmillä paikoilla ja virtaavassa vedessä, kun pintaviehe ei uppoa tarpeeksi."},
      {brand:"Rapala", model:"X-Rap 10", type:"Uppovaappu (jerkbait)", note:"Monikäyttöinen jerkbait joen suulle ja virran saumoihin - nykivä veto tauoilla tuo osumat."},
      {brand:"Mepps", model:"Aglia Long koko 2", type:"Pitkälippa", note:"Vilkkuva, pitkärunkoinen lippa toimii hyvin sameahkossa jokivedessä."},
      {brand:"Westin", model:"Swim Sandeel 15 cm", type:"Softbait", note:"Luonnollinen tuulenkalajäljittelijä rannikon taimenille, jotka syövät pikkukalaparvia."}
    ],
    sarki: [
      {brand:"Kevyt kohovapa", model:"Herkkä 1-2 g koho + koukku 16-18", type:"Kohokalastus", note:"Syötiksi vesiperhosen toukka tai pieni mato aivan pinnan tuntumaan, kun särki nousee syömään hyönteisiä."},
      {brand:"Leipäsyötti", model:"Leivänkuori pinnassa", type:"Pintasyötti", note:"Toimii etenkin lämpiminä iltoina laitureiden ja ruovikoiden lähellä."},
      {brand:"Method feeder", model:"Kevyt syöttikoriyhdistelmä + maissi", type:"Syöttikalastus", note:"Houkuttelee parven paikalle ja pitää syötin kasvillisuuden reunalla."},
      {brand:"Koho + pohjapaino", model:"Kevyt kohoyhdistelmä", type:"Kohokalastus", note:"Syötiksi toukka tai mato, koho säädetään niin että syötti roikkuu juuri kasvillisuuden yläpuolella."},
      {brand:"Pohjaonki", model:"Matolla tai maississa tuoksuva pohjavapa", type:"Pohjakalastus", note:"Kalasta aivan pohjan tuntumassa, kun särki vetäytyy syvemmälle kylmällä säällä."},
      {brand:"Raskas syöttikori", model:"Mäskitahnalla täytetty", type:"Syöttikalastus", note:"Tuoksu leviää tehokkaasti syvässä vedessä ja kokoaa parven pysyvästi paikalle."},
      {brand:"Waggler-koho", model:"Pitkävartinen koho + hieno siima", type:"Kohokalastus", note:"Kantaa pitkälle avoveden puolelle ja pysyy silti herkkänä hienoisillekin nykäisyille."},
      {brand:"Väritetty maissi", model:"Vaaleanpunainen tai keltainen maissi", type:"Syötti", note:"Erottuu luonnollisesta ravinnosta ja houkuttelee särjen usein nopeammin sameassa vedessä."},
      {brand:"Kastemato", model:"Pieni koukku, luonnollinen esitys", type:"Syötti", note:"Toimii ympäri vuoden ja on erityisen tehokas heti sateen jälkeen, kun matoja huuhtoutuu veteen."}
    ],
    karppi: [
      {brand:"Sensas", model:"Boilie 14 mm", type:"Hiuskoukkusyötti", note:"Kova boili hiuskoukussa pitää syötin tehokkaana pitkään, kun pikkukalat eivät pääse sitä nykimään."},
      {brand:"Korda", model:"Wafter Pop-up 15 mm", type:"Kellutettu syötti", note:"Nousee hieman pohjasta lietteisillä pohjilla ja erottuu paremmin mäskitetyssä syöttipaikassa."},
      {brand:"Fox", model:"Method Feeder -koriyhdistelmä", type:"Syöttikalastus", note:"Tiivis mäskipallo houkuttelee karpin nopeasti syöttipaikalle, erityisesti kanavissa ja järvissä."},
      {brand:"Nash", model:"Tiikeripähkinä hiuskoukussa", type:"Luonnonsyötti", note:"Klassinen, karppien suosima syötti, joka toimii hyvin esisyötetyillä paikoilla."}
    ],
    monni: [
      {brand:"Sportex", model:"Iso uistin tai clonker-tanko", type:"Clonking-houkutus", note:"Perinteinen ranskalainen monninkalastustekniikka - äänivärähtely houkuttelee monnin kauempaakin."},
      {brand:"Black Cat", model:"Iso softbait 20-30 cm", type:"Softbait", note:"Uitetaan hitaasti syvänteen pohjan tuntumassa, erityisesti lämpiminä kesäöinä."},
      {brand:"Team Catfish", model:"Kokonainen kala tai iso matokimppu", type:"Luonnonsyötti", note:"Tukevalla siimalla ja isolla koukulla varustettu syötti pohjaan, kun monni ei liiku aktiivisesti."}
    ],
    mustebassi: [
      {brand:"Illex", model:"Deracoup 106F", type:"Pintaviehe", note:"Ranskalainen bassiklassikko - toimii erinomaisesti kasvillisuuden reunalla aamu- ja iltahämärässä."},
      {brand:"Rapala", model:"CrushCity Rip Roller", type:"Softbait", note:"Monikäyttöinen softbait, joka jäljittelee luonnollista pikkukalaa kasvillisuuden reunalla."},
      {brand:"Berkley", model:"PowerBait Power Worm 10 cm", type:"Texas rig -syötti", note:"Klassinen madonjäljitelmä, joka uitetaan hitaasti pohjan tuntumassa kasvillisuudessa."},
      {brand:"Molix", model:"Chatter Bait 14 g", type:"Ärsykeviehe", note:"Voimakkaasti tärisevä viehe, joka toimii hyvin sameassa vedessä ja tuulisella säällä."}
    ],
    barbo: [
      {brand:"Sensas", model:"Pellettiseos + pohjasiima", type:"Pohjakalastus", note:"Pelletti tai mäskitahna houkuttimena, syötti kastematoa tai maissia pidettynä virran hidastumakohdassa."},
      {brand:"Rive", model:"Kevyt feeder-koriyhdistelmä", type:"Syöttikalastus", note:"Pitää syötin paikallaan virtaavassa vedessä ja levittää tuoksua tehokkaasti alavirtaan."},
      {brand:"Kastemato", model:"Iso kastemato pohjakoukussa", type:"Luonnonsyötti", note:"Klassinen pohjasyötti, joka toimii erityisen hyvin sateen jälkeen kohonneessa virtaamassa."}
    ]
  },
  en: {
    hauki: [
      {brand:"Rapala", model:"X-Rap Twitchin' Mullet 10", type:"Topwater lure", note:"A twitching \"walk-the-dog\" action right on the surface. Best in calm weather at dusk, when pike chase baitfish up top."},
      {brand:"Savage Gear", model:"3D Line Thru Pike Prey 17 cm", type:"Line-through swimbait", note:"The body is threaded on the leader wire, so it survives even the biggest pike bite without snapping at the hook."},
      {brand:"Rapala", model:"X-Rap Magnum XRMAG20", type:"Suspending jerkbait", note:"Sits at 1.5-4 m and hovers on the pause - a classic for pike holding along weed edges."},
      {brand:"Illex", model:"Depth Squad 25SR", type:"Jointed swimbait", note:"Runs about 2-3 m on a steady retrieve, with a wide side-to-side action that pike can spot from further away."},
      {brand:"Westin", model:"Swim Jig 40 g + soft shad", type:"Jighead + softbait", note:"Let it sink to bottom and hop it slowly - works well along deep drop-offs, especially in spring and autumn."},
      {brand:"Rapala", model:"Down Deep Husky Jerk DHJ14", type:"Deep diver", note:"Dives fast to 4-5 m and holds there on a steady retrieve - a solid choice for a well-defined deep edge."},
      {brand:"Blue Fox", model:"Vibrax Pike size 6", type:"Spinner", note:"A strong-vibrating blade that works well as a search bait in murky water when you don't know the spot yet."},
      {brand:"Savage Gear", model:"3D Suicide Duck 12.5 cm", type:"Topwater lure", note:"A fry imitation for summer weed beds - work it slowly along lily pads and reed edges early in the morning."},
      {brand:"Abu Garcia", model:"Toby 40 g", type:"Spoon", note:"A heavy casting spoon that covers large open-water areas fast and helps locate pike on an unfamiliar lake."}
    ],
    kuha: [
      {brand:"Rapala", model:"Shad Rap SR07", type:"Shallow shad", note:"Runs about 1-1.5 m. Try it at dusk when zander move onto shallow flats to feed."},
      {brand:"Westin", model:"Swim 12 cm on a light jighead", type:"Softbait", note:"A light 5-8 g jighead keeps the lure shallow along the edge of open water without sinking too fast."},
      {brand:"Rapala", model:"X-Rap Jigging Shad Rap", type:"Jigging swimbait", note:"Combines a jig and a swimbait action - works well at 2-4 m when zander follow baitfish mid-column."},
      {brand:"Savage Gear", model:"Cutbait Herring 15 cm", type:"Softbait on a jig", note:"A realistic herring imitation for mid-depth, especially strong during the autumn zander bite."},
      {brand:"Berkley", model:"PowerBait Power Grub 5\" + 20-30 g jighead", type:"Jig", note:"A scented softbait fished right on bottom - sonar helps you find the zander school in a deep hole."},
      {brand:"Rapala", model:"Jigging Rap W7", type:"Vertical jig", note:"Dropped straight down from a boat or through the ice, best when zander hold tight at a specific depth."},
      {brand:"Storm", model:"360GT Searchbait 12 cm", type:"Search softbait", note:"A versatile softbait that covers several depths quickly, great for locating zander in unfamiliar water."},
      {brand:"Rapala", model:"CountDown CD9", type:"Sinking wobbler", note:"Sinks at a steady rate, so you can count it down to the exact depth over a gently sloping bottom."},
      {brand:"Westin", model:"Swim Glidebait 17 cm", type:"Glidebait", note:"A slow, wide gliding action that works well on cautious clear-water zander in late summer and autumn."}
    ],
    ahven: [
      {brand:"Rapala", model:"Ultra Light Shad ULS04", type:"Micro swimbait", note:"Light and small, matches summer perch schools chasing fry right near the surface."},
      {brand:"Mepps", model:"Aglia size 2", type:"Spinner", note:"A classic in-line spinner - a fast retrieve triggers active perch feeding shallow."},
      {brand:"Berkley", model:"PowerBait Power Grub 3\" + 5-8 g jighead", type:"Jig", note:"A go-to perch setup for 2-3 m along rocky or weedy edges."},
      {brand:"Rapala", model:"Jigging Rap W3", type:"Vertical jig", note:"A small vertical jig worked from a dock or boat - effective right above a perch school."},
      {brand:"VMC", model:"Tumbler Jig + Gulp! 2\" Minnow", type:"Jig", note:"A heavier jighead gets down fast - bigger perch often hold along deep edges."},
      {brand:"Rapala", model:"Slab Rap SLR05", type:"Vertical jig", note:"A tight, vibrating action that still draws strikes in deep, cold water."},
      {brand:"Westin", model:"Swim Bull 6 cm", type:"Softbait", note:"A natural fry imitation, a good search bait for locating active perch schools around structure."},
      {brand:"Blue Fox", model:"Vibrax size 1", type:"Spinner", note:"A small, strongly vibrating blade - a classic search bait along rocky shorelines."},
      {brand:"Rapala", model:"Jigging Shad Rap 5 cm", type:"Jigging swimbait", note:"Combines a jigging and gliding action - effective from a boat over deeper perch marks."}
    ],
    taimen: [
      {brand:"Abu Garcia", model:"Toby 12 g", type:"Spoon", note:"A classic sea trout spoon for current seams and rapids - fast retrieve with a sudden stop triggers strikes."},
      {brand:"Rapala", model:"Original Floater F11", type:"Wobbler", note:"A floating wobbler that works well during a hatch or in gentle current."},
      {brand:"Salmo", model:"Slider SD10", type:"Wobbler", note:"Runs about 1-3 m with a wide S-curve action that draws trout along current seams."},
      {brand:"Blue Fox", model:"Vibrax Super Vibrax", type:"Spinner", note:"The vibrating blade works even in murky water - a river and shore-fishing classic."},
      {brand:"Rapala", model:"Down Deep Husky Jerk DHJ12", type:"Deep diver", note:"Dives deep into pools - especially effective in cold water when trout hold near the bottom."},
      {brand:"Abu Garcia", model:"Toro 30-40 g", type:"Heavy spoon", note:"A heavy spoon for deeper sea spots and stronger current, when a surface lure won't sink enough."},
      {brand:"Rapala", model:"X-Rap 10", type:"Sinking jerkbait", note:"A versatile jerkbait for river mouths and current seams - a twitch-pause retrieve triggers strikes."},
      {brand:"Mepps", model:"Aglia Long size 2", type:"Long spinner", note:"A flashy, elongated spinner that works well in slightly stained river water."},
      {brand:"Westin", model:"Swim Sandeel 15 cm", type:"Softbait", note:"A natural sandeel profile for coastal sea trout feeding on baitfish schools."}
    ],
    sarki: [
      {brand:"Light float rod", model:"Sensitive 1-2 g float + size 16-18 hook", type:"Float fishing", note:"Bait with a maggot or small worm right near the surface when roach rise to feed on insects."},
      {brand:"Bread bait", model:"Bread crust on the surface", type:"Surface bait", note:"Works especially well on warm evenings near docks and reed edges."},
      {brand:"Method feeder", model:"Light feeder cage + sweetcorn", type:"Feeder fishing", note:"Draws the school in and keeps the bait along a weed edge."},
      {brand:"Float rig", model:"Light float set-up", type:"Float fishing", note:"Bait with a maggot or worm, set so it hangs just above the weed line."},
      {brand:"Bottom ledger rig", model:"Worm or sweetcorn on a scented rig", type:"Bottom fishing", note:"Fish right on the bottom once roach move deeper in cold weather."},
      {brand:"Heavy feeder cage", model:"Filled with groundbait paste", type:"Feeder fishing", note:"The scent spreads efficiently in deep water and holds the school in place."},
      {brand:"Waggler float", model:"Long-bodied waggler + fine line", type:"Float fishing", note:"Casts further into open water while staying sensitive to even light bites."},
      {brand:"Dyed sweetcorn", model:"Bright pink or yellow corn", type:"Bait", note:"Stands out from natural food and often draws roach faster in coloured water."},
      {brand:"Earthworm", model:"Small hook, natural presentation", type:"Bait", note:"A year-round classic, especially effective right after rain when worms wash into the water."}
    ],
    karppi: [
      {brand:"Sensas", model:"Boilie 14 mm", type:"Hair rig bait", note:"A hard boilie on a hair rig stays effective for a long time, since small fish can't strip it off the hook."},
      {brand:"Korda", model:"Wafter Pop-up 15 mm", type:"Buoyant bait", note:"Sits slightly off a silty bottom and stands out better in a baited, groundbaited swim."},
      {brand:"Fox", model:"Method Feeder rig", type:"Feeder fishing", note:"A tight ball of groundbait draws carp to the swim quickly, especially in canals and lakes."},
      {brand:"Nash", model:"Tiger nut on a hair rig", type:"Natural bait", note:"A classic carp favorite that works especially well in a pre-baited swim."}
    ],
    monni: [
      {brand:"Sportex", model:"Large lure or clonking pole", type:"Clonking technique", note:"A traditional French wels catfish technique - the sound vibration draws catfish in from further away."},
      {brand:"Black Cat", model:"Large softbait 20-30 cm", type:"Softbait", note:"Worked slowly near the bottom of a deep hole, especially on warm summer nights."},
      {brand:"Team Catfish", model:"Whole fish or a large worm bunch", type:"Natural bait", note:"Sturdy line and a large hook presented on the bottom, for when catfish aren't actively moving."}
    ],
    mustebassi: [
      {brand:"Illex", model:"Deracoup 106F", type:"Topwater lure", note:"A French bass-fishing classic - excellent along weed edges at dawn and dusk."},
      {brand:"Rapala", model:"CrushCity Rip Roller", type:"Softbait", note:"A versatile softbait imitating natural baitfish along weed edges."},
      {brand:"Berkley", model:"PowerBait Power Worm 10 cm", type:"Texas-rigged bait", note:"A classic worm imitation worked slowly near the bottom through cover."},
      {brand:"Molix", model:"Chatter Bait 14 g", type:"Attractor lure", note:"A strongly vibrating lure that works well in murky water and windy conditions."}
    ],
    barbo: [
      {brand:"Sensas", model:"Pellet mix + bottom rig", type:"Bottom fishing", note:"Pellets or groundbait paste as an attractor, with earthworm or sweetcorn held where the current slows."},
      {brand:"Rive", model:"Light feeder cage", type:"Feeder fishing", note:"Holds the bait in place in flowing water and spreads scent efficiently downstream."},
      {brand:"Earthworm", model:"Large earthworm on a bottom hook", type:"Natural bait", note:"A classic bottom bait, especially effective after rain when the flow picks up."}
    ]
  }
};

export { LURES_TRANS, REAL_LURES_TRANS };
