/**
 * places.js: «база даних» Via Europe (міста та місця) для автоматичного створення маршрутів.
 *
 * Структура таблиць:
 *   countries: id, name
 *   cities:    id, country, name, page (сторінка міста або ''), lat, lon, summary
 *   places:    id, city, name, tags[], hours, slot, rank, image, description
 *
 * tags:  теги збігаються з інтересами планера (culture, nature, food, sea, night, shop)
 * hours: орієнтовна тривалість візиту, годин
 * slot:  найкращий час доби (morning, afternoon, evening)
 * rank:  популярність 1-5 (використовується, коли інтереси не збігаються)
 * image: шлях відносно assets/images/ (файли places/... треба додати вручну)
 *
 * Дані шукаються функціями ViaData.getCity(), ViaData.citiesOf(), ViaData.placesOf().
 * Якщо пізніше перейти на справжню БД (наприклад, Supabase), ці функції залишаться тими самими.
 */
(function () {
    'use strict';

    const COUNTRIES = [
        {
            "id": "italy",
            "name": "Італія"
        },
        {
            "id": "france",
            "name": "Франція"
        },
        {
            "id": "spain",
            "name": "Іспанія"
        },
        {
            "id": "greece",
            "name": "Греція"
        },
        {
            "id": "portugal",
            "name": "Португалія"
        },
        {
            "id": "germany",
            "name": "Німеччина"
        }
    ];

    const CITIES = [
        {"id": "rome", "country": "italy", "name": "Рим", "page": "rome.html", "lat": 41.9028, "lon": 12.4964, "summary": "Вічне місто: античні руїни, барокові площі та неспішні вечори."},
        {"id": "florence", "country": "italy", "name": "Флоренція", "page": "florence.html", "lat": 43.7696, "lon": 11.2558, "summary": "Колиска Ренесансу: собори, галереї та терасні сади."},
        {"id": "venice", "country": "italy", "name": "Венеція", "page": "venice.html", "lat": 45.4408, "lon": 12.3155, "summary": "Місто на воді: канали, мости та лагунні острови."},
        {"id": "milan", "country": "italy", "name": "Мілан", "page": "milan.html", "lat": 45.4642, "lon": 9.19, "summary": "Столиця моди та дизайну з готичним собором."},
        {"id": "paris", "country": "france", "name": "Париж", "page": "paris.html", "lat": 48.8566, "lon": 2.3522, "summary": "Місто світла: музеї, бульвари та кав’ярні."},
        {"id": "nice", "country": "france", "name": "Ніцца", "page": "nice.html", "lat": 43.7102, "lon": 7.262, "summary": "Лазурне узбережжя: набережна, пляжі та старе місто."},
        {"id": "lyon", "country": "france", "name": "Ліон", "page": "lyon.html", "lat": 45.764, "lon": 4.8357, "summary": "Гастрономічна столиця Франції з відомим старим містом."},
        {"id": "bordeaux", "country": "france", "name": "Бордо", "page": "bordeaux.html", "lat": 44.8378, "lon": -0.5792, "summary": "Місто вина з елегантною архітектурою над Гаронною."},
        {"id": "barcelona", "country": "spain", "name": "Барселона", "page": "", "lat": 41.3874, "lon": 2.1686, "summary": "Модерн Ґауді, море та жваві вечори."},
        {"id": "madrid", "country": "spain", "name": "Мадрид", "page": "", "lat": 40.4168, "lon": -3.7038, "summary": "Столиця музеїв, парків і пізніх вечорів."},
        {"id": "seville", "country": "spain", "name": "Севілья", "page": "", "lat": 37.3891, "lon": -5.9845, "summary": "Андалусійське місто апельсинів, фламенко та мавританських палаців."},
        {"id": "valencia", "country": "spain", "name": "Валенсія", "page": "", "lat": 39.4699, "lon": -0.3763, "summary": "Місто сучасної архітектури, паельї та пляжів."},
        {"id": "athens", "country": "greece", "name": "Афіни", "page": "", "lat": 37.9838, "lon": 23.7275, "summary": "Колиска демократії з Акрополем над містом."},
        {"id": "thessaloniki", "country": "greece", "name": "Салоніки", "page": "", "lat": 40.6401, "lon": 22.9444, "summary": "Північна Греція: візантійські храми та життя біля моря."},
        {"id": "santorini", "country": "greece", "name": "Санторіні", "page": "", "lat": 36.3932, "lon": 25.4615, "summary": "Вулканічний острів із білими селищами над морем."},
        {"id": "heraklion", "country": "greece", "name": "Іракліон", "page": "", "lat": 35.3387, "lon": 25.1442, "summary": "Головне місто Криту з мінойською спадщиною."},
        {"id": "lisbon", "country": "portugal", "name": "Лісабон", "page": "", "lat": 38.7223, "lon": -9.1393, "summary": "Місто семи пагорбів, трамваїв і азулежу."},
        {"id": "porto", "country": "portugal", "name": "Порту", "page": "", "lat": 41.1579, "lon": -8.6291, "summary": "Місто над Дору: портвейн, мости та плитка."},
        {"id": "faro", "country": "portugal", "name": "Фару", "page": "", "lat": 37.0194, "lon": -7.9304, "summary": "Ворота Алгарве: лагуна, старе місто та острови."},
        {"id": "sintra", "country": "portugal", "name": "Сінтра", "page": "", "lat": 38.8029, "lon": -9.3817, "summary": "Казкові палаци серед лісистих пагорбів."},
        {"id": "berlin", "country": "germany", "name": "Берлін", "page": "", "lat": 52.52, "lon": 13.405, "summary": "Столиця з історією, мистецтвом і яскравими вечорами."},
        {"id": "munich", "country": "germany", "name": "Мюнхен", "page": "", "lat": 48.1351, "lon": 11.582, "summary": "Баварська столиця з садами, пивом і палацами."},
        {"id": "hamburg", "country": "germany", "name": "Гамбург", "page": "", "lat": 53.5511, "lon": 9.9937, "summary": "Портове місто з каналами та жвавою набережною."},
        {"id": "cologne", "country": "germany", "name": "Кельн", "page": "", "lat": 50.9375, "lon": 6.9603, "summary": "Місто на Рейні з величним готичним собором."}
    ];

    const PLACES = [
        {"id": "rome-1", "city": "rome", "name": "Колізей", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "rome_colosseum.jpg", "description": "Амфітеатр Флавіїв, символ імператорського Риму."},
        {"id": "rome-2", "city": "rome", "name": "Музеї Ватикану", "tags": ["culture"], "hours": 4, "slot": "morning", "rank": 5, "image": "rome_vatican.jpg", "description": "Колекції Ватикану та Сікстинська капела."},
        {"id": "rome-3", "city": "rome", "name": "Римський форум і Палатин", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 4, "image": "rome_forum.jpg", "description": "Руїни серця античного Риму."},
        {"id": "rome-4", "city": "rome", "name": "Пантеон", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "rome_pantheon.jpg", "description": "Римський храм із величним куполом."},
        {"id": "rome-5", "city": "rome", "name": "Фонтан Треві", "tags": ["culture", "night"], "hours": 1, "slot": "evening", "rank": 4, "image": "rome_trevi.jpg", "description": "Найвідоміший фонтан міста, особливо гарний увечері."},
        {"id": "rome-6", "city": "rome", "name": "Площа Навона", "tags": ["culture", "night"], "hours": 2, "slot": "evening", "rank": 4, "image": "rome_navona.jpg", "description": "Барокова площа з фонтанами та вуличними артистами."},
        {"id": "rome-7", "city": "rome", "name": "Вілла Боргезе", "tags": ["nature"], "hours": 3, "slot": "afternoon", "rank": 3, "image": "rome_borghese.jpg", "description": "Великий міський парк із галереєю та оглядовими терасами."},
        {"id": "rome-8", "city": "rome", "name": "Римська кухня без поспіху", "tags": ["food"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "rome_food.jpg", "description": "Карбонара, качо-е-пепе та інші класичні страви Лаціо."},
        {"id": "rome-9", "city": "rome", "name": "Трастевере ввечері", "tags": ["food", "night"], "hours": 3, "slot": "evening", "rank": 4, "image": "rome_trastevere.jpg", "description": "Вузькі вулички, тратторії та вечірня атмосфера."},
        {"id": "florence-1", "city": "florence", "name": "Собор Санта-Марія-дель-Фіоре і дзвіниця", "tags": ["culture"], "hours": 2.5, "slot": "morning", "rank": 5, "image": "florence_sight1.jpg", "description": "Купол Брунеллескі та дзвіниця Джотто."},
        {"id": "florence-2", "city": "florence", "name": "Галерея Уффіці", "tags": ["culture"], "hours": 3, "slot": "afternoon", "rank": 5, "image": "florence_sight2.jpg", "description": "Одна з найвідоміших колекцій ренесансного живопису."},
        {"id": "florence-3", "city": "florence", "name": "Понте-Веккіо", "tags": ["culture", "shop"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "florence_sight3.jpg", "description": "Середньовічний міст із ювелірними крамницями."},
        {"id": "florence-4", "city": "florence", "name": "Площа Мікеланджело", "tags": ["nature", "night"], "hours": 1.5, "slot": "evening", "rank": 4, "image": "florence_sight4.jpg", "description": "Панорама міста на заході сонця."},
        {"id": "florence-5", "city": "florence", "name": "Центральний ринок", "tags": ["food", "shop"], "hours": 2, "slot": "morning", "rank": 3, "image": "places/florence_market.jpg", "description": "Тосканські сири, м’ясні делікатеси та готові страви."},
        {"id": "florence-6", "city": "florence", "name": "Сади Боболі", "tags": ["nature", "culture"], "hours": 2.5, "slot": "afternoon", "rank": 3, "image": "places/florence_boboli.jpg", "description": "Терасні сади поруч із палацом Пітті."},
        {"id": "venice-1", "city": "venice", "name": "Площа Сан-Марко", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 5, "image": "venice_sight1.jpg", "description": "Головна площа міста з базилікою."},
        {"id": "venice-2", "city": "venice", "name": "Палац дожів", "tags": ["culture"], "hours": 2.5, "slot": "morning", "rank": 5, "image": "venice_sight2.jpg", "description": "Готичний палац колишніх правителів Венеції."},
        {"id": "venice-3", "city": "venice", "name": "Міст Ріальто", "tags": ["culture", "shop"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "venice_sight3.jpg", "description": "Найстаріший міст через Гранд-канал і ринкові ряди поруч."},
        {"id": "venice-4", "city": "venice", "name": "Гранд-канал на заході", "tags": ["sea", "night"], "hours": 2, "slot": "evening", "rank": 4, "image": "venice_sight4.jpg", "description": "Прогулянка вапоретто, коли місто золотиться на заході."},
        {"id": "venice-5", "city": "venice", "name": "Острів Бурано", "tags": ["sea", "culture"], "hours": 4, "slot": "afternoon", "rank": 4, "image": "venice_sight5.jpg", "description": "Різнобарвні будинки та мереживні майстерні."},
        {"id": "venice-6", "city": "venice", "name": "Дорсодуро", "tags": ["food", "night"], "hours": 3, "slot": "evening", "rank": 3, "image": "venice_tip2.jpg", "description": "Район галерей, студентських барів і дрібних закусочних."},
        {"id": "milan-1", "city": "milan", "name": "Міланський собор (Дуомо)", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 5, "image": "places/milan_duomo.jpg", "description": "Готичний собор із терасою на даху."},
        {"id": "milan-2", "city": "milan", "name": "«Таємна вечеря» Леонардо", "tags": ["culture"], "hours": 1.5, "slot": "morning", "rank": 5, "image": "places/milan_last_supper.jpg", "description": "Фреска в церкві Санта-Марія-делле-Ґраціє (потрібне бронювання)."},
        {"id": "milan-3", "city": "milan", "name": "Галерея Вітторіо Емануеле II", "tags": ["shop", "culture"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "places/milan_galleria.jpg", "description": "Скляна пасажна галерея з бутиками та кав’ярнями."},
        {"id": "milan-4", "city": "milan", "name": "Замок Сфорцеска і парк Семпіоне", "tags": ["culture", "nature"], "hours": 2.5, "slot": "afternoon", "rank": 3, "image": "places/milan_castello.jpg", "description": "Середньовічний замок і великий парк за ним."},
        {"id": "milan-5", "city": "milan", "name": "Квартал Монтенаполеоне", "tags": ["shop"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/milan_fashion.jpg", "description": "Вулиці модних будинків і дизайнерських бутиків."},
        {"id": "milan-6", "city": "milan", "name": "Навільї ввечері", "tags": ["night", "food"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/milan_navigli.jpg", "description": "Канали, бари та аперитив з закусками."},
        {"id": "paris-1", "city": "paris", "name": "Лувр", "tags": ["culture"], "hours": 4, "slot": "morning", "rank": 5, "image": "places/paris_louvre.jpg", "description": "Один із найбільших музеїв світу."},
        {"id": "paris-2", "city": "paris", "name": "Ейфелева вежа", "tags": ["culture", "night"], "hours": 2.5, "slot": "evening", "rank": 5, "image": "places/paris_eiffel.jpg", "description": "Символ Парижа, особливо ефектний у вечірньому освітленні."},
        {"id": "paris-3", "city": "paris", "name": "Нотр-Дам і острів Сіте", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/paris_notre_dame.jpg", "description": "Готичний собор і серце старого міста."},
        {"id": "paris-4", "city": "paris", "name": "Монмартр і Сакре-Кер", "tags": ["culture", "night"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/paris_montmartre.jpg", "description": "Художній квартал із білою базилікою на пагорбі."},
        {"id": "paris-5", "city": "paris", "name": "Люксембурзький сад", "tags": ["nature"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/paris_luxembourg.jpg", "description": "Охайні алеї, фонтани та місце для неспішного відпочинку."},
        {"id": "paris-6", "city": "paris", "name": "Ле-Марє", "tags": ["food", "shop"], "hours": 3, "slot": "afternoon", "rank": 3, "image": "places/paris_marais.jpg", "description": "Старовинний квартал із крамницями, галереями та фалафелем."},
        {"id": "nice-1", "city": "nice", "name": "Англійська набережна", "tags": ["sea"], "hours": 2, "slot": "evening", "rank": 5, "image": "places/nice_promenade.jpg", "description": "Довга набережна вздовж Середземного моря."},
        {"id": "nice-2", "city": "nice", "name": "Старе місто і ринок Кур-Салея", "tags": ["food", "culture", "shop"], "hours": 3, "slot": "morning", "rank": 4, "image": "places/nice_old_town.jpg", "description": "Яскраві фасади, квіти та місцеві продукти."},
        {"id": "nice-3", "city": "nice", "name": "Замковий пагорб", "tags": ["nature"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/nice_castle_hill.jpg", "description": "Парк із оглядовими майданчиками на бухту."},
        {"id": "nice-4", "city": "nice", "name": "Міський пляж", "tags": ["sea"], "hours": 3, "slot": "afternoon", "rank": 4, "image": "places/nice_beach.jpg", "description": "Галькові пляжі просто в центрі міста."},
        {"id": "nice-5", "city": "nice", "name": "Музей Матісса", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 3, "image": "places/nice_matisse.jpg", "description": "Колекція творів Анрі Матісса в районі Сімьє."},
        {"id": "nice-6", "city": "nice", "name": "Порт Лімпія", "tags": ["food", "night"], "hours": 2, "slot": "evening", "rank": 3, "image": "places/nice_port.jpg", "description": "Старий порт із рибними ресторанами та барами."},
        {"id": "lyon-1", "city": "lyon", "name": "Старе місто Віє-Ліон", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/lyon_old_town.jpg", "description": "Ренесансні квартали, внесені до списку ЮНЕСКО."},
        {"id": "lyon-2", "city": "lyon", "name": "Базиліка Нотр-Дам-де-Фурв’єр", "tags": ["culture", "nature"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/lyon_fourviere.jpg", "description": "Базиліка на пагорбі з панорамою міста."},
        {"id": "lyon-3", "city": "lyon", "name": "Траболі", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 3, "image": "places/lyon_traboules.jpg", "description": "Прихований лабіринт проходів між будинками."},
        {"id": "lyon-4", "city": "lyon", "name": "Ринок Лес-Аль де Ліон Поль Бокюз", "tags": ["food"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/lyon_market.jpg", "description": "Крита гастрономічна галерея з місцевими делікатесами."},
        {"id": "lyon-5", "city": "lyon", "name": "Площа Белькур", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 3, "image": "places/lyon_bellecour.jpg", "description": "Одна з найбільших площ Європи."},
        {"id": "lyon-6", "city": "lyon", "name": "Набережні Рони й Сони", "tags": ["night", "nature"], "hours": 2, "slot": "evening", "rank": 3, "image": "places/lyon_quays.jpg", "description": "Вечірня прогулянка між двома річками."},
        {"id": "bordeaux-1", "city": "bordeaux", "name": "Площа Біржі та Водне дзеркало", "tags": ["culture"], "hours": 2, "slot": "afternoon", "rank": 5, "image": "places/bordeaux_mirror.jpg", "description": "Класична площа та відбиття фасадів у воді."},
        {"id": "bordeaux-2", "city": "bordeaux", "name": "Вулиця Сент-Катрін і Старе місто", "tags": ["culture", "shop"], "hours": 3, "slot": "morning", "rank": 4, "image": "places/bordeaux_old_town.jpg", "description": "Одна з найдовших пішохідних вулиць Європи."},
        {"id": "bordeaux-3", "city": "bordeaux", "name": "Місто вина (Cité du Vin)", "tags": ["culture", "food"], "hours": 3, "slot": "afternoon", "rank": 4, "image": "places/bordeaux_cite_du_vin.jpg", "description": "Інтерактивний музей світу вина з дегустацією."},
        {"id": "bordeaux-4", "city": "bordeaux", "name": "Собор Святого Андрія", "tags": ["culture"], "hours": 1.5, "slot": "morning", "rank": 3, "image": "places/bordeaux_cathedral.jpg", "description": "Готичний собор у центрі міста."},
        {"id": "bordeaux-5", "city": "bordeaux", "name": "Ринок Капуцинів", "tags": ["food"], "hours": 2, "slot": "morning", "rank": 3, "image": "places/bordeaux_market.jpg", "description": "Місцевий ринок із сирами, устрицями та випічкою."},
        {"id": "bordeaux-6", "city": "bordeaux", "name": "Набережна Гаронни", "tags": ["nature", "night"], "hours": 2, "slot": "evening", "rank": 3, "image": "places/bordeaux_quay.jpg", "description": "Прогулянка вздовж річки з видом на місто."},
        {"id": "barcelona-1", "city": "barcelona", "name": "Саграда Фамілія", "tags": ["culture"], "hours": 2.5, "slot": "morning", "rank": 5, "image": "places/barcelona_sagrada.jpg", "description": "Недобудований собор Антоніо Ґауді."},
        {"id": "barcelona-2", "city": "barcelona", "name": "Парк Гуель", "tags": ["nature", "culture"], "hours": 2.5, "slot": "morning", "rank": 4, "image": "places/barcelona_guell.jpg", "description": "Мозаїчний парк на пагорбі з видом на місто."},
        {"id": "barcelona-3", "city": "barcelona", "name": "Готичний квартал", "tags": ["culture", "night"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/barcelona_gothic.jpg", "description": "Вузькі вулички середньовічного центру."},
        {"id": "barcelona-4", "city": "barcelona", "name": "Пляж Барселонета", "tags": ["sea"], "hours": 3, "slot": "afternoon", "rank": 4, "image": "places/barcelona_beach.jpg", "description": "Міський пляж із набережною та рибними ресторанами."},
        {"id": "barcelona-5", "city": "barcelona", "name": "Ринок Бокерія", "tags": ["food", "shop"], "hours": 2, "slot": "morning", "rank": 3, "image": "places/barcelona_boqueria.jpg", "description": "Барвистий ринок свіжих продуктів і тапас."},
        {"id": "barcelona-6", "city": "barcelona", "name": "Монжуїк і фонтани", "tags": ["night", "nature"], "hours": 3, "slot": "evening", "rank": 3, "image": "places/barcelona_montjuic.jpg", "description": "Пагорб із оглядовими майданчиками й вечірнім шоу фонтанів."},
        {"id": "madrid-1", "city": "madrid", "name": "Музей Прадо", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/madrid_prado.jpg", "description": "Провідна колекція іспанського живопису."},
        {"id": "madrid-2", "city": "madrid", "name": "Королівський палац", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/madrid_palace.jpg", "description": "Офіційна резиденція королівської родини."},
        {"id": "madrid-3", "city": "madrid", "name": "Парк Ретіро", "tags": ["nature"], "hours": 2.5, "slot": "afternoon", "rank": 4, "image": "places/madrid_retiro.jpg", "description": "Велика зелена зона з озером і павільйонами."},
        {"id": "madrid-4", "city": "madrid", "name": "Ринок Сан-Мігель і тапас", "tags": ["food"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/madrid_san_miguel.jpg", "description": "Гастрономічний ринок у кованих павільйонах."},
        {"id": "madrid-5", "city": "madrid", "name": "Гран-Віа", "tags": ["shop", "night"], "hours": 2.5, "slot": "evening", "rank": 3, "image": "places/madrid_gran_via.jpg", "description": "Головна вулиця з магазинами, театрами та барами."},
        {"id": "madrid-6", "city": "madrid", "name": "Площа Майор", "tags": ["culture", "night"], "hours": 1.5, "slot": "evening", "rank": 4, "image": "places/madrid_plaza_mayor.jpg", "description": "Закрита історична площа з кав’ярнями."},
        {"id": "seville-1", "city": "seville", "name": "Алькасар", "tags": ["culture"], "hours": 2.5, "slot": "morning", "rank": 5, "image": "places/seville_alcazar.jpg", "description": "Королівський палац у мавританському стилі."},
        {"id": "seville-2", "city": "seville", "name": "Собор і Хіральда", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 5, "image": "places/seville_cathedral.jpg", "description": "Найбільший готичний собор Європи з дзвіницею."},
        {"id": "seville-3", "city": "seville", "name": "Площа Іспанії", "tags": ["culture", "nature"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "places/seville_plaza_espana.jpg", "description": "Півколо павільйонів із каналом у парку Марії-Луїзи."},
        {"id": "seville-4", "city": "seville", "name": "Квартал Санта-Крус", "tags": ["culture", "shop"], "hours": 2.5, "slot": "afternoon", "rank": 3, "image": "places/seville_santa_cruz.jpg", "description": "Колишній єврейський квартал із вузькими вуличками."},
        {"id": "seville-5", "city": "seville", "name": "Тріана", "tags": ["food", "night"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/seville_triana.jpg", "description": "Район гончарів і тапас-барів за рікою."},
        {"id": "seville-6", "city": "seville", "name": "Вечір фламенко", "tags": ["night", "culture"], "hours": 2, "slot": "evening", "rank": 4, "image": "places/seville_flamenco.jpg", "description": "Живе виконання фламенко в тихому таблао."},
        {"id": "valencia-1", "city": "valencia", "name": "Місто мистецтв і наук", "tags": ["culture"], "hours": 3, "slot": "afternoon", "rank": 5, "image": "places/valencia_arts_sciences.jpg", "description": "Футуристичний комплекс Калатрави."},
        {"id": "valencia-2", "city": "valencia", "name": "Пляж Мальварроса", "tags": ["sea"], "hours": 3, "slot": "afternoon", "rank": 4, "image": "places/valencia_malvarrosa.jpg", "description": "Просторий міський пляж."},
        {"id": "valencia-3", "city": "valencia", "name": "Центральний ринок", "tags": ["food", "shop"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/valencia_market.jpg", "description": "Модерністський ринок із місцевими продуктами."},
        {"id": "valencia-4", "city": "valencia", "name": "Старе місто і Ла-Лонха", "tags": ["culture"], "hours": 2.5, "slot": "morning", "rank": 3, "image": "places/valencia_la_lonja.jpg", "description": "Готична шовкова біржа та вузькі вулички."},
        {"id": "valencia-5", "city": "valencia", "name": "Сади Турії", "tags": ["nature"], "hours": 2.5, "slot": "morning", "rank": 3, "image": "places/valencia_turia.jpg", "description": "Зелений парк на місці колишнього русла річки."},
        {"id": "valencia-6", "city": "valencia", "name": "Район Ель-Кармен", "tags": ["night", "food"], "hours": 2.5, "slot": "evening", "rank": 3, "image": "places/valencia_el_carmen.jpg", "description": "Старий квартал із барами та вуличним мистецтвом."},
        {"id": "athens-1", "city": "athens", "name": "Акрополь", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/athens_acropolis.jpg", "description": "Пагорб із Парфеноном і античними храмами."},
        {"id": "athens-2", "city": "athens", "name": "Музей Акрополя", "tags": ["culture"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/athens_acropolis_museum.jpg", "description": "Сучасний музей із знахідками з Акрополя."},
        {"id": "athens-3", "city": "athens", "name": "Плака", "tags": ["food", "shop"], "hours": 2.5, "slot": "afternoon", "rank": 4, "image": "places/athens_plaka.jpg", "description": "Старий квартал під Акрополем із тавернами та сувенірами."},
        {"id": "athens-4", "city": "athens", "name": "Монастиракі та блошиний ринок", "tags": ["shop", "culture"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/athens_monastiraki.jpg", "description": "Жвава площа з крамницями та вуличною торгівлею."},
        {"id": "athens-5", "city": "athens", "name": "Пагорб Лікабет", "tags": ["nature", "night"], "hours": 2, "slot": "evening", "rank": 4, "image": "places/athens_lycabettus.jpg", "description": "Найвища точка міста з видом на захід сонця."},
        {"id": "athens-6", "city": "athens", "name": "Таверни Псирі", "tags": ["food", "night"], "hours": 2.5, "slot": "evening", "rank": 3, "image": "places/athens_psyri.jpg", "description": "Район барів і таверн зі справжньою грецькою кухнею."},
        {"id": "thessaloniki-1", "city": "thessaloniki", "name": "Біла вежа", "tags": ["culture"], "hours": 1.5, "slot": "morning", "rank": 5, "image": "places/thessaloniki_white_tower.jpg", "description": "Символ міста на набережній."},
        {"id": "thessaloniki-2", "city": "thessaloniki", "name": "Набережна Салонік", "tags": ["sea", "night"], "hours": 2, "slot": "evening", "rank": 4, "image": "places/thessaloniki_waterfront.jpg", "description": "Довга набережна для вечірніх прогулянок."},
        {"id": "thessaloniki-3", "city": "thessaloniki", "name": "Ротонда й арка Галерія", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 3, "image": "places/thessaloniki_rotunda.jpg", "description": "Римські та візантійські пам’ятки поруч."},
        {"id": "thessaloniki-4", "city": "thessaloniki", "name": "Верхнє місто Ано-Полі", "tags": ["culture", "nature"], "hours": 2.5, "slot": "afternoon", "rank": 4, "image": "places/thessaloniki_upper_town.jpg", "description": "Старі квартали з оглядовими майданчиками."},
        {"id": "thessaloniki-5", "city": "thessaloniki", "name": "Ринок Модіано", "tags": ["food", "shop"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/thessaloniki_modiano.jpg", "description": "Крита ринкова галерея з місцевими продуктами."},
        {"id": "thessaloniki-6", "city": "thessaloniki", "name": "Район Лададіка", "tags": ["food", "night"], "hours": 3, "slot": "evening", "rank": 3, "image": "places/thessaloniki_ladadika.jpg", "description": "Квартал таверн і барів у колишніх складах."},
        {"id": "santorini-1", "city": "santorini", "name": "Ія на заході сонця", "tags": ["night", "culture"], "hours": 2.5, "slot": "evening", "rank": 5, "image": "places/santorini_oia.jpg", "description": "Селище з білими будинками та знаменитими заходами."},
        {"id": "santorini-2", "city": "santorini", "name": "Фіра", "tags": ["culture", "shop"], "hours": 2.5, "slot": "morning", "rank": 4, "image": "places/santorini_fira.jpg", "description": "Столиця острова з оглядовими терасами."},
        {"id": "santorini-3", "city": "santorini", "name": "Піший маршрут Фіра–Ія", "tags": ["nature"], "hours": 4, "slot": "morning", "rank": 4, "image": "places/santorini_trail.jpg", "description": "Мальовнича стежка вздовж краю кальдери."},
        {"id": "santorini-4", "city": "santorini", "name": "Червоний пляж", "tags": ["sea"], "hours": 2.5, "slot": "afternoon", "rank": 4, "image": "places/santorini_red_beach.jpg", "description": "Пляж із червоним вулканічним піском."},
        {"id": "santorini-5", "city": "santorini", "name": "Дегустація вин", "tags": ["food"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/santorini_wine.jpg", "description": "Місцеві вина з вулканічного ґрунту."},
        {"id": "santorini-6", "city": "santorini", "name": "Акротирі", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 3, "image": "places/santorini_akrotiri.jpg", "description": "Археологічні розкопки мінойського міста."},
        {"id": "heraklion-1", "city": "heraklion", "name": "Кносський палац", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/heraklion_knossos.jpg", "description": "Руїни палацу мінойської цивілізації."},
        {"id": "heraklion-2", "city": "heraklion", "name": "Археологічний музей", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/heraklion_museum.jpg", "description": "Найповніша колекція мінойського мистецтва."},
        {"id": "heraklion-3", "city": "heraklion", "name": "Венеціанська фортеця Кулес", "tags": ["culture", "sea"], "hours": 1.5, "slot": "afternoon", "rank": 3, "image": "places/heraklion_koules.jpg", "description": "Фортеця у старому порту."},
        {"id": "heraklion-4", "city": "heraklion", "name": "Вулиця 1866 (ринок)", "tags": ["food", "shop"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/heraklion_market.jpg", "description": "Жвавий ринок із місцевими продуктами та сувенірами."},
        {"id": "heraklion-5", "city": "heraklion", "name": "Пляж Амніссос", "tags": ["sea"], "hours": 3, "slot": "afternoon", "rank": 3, "image": "places/heraklion_amnissos.jpg", "description": "Піщаний пляж неподалік від міста."},
        {"id": "heraklion-6", "city": "heraklion", "name": "Вечір у старому порту", "tags": ["night", "food"], "hours": 2, "slot": "evening", "rank": 3, "image": "places/heraklion_harbor.jpg", "description": "Прогулянка набережною та вечеря з морепродуктами."},
        {"id": "lisbon-1", "city": "lisbon", "name": "Белен: вежа й монастир Жеронімуш", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/lisbon_belem.jpg", "description": "Пам’ятки епохи Великих географічних відкриттів."},
        {"id": "lisbon-2", "city": "lisbon", "name": "Алфама і замок Сан-Жорже", "tags": ["culture"], "hours": 3, "slot": "afternoon", "rank": 5, "image": "places/lisbon_alfama.jpg", "description": "Найстаріший район із фаду та видом на місто."},
        {"id": "lisbon-3", "city": "lisbon", "name": "Трамвай №28", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 3, "image": "places/lisbon_tram28.jpg", "description": "Старовинний трамвай крутими вуличками."},
        {"id": "lisbon-4", "city": "lisbon", "name": "Оглядові майданчики Мірадоуру", "tags": ["nature", "night"], "hours": 1.5, "slot": "evening", "rank": 3, "image": "places/lisbon_miradouro.jpg", "description": "Тераси з панорамою міста на заході сонця."},
        {"id": "lisbon-5", "city": "lisbon", "name": "Time Out Market і пастель-де-ната", "tags": ["food"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/lisbon_market.jpg", "description": "Гастромаркет і знамениті заварні тістечка."},
        {"id": "lisbon-6", "city": "lisbon", "name": "Байру-Алту ввечері", "tags": ["night"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/lisbon_bairro_alto.jpg", "description": "Район барів і живої музики."},
        {"id": "porto-1", "city": "porto", "name": "Рибейра", "tags": ["culture", "night"], "hours": 3, "slot": "evening", "rank": 5, "image": "places/porto_ribeira.jpg", "description": "Набережна старого міста з барвистими будинками."},
        {"id": "porto-2", "city": "porto", "name": "Книгарня Лелу", "tags": ["culture", "shop"], "hours": 1, "slot": "morning", "rank": 3, "image": "places/porto_lello.jpg", "description": "Одна з найкрасивіших книгарень Європи."},
        {"id": "porto-3", "city": "porto", "name": "Міст Дону-Луїш I", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "places/porto_bridge.jpg", "description": "Двоярусний залізний міст через Дору."},
        {"id": "porto-4", "city": "porto", "name": "Погреби портвейну у Віла-Нова-де-Гая", "tags": ["food"], "hours": 2.5, "slot": "afternoon", "rank": 5, "image": "places/porto_port_cellars.jpg", "description": "Дегустація портвейну в історичних погребах."},
        {"id": "porto-5", "city": "porto", "name": "Палац біржі", "tags": ["culture"], "hours": 1.5, "slot": "morning", "rank": 3, "image": "places/porto_bolsa.jpg", "description": "Неокласичний палац із розкішним Арабським залом."},
        {"id": "porto-6", "city": "porto", "name": "Пляж Матозіньюш", "tags": ["sea"], "hours": 3, "slot": "afternoon", "rank": 3, "image": "places/porto_matosinhos.jpg", "description": "Океанський пляж і рибні ресторани."},
        {"id": "faro-1", "city": "faro", "name": "Старе місто Віла-Аделя", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/faro_old_town.jpg", "description": "Огороджений мурами центр із собором."},
        {"id": "faro-2", "city": "faro", "name": "Острів Ілья-Дезерта", "tags": ["sea", "nature"], "hours": 4, "slot": "afternoon", "rank": 5, "image": "places/faro_ilha_deserta.jpg", "description": "Безлюдний піщаний острів у лагуні."},
        {"id": "faro-3", "city": "faro", "name": "Природний парк Ріа-Формоза", "tags": ["nature"], "hours": 3, "slot": "morning", "rank": 4, "image": "places/faro_ria_formosa.jpg", "description": "Лагуна з птахами та водними маршрутами."},
        {"id": "faro-4", "city": "faro", "name": "Капела душ Осуш", "tags": ["culture"], "hours": 1, "slot": "morning", "rank": 3, "image": "places/faro_bones_chapel.jpg", "description": "Каплиця, оздоблена кістками ченців."},
        {"id": "faro-5", "city": "faro", "name": "Марина й набережна", "tags": ["night", "food"], "hours": 2, "slot": "evening", "rank": 3, "image": "places/faro_marina.jpg", "description": "Вечеря з морепродуктами біля порту."},
        {"id": "faro-6", "city": "faro", "name": "Пляж Прая-де-Фару", "tags": ["sea"], "hours": 3, "slot": "afternoon", "rank": 3, "image": "places/faro_beach.jpg", "description": "Довгий піщаний пляж на косі."},
        {"id": "sintra-1", "city": "sintra", "name": "Палац Пена", "tags": ["culture"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/sintra_pena.jpg", "description": "Яскравий романтичний палац на вершині пагорба."},
        {"id": "sintra-2", "city": "sintra", "name": "Замок маврів", "tags": ["culture", "nature"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/sintra_moorish_castle.jpg", "description": "Середньовічні мури з видом на долину."},
        {"id": "sintra-3", "city": "sintra", "name": "Кінта да Регалейра", "tags": ["culture", "nature"], "hours": 2.5, "slot": "afternoon", "rank": 5, "image": "places/sintra_regaleira.jpg", "description": "Садиба з підземними колодязями та тунелями."},
        {"id": "sintra-4", "city": "sintra", "name": "Національний палац Сінтри", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 3, "image": "places/sintra_national_palace.jpg", "description": "Палац із двома характерними конічними димарями."},
        {"id": "sintra-5", "city": "sintra", "name": "Мис Рока", "tags": ["sea", "nature"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/sintra_cabo_da_roca.jpg", "description": "Найзахідніша точка континентальної Європи."},
        {"id": "sintra-6", "city": "sintra", "name": "Солодощі Сінтри", "tags": ["food"], "hours": 1, "slot": "afternoon", "rank": 2, "image": "places/sintra_sweets.jpg", "description": "Місцеві пастки: травесейруш і кейжадаш."},
        {"id": "berlin-1", "city": "berlin", "name": "Бранденбурзькі ворота", "tags": ["culture"], "hours": 1, "slot": "morning", "rank": 5, "image": "places/berlin_brandenburg.jpg", "description": "Символ міста й об’єднаної Німеччини."},
        {"id": "berlin-2", "city": "berlin", "name": "Рейхстаг і купол", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 4, "image": "places/berlin_reichstag.jpg", "description": "Будівля парламенту зі скляним куполом."},
        {"id": "berlin-3", "city": "berlin", "name": "Острів музеїв", "tags": ["culture"], "hours": 3, "slot": "afternoon", "rank": 5, "image": "places/berlin_museum_island.jpg", "description": "Комплекс музеїв, внесений до списку ЮНЕСКО."},
        {"id": "berlin-4", "city": "berlin", "name": "Ист-Сайд-Галерея", "tags": ["culture", "night"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/berlin_east_side.jpg", "description": "Ділянка Берлінського муру, розписана муралами."},
        {"id": "berlin-5", "city": "berlin", "name": "Парк Тіргартен", "tags": ["nature"], "hours": 2.5, "slot": "afternoon", "rank": 3, "image": "places/berlin_tiergarten.jpg", "description": "Великий міський парк у центрі міста."},
        {"id": "berlin-6", "city": "berlin", "name": "Кройцберг ввечері", "tags": ["food", "night"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/berlin_kreuzberg.jpg", "description": "Вулична їжа, бари та альтернативна культура."},
        {"id": "munich-1", "city": "munich", "name": "Площа Маріенплац", "tags": ["culture"], "hours": 1.5, "slot": "morning", "rank": 5, "image": "places/munich_marienplatz.jpg", "description": "Центральна площа з ратушею та курантами."},
        {"id": "munich-2", "city": "munich", "name": "Резиденція", "tags": ["culture"], "hours": 2.5, "slot": "morning", "rank": 4, "image": "places/munich_residenz.jpg", "description": "Колишня королівська резиденція з музеєм."},
        {"id": "munich-3", "city": "munich", "name": "Англійський сад", "tags": ["nature"], "hours": 2.5, "slot": "afternoon", "rank": 4, "image": "places/munich_english_garden.jpg", "description": "Один із найбільших міських парків світу."},
        {"id": "munich-4", "city": "munich", "name": "Віктуалієнмаркт", "tags": ["food", "shop"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/munich_viktualienmarkt.jpg", "description": "Ринок продуктів і баварських страв."},
        {"id": "munich-5", "city": "munich", "name": "Палац Німфенбург", "tags": ["culture", "nature"], "hours": 2.5, "slot": "afternoon", "rank": 3, "image": "places/munich_nymphenburg.jpg", "description": "Літня резиденція баварських королів із парком."},
        {"id": "munich-6", "city": "munich", "name": "Пивний сад", "tags": ["night", "food"], "hours": 3, "slot": "evening", "rank": 5, "image": "places/munich_beer_garden.jpg", "description": "Традиційний вечір із баварськими стравами."},
        {"id": "hamburg-1", "city": "hamburg", "name": "Шпайхерштадт і порт", "tags": ["culture", "sea"], "hours": 3, "slot": "morning", "rank": 5, "image": "places/hamburg_speicherstadt.jpg", "description": "Район цегляних складів і гавань."},
        {"id": "hamburg-2", "city": "hamburg", "name": "Ельбфілармонія", "tags": ["culture"], "hours": 1.5, "slot": "afternoon", "rank": 4, "image": "places/hamburg_elbphilharmonie.jpg", "description": "Концертний зал із панорамною площадкою."},
        {"id": "hamburg-3", "city": "hamburg", "name": "Ратуша", "tags": ["culture"], "hours": 1.5, "slot": "morning", "rank": 3, "image": "places/hamburg_town_hall.jpg", "description": "Неоренесансна ратуша в центрі міста."},
        {"id": "hamburg-4", "city": "hamburg", "name": "Озеро Альстер", "tags": ["nature"], "hours": 2, "slot": "afternoon", "rank": 4, "image": "places/hamburg_alster.jpg", "description": "Прогулянка набережною або на човні."},
        {"id": "hamburg-5", "city": "hamburg", "name": "Мьонкебергштрасе", "tags": ["shop"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/hamburg_shopping.jpg", "description": "Головна торгова вулиця міста."},
        {"id": "hamburg-6", "city": "hamburg", "name": "Райпербан ввечері", "tags": ["night", "food"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/hamburg_reeperbahn.jpg", "description": "Район розваг, музичних клубів і закусочних."},
        {"id": "cologne-1", "city": "cologne", "name": "Кельнський собор", "tags": ["culture"], "hours": 2, "slot": "morning", "rank": 5, "image": "places/cologne_cathedral.jpg", "description": "Готичний собор, внесений до списку ЮНЕСКО."},
        {"id": "cologne-2", "city": "cologne", "name": "Набережна Рейну і міст Гогенцоллернів", "tags": ["culture", "night"], "hours": 2, "slot": "evening", "rank": 4, "image": "places/cologne_rhine.jpg", "description": "Вечірня прогулянка мостом із «замками кохання»."},
        {"id": "cologne-3", "city": "cologne", "name": "Альтштадт і пивні Кельша", "tags": ["food", "night"], "hours": 3, "slot": "evening", "rank": 4, "image": "places/cologne_altstadt.jpg", "description": "Старе місто й місцеве пиво кельш."},
        {"id": "cologne-4", "city": "cologne", "name": "Шоколадний музей", "tags": ["culture", "food"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/cologne_chocolate.jpg", "description": "Музей історії шоколаду з фонтаном."},
        {"id": "cologne-5", "city": "cologne", "name": "Музей Людвіга", "tags": ["culture"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/cologne_ludwig.jpg", "description": "Колекція сучасного мистецтва поруч із собором."},
        {"id": "cologne-6", "city": "cologne", "name": "Парк Райнауен", "tags": ["nature"], "hours": 2, "slot": "afternoon", "rank": 3, "image": "places/cologne_rheinauen.jpg", "description": "Зелена зона на березі Рейну."}
    ];

    const find = (list, id) => list.find((item) => item.id === id) || null;

    window.ViaData = {
        countries: COUNTRIES,
        cities: CITIES,
        places: PLACES,
        getCountry: (id) => find(COUNTRIES, id),
        getCity: (id) => find(CITIES, id),
        citiesOf: (countryId) => CITIES.filter((city) => city.country === countryId),
        placesOf: (cityId) => PLACES.filter((place) => place.city === cityId)
    };
}());
