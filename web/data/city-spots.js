// Nimettyjä, oikeasti tunnettuja kalapaikkoja suurimmille kaupunkiseuduille - koottu julkisilta
// kalastussivustoilta (mm. kalastajankanava.fi, vapaa-ajankalastajalehti.fi, kaupunkien omat
// kalastussivut, kalastus.com-keskustelut). Näitä EI ole GPS-mitattu paikan päällä, joten niillä
// ei ole omaa lat/lon-koordinaattia tässä - ne näytetään nimettyinä paikkoina sen kaupungin/järven
// kortilla johon ne kuuluvat, ei tarkkana pisteenä kartalla. Tarkoituksella suppea lista täsmällisiä,
// löydettävissä olevia paikkoja - ei arvattuja "mahdollisia" kivikkoja joita ei voi vahvistaa.
const CITY_FISHING_SPOTS = {
  "Helsinki - Suomenlahti": [
    {name:"Vanhankaupunginkoski ja -suvanto", note:"Pääkaupunkiseudun tunnetuin kalapaikka - taimenta, lohta ja jopa kuusikiloisia toutaimia, rannat rakennettu myös lasten ja liikkumisesteisten kalastukseen."},
    {name:"Vanhankaupunginlahti", note:"Suojaisa lintuvesilahti, hauki liikkeellä jo jäiden lähdön jälkeen keväällä."},
    {name:"Lauttasaaren silta", note:"Tunnettu silakka- ja särkipaikka, myös ahventa."},
    {name:"Vantaanjoen suu", note:"Hauki nousee suulle heti keväällä jäiden lähdettyä."},
    {name:"Laajalahti", note:"Kaislikkoinen, suojainen lahti - hauki ja ahven."}
  ],
  "Turku - Aurajoki / Saaristomeri": [
    {name:"Aurajoki, keskusta", note:"Kuhaa ja ahventa aivan kaupungin ytimessä, parhaiten kesäiltaisin ja -öisin jigaamalla."},
    {name:"Hahdenniemi", note:"Ahventa ja kuhaa erityisesti syksyllä, kalastus onnistuu aallonmurtajalta ja uimarannan laiturilta."},
    {name:"Ruissalo", note:"Meritaimenta ja siikaa rannalta keväällä ja syksyllä."},
    {name:"Halistenkoski", note:"Alaosa ja loppuliuku suosittuja virtapaikkoja."}
  ],
  "Tampere - Näsijärvi / Pyhäjärvi": [
    {name:"Rajasalmi (Pyhäjärvi)", note:"Tunnettu haukipaikka, salmi virtaa kahden selän välillä."},
    {name:"Pyynikin saaret (Pyhäjärvi)", note:"Isoja haukia, myös istutettuja taimenia rannan tuntumassa."},
    {name:"Kierimonsalmi ja Aniansalmi (Pyhäjärvi)", note:"Kapeikkoja, joissa hauki väijyy virtausta."},
    {name:"Iidesjärvi ja Tohloppijärvi", note:"Pienempiä kaupunkijärviä rantakalastukseen, hyviä aloittelijalle."}
  ],
  "Jyväskylä - Päijänne": [
    {name:"Jyväsjärvi, Lutakon satama", note:"Kaupungin tunnetuin lähikalastuspaikka - ahventa, haukea, kuhaa ja särkeä laiturilta ilman erillistä lupaa."},
    {name:"Ristikivi ja Nenäinniemi (Päijänne)", note:"Heittopaikkoja Päijänteen rannassa."},
    {name:"Iso-Haapasaari (Päijänne)", note:"Kuhaa rannalta jigaamalla."},
    {name:"Köhniönjärvi", note:"Vain rantakalastus sallittu, paljon kiiskeä ja haukea."}
  ],
  "Kuopio - Kallavesi": [
    {name:"Etelä-Kallaveden saaristo", note:"Matalikkoja, kapeikkoja ja penkkoja - kuhaa ja haukea."},
    {name:"Valkeisenlampi ja Väinölänniemi", note:"Aivan keskustan tuntumassa, hyviä lähikalastuspaikkoja."}
  ],
  "Vaasa - Merenkurkku": [
    {name:"Räätälinsaari", note:"Tunnettu kalapaikka, kulku Vaskiluodon Vankilanrannasta."},
    {name:"Hovioikeudenallas", note:"Satama-alue ja rautatiesillan alla virtaava veneväylä - ahventa ja haukea."},
    {name:"Kalaranta", note:"Pitkä kiinteä kalastuslaituri Eteläisen kaupunginselän eteläpäässä."},
    {name:"Onkilahti", note:"Esteetön kalastuslaituri."}
  ],
  "Oulu - Perämeri / Oulujoki": [
    {name:"Oulujoen suu, Merikosken alakanava", note:"Kuuluisa lohipaikka, myös harjusta ja siikaa."},
    {name:"Hartaanselkä", note:"Alueen suositelluin heittokalastuspaikka."},
    {name:"Toppilansalmi", note:"Hyvä onkimispaikka."},
    {name:"Kuivasjärvi", note:"Suosittu ahvenen pilkintäjärvi talvella."}
  ],
  "Rovaniemi - Kemijoki": [
    {name:"Tikkasenkari (Kemijoki)", note:"Suositeltu, luotettava kalastuspaikka."},
    {name:"Vanttauskoski ja Hirvas-Muurola (Kemijoki)", note:"Toimivia koskialueita."},
    {name:"Ounasjoki", note:"Harjus on joen tunnuskala, myös taimenta ja isoja haukia rauhallisemmissa osissa."}
  ],
  "Lahti - Vesijärvi": [
    {name:"Joutjoen suisto", note:"Hyvät mahdollisuudet rantaongintaan."},
    {name:"Enonsaaren ja Karjusaaren välinen syvänne", note:"Matalampi syvänne saarten välissä, kuhaa ja haukea."}
  ],
  "Kotka - Kymijoki / meri": [
    {name:"Mansikkalahti", note:"Hyvä paikka rannalta kohti Varissaarta."},
    {name:"Kantasatama ja Keisarinsatama", note:"Haukipaikkoja aivan kaupungin tuntumassa."},
    {name:"Kymijoen Siikakoski ja Korkeakoski", note:"Tunnettuja lohi- ja taimenkoskia."}
  ],
  "Hamina - Itäinen Suomenlahti": [
    {name:"Nakatappi", note:"Paikallisten mielestä alueen paras kalapaikka."},
    {name:"Mullinkoski ja Salmenvirta", note:"Virtapaikkoja, joissa hauki liikkuu lähes koko rantaviivalla."}
  ],
  "Joensuu - Pyhäselkä": [
    {name:"Pyhäselän rannat", note:"Toimii sekä heittäen että kohoa käyttäen."},
    {name:"Pielisjoki, kaupungin läpi virtaava osuus", note:"Suojainen paikka, kalastettavissa lähes säällä kuin säällä."}
  ],
  "Pori - Kokemäenjoki": [
    {name:"Keskustan siltojen väli", note:"Pitkä hyvä ranta, josta nousee myös meritaimenta."},
    {name:"Pälpälänlahti", note:"Ahventa ja haukea, ajoittain myös taimenta."}
  ],
  "Lappeenranta - Saimaa": [
    {name:"Suur-Saimaan lahdet kaupungin edustalla", note:"Hyviä heitto- ja jigipaikkoja hauelle, ahvenelle ja kuhalle."},
    {name:"Kuivaketvele", note:"Kapea, virtaava salmi - vahva ahven- ja kuhakanta."}
  ],
  "Mikkeli - Saimaa": [
    {name:"Mikkelin edustan Saimaan lahdet", note:"Monipuolista järvikalastusta hauelle, ahvenelle, kuhalle ja saimaannieriälle."}
  ],
  "Espoo - Laajalahti": [
    {name:"Pitkäjärvi, Bodominjärvi ja Lippajärvi", note:"Suosittuja rantakalastusjärviä ahvenelle ja hauelle."},
    {name:"Mankinjoen suu", note:"Isoja haukia joen suulla."},
    {name:"Ruoholahden kanava", note:"Kaupunkiympäristö tuottaa yllättävän isoja ahvenia ja kuhia."},
    {name:"Suvisaariston Suinonsalmi ja Otaniemi", note:"Merenrannan heittopaikkoja."}
  ],
  "Hämeenlinna - Vanajavesi": [
    {name:"Niittykadun kalastuslaituri", note:"Esteetön kaupungin kalastuslaituri Vanajaveden rannalla."},
    {name:"Vanajanselkä", note:"Laaja lupa-alue, toimii hyvin myös pilkkivetenä."},
    {name:"Kernaala", note:"Kuhaa on saatu vuosittain hyvin."}
  ],
  "Kokkola - Perämeri": [
    {name:"Laajalahti", note:"Haukea rannasta, riutta alkaa jo muutaman metrin päästä rannasta."},
    {name:"Öjan saaristo", note:"Hyvä alue, painottuu veneestä kalastukseen."},
    {name:"Sunti", note:"Rantakalastukseen sopiva haukipaikka."}
  ],
  "Savonlinna - Pihlajavesi": [
    {name:"Haapasalmi", note:"Aivan torin kupeessa, virvelöintiin ja soutu-uisteluun oma lupa-alue."},
    {name:"Kyrönsalmi (Olavinlinnan ympäristö)", note:"Virtaa Olavinlinnan ohi, hyvä heittopaikka."},
    {name:"Laitaatsalmi", note:"Kaupungin länsipuolella."}
  ],
  "Imatra - Vuoksi": [
    {name:"Vuoksi", note:"Syvä, voimakkaasti virtaava jokialue - taimenta, harjusta, siikaa, lohta, kuhaa ja haukea ympäri vuoden."},
    {name:"Immalanjärvi", note:"Järvikalastusvaihtoehto Vuoksen rinnalla."}
  ],
  "Sotkamo - Nuasjärvi": [
    {name:"Jormasjoki", note:"Alueen tunnetuin koskikalastuspaikka, helposti saavutettavissa Kajaani-Sotkamo-tieltä."},
    {name:"Nuasjärven Konnanlahti-Rantakylä", note:"Sekä ranta-alue että lahti ovat tuottavia."},
    {name:"Laakajärvi", note:"Hyvä taimenpaikka uistellen ja verkolla."}
  ],
  "Paltamo - Oulujärvi": [
    {name:"Hirsiselkä (Ristijärven ja Paltamon raja)", note:"Suositeltu alue Oulujärven pohjoisosassa."}
  ],
  "Rauma - Selkämeri": [
    {name:"Kaupungin keskustan läpi virtaava joki", note:"Isoja ahvenia ja haukia jigaten, ajoittain meritaimenta."},
    {name:"Säikänsuntti", note:"Kapea salmi - ahventa, haukea ja keväällä siikaa."},
    {name:"Mustalahti", note:"Haukea ja ahventa."}
  ],
  "Porvoo - Porvoonjoki": [
    {name:"Porvoonjoki", note:"Kalastettavissa läpi kaupungin."},
    {name:"Hamarin satama", note:"Lähtöpaikka Porvoon saaristoon suuntautuville kalareissuille."},
    {name:"Sipoon ja Porvoon merialue", note:"Yksi Suomenlahden vilkkaimmista vapaa-ajankalastusalueista - hyvä hauki- ja ahvenkanta."}
  ],
  "Kouvola - Kymijoki": [
    {name:"Langinkoski ja Pernoonkoski (Kymijoki)", note:"Kymijoen tunnetuimpia koskia, suosittuja lohi- ja taimenpaikkoja."},
    {name:"Puolakankoski (Verla)", note:"Lupa-alue perhokalastukseen, heittoon ja vetouisteluun - istutettua taimenta ja luontaista haukea."}
  ],
  "Inari - Inarijärvi": [
    {name:"Inarijärvi", note:"Lapin tunnetuimpia kalavesiä - haukea, ahventa ja muikkua veneestä tai oppaan kanssa, syvyys- ja matalikkoreunat parhaita."},
    {name:"Iijärvi (Kaldoaivin erämaan reunalla)", note:"Tunnettu erityisesti harjuksesta."}
  ],
  "Nokia - Pyhäjärvi": [
    {name:"Pyhäjärvi", note:"Yksi Suomen parhaista kuhavesistä."}
  ],
  "Valkeakoski - Vanajavesi": [
    {name:"Vanaja- ja Mallasvesi", note:"Onnistuu jopa kävelysiltojen ympärillä keskustassa."},
    {name:"Lotilanjärvi", note:"Toinen suosittu paikallinen kalastuskohde."}
  ],
  "Varkaus - Haukivesi / Unnukka": [
    {name:"Kinkamonselkä (Puurtila)", note:"Hyvä alue, samoin koko Unnukka."},
    {name:"Haukivesi", note:"Laaja selkä Varkauden alapuolella - lähes kaikkia sisävesikaloja."}
  ],
  "Hanko - Hangon merialue": [
    {name:"Hankoniemen pohjoispuolinen saaristo", note:"Suojaisa saaristo, paras alue hauelle."}
  ],
  "Kirkkonummi - Porkkala": [
    {name:"Porkkalanniemen kärki", note:"Oikeaan aikaan kohtuullisen hyvä meritaimenpaikka."}
  ],
  "Salo - Halikonlahti": [
    {name:"Latokartanonkoski", note:"Kunnostettu lohikalojen kutupaikka."}
  ],
  "Kemi - Perämeri": [
    {name:"Kemin sisäsatama", note:"Rauhallinen heittopaikka aivan kaupungissa."},
    {name:"Kemin edustan vapaa virkistyskalastusalue", note:"Suomen ensimmäinen laatuaan - kalastus onnistuu pelkällä kalastonhoitomaksulla."}
  ],
  "Raahe - Perämeri": [
    {name:"Kuljunlahti", note:"Pysyy sulana talvellakin - isoa ahventa, haukea ja lahnaa."},
    {name:"Raahen saaristo", note:"Hyvä ahvenenpilkkipaikka talvella."}
  ],
  "Mustasaari - Merenkurkku": [
    {name:"Raippaluodon silta", note:"Suomen pisimmän sillan ympäristö - erinomainen pilkkipaikka, myös hauen ja ahvenen heittokalastusta sekä silakan litkaamista."}
  ],
  "Jämsä - Päijänne": [
    {name:"Tiirinselkä ja Pohjois-Päijänne", note:"Jämsän edustan suosituimmat kalapaikat - haukea, ahventa, kuhaa ja istutettua järvitaimenta."},
    {name:"Jämsänjoki", note:"Kaupungin läpi virtaava joki, monipuolista kalastusta."}
  ],
  "Naantali - Saaristomeri": [
    {name:"Naantalinaukko", note:"Laaja selkävesi - hyvä hauki- ja ahvenkanta."},
    {name:"Kolkannokka (Ruissalo)", note:"Yksi Saaristomeren vilkkaimmista kuhapaikoista keväisin."},
    {name:"Ukkopekan silta", note:"Haukea ja kuoretta."},
    {name:"Merimaskun salmet", note:"Kapeat, virtaavat salmet - hyviä jigauspaikkoja."}
  ],
  "Parikkala - Simpelejärvi": [
    {name:"Simpelejärvi", note:"Vahva hauki-, ahven- ja kuhakanta, paljon hyviä kalapaikkoja ympäri järveä."}
  ],
  "Kitee - Puruvesi": [
    {name:"Puruvesi", note:"Tunnettu pilkkijärvi, hyvä ahvenkanta ja muikkukannan myötä myös isoa ajoahventa."}
  ],
  "Pudasjärvi - Iijoki": [
    {name:"Iijoen koskikalastusalue (yläosa)", note:"20 kilometrin pituinen koskijakso - harjusta ja taimenta läpi vuoden, parhaimmillaan elo-lokakuussa."},
    {name:"Tuulijärvi, Kivarinjärvi ja Keskijärvi", note:"Järvivaihtoehtoja koskikalastuksen rinnalle."}
  ]
};

export { CITY_FISHING_SPOTS };
