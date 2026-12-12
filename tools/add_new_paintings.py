import json
from pathlib import Path

PAINTINGS = [
    # Ян ван Эйк
    {"id": "van-eyck-arnolfini", "artist": "van-eyck", "title": "Портрет четы Арнольфини", "year": "1434", "wiki_en": "Arnolfini Portrait", "query": "Jan van Eyck Arnolfini Portrait", "focus": [0.5, 0.45]},
    {"id": "van-eyck-rolin", "artist": "van-eyck", "title": "Мадонна канцлера Ролена", "year": "около 1435", "wiki_en": "Madonna of Chancellor Rolin", "query": "Jan van Eyck Madonna of Chancellor Rolin", "focus": [0.5, 0.5]},
    {"id": "van-eyck-man", "artist": "van-eyck", "title": "Портрет человека в красном тюрбане", "year": "1433", "wiki_en": "Portrait of a Man (Self Portrait?)", "query": "Jan van Eyck Portrait of a Man red turban", "focus": [0.5, 0.3]},
    # Дуччо
    {"id": "duccio-maesta", "artist": "duccio", "title": "Маэста", "year": "1308–1311", "wiki_en": "Maestà (Duccio)", "query": "Duccio Maesta Siena Cathedral", "focus": [0.5, 0.4]},
    {"id": "duccio-rucellai", "artist": "duccio", "title": "Мадонна Ручеллаи", "year": "около 1285", "wiki_en": "Rucellai Madonna", "query": "Duccio Rucellai Madonna", "focus": [0.5, 0.35]},
    {"id": "duccio-stoclet", "artist": "duccio", "title": "Мадонна Стокле", "year": "около 1300", "wiki_en": "Stoclet Madonna", "query": "Duccio Stoclet Madonna", "focus": [0.5, 0.35]},
    # Чимабуэ
    {"id": "cimabue-crucifix", "artist": "cimabue", "title": "Распятие", "year": "около 1268–1271", "wiki_en": "Crucifix (Cimabue, Arezzo)", "query": "Cimabue Crucifix Arezzo", "focus": [0.5, 0.4]},
    {"id": "cimabue-trinita", "artist": "cimabue", "title": "Маэста", "year": "около 1280–1290", "wiki_en": "Santa Trinita Madonna", "query": "Cimabue Santa Trinita Madonna", "focus": [0.5, 0.35]},
    {"id": "cimabue-flagellation", "artist": "cimabue", "title": "Бичевание Христа", "year": "около 1280", "wiki_en": "Flagellation of Christ (Cimabue)", "query": "Cimabue Flagellation of Christ", "focus": [0.5, 0.45]},
    # Симоне Мартини
    {"id": "simone-annunciation", "artist": "simone-martini", "title": "Благовещение", "year": "1333", "wiki_en": "Annunciation (Simone Martini)", "query": "Simone Martini Annunciation Uffizi", "focus": [0.45, 0.4]},
    {"id": "simone-maesta", "artist": "simone-martini", "title": "Маэста", "year": "1315", "wiki_en": "Maestà (Simone Martini)", "query": "Simone Martini Maesta Palazzo Pubblico", "focus": [0.5, 0.4]},
    {"id": "simone-guidoriccio", "artist": "simone-martini", "title": "Гвидориччо да Фольяно", "year": "1328", "wiki_en": "Guidoriccio da Fogliano at the Siege of Montemassi", "query": "Simone Martini Guidoriccio da Fogliano", "focus": [0.5, 0.5]},
    # Амброджо Лоренцетти
    {"id": "ambrogio-good-government", "artist": "ambrogio-lorenzetti", "title": "Аллегория доброго правления", "year": "1338–1339", "wiki_en": "The Allegory of Good and Bad Government", "query": "Ambrogio Lorenzetti Good Government fresco", "focus": [0.5, 0.5]},
    {"id": "ambrogio-presentation", "artist": "ambrogio-lorenzetti", "title": "Принесение во храм", "year": "1342", "wiki_en": "Presentation at the Temple (Lorenzetti)", "query": "Ambrogio Lorenzetti Presentation at the Temple", "focus": [0.5, 0.5]},
    {"id": "ambrogio-annunciation", "artist": "ambrogio-lorenzetti", "title": "Благовещение", "year": "1344", "wiki_en": "Annunciation (Ambrogio Lorenzetti)", "query": "Ambrogio Lorenzetti Annunciation 1344", "focus": [0.5, 0.45]},
    # Феофан Грек
    {"id": "theophanes-transfiguration", "artist": "theophanes", "title": "Преображение", "year": "1378", "wiki_en": "Transfiguration (Theophanes the Greek)", "query": "Theophanes the Greek Transfiguration Novgorod", "focus": [0.5, 0.4]},
    {"id": "theophanes-pantocrator", "artist": "theophanes", "title": "Христос Вседержитель", "year": "1378", "wiki_en": "Christ Pantocrator (Theophanes the Greek)", "query": "Theophanes the Greek Christ Pantocrator", "focus": [0.5, 0.35]},
    {"id": "theophanes-don", "artist": "theophanes", "title": "Богоматерь Донская", "year": "около 1390", "wiki_en": "Our Lady of the Don", "query": "Theophanes the Greek Our Lady of the Don", "focus": [0.5, 0.35]},
    # Дионисий
    {"id": "dionysius-crucifixion", "artist": "dionysius", "title": "Распятие", "year": "1500", "wiki_en": "Crucifixion (Dionysius)", "query": "Dionysius Ferapontov Crucifixion fresco", "focus": [0.5, 0.45]},
    {"id": "dionysius-hodegetria", "artist": "dionysius", "title": "Богоматерь Одигитрия", "year": "около 1482", "wiki_en": "Hodegetria (Dionysius)", "query": "Dionysius Hodegetria icon", "focus": [0.5, 0.35]},
    {"id": "dionysius-john", "artist": "dionysius", "title": "Иоанн Предтеча", "year": "1502", "wiki_en": "John the Baptist (Dionysius)", "query": "Dionysius John the Baptist Ferapontov", "focus": [0.5, 0.4]},
    # Рафаэль
    {"id": "raphael-sistine", "artist": "raphael", "title": "Сикстинская Мадонна", "year": "1512–1513", "wiki_en": "Sistine Madonna", "query": "Raphael Sistine Madonna", "focus": [0.5, 0.4]},
    {"id": "raphael-athens", "artist": "raphael", "title": "Афинская школа", "year": "1509–1511", "wiki_en": "The School of Athens", "query": "Raphael School of Athens", "focus": [0.5, 0.45]},
    {"id": "raphael-graces", "artist": "raphael", "title": "Три грации", "year": "1504", "wiki_en": "Three Graces (Raphael)", "query": "Raphael Three Graces", "focus": [0.5, 0.45]},
    # Тициан
    {"id": "titian-venus", "artist": "titian", "title": "Венера Урбинская", "year": "1538", "wiki_en": "Venus of Urbino", "query": "Titian Venus of Urbino", "focus": [0.5, 0.5]},
    {"id": "titian-bacchus", "artist": "titian", "title": "Вакх и Ариадна", "year": "1522–1523", "wiki_en": "Bacchus and Ariadne", "query": "Titian Bacchus and Ariadne", "focus": [0.5, 0.45]},
    {"id": "titian-assumption", "artist": "titian", "title": "Вознесение Богоматери", "year": "1516–1518", "wiki_en": "Assumption of the Virgin (Titian)", "query": "Titian Assumption of the Virgin", "focus": [0.5, 0.4]},
    # Дюрер
    {"id": "durer-self", "artist": "durer", "title": "Автопортрет", "year": "1500", "wiki_en": "Self-Portrait (Dürer, Munich)", "query": "Durer Self-Portrait 1500", "focus": [0.5, 0.3]},
    {"id": "durer-adam-eve", "artist": "durer", "title": "Адам и Ева", "year": "1507", "wiki_en": "Adam and Eve (Dürer)", "query": "Durer Adam and Eve 1507", "focus": [0.5, 0.45]},
    {"id": "durer-melencolia", "artist": "durer", "title": "Меланхолия I", "year": "1514", "wiki_en": "Melencolia I", "query": "Durer Melencolia I", "focus": [0.5, 0.45]},
    # Босх
    {"id": "bosch-garden", "artist": "bosch", "title": "Сад земных наслаждений", "year": "1490–1510", "wiki_en": "The Garden of Earthly Delights", "query": "Bosch Garden of Earthly Delights", "focus": [0.5, 0.5]},
    {"id": "bosch-ship", "artist": "bosch", "title": "Корабль дураков", "year": "1490–1500", "wiki_en": "Ship of Fools (painting)", "query": "Bosch Ship of Fools", "focus": [0.5, 0.45]},
    {"id": "bosch-anthony", "artist": "bosch", "title": "Искушение святого Антония", "year": "1500–1505", "wiki_en": "Triptych of the Temptation of St. Anthony", "query": "Bosch Temptation of St Anthony triptych", "focus": [0.5, 0.5]},
    # Брейгель
    {"id": "bruegel-hunters", "artist": "bruegel", "title": "Охотники на снегу", "year": "1565", "wiki_en": "The Hunters in the Snow", "query": "Bruegel Hunters in the Snow", "focus": [0.5, 0.5]},
    {"id": "bruegel-babel", "artist": "bruegel", "title": "Вавилонская башня", "year": "1563", "wiki_en": "The Tower of Babel (Bruegel)", "query": "Bruegel Tower of Babel", "focus": [0.5, 0.5]},
    {"id": "bruegel-wedding", "artist": "bruegel", "title": "Крестьянская свадьба", "year": "1567", "wiki_en": "The Peasant Wedding", "query": "Bruegel Peasant Wedding", "focus": [0.5, 0.5]},
    # Мазаччо
    {"id": "masaccio-trinity", "artist": "masaccio", "title": "Троица", "year": "1425–1427", "wiki_en": "Holy Trinity (Masaccio)", "query": "Masaccio Holy Trinity", "focus": [0.5, 0.45]},
    {"id": "masaccio-expulsion", "artist": "masaccio", "title": "Изгнание из рая", "year": "1425–1427", "wiki_en": "Expulsion from the Garden of Eden (Masaccio)", "query": "Masaccio Expulsion from Eden Brancacci", "focus": [0.5, 0.4]},
    {"id": "masaccio-tribute", "artist": "masaccio", "title": "Плата подати", "year": "1425", "wiki_en": "The Tribute Money (Masaccio)", "query": "Masaccio Tribute Money", "focus": [0.5, 0.45]},
    # Караваджо
    {"id": "caravaggio-calling", "artist": "caravaggio", "title": "Призвание апостола Матфея", "year": "1599–1600", "wiki_en": "The Calling of Saint Matthew", "query": "Caravaggio Calling of Saint Matthew", "focus": [0.5, 0.5]},
    {"id": "caravaggio-judith", "artist": "caravaggio", "title": "Юдифь и Олоферн", "year": "1598–1599", "wiki_en": "Judith Beheading Holofernes (Caravaggio)", "query": "Caravaggio Judith Beheading Holofernes", "focus": [0.5, 0.45]},
    {"id": "caravaggio-basket", "artist": "caravaggio", "title": "Корзина с фруктами", "year": "1599", "wiki_en": "Basket of Fruit (Caravaggio)", "query": "Caravaggio Basket of Fruit", "focus": [0.5, 0.5]},
]

GUIDES = {
    "van-eyck-arnolfini": "Супруги стоят в комнате, и почти каждый предмет здесь что-то значит: собака — верность, снятая обувь — святость места, зеркало — взгляд из другого мира. В зеркале отражаются двое свидетелей, и один из них, возможно, сам ван Эйк.",
    "van-eyck-rolin": "Канцлер Ролен преклонил колени перед Мадонной, и между ним и небом разворачивается городской пейзаж. Ван Эйк выписал каждую башню и каждый лист так, будто проверяет границы живописи.",
    "van-eyck-man": "Мужчина в красном тюрбане смотрит прямо на зрителя, и его взгляд трудно выдержать. Это, вероятно, автопортрет: ван Эйк написал себя так, будто смотрит в зеркало.",
    "duccio-maesta": "Мадонна на троне окружена святыми и ангелами, а над ними — золото, которое не столько фон, сколько свет. Дуччо выстроил алтарь как город: у каждой фигуры своё место и свой жест.",
    "duccio-rucellai": "Мадонна Ручеллаи ещё сидит по византийской традиции, но её лицо становится мягче, а складки плаща — объёмнее. Дуччо делает шаг от иконы к картине.",
    "duccio-stoclet": "Маленькая Мадонна Стокле написана для частной молитвы: золотой фон, тонкие пальцы, внимательный взгляд. Дуччо умеет быть торжественным и камерным одновременно.",
    "cimabue-crucifix": "Христос на распятии Чимабуэ не торжествует, а страдает: тело изгибается, а лицо теряет византийскую невозмутимость. Это ещё икона, но в ней уже есть человек.",
    "cimabue-trinita": "Маэста из Санта-Тринита построена как трон: Мадонна с младенцем, пророки и ангелы. Чимабуэ даёт фигурам объём, хотя пространство остаётся плоским.",
    "cimabue-flagellation": "Бичевание Христа написано на небольшой доске, и в ней чувствуется будущая драма Возрождения. Христос привязан к колонне, а движение вокруг него становится почти театральным.",
    "simone-annunciation": "Ангел входит в комнату, и Мария отшатывается — впервые в итальянской живописи с такой живой реакцией. Золото и линия у Мартини не отменяют вежливости, а подчёркивают её.",
    "simone-maesta": "Маэста в Палаццо Пубблико — образ власти: Мадонна на троне, святые и город. Мартини пишет не только небо, но и политику.",
    "simone-guidoriccio": "Всадник едет по пустому полю, и за ним стоят осаждённые города. Мартини превращает военную победу в тихий, почти декоративный образ.",
    "ambrogio-good-government": "Фреска показывает город, в котором работают, торгуют и танцуют; это первая такая подробная панорама повседневной жизни. Лоренцетти строит пространство улиц и холмов почти как архитектор.",
    "ambrogio-presentation": "Сцена в храме разворачивается на фоне стрельчатых арок, и каждая фигура знает своё место. Лоренцетти любит ясную геометрию и спокойный ритм.",
    "ambrogio-annunciation": "Благовещение написано с почти светской простотой: Мария читает, ангел входит. Лоренцетти убирает лишнее, оставляя жест и свет.",
    "theophanes-transfiguration": "Христос в белых одеждах поднимается над горой, а ученики падают на землю. Феофан пишет свет как вспышку, а не как ровное сияние.",
    "theophanes-pantocrator": "Христос Вседержитель смотрит с высоты купола, и его взгляд трудно выдержать. Феофан даёт фигуре вес и почти грозную энергию.",
    "theophanes-don": "Богоматерь Донская написана на тёмной доске, и из неё выступает светлое лицо. Феофан соединяет византийскую строгость с русской мягкостью.",
    "dionysius-crucifixion": "Распятие Дионисия полно света и печали: фигуры вытянуты, краски прозрачны. Он пишет не страдание, а тихое прощание.",
    "dionysius-hodegetria": "Богоматерь Одигитрия у Дионисия торжественна и нарядна, с удлинёнными фигурами и светлым золотом. Это уже искусство конца XV века.",
    "dionysius-john": "Иоанн Предтеча стоит в пустыне, и его фигура кажется опорой всей композиции. Дионисий любит ритм складок и ясный силуэт.",
    "raphael-sistine": "Мадонна идёт навстречу зрителю, и занавес открывается, как в театре. Рафаэль соединяет небесное и человеческое в одном спокойном движении.",
    "raphael-athens": "В центре спорят Платон и Аристотель, а вокруг — математики, астрономы и художники. Рафаэль строит пространство как архитектор и портретирует своих современников.",
    "raphael-graces": "Три грации стоят в кругу, и их тела повторяют античный рельеф. Рафаэль пишет гармонию, которую можно потрогать.",
    "titian-venus": "Венера лежит в комнате, а за ней — служанки и собака; миф становится бытовой сценой. Тициан пишет кожу и ткань так, что они светятся.",
    "titian-bacchus": "Вакх прыгает с колесницы, и его плащ развевается на ветру. Тициан строит картину на движении и цвете, а не на рисунке.",
    "titian-assumption": "Мария поднимается в небо, и апостолы тянутся за ней. Тициан делает свет главным героем: золото и красный горят.",
    "durer-self": "Дюрер написал себя в возрасте двадцати восьми, с длинными волосами и в шубе. Он смотрит прямо, как Христос на иконах, и это не случайно.",
    "durer-adam-eve": "Адам и Ева стоят по сторонам дерева, и их тела построены по античным пропорциям. Дюрер ищет идеал, но не скрывает любопытства.",
    "durer-melencolia": "Ангел сидит среди инструментов и молчит; рядом — летучая мышь и песочные часы. Дюрер написал не сцену, а состояние.",
    "bosch-garden": "Триптих начинается с рая, продолжается садом наслаждений и заканчивается адом. Босх населил его странными существами, и каждый из них что-то значит.",
    "bosch-ship": "Корабль дураков плывёт без руля, а пассажиры заняты вином и песнями. Босх смеётся не над ними, а над всеми нами.",
    "bosch-anthony": "Святой Антоний окружён искушениями, и они выглядят почти как сны. Босх пишет страх и соблазн с пугающей изобретательностью.",
    "bruegel-hunters": "Охотники возвращаются домой, а внизу расстилается зимняя деревня. Брейгель показывает мир, в котором человек — только часть пейзажа.",
    "bruegel-babel": "Башня поднимается спиралью, и в ней кипит работа. Брейгель пишет не миф, а стройку, где каждый занят своим делом.",
    "bruegel-wedding": "Крестьяне сидят за длинным столом, и еда важнее церемонии. Брейгель любит толпу, но всегда находит в ней одинокую фигуру.",
    "masaccio-trinity": "Христос на кресте, Бог и голубь, а под ними — скелет и надпись о смерти. Мазаччо строит пространство с перспективой, которая впервые выглядит реальной.",
    "masaccio-expulsion": "Адам и Ева уходят из рая, и их лица искажены горем. Мазаччо пишет не только тела, но и стыд.",
    "masaccio-tribute": "Христос и апостолы стоят в кругу, а сборщик подати требует монету. Мазаччо строит сцену на жестах и взглядах.",
    "caravaggio-calling": "Луч света падает на стол, и Христос указывает на Матфея. Караваджо пишет не чудо, а момент выбора.",
    "caravaggio-judith": "Юдифь отворачивается, но рука с мечом не дрожит. Караваджо делает сцену почти невыносимо реальной.",
    "caravaggio-basket": "Корзина с фруктами стоит на фоне стены, и в ней видно каждую червоточину. Караваджо пишет натюрморт как портрет.",
}

path = Path("tools/paintings.json")
data = json.loads(path.read_text())
existing = {p["id"] for p in data}
for painting in PAINTINGS:
    if painting["id"] not in existing:
        data.append(painting)
path.write_text(json.dumps(data, ensure_ascii=False, indent=2))

guides_path = Path("tools/guides.json")
guides = json.loads(guides_path.read_text())
guides.update(GUIDES)
guides_path.write_text(json.dumps(guides, ensure_ascii=False, indent=2))
print("paintings:", len(data), "guides:", len(guides))
