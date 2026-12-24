const TIPS_TRANS = {
  fi: [
    {tag:"Pakkaa mukaan", title:"Peruspaketti rannalle", desc:"Monipuolinen rasia syntyy muutamasta lusikasta, vaapusta, lipasta, jigistä, perukkeista, pihdeistä ja mittanauhasta."},
    {tag:"Solmut", title:"Harjoittele kaksi solmua", desc:"Viehesolmu ja perukkeen liitos riittävät useimpiin tilanteisiin. Testaa solmu aina vetämällä ennen ensimmäistä heittoa.", links:[{label:"Viehesolmu", url:"https://www.youtube.com/results?search_query=viehesolmu+kalastus"},{label:"Perukkeen liitos", url:"https://www.youtube.com/results?search_query=perukkeen+liitos+kalastus"}]},
    {tag:"Turvallisuus", title:"Vesillä ensin järki", desc:"Pelastusliivit, sääennuste, varavirta puhelimelle ja pimeällä otsalamppu ovat halvempia kuin huono yllätys."},
    {tag:"Lukeminen", title:"Katso tuulen puoli", desc:"Tuuli työntää ravintoa rannoille ja karikoille. Kokeile ensin tuulen pieksemää reunaa, sitten suojaisampaa kohtaa."},
    {tag:"Rytmi", title:"Vaihda vain yhtä asiaa", desc:"Jos ei tärppää, vaihda ensin nopeutta, sitten syvyyttä ja vasta lopuksi väriä. Näin opit, mikä oikeasti vaikutti."},
    {tag:"Vastuullisuus", title:"Mittaa, vapauta, ota kohtuudella", desc:"Tarkista alamitat, rauhoitukset ja paikalliset rajoitukset. Isot emokalat kannattaa usein päästää jatkamaan sukua."}
  ],
  en: [
    {tag:"Pack Wisely", title:"Basic Tackle Box", desc:"A versatile setup consists of a few spoons, wobblers, spinners, soft jigs, wire leaders, pliers, and a tape measure."},
    {tag:"Knots", title:"Master Two Knots", desc:"The improved clinch knot and a leader connection knot are all you need. Always test your knot with a firm pull before casting.", links:[{label:"Clinch Knot", url:"https://www.youtube.com/results?search_query=clinch+knot+fishing"},{label:"Leader Connection", url:"https://www.youtube.com/results?search_query=leader+knot+fishing"}]},
    {tag:"Safety", title:"Common Sense First", desc:"Life jacket, weather forecast, power bank for your phone, and a headlamp for dark hours are much cheaper than a bad surprise."},
    {tag:"Reading", title:"Check Wind Direction", desc:"Wind pushes baitfish and nutrients towards banks and shoals. Try the windward side first, then look for sheltered spots."},
    {tag:"Rhythm", title:"Change One Thing", desc:"If there are no bites, change retrieve speed first, then depth, and color last. This way you learn what actually triggered the strike."},
    {tag:"Ethics", title:"Measure, Release, Conserve", desc:"Check size limits, closed seasons, and local restrictions. Returning large breeding females keeps the fishery healthy."}
  ]
};

const GEAR_PROMO_TRANS = {
  fi: {
    heading: "Suositellut varusteet",
    disclosure: "Mainos · kaupallinen yhteistyö Scandinavian Outdoorin kanssa",
    items: [
      {tag:"Sääsuoja", title:"Rab Downpour Trail LGT -kuoritakki", desc:"Kun kelimittari näyttää tuulista tai sateista keliä, kuivana pysyminen ratkaisee koko reissun. Kevyt kuorikerros mahtuu aina reppuun.", url:"https://scandinavianoutdoor.fi/rab/vaatteet/takit/vedenpitavat-kuoritakit/downpour-trail-lgt-jkt/?currency=EUR&delivery_country=FI&select-color=anthracite&utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511&size=l", label:"Katso kuoritakki"},
      {tag:"Hämärä", title:"Led Lenser HF6R Core -otsalamppu", desc:"Parhaat syöntihetket osuvat usein hämärään aamuun tai iltaan. Kädet vapaana valaiseva otsalamppu on silloin korvaamaton.", url:"https://scandinavianoutdoor.fi/led-lenser/varusteet/valaisimet/otsalamput/ledlens-hf6r-core/?currency=EUR&delivery_country=FI&utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511&color=musta", label:"Katso otsalamppu"},
      {tag:"Turvallisuus", title:"Ursuit Slimline Pro Auto 175N -pelastusliivi", desc:"Veneestä tai laiturilta kalastaessa pelastusliivi on halvin henkivakuutus, mitä voit ostaa.", url:"https://scandinavianoutdoor.fi/ursuit/varusteet/pelastusliivit/slimline-pro-auto-175n/?utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511", label:"Katso pelastusliivi"},
      {tag:"Reissueväät", title:"Sigg Miracle Mug 0,27L -termosmuki", desc:"Pitkä kalapäivä rannalla tai jäällä sujuu paremmin, kun kahvi pysyy kuumana ja eväät tallessa.", url:"https://scandinavianoutdoor.fi/sigg/varusteet/ruokailu-ja-astiat/astiat/027-miracle-mug/?currency=EUR&delivery_country=FI&utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511&color=musta", label:"Katso termosmuki"},
      {tag:"Talvikalastus", title:"Lundhags Grip Ice Claw STD -jäänaskalit", desc:"Pilkkijän ja jäällä liikkuvan ehdoton turvavaruste – parantaa mahdollisuuksia päästä takaisin jään päälle, jos pinta pettää.", url:"https://scandinavianoutdoor.fi/lundhags/talvilajit/talviretkeily/retkiluistelu/grip-ice-claw-std/?utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511", label:"Katso jäänaskalit"},
      {tag:"Paikannus", title:"Garmin eTrex Touch -käsi-GPS", desc:"Muista tarkka kalapaikka reissusta toiseen ja löydä takaisin rantaan pimeälläkin.", url:"https://scandinavianoutdoor.fi/garmin/varusteet/gps-ja-kompassit/kasi-gps-ja-kartat/eterx-touch/?utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511", label:"Katso GPS-laite"}
    ]
  },
  en: {
    heading: "Recommended gear",
    disclosure: "Ad · commercial partnership with Scandinavian Outdoor",
    items: [
      {tag:"Weather protection", title:"Rab Downpour Trail LGT shell jacket", desc:"When the bite index shows wind or rain, staying dry decides the whole trip. A light shell always fits in the pack.", url:"https://scandinavianoutdoor.fi/rab/vaatteet/takit/vedenpitavat-kuoritakit/downpour-trail-lgt-jkt/?currency=EUR&delivery_country=FI&select-color=anthracite&utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511&size=l", label:"See shell jacket"},
      {tag:"Twilight", title:"Led Lenser HF6R Core headlamp", desc:"The best bite windows often land at dusk or dawn. A hands-free headlamp is irreplaceable then.", url:"https://scandinavianoutdoor.fi/led-lenser/varusteet/valaisimet/otsalamput/ledlens-hf6r-core/?currency=EUR&delivery_country=FI&utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511&color=musta", label:"See headlamp"},
      {tag:"Safety", title:"Ursuit Slimline Pro Auto 175N life jacket", desc:"Fishing from a boat or dock, a life jacket is the cheapest life insurance you can buy.", url:"https://scandinavianoutdoor.fi/ursuit/varusteet/pelastusliivit/slimline-pro-auto-175n/?utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511", label:"See life jacket"},
      {tag:"Trail food", title:"Sigg Miracle Mug 0.27L", desc:"A long day on the shore or ice goes better when your coffee stays hot and your food stays put.", url:"https://scandinavianoutdoor.fi/sigg/varusteet/ruokailu-ja-astiat/astiat/027-miracle-mug/?currency=EUR&delivery_country=FI&utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511&color=musta", label:"See mug"},
      {tag:"Ice fishing", title:"Lundhags Grip Ice Claw STD ice picks", desc:"An essential safety item for anglers and anyone on the ice - improves your chances of getting back up if the ice gives way.", url:"https://scandinavianoutdoor.fi/lundhags/talvilajit/talviretkeily/retkiluistelu/grip-ice-claw-std/?utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511", label:"See ice picks"},
      {tag:"Navigation", title:"Garmin eTrex Touch handheld GPS", desc:"Remember the exact spot from trip to trip and find your way back to shore even after dark.", url:"https://scandinavianoutdoor.fi/garmin/varusteet/gps-ja-kompassit/kasi-gps-ja-kartat/eterx-touch/?utm_source=adtraction&utm_medium=affiliate&utm_campaign=adtraction&at_gd=209BFF1A940204E4F61CDA5C9962446D74405511", label:"See GPS device"}
    ]
  }
};

const LINKS_TRANS = {
  fi: [
    {tag:"Viralliset", title:"Luvat ja rajoitukset", desc:"Tarkista kalastonhoitomaksu, aluekohtaiset luvat ja rauhoitusalueet ennen reissua.", links:[{label:"Eräluvat", url:"https://www.eraluvat.fi/kalastus"},{label:"Kalastusrajoitus.fi", url:"https://kalastusrajoitus.fi/"}]},
    {tag:"Sää", title:"Sää ja tuuli", desc:"Kelimittari käyttää Ilmatieteen laitoksen tietoja, mutta reissulle kannattaa tarkistaa myös sadetutka ja tuuliennuste.", links:[{label:"Ilmatieteen laitos", url:"https://www.ilmatieteenlaitos.fi/saa"},{label:"Yr", url:"https://www.yr.no/"}]},
    {tag:"Kartat", title:"Paikan etsiminen", desc:"Syvänteet, karikot, salmet ja kasvillisuusrajat ovat usein parempia kuin satunnainen suora ranta.", links:[{label:"Karttapaikka", url:"https://asiointi.maanmittauslaitos.fi/karttapaikka/"},{label:"Retkikartta", url:"https://www.retkikartta.fi/"}]}
  ],
  en: [
    {tag:"Official", title:"Licenses & Closed Areas", desc:"Check the national fisheries management fee, local permits, and restricted zones before your trip.", links:[{label:"Metsähallitus Permits", url:"https://www.eraluvat.fi/en/fishing.html"},{label:"Fishing Restrictions Map", url:"https://kalastusrajoitus.fi/"}]},
    {tag:"Weather", title:"Weather & Wind", desc:"The bite index uses FMI, but you should also check rain radars and local marine forecasts before heading out.", links:[{label:"Finnish Met Institute", url:"https://en.ilmatieteenlaitos.fi/"},{label:"Yr.no", url:"https://www.yr.no/en"}]},
    {tag:"Maps", title:"Spot Finding", desc:"Deep trenches, reefs, channels, and weed lines are usually much better than an average uniform shore.", links:[{label:"Maanmittauslaitos Map", url:"https://asiointi.maanmittauslaitos.fi/karttapaikka/?lang=en"},{label:"Retkikartta Outdoors", url:"https://www.retkikartta.fi/?lang=en"}]}
  ]
};

export { TIPS_TRANS, GEAR_PROMO_TRANS, LINKS_TRANS };
