// Jatkokysymykset löytyvät myös toisen aiheen esimerkeistä.
const reissu = '/kalareissun-suunnittelu.html';
const vieheet = '/vieheen-valinta.html';
const jigit = '/jigikalastus.html';

export const knowledge = [
  {
    id: 'aloitus',
    examples: [
      'Miten aloitan kalastuksen?',
      'Olen ihan aloittelija',
      'Vinkkejä ensikertalaiselle',
      'Mistä lähden liikkeelle jos en ole ikinä kalastanut?',
      'Haluan opetella kalaan',
      'Miten pääsen alkuun?'
    ],
    answer:
      'Jos haluat nähdä tärpit selvästi, kokeile ensin mato-onkea laiturin kupeessa. Jos tykkäät liikkua, ota kevyt virveli ja pieni lippa. Valitse ensimmäiselle reissulle yksi tekniikka ja kokeile sitä kolmessa erilaisessa kohdassa.',
    follow: 'Miten kasaan mato-ongen?',
    href: reissu
  },
  {
    id: 'pakkaus',
    examples: [
      'Mitä pakkaan kalareissulle?',
      'Mitä mukaan kalaan?',
      'Mitä kalastusvälineitä tarvitsen?',
      'Mitä aloittelijan vieherasiaan?',
      'Perusvarusteet rannalle',
      'Mitä ostan virvelin lisäksi?'
    ],
    answer:
      'Ota virvelin kaveriksi pieni lippa, lusikka sekä muutama jigi ja kahdenpainoisia jigipäitä. Pakkaa myös varalukkoja, perukkeet, siimaleikkuri, pitkäkärkiset pihdit, haavi ja mitta. Kokeile jo kotona, että siima kulkee kaikista vaparenkaista ja kelan jarru antaa periksi.',
    follow: 'Millainen virveli aloittelijalle?',
    href: vieheet + '#peruspaketti'
  },
  {
    id: 'vapa',
    examples: [
      'Millainen virveli aloittelijalle?',
      'Miten valitsen virvelin?',
      'Mikä vapa jigaukseen?',
      'Kuinka pitkä vapa kannattaa ostaa?',
      'Mitä vavan viehepaino tarkoittaa?',
      'Suosittele edullista virvelisettiä',
      'Millainen heittovapa yleiskalastukseen?'
    ],
    answer:
      'Kevyeen heittokalastukseen kokeilisin noin 2,1–2,4 metrin avokelavapaa, jonka viehesuositus on esimerkiksi 5–20 g. Laske jigiin mukaan sekä pää että kumiosa. Jos heität enimmäkseen isoja haukivieheitä, valitse järeämpi vapa niiden todellisen painon mukaan.',
    follow: 'Minkä kokoinen kela?',
    href: jigit + '#faq'
  },
  {
    id: 'haspeli',
    examples: [
      'Minkä kokoinen kela?',
      'Haspeli vai hyrräkela?',
      'Kumpi avokela vai umpikela?',
      'Millainen kela virveliin?',
      'Mikä on haspeli?',
      'Minkä kelan ostan?'
    ],
    answer:
      'Haspeli eli avokela on helppo valinta ensimmäiseen virveliin. Kevyessä heittokalastuksessa kokeilisin kokoluokkaa 2000–2500, mutta vertaa myös painoa ja siimatilavuutta, sillä koot vaihtelevat merkeittäin. Hyrräkelaa harkitsisin etenkin toistuviin heittoihin raskailla vieheillä.',
    follow: 'Kuitusiima vai monofiili?'
  },
  {
    id: 'siima',
    examples: [
      'Kuitusiima vai monofiili?',
      'Mitä siimaa virveliin?',
      'Kuinka paksu siima jigaukseen?',
      'Punottu vai tavallinen siima?',
      'Minkä vahvuinen siima?',
      'Mikä ero on monolla ja kuidulla?',
      'Minkä siiman valitsen?',
      'Mikä siima sopii ahvenelle?'
    ],
    answer:
      'Kevyeen jigaukseen lähtisin noin 0,10–0,14 mm kuitusiimalla. Se joustaa vähän, joten pohja ja tärpit tuntuvat hyvin. Pienillä lipoilla ja lusikoilla myös noin 0,20–0,25 mm monofiili toimii ja joustaa kalan riuhtaistessa. Tarkista lisäksi pakkauksen vetolujuus ja vavan siimasuositus.',
    follow: 'Miten puolaan siiman?'
  },
  {
    id: 'puolaus',
    examples: [
      'Miten puolaan siiman?',
      'Paljonko siimaa kelaan?',
      'Miten täytän puolan?',
      'Miten vaihdan siiman avokelaan?',
      'Kuitusiima pyörii puolalla',
      'Tarvitsenko pohjasiimaa?'
    ],
    answer:
      'Jos sileä puola ei pidä kuitusiimaa, kelaa alle kerros monofiilia ja liitä kuitu siihen. Pujota siima vavan alimmasta renkaasta ja tarkista, että se kulkee sangan siimarullan kautta. Kelaa tasaisella kevyellä vastuksella, kunnes reunaan jää noin 1–2 mm tilaa.',
    follow: 'Miten yhdistän kaksi siimaa?'
  },
  {
    id: 'jarru',
    examples: [
      'Miten säädän kelan jarrun?',
      'Kuinka tiukalle jarru?',
      'Kela antaa liikaa siimaa',
      'Siima katkeaa kalan riuhtaistessa',
      'Kitkajarrun säätö',
      'Jarru luistaa vastaiskussa'
    ],
    answer:
      'Pujota siima renkaiden läpi ja kokeile vetoa tasaisesti esimerkiksi jousivaa’alla. Aloita noin neljäsosasta siiman tai perukkeen pienemmästä ilmoitetusta vetolujuudesta. Jarrun pitäisi päästää siimaa tasaisesti ilman nykäystä, kun veto kasvaa.',
    follow: 'Miksi kala karkaa kesken kelauksen?'
  },
  {
    id: 'heitto',
    examples: [
      'Miten heitän virvelillä?',
      'Opeta heittämään avokelalla',
      'Milloin päästän siimasta irti?',
      'Heittotekniikka haspelilla',
      'Miten saan heiton osumaan?',
      'Heitto menee liian korkealle'
    ],
    answer:
      'Ota siima etusormelle, avaa sanka ja jätä viehe noin 30 cm kärjen alle. Tee pehmeä kiihtyvä heitto ja vapauta siima, kun vapa osoittaa kohteen yläpuolelle. Jos viehe karkaa taivaalle, päästä irti hieman myöhemmin. Sulje sanka käsin ja kelaa löysä pois.',
    follow: 'Miten heitän pidemmälle?'
  },
  {
    id: 'pituus',
    examples: [
      'Miten heitän pidemmälle?',
      'Miksi viehe ei lennä?',
      'Miten lisää heittopituutta?',
      'Heitot jäävät lyhyiksi',
      'Mikä lentää vastatuuleen?',
      'Miten saan lisää metrejä heittoon?'
    ],
    answer:
      'Kokeile ensin tiivistä lusikkaa tai muuta hyvin lentävää viehettä läheltä vavan viehesuosituksen keskikohtaa. Tarkista, ettei puola ole vajaa tai siima kiertynyt kärjen ympäri. Rauhallinen kiihdytys, jossa vapa taipuu vieheen painosta, vie usein pidemmälle kuin kova riuhtaisu.',
    follow: 'Miten puolaan siiman?'
  },
  {
    id: 'sotku',
    examples: [
      'Miksi siima menee sotkuun?',
      'Kuitusiimaan tulee tuulisolmuja',
      'Siima kiertyy kierteelle',
      'Avokela tekee lenkkejä',
      'Siimaa purkautuu puolalta',
      'Miten estän siimasotkut?'
    ],
    answer:
      'Sulje avokelan sanka käsin ja kiristä siima ennen ensimmäistä kammenkierrosta. Jos puolalle jää löysä lenkki, pura siimaa sen ohi ja kelaa se takaisin kevyessä vedossa. Tarkista myös, ettei puola ole liian täynnä ja että sangan siimarulla pyörii.',
    follow: 'Paljonko siimaa kelaan?'
  },
  {
    id: 'peruke',
    examples: [
      'Tarvitsenko perukkeen?',
      'Mikä peruke hauelle?',
      'Teräs vai fluorocarbon?',
      'Kuinka pitkä tapsi?',
      'Hauki katkaisi siiman',
      'Mihin fluorocarbonia käytetään?'
    ],
    answer:
      'Jos hauki voi napata vieheen, valitsisin noin 30–40 cm teräs- tai titaaniperukkeen. Ohut fluorocarbon sopii kuitusiiman jatkeeksi suojaamaan kivien hankaukselta, mutta hauen hampaat voivat katkaista sen. Vaihda rispaantunut tai pahasti taittunut peruke.',
    follow: 'Miten yhdistän kaksi siimaa?',
    href: '/hauen-kalastus.html#valineet'
  },
  {
    id: 'palomar',
    examples: [
      'Miten teen Palomar-solmun?',
      'Palomarin sidonta',
      'Miten sidon vieheen siimaan?',
      'Paras solmu kuitusiimalle',
      'Miten kiinnitän viehelukon?',
      'Näytä helppo kalastussolmu',
      'Miten teen viehesolmun?'
    ],
    answer:
      'Taita siima kaksin ja pujota taitettu lenkki viehelukon silmän läpi. Tee kaksinkertaisella siimalla löysä tavallinen solmu ja vie koko lukko taitetun lenkin läpi. Kostuta Palomar-solmu, vedä molemmista siimanpäistä tasaisesti ja tarkista, että lenkki kiristyy silmään. Kokeile pitävyyttä ennen kuin lyhennät irtopään.',
    follow: 'Miten sidon koukun monofiiliin?'
  },
  {
    id: 'uni',
    examples: [
      'Miten sidon koukun monofiiliin?',
      'Miten teen uni-solmun?',
      'Miten sidon ongenkoukun?',
      'Mikä solmu monofiilille?',
      'Miten kiinnitän koukun siimaan?',
      'Viehesolmu pienelle silmälle'
    ],
    answer:
      'Pujota siima koukun silmän läpi ja käännä noin 15 cm takaisin pääsiiman viereen. Tee irtopäällä lenkki ja kierrä pää lenkin sisällä molempien siimojen ympäri 5–6 kertaa. Kostuta, kiristä kierrokset irtopäästä ja liu’uta solmu silmään pääsiimasta vetämällä. Testaa pito.',
    follow: 'Miten laitan madon koukkuun?'
  },
  {
    id: 'tuplauni',
    examples: [
      'Miten yhdistän kaksi siimaa?',
      'Miten liitän fluorocarbonin kuitusiimaan?',
      'Miten teen tuplaunin?',
      'Perukkeen liitossolmu',
      'Miten sidon tapsin pääsiimaan?',
      'Miten kaksi siimaa solmitaan yhteen?'
    ],
    answer:
      'Aseta siimat noin 20 cm matkalta rinnakkain, päät vastakkaisiin suuntiin. Tee toisella irtopäällä lenkki ja kierrä pää lenkin sisällä molempien siimojen ympärille, monolla noin 5 ja ohuella kuidulla 8–10 kertaa. Kiristä kierrokset ja toista toisella irtopäällä. Kostuta solmut, vedä ne pääsiimoista vastakkain ja testaa liitos.',
    follow: 'Tarvitsenko perukkeen?'
  },
  {
    id: 'koho',
    examples: [
      'Miten kasaan mato-ongen?',
      'Miten ongitaan koholla?',
      'Mihin kohtaan laitetaan koho?',
      'Paljonko painoa onkeen?',
      'Onkisyvyyden säätö',
      'Miksi koho makaa kyljellään?'
    ],
    answer:
      'Kiinnitä siimaan koho, sen alle painot ja päähän pieni koukku. Laita alin paino aluksi noin 20 cm koukun yläpuolelle ja säädä painoa niin, että vedestä erottuu hyvin kohon kärki. Siirrä kohoa ylemmäs siimassa, kun haluat syötin syvemmälle. Jos koho kaatuu kyljelleen vasta matalassa kohdassa, painot saattavat levätä pohjalla.',
    follow: 'Mitä syötiksi onkeen?'
  },
  {
    id: 'syotti',
    examples: [
      'Mitä syötiksi onkeen?',
      'Paras onkisyötti',
      'Millä voi onkia jos ei ole matoja?',
      'Käykö maissi syötiksi?',
      'Voiko leivällä onkia?',
      'Mitä koukkuun särjelle?'
    ],
    answer:
      'Kokeile ensin pientä madonpätkää tai kärpäsentoukkaa. Särjelle voit tarjota myös pienen nokareen vaaleaa leipää ja isommille särkikaloille maissinjyvän. Jos syötti katoaa ilman kunnon tärppiä, pienennä annosta ja jätä koukun kärki näkyviin.',
    follow: 'Miten laitan madon koukkuun?'
  },
  {
    id: 'mato',
    examples: [
      'Miten laitan madon koukkuun?',
      'Mato varastetaan koukusta',
      'Miten pujotan kastemadon?',
      'Onko koukun kärki piilotettava?',
      'Kala vie syötin muttei tartu',
      'Miten mato pysyy koukussa?'
    ],
    answer:
      'Pujota lyhyt madonpätkä koukkuun yhdestä tai kahdesta kohdasta ja jätä pieni pää liikkumaan vapaasti. Pidä koukun kärki esillä. Jos kala vain nyppii pitkää häntää, lyhennä sitä ennen kuin vaihdat koukkua.',
    follow: 'Mihin kohtaan laitetaan koho?'
  },
  {
    id: 'jigipaa',
    examples: [
      'Minkä painoinen jigipää?',
      'Paljonko grammoja jigiin?',
      'Sopiva jigipään paino viiteen metriin',
      'Kuinka raskas pää virtaveteen?',
      'En tunne pohjaa jigillä',
      'Jigipään koko syvyyden mukaan'
    ],
    answer:
      'Kokeile tyynessä vedessä 1–3 metriin 5–7 gramman jigipäätä, 3–6 metriin 7–12 g ja 6–10 metriin 12–18 g. Lisää painoa yksi askel kerrallaan, jos virta tai siiman tuulipussi hukkaa pohjakosketuksen. Kevennä, jos jigi putoaa heti takaisin pohjaan eikä ehdi leijua.',
    follow: 'Miten uitan jigiä?',
    href: jigit + '#paino'
  },
  {
    id: 'rigaus',
    examples: [
      'Miten laitan jigin koukkuun?',
      'Jigin rigaus',
      'Miten asennan jigipään?',
      'Mistä koukku ulos kumista?',
      'Miksi jigi ui vinossa?',
      'Jigikumi pyörii kelatessa'
    ],
    answer:
      'Aseta koukku ensin kumin kyljelle ja merkitse peukalolla kohta, jossa koukun mutka alkaa. Työnnä kärki keskeltä jigin nokkaa suoraan sisään ja tuo se selästä ulos merkin kohdalta. Kumin pitää levätä suorana ja pyrstön liikkua vapaasti. Tarkista uinti lähivedessä.',
    follow: 'Miten uitan jigiä?',
    href: jigit + '#rigaus'
  },
  {
    id: 'jigaus',
    examples: [
      'Miten uitan jigiä?',
      'Miten jigataan?',
      'Opeta jigikalastuksen perusteet',
      'Millainen kelausrytmi jigillä?',
      'Mitä on pohjajigaus?',
      'Miten kalastan jigillä pohjasta?'
    ],
    answer:
      'Anna jigin vajota, kunnes siima löystyy pohjakosketuksen merkiksi. Kelaa yksi tai kaksi kierrosta ja anna jigin vajota uudestaan kevyellä tuntumalla. Jos siima nytkähtää sivulle tai pysähtyy tavallista aikaisemmin, poista löysä ja nosta vapaa napakasti.',
    follow: 'Minkä painoinen jigipää?',
    href: jigit + '#uitto'
  },
  {
    id: 'pohjatartunta',
    examples: [
      'Jigi jää pohjaan kiinni',
      'Miten kalastan heinikon seassa?',
      'Viehe kerää ruohoa',
      'Miten välttää pohjatärpit?',
      'Koukku tarttuu kiviin',
      'Mikä on weedless-rigaus?'
    ],
    answer:
      'Kivikossa kevennä jigipäätä ja aloita kelaus juuri ennen pohjakosketusta. Kasvillisuudessa kokeile offset-koukkua, jonka kärki lepää aivan kumin selkää vasten. Heitä kasvuston suuntaisesti, jolloin viehe kulkee pidempään reunalla ja kerää vähemmän heinää.',
    follow: 'Miten laitan jigin koukkuun?',
    href: jigit + '#faq'
  },
  {
    id: 'dropshot',
    examples: [
      'Miten teen dropshotin?',
      'Mitä on drop shot?',
      'Miten paino tulee koukun alle?',
      'Miten jigiä voi uittaa paikallaan?',
      'Dropshot-rigin sitominen',
      'Miten kalastan paikallaan pysyvää parvea?'
    ],
    answer:
      'Sido koukku Palomar-solmulla ja jätä pitkä irtopää painoa varten. Pujota irtopää vielä koukun silmästä alas niin, että kärki osoittaa ylös, ja kiinnitä paino noin 30 cm koukun alle. Pidä paino pohjassa, värisytä pientä kumia lähes paikallaan ja pidä välillä täysi tauko.',
    follow: 'Miten teen Palomar-solmun?',
    href: jigit + '#dropshot'
  },
  {
    id: 'tarppi',
    examples: [
      'Mistä tunnistan tärpin?',
      'Milloin teen vastaiskun?',
      'Miksi kala ei tartu koukkuun?',
      'Tärppejä tulee mutta ei jää kiinni',
      'Kala näykkii jigin pyrstöä',
      'Miten tartutan kalan?'
    ],
    answer:
      'Jigillä tärppi voi tuntua napautuksena tai näkyä siiman yllättävänä löystymisenä kesken vajoamisen. Kelaa löysä pois ja tee lyhyt, napakka nosto. Jos saat monta pelkkää näpäytystä, tarkista koukun kärki ja kokeile lyhyempää viehettä samalla painolla.',
    follow: 'Miksi kala karkaa kesken kelauksen?',
    href: jigit + '#uitto'
  },
  {
    id: 'karkuutus',
    examples: [
      'Miksi kala karkaa kesken kelauksen?',
      'Miten väsytän kalan?',
      'Kala irtoaa rannassa',
      'Miten haavin kalan?',
      'Kala pääsee aina irti',
      'Miten saan kalan ylös asti?'
    ],
    answer:
      'Pidä vapa kevyellä kaarella ja kelaa löysät heti, jos kala ui sinua kohti. Anna jarrun tehdä töitä syöksyissä. Ohjaa kala lopuksi pää edellä paikallaan odottavaan haaviin ja pidä tuntuma siihen asti, että koko kala on pussin päällä.',
    follow: 'Miten vapautan kalan?'
  },
  {
    id: 'seuraaja',
    examples: [
      'Kala seuraa mutta ei ota',
      'Hauki ui perässä',
      'Miksi kala vain katsoo viehettä?',
      'Kala kääntyy pois rannassa',
      'Näen seuraajia ilman tärppejä',
      'Kala jahtaa uistinta muttei pure'
    ],
    answer:
      'Tee seuraavalla heitolla pieni suunnanvaihto jo muutamaa metriä ennen kohtaa, jossa kala viimeksi kääntyi pois. Kokeile lyhyttä kiihdytystä ja heti sen perään taukoa. Jos seuraaja tulee uudelleen perässä, tarjoa samaan linjaan pienempää viehettä.',
    follow: 'Miten vaihdan uittorytmiä?'
  },
  {
    id: 'tyhja',
    examples: [
      'Miksi kala ei syö?',
      'Ei tuu kalaa',
      'En saa mitään',
      'Ei yhtään tärppiä',
      'Mitä teen kun ei nappaa?',
      'Mitä jos kalat eivät pure?',
      'Miten vältän nollareissun?'
    ],
    answer:
      'Kokeile samassa paikassa ensin hitaampaa uittoa ja sitten eri syvyyttä. Jos muutaman heiton sarja kummassakaan kerroksessa ei anna tärppiä tai seuraajaa, siirry erilaiseen kohtaan, esimerkiksi tasaiselta rannalta kivikon reunaan. Säästä värin vaihtaminen hetkeen, jolloin tiedät kalan olevan paikalla.',
    follow: 'Miten löydän hyvän kalapaikan kartalta?',
    href: reissu + '#muuta'
  },
  {
    id: 'uitto',
    examples: [
      'Miten vaihdan uittorytmiä?',
      'Kuinka nopeasti kelaan?',
      'Miten uitan viehettä?',
      'Miten uitan sitä?',
      'Miten lusikkaa uitetaan?',
      'Kuinka pitkiä taukoja kelatessa?',
      'Tasainen vai nykivä kelaus?'
    ],
    answer:
      'Katso lähivedessä, miten hitaasti voit kelata niin, että viehe vielä ui. Kokeile ensin tasaista kelausta ja toista sama heitto lisäämällä lyhyt pysäytys muutaman kammenkierroksen välein. Seuraa siimaa myös tauolla, varsinkin kun lusikka leijailee alaspäin.',
    follow: 'Kala seuraa mutta ei ota',
    href: vieheet + '#kysymykset'
  },
  {
    id: 'vaappu',
    examples: [
      'Miten viritän vaapun?',
      'Vaappu ui kyljellään',
      'Miksi vaappu puoltaa?',
      'Vaappu nousee pintaan',
      'Miten tarkistan vaapun uinnin?',
      'Vaappu ei ui suoraan'
    ],
    answer:
      'Vedä vaappua ensin lyhyellä siimalla ja tarkista, ettei koukussa ole roskaa tai peruke ole kiertynyt koukun ympärille. Jos vaappu kulkee suorassa hitaasti mutta kaatuu vauhdissa, hidasta. Jos säädettävällä metallilenkillä varustettu vaappu puoltaa aina samaan suuntaan, käännä nokkalenkkiä aivan vähän vastakkaiselle puolelle ja testaa uudelleen.',
    follow: 'Mikä on hyvä vetonopeus?'
  },
  {
    id: 'lippa',
    examples: [
      'Miten uitan lippaa?',
      'Lippa ei pyöri',
      'Miten saan lipan käyntiin?',
      'Miten kalastetaan lippauistimella?',
      'Miksi lipan lehti jumittaa?',
      'Mistä tiedän pyöriikö lippa?'
    ],
    answer:
      'Käynnistä lippa lyhyellä vedolla heti, kun se on haluamassasi syvyydessä. Hidasta kelausta, kunnes tunnet edelleen tasaisen värinän vavassa. Jos värinä häviää, lisää vähän vauhtia ja tarkista seuraavaksi, ettei lehden välissä ole roskaa.',
    follow: 'Siima kiertyy kierteelle'
  },
  {
    id: 'jerkki',
    examples: [
      'Miten uitan jerkkiä?',
      'Miten jerkataan?',
      'Mitä on jerkkikalastus?',
      'Miten saan jerkin liukumaan sivuille?',
      'Voiko jerkata kelalla?',
      'Jerkin uittaminen hauelle'
    ],
    answer:
      'Kokeile liukuvalla jerkillä kahta lyhyttä vavan nykäisyä ja taukoa. Anna heti nykäisyn jälkeen hiukan siimaa, jotta viehe pääsee kääntymään sivulle. Myös lyhyet terävät kammenliikkeet toimivat, jos haluat pitää vavan lähes paikallaan.',
    follow: 'Mikä peruke hauelle?',
    href: '/hauen-kalastus.html#viehe'
  },
  {
    id: 'vetouistelu',
    examples: [
      'Mikä on hyvä vetonopeus?',
      'Miten aloitan vetouistelun?',
      'Kuinka kovaa vedän vaappua?',
      'Miten uistellaan veneestä?',
      'Montako kilometriä tunnissa uistellessa?',
      'Miten käytän S-mutkia vetouistelussa?'
    ],
    answer:
      'Kokeile vaapun uintia ensin veneen vieressä ja valitse nopeus, jolla se ui tasaisesti. Kuhavaapulla voit aloittaa noin 3–4 km/h vauhdista. Aja loivia S-mutkia ja seuraa, tulevatko tärpit hitaammalta sisäkaarteelta vai nopeammalta ulkokaarelta. Kokeile samaa vauhtia seuraavalla suoralla.',
    follow: 'Miten saan vaapun syvemmälle?',
    href: '/kuhan-vetouistelu.html#scurve'
  },
  {
    id: 'vetosyvyys',
    examples: [
      'Miten saan vaapun syvemmälle?',
      'Kuinka paljon siimaa vetouistelussa?',
      'Mikä on vaapun uintisyvyys?',
      'Miten hallitsen vetosyvyyttä?',
      'Miten käytetään takilaa?',
      'Miten saan uistimen kalojen tasolle?'
    ],
    answer:
      'Tarkista ensin vaapun sukellustaulukosta, millä siiman pituudella se saavuttaa tavoitekerroksen. Kokeile yhtä pituutta kerrallaan ja pidä vauhti samana. Jos vaappu ei yllä tarpeeksi alas, kokeile syvännevaappua tai laske viehe takilan avulla hieman kalojen yläpuolelle.',
    follow: 'Miten luen kaikuluotainta?',
    href: '/kuhan-vetouistelu.html#syvyydenhallinta'
  },
  {
    id: 'perho',
    examples: [
      'Miten aloitan perhokalastuksen?',
      'Miten heitän perhoa?',
      'Mitä eroa on pintaperholla ja nymfillä?',
      'Millä perholla aloittaa?',
      'Miten kalastan perholla virrassa?',
      'Kuinka saan perhon ajelehtimaan luonnollisesti?'
    ],
    answer:
      'Jos näet pintakäyntejä, tarjoa kelluvaa pintaperhoa. Veden alle pääset uppoavalla nymfillä. Heitä ensin lyhyt heitto viistosti ylävirtaan ja seuraa perhoa vavankärjellä. Vertaa kulkua pintakupliin ja korjaa siiman kaarta, jos virta alkaa vetää perhoa kuplia nopeammin.',
    follow: 'Miten sidon koukun monofiiliin?'
  },
  {
    id: 'kaiku',
    examples: [
      'Miten luen kaikuluotainta?',
      'Mistä tunnistan kalakaaren?',
      'Miltä pikkukalaparvi näyttää kaiussa?',
      'Miten löydän kalat kaikuluotaimella?',
      'Luotain näyttää pilviä',
      'Kaiku näyttää kaloja mutta ei syö'
    ],
    answer:
      'Tavanomaisessa 2D-kaiussa pikkukalaparvi voi näkyä pilvenä ja yksittäinen kala kaarena tai lyhyenä viivana. Aja sama kohta uudelleen hieman eri suunnasta ja katso, missä syvyydessä merkit toistuvat. Kokeile viehettä ensin hieman merkkien yläpuolella. Yhdestä kaaresta ei yleensä voi päätellä lajia.',
    follow: 'Miten kalastan paikallaan pysyvää parvea?',
    href: '/ahvenen-kalastus.html#parvi'
  },
  {
    id: 'kartta',
    examples: [
      'Miten löydän hyvän kalapaikan kartalta?',
      'Miten luen syvyyskäyriä?',
      'Mikä on penkka?',
      'Miten tunnistan vedenalaisen patin?',
      'Mistä löydän kalapaikan uudella järvellä?',
      'Mitä syvyyskartasta kannattaa etsiä?'
    ],
    answer:
      'Tiheät syvyyskäyrät kertovat jyrkästä rinteestä eli penkasta. Sulkeutuvat käyrät, joiden keskellä syvyyslukema pienenee, paljastavat vedenalaisen kohouman eli patin. Etsi kohta, jossa rinteen muoto muuttuu, ja kokeile sekä matalaa ylälaitaa että syvän puolen juurta.',
    follow: 'Miten kalastan rannalta?',
    href: reissu + '#kartta'
  },
  {
    id: 'ranta',
    examples: [
      'Miten kalastan rannalta?',
      'Mitä tehdä jos ei ole venettä?',
      'Parhaat paikat rantakalastukseen',
      'Mihin heitän laiturilta?',
      'Miten kalastaa mökkirannasta?',
      'Miten heitän viuhkana rannalla?'
    ],
    answer:
      'Aloita heittämällä rannan suuntaisesti kasvillisuuden tai kivikon reunaa pitkin. Levitä heitot sen jälkeen viuhkaksi kohti selkää ja vaihtele vajotusaikaa. Jos paikka ei anna elonmerkkejä, siirry seuraavaan rantamuotoon, esimerkiksi lahden suulta niemen kärkeen.',
    follow: 'Miten heitän pidemmälle?',
    href: reissu + '#kartta'
  },
  {
    id: 'tuuli',
    examples: [
      'Miten tuuli vaikuttaa kalan syöntiin?',
      'Tuulen puoleinen vai suojan puoli?',
      'Kummalta rannalta heitän tuulella?',
      'Miten kalastan tuulisella säällä?',
      'Siimaan syntyy tuulipussi',
      'Mitä tuulensuuntaa suosia?'
    ],
    answer:
      'Kokeile rantaa, jota kohti tuuli puhaltaa, etenkin jos aallokko sekoittaa vettä kivikon reunalla. Pidä vavankärki lähellä pintaa, jotta tuuli ei vie siimaa kaarelle. Jos tuntuma häviää, etsi niemen takaa aallokon ja suojan rajaa.',
    follow: 'Miten kalastan tyynellä?',
    href: reissu + '#esimerkit'
  },
  {
    id: 'tyyni',
    examples: [
      'Miten kalastan tyynellä?',
      'Entä peilityynellä säällä?',
      'Kova auringonpaiste ja kirkas keli',
      'Mistä etsin kalaa aurinkoisena keskipäivänä?',
      'Miten kalastan kun ei tuule?',
      'Kannattaako kalaan kirkkaalla säällä?'
    ],
    answer:
      'Kokeile varjoa antavaa laiturin reunaa, kasvustoa tai matalan vieressä alkavaa rinnettä. Heitä hieman kohteen ohi ja tuo viehe sen läpi mahdollisimman huomaamattomasti. Jos kala säikähtää pintaan osuvaa viehettä, kokeile kevyempää mallia.',
    follow: 'Mikä väri kirkkaaseen veteen?',
    href: reissu + '#esimerkit'
  },
  {
    id: 'kylma',
    examples: [
      'Miten kalastan kylmässä vedessä?',
      'Vesi on kylmää',
      'Keväällä heti jäiden lähdettyä',
      'Miten uitan viehettä myöhään syksyllä?',
      'Kannattaako kylmällä kelata hitaasti?',
      'Miten saan passiivisen kalan ottamaan?'
    ],
    answer:
      'Kokeile viehettä, joka ui vielä hyvin hitaassa vauhdissa. Lyhennä jigin nostoa ja pidennä taukoa niin, että viehe pysyy kauemmin kalan lähellä. Jos olet löytänyt kalat mutta ne eivät seuraa liikkuvaa viehettä, kokeile paikallaan värisevää dropshotia.',
    follow: 'Miten teen dropshotin?',
    href: jigit + '#uitto'
  },
  {
    id: 'vari',
    examples: [
      'Minkä värinen viehe?',
      'Mikä väri toimii parhaiten?',
      'Miten valitsen jigin värin?',
      'Vaalea vai tumma uistin?',
      'Mikä väri hämärässä?',
      'Minkä värinen vaappu yöksi?'
    ],
    answer:
      'Aloita paikallisen pikkukalan sävyllä, esimerkiksi hopeisella kyljellä ja tummalla selällä. Hämärässä kokeile tummaa siluettia, jos kala katsoo viehettä alhaalta kohti vaaleampaa pintaa. Vertaa värejä samanmallisilla vieheillä samalla syvyydellä.',
    follow: 'Mikä väri sameaan veteen?',
    href: vieheet + '#valo'
  },
  {
    id: 'samea',
    examples: [
      'Mikä väri sameaan veteen?',
      'Mitä viehettä ruskeassa vedessä?',
      'Järvi on tumma ja humuspitoinen',
      'Savisessa vedessä ei näe mitään',
      'Entä jos vesi on sameaa?',
      'Mikä näkyy huonossa näkyvyydessä?'
    ],
    answer:
      'Kokeile ensin tummaa runkoa ja kirkasta keltaista tai oranssia pyrstöä. Jos näkyvyys on hyvin lyhyt, valitse voimakkaasti potkiva lapiohäntä tai pyörivä lippa. Vie viehe useasta suunnasta läheltä samaa reunaa, jotta kala ehtii havaita sen.',
    follow: 'Mikä väri kirkkaaseen veteen?',
    href: vieheet + '#valo'
  },
  {
    id: 'kirkas',
    examples: [
      'Mikä väri kirkkaaseen veteen?',
      'Entä kirkkaassa vedessä?',
      'Järvi on tosi kirkas',
      'Mikä viehe läpinäkyvään veteen?',
      'Vesi on kirkasta ja pohja näkyy',
      'Mitä väriä hyvällä näkyvyydellä?'
    ],
    answer:
      'Kokeile läpikuultavaa helmiäistä, hillittyä hopeaa tai pikkukalan ruskeanvihreää selkää. Heitä kohteen ohi, jotta vieheen loiskahdus jää sivuun. Jos kala seuraa mutta kääntyy pois, kokeile ensin saman sävyn pienempää kokoa.',
    follow: 'Mikä väri hämärässä?',
    href: vieheet + '#valo'
  },
  {
    id: 'pilkki',
    examples: [
      'Miten pilkitään?',
      'Miten aloitan pilkkimisen?',
      'Miten uitan pystypilkkiä?',
      'Miten löydän parven pilkillä?',
      'Kuinka kauan yhdellä avannolla?',
      'Miten etsin ahventa pilkillä?'
    ],
    answer:
      'Laske pystypilkki pohjaan ja nosta noin 20 cm irti. Tee muutama selkeä houkutusnosto, pidä tauko ja kokeile sen jälkeen pientä värinää. Käy läpi myös ylemmät vesikerrokset. Jos mitään ei näy tai tunnu muutamassa minuutissa, kokeile seuraavalla reiällä eri syvyyttä.',
    follow: 'Miten uitan tasapainopilkkiä?',
    href: '/ahvenen-kalastus.html#pilkki'
  },
  {
    id: 'morri',
    examples: [
      'Miten pilkin morrilla?',
      'Mikä on mormyska?',
      'Miten morria uitetaan?',
      'Mitä syötiksi morriin?',
      'Pilkkiin vain hipaistaan',
      'Miten näen hennon tärpin pilkillä?'
    ],
    answer:
      'Morri eli mormyska on pieni painotettu koukku, johon voit pujottaa vaikka yhden kärpäsentoukan. Nosta sitä hitaasti pohjan läheltä pienen värinän saattelemana ja pysäytä välillä. Seuraa herkkää vavankärkeä, sillä kalan nostaessa morria kärki saattaa suoristua.',
    follow: 'Miten uitan pystypilkkiä?'
  },
  {
    id: 'tasuri',
    examples: [
      'Miten uitan tasapainopilkkiä?',
      'Miten tasurilla pilkitään?',
      'Miten tasuri ui?',
      'Kuinka pitkiä nostoja tasapainolla?',
      'Tasuriin ei ota',
      'Tasapainopilkin uittorytmi'
    ],
    answer:
      'Tee tasurilla lyhyt napakka nosto ja palauta kärki lähtöasentoon. Anna vieheen kaartaa sivulle ja palata rauhassa reiän alle ennen seuraavaa nostoa. Kun kala lähestyy, pienennä liikettä ja pidennä taukoa.',
    follow: 'Miten pilkin morrilla?',
    href: '/ahvenen-kalastus.html#pilkki'
  },
  {
    id: 'valinta',
    examples: [
      'Kuinka valitsen vieheen?',
      'Mikä olisi hyvä uistin?',
      'Vieheen valinta',
      'Mikä viehe kannattaa ostaa?',
      'Miten valita uistin?'
    ],
    answer:
      'Valitse ensin uintisyvyys. Kasvuston päällä kokeile matalalla uivaa vaappua, penkan reunalla pohjaa seuraavaa jigiä. Valitse vasta sitten väri veden kirkkauden mukaan. Mitä kalaa tavoittelet?',
    href: vieheet,
    follow: 'Mikä viehe kuhalle?'
  },
  {
    id: 'sade',
    examples: [
      'Syökö kala sateella?',
      'Vaikuttaako sade kalastukseen?',
      'Kannattaako kalastaa sateessa?',
      'Saako kalaa sateella?',
      'Vesi on sateen jälkeen sameaa'
    ],
    answer:
      'Kevyt sade rikkoo pintaa ja vähentää valoa. Kokeile ensin matalan reunaa. Jos valumavesi on samentanut lahden, etsi kirkkaan ja samean veden raja ja kokeile voimakkaasti värisevää viehettä.',
    follow: 'Miten kalastan rannalta?'
  },
  {
    id: 'ensikala',
    examples: [
      'Mitä kalaa aloittelijan kannattaa kalastaa?',
      'Kuinka saada kalaa?',
      'Mikä kalalaji sopii aloittelijalle?',
      'Millaisia kaloja Suomessa on?',
      'Miten saisin ekan kalan?',
      'Mitä kaloja kannattaa onkia?'
    ],
    answer:
      'Aloittaisin ahvenesta ja särjestä. Kokeile pientä mato-onkea laiturin varjopuolelta tai kasvuston reunasta. Jos koho ei liiku muutamaan minuuttiin, vaihda ensin syvyyttä ja sitten paikkaa.',
    follow: 'Miten kasaan mato-ongen?'
  },
  {
    id: 'talvi',
    examples: [
      'Mikä syö talvella?',
      'Mitä kalaa talvella saa?',
      'Paras pilkkikala',
      'Mitä kannattaa pilkkiä?',
      'Talvikalastus aloittelijalle'
    ],
    answer:
      'Ahven on hyvä ensimmäinen pilkkikala. Aloittaisin pystypilkillä penkan reunalta. Jos kalat vain hipaisevat, vaihtaisin pieneen morriin ja kokeilisin myös särkeä. Tarkista jääolot erikseen ennen lähtöä.',
    follow: 'Miten pilkin morrilla?'
  },
  {
    id: 'vapautus',
    examples: [
      'Miten vapautan kalan?',
      'Miten käsittelen saalista hellästi?',
      'Catch and release',
      'Miten irrotan koukun kalasta?',
      'Miten kuvaan kalan ennen vapauttamista?',
      'Miten päästän kalan takaisin?'
    ],
    answer:
      'Pidä kala vedessä haavissa, kun valmistelet pihdit ja mahdollisen kameran. Kastele kädet, irrota koukku varovasti ja tue kalaa vatsan alta vaakatasossa, jos nostat sen hetkeksi. Anna kalan toipua vedessä oikein päin, kunnes se lähtee omin voimin.',
    follow: 'Miten haavin kalan?',
    href: '/hauen-kalastus.html#vastuullisuus'
  }
];
