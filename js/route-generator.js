/**
 * route-generator.js: автоматичне створення маршруту за параметрами планера.
 *
 * Вхід:  країна, місто, дні, мандрівники, інтереси, темп, дата початку, бюджет, побажання.
 * Вихід: об'єкт маршруту (міста, дні із зупинками, карта, бюджет, нотатки), який:
 *   - показує сторінка itinerary.html;
 *   - зберігає js/storage.js у «Мої маршрути».
 *
 * Залежності (мають бути підключені раніше):
 *   js/data/places.js  (window.ViaData),  js/widget.js  (window.ViaTripCalculator)
 *
 * Алгоритм:
 *   1. Перевіряємо вхідні дані (Defensive Programming): жодних невідомих значень.
 *   2. Визначаємо кількість міст: приблизно одне місто на кожні 3 дні (не більше, ніж є в країні).
 *   3. Додаткові міста — найближчі до вибраного, а порядок будуємо від нього
 *      «до найближчого сусіда».
 *   4. Дні ділимо між містами (зайвий день отримує вибране місто).
 *   5. У кожному місті місця оцінюємо: популярність + збіги з інтересами, беремо кращі
 *      й розкладаємо по днях (кількість зупинок залежить від темпу).
 *   6. Якщо днів більше, ніж місць, решта днів позначається як «Вільний день».
 *   7. Бюджет рахуємо тією самою формулою, що й калькулятор.
 */
(function () {
    'use strict';

    /* =========================================================
       1. Налаштування
       ========================================================= */

    // Кількість зупинок на день залежно від темпу (збігається зі сторінкою маршруту)
    const PACE = {
        calm: { stops: 1, label: 'Спокійний' },
        balanced: { stops: 2, label: 'Збалансований' },
        active: { stops: 3, label: 'Насичений' }
    };

    const INTEREST_LABEL = {
        culture: 'культура', nature: 'природа', food: 'кухня',
        sea: 'море', night: 'вечірнє життя', shop: 'шопінг'
    };

    // Початок візиту за часом доби (години)
    const SLOT_START = { morning: 9, afternoon: 13, evening: 18 };
    const SLOT_ORDER = { morning: 0, afternoon: 1, evening: 2 };
    const ARRIVAL_MIN_START = 11;  // у день переїзду першу зупинку не раніше 11:00
    const LATEST_START = 21;       // пізніше цієї години візит не починаємо

    const DAYS_PER_CITY = 3;       // приблизно одне місто на 3 дні
    const NEARBY_RADIUS_KM = 40;   // режим «місто й околиці»: беремо лише міста в цьому радіусі від вибраного
    const MAX_DAYS = 365;
    const MAX_PEOPLE = 100;
    const MAX_WISHES = 500;

    // Розподіл базової добової вартості (без інтересів) для відображення бюджету
    const BASE_SHARE = { lodging: 0.55, food: 0.30 };  // решта йде на місцевий транспорт

    // Місцевий відмінок назв для заголовків; prep: 'на' лише там, де потрібно (за замовчуванням в/у)
    const COUNTRY_LOC = {
        italy: 'Італії', france: 'Франції', spain: 'Іспанії',
        greece: 'Греції', portugal: 'Португалії', germany: 'Німеччині'
    };
    const CITY_LOC = {
// italy
        arezzo: 'Ареццо',
        bellagio: 'Белладжо',
        bergamo: 'Бергамо',
        'borghetto-sul-mincio': 'Боргетто-суль-Мінчо',
        bracciano: 'Браччано',
        burano: 'Бурано',
        varenna: 'Варенні',
        venice: 'Венеції',
        verona: 'Вероні',
        vicenza: 'Віченці',
        ercolano: 'Ерколано',
        caserta: 'Казерті',
        'castel-gandolfo': 'Кастель-Гандольфо',
        chioggia: 'Кьоджі',
        como: 'Комо',
        lucca: 'Лукці',
        mantova: 'Мантуї',
        milan: 'Мілані',
        monza: 'Монці',
        murano: 'Мурано',
        naples: 'Неаполі',
        orvieto: 'Орвієто',
        'ostia-antica': 'Остії-Антиці',
        padua: 'Падуї',
        pavia: 'Павії',
        'peschiera-del-garda': 'Песк’єрі-дель-Гарда',
        pisa: 'Пізі',
        pompei: 'Помпеях',
        pozzuoli: 'Поццуолі',
        procida: 'Проциді',
        rome: 'Римі',
        'san-gimignano': 'Сан-Джиміньяно',
        siena: 'Сієні',
        sirmione: 'Сірміоне',
        soave: 'Соаве',
        sorrento: 'Сорренто',
        tivoli: 'Тіволі',
        torcello: 'Торчелло',
        treviso: 'Тревізо',
        fiesole: 'Ф’єзоле',
        florence: 'Флоренції',
        frascati: 'Фраскаті',
// france
        'aix-en-provence': 'Екс-ан-Провансі',
        allauch: 'Алоші',
        andlau: 'Андло',
        antibes: 'Антібі',
        'auvers-sur-oise': 'Овер-сюр-Уазі',
        barr: 'Баррі',
        blaye: 'Бле',
        bordeaux: 'Бордо',
        'bourg-sur-gironde': 'Бур-сюр-Жиронді',
        'cadillac-sur-garonne': 'Кадіяк-сюр-Гаронні',
        caen: 'Кані',
        cannes: 'Каннах',
        'carry-le-rouet': 'Каррі-ле-Руе',
        cassis: 'Кассісі',
        cremieu: 'Крем’є',
        'dambach-la-ville': 'Дамба-ла-Вілі',
        etretat: 'Етреті',
        eze: 'Езі',
        'la-ciotat': 'Ла-Сьйота',
        libourne: 'Лібурні',
        lyon: 'Ліоні',
        marseille: 'Марселі',
        martigues: 'Мартігу',
        meaux: 'Мо',
        menton: 'Ментоні',
        molsheim: 'Мольсемі',
        nice: 'Ніцці',
        obernai: 'Оберне',
        oingt: 'Oingt',
        paris: 'Парижі',
        perouges: 'Перужі',
        rions: 'Ріоні',
        rosheim: 'Росгаймі',
        'saint-emilion': 'Сен-Емільйоні',
        'saint-germain-en-laye': 'Сен-Жермен-ан-Ле',
        senlis: 'Санлісі',
        strasbourg: 'Страсбурзі',
        trevoux: 'Треву',
        versailles: 'Версалі',
        vienne: 'В’єні',
        villefranche: 'Вільфранш-сюр-Мері',
        'villefranche-sur-saone': 'Вільфранш-сюр-Соні',
// spain
        avila: 'Авілі',
        albufera: 'Альбуфері',
        'alcala-de-henares': 'Алькала-де-Енаресі',
        almunecar: 'Альмуньєкарі',
        aranjuez: 'Аранхуесі',
        barcelona: 'Барселоні',
        bermeo: 'Бермео',
        bilbao: 'Більбао',
        valencia: 'Валенсії',
        'vitoria-gasteiz': 'Віторії-Гастейс',
        gernika: 'Герніці',
        getaria: 'Гетарії',
        granada: 'Гранаді',
        guadix: 'Гуадіксі',
        'el-escorial': 'Ескоріалі',
        girona: 'Жироні',
        italica: 'Італіці',
        cadiz: 'Кадісі',
        carmona: 'Кармоні',
        'castro-urdiales': 'Кастро-Урдіалесі',
        cullera: 'Кульєрі',
        madrid: 'Мадриді',
        montserrat: 'Монсерраті',
        montefrio: 'Монтефріо',
        morella: 'Морельї',
        nerja: 'Нерсі',
        osuna: 'Осуні',
        pampaneira: 'Пампанейрі',
        peniscola: 'Пеньїсколі',
        ronda: 'Ронді',
        sagunto: 'Сагунто',
        'san-sebastian': 'Сан-Себастьяні',
        seville: 'Севільї',
        segovia: 'Сеговії',
        sitges: 'Сіджесі',
        tarragona: 'Таррагоні',
        toledo: 'Толедо',
        'tossa-de-mar': 'Тосса-де-Марі',
        figueres: 'Фігерасі',
        frigiliana: 'Фріхіліані',
        xativa: 'Хативі',
        'jerez-de-la-frontera': 'Херес-де-ла-Фронтері',
// greece
        'agios-nikolaos': 'Агіос-Ніколаосі',
        'agia-pelagia': 'Агія-Пелагії',
        archangelos: 'Архангелосі',
        archanes: 'Арханесі',
        athens: 'Афінах',
        afytos: 'Афітосі',
        balos: 'Балосі',
        vergina: 'Вергіні',
        georgioupolis: 'Георгіуполісі',
        hydra: 'Гідрі',
        delphi: 'Дельфах',
        aegina: 'Егіні',
        edessa: 'Едесі',
        embonas: 'Ембонасі',
        epidaurus: 'Епідаврі',
        imerovigli: 'Імеровіглі',
        heraklion: 'Іракліоні',
        kallithea: 'Калліфеї',
        kamari: 'Камарі',
        kastoria: 'Касторії',
        lindos: 'Ліндосі',
        litochoro: 'Літохоро',
        loutro: 'Лутро',
        marathon: 'Марафоні',
        matala: 'Маталі',
        megalochori: 'Мегалохорі',
        meteora: 'Метеорі',
        mycenae: 'Мікенах',
        monemvasia: 'Монемвасії',
        nafplio: 'Нафпліоні',
        paleochora: 'Палеохорі',
        pella: 'Пеллі',
        perissa: 'Періссі',
        pyrgos: 'Піргосі',
        poros: 'Поросі',
        rethymno: 'Ретимно',
        rhodes: 'Родосі',
        thessaloniki: 'Салоніках',
        santorini: 'Санторіні',
        symi: 'Сімі',
        spetses: 'Спецесі',
        sounion: 'Суніоні',
        thirassia: 'Тірасії',
        tolo: 'Толо',
        phaistos: 'Фесті',
        fodele: 'Фоделе',
        chalki: 'Халкі',
        chania: 'Ханьї',
        hersonissos: 'Херсоніссосі',


        lisbon: 'Лісабоні', porto: 'Порту', faro: 'Фару', sintra: 'Сінтрі',
        berlin: 'Берліні', munich: 'Мюнхені', hamburg: 'Гамбурзі', cologne: 'Кельні'
    };
    const CITY_PREP_NA = ['santorini'];   // «на Санторіні» замість «в/у»

    /* =========================================================
       2. Допоміжні функції
       ========================================================= */

    const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

    function makeId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    /** Українське числівникове узгодження: 1 день, 2 дні, 5 днів. */
    function pluralDays(n) {
        const mod10 = n % 10;
        const mod100 = n % 100;
        if (mod10 === 1 && mod100 !== 11) return 'день';
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дні';
        return 'днів';
    }

    const VOWELS = 'аеиіїоуюяєАЕИІЇОУЮЯЄ';

    /**
     * Прийменник «в» чи «у» за правилом милозвучності: «3 дні в Парижі», «1 день у Парижі»,
     * «7 днів в Італії», «12 днів у Франції», «2 дні в Афінах».
     */
    function euphonicPrep(prevWord, nextWord) {
        const prevVowel = VOWELS.includes(prevWord.slice(-1));
        const nextVowel = VOWELS.includes(nextWord.charAt(0));
        // «у» лише між двома приголосними, в усіх інших випадках «в»
        return !prevVowel && !nextVowel ? 'у' : 'в';
    }

    /** «в Римі», «у Парижі», «на Санторіні», залежно від попереднього слова. */
    function placePhrase(prevWord, cityId, countryId) {
        if (cityId) {
            const loc = CITY_LOC[cityId];
            return CITY_PREP_NA.includes(cityId) ? `на ${loc}` : `${euphonicPrep(prevWord, loc)} ${loc}`;
        }
        const loc = COUNTRY_LOC[countryId];
        return `${euphonicPrep(prevWord, loc)} ${loc}`;
    }

    /** Відстань між двома точками на карті, км (формула гаверсинуса). */
    function distanceKm(a, b) {
        const rad = (deg) => (deg * Math.PI) / 180;
        const dLat = rad(b.lat - a.lat);
        const dLon = rad(b.lon - a.lon);
        const h = Math.sin(dLat / 2) ** 2
            + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
        return 2 * 6371 * Math.asin(Math.sqrt(h));
    }

    /** Розбирає РРРР-ММ-ДД; повертає null для неіснуючої дати. */
    function parseIsoDate(value) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
        if (!match) {
            return null;
        }
        const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
        const check = new Date(Date.UTC(year, month - 1, day));
        const real = check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
        return real ? { year, month, day } : null;
    }

    /** Дата через offset днів від початкової (UTC, без проблем із літнім часом). */
    function addDays(parts, offset) {
        const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + offset));
        return date.toISOString().slice(0, 10);
    }

    /** Година у вигляді «09:30». */
    function formatTime(hours) {
        const total = Math.round(hours * 2) / 2;   // округляємо до пів години
        const h = Math.floor(total);
        const m = total % 1 === 0 ? '00' : '30';
        return `${String(h).padStart(2, '0')}:${m}`;
    }

    /* =========================================================
       3. Перевірка вхідних даних
       ========================================================= */

    /** Повертає { ok: true, value } або { ok: false, message }. */
    function validateParams(raw) {
        const fail = (message) => ({ ok: false, message });
        const data = window.ViaData;
        if (!data || !window.ViaTripCalculator) {
            return fail('Не завантажено дані для створення маршруту. Оновіть сторінку.');
        }
        const input = raw && typeof raw === 'object' ? raw : {};

        const country = data.getCountry(String(input.country || ''));
        if (!country) return fail('Оберіть країну зі списку.');

        const city = data.getCity(String(input.city || ''));
        if (!city || city.country !== country.id) return fail('Оберіть місто зі списку.');

        const days = Number(input.days);
        if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
            return fail(`Кількість днів має бути цілим числом від 1 до ${MAX_DAYS}.`);
        }
        const people = Number(input.people);
        if (!Number.isInteger(people) || people < 1 || people > MAX_PEOPLE) {
            return fail(`Кількість мандрівників має бути цілим числом від 1 до ${MAX_PEOPLE}.`);
        }

        const pace = has(PACE, input.pace) ? input.pace : 'balanced';   // невідомий темп: збалансований
        const interests = [...new Set(Array.isArray(input.interests) ? input.interests : [])]
            .filter((key) => has(INTEREST_LABEL, key));                  // невідомі інтереси відкидаємо

        const startParts = input.start ? parseIsoDate(input.start) : null;
        if (input.start && !startParts) return fail('Вкажіть коректну дату початку.');

        const wishes = String(input.wishes || '').trim().slice(0, MAX_WISHES);

        // 'city' (за замовчуванням): вибране місто й околиці; 'country': подорож країною
        const scope = input.scope === 'country' ? 'country' : 'city';

        return {
            ok: true,
            value: {
                country, city, days, people, pace, interests, startParts, scope,
                start: startParts ? String(input.start) : '',
                budget: String(input.budget || ''),
                wishes
            }
        };
    }

    /* =========================================================
       4. Вибір міст і розподіл днів
       ========================================================= */

    /** Оцінка місця: популярність + бонус за кожен збіг з інтересами. */
    function scorePlace(place, interests) {
        const matches = place.tags.filter((tag) => interests.includes(tag)).length;
        return place.rank + matches * 3;
    }

    /**
     * Повертає впорядкований список міст маршруту, починаючи з вибраного.
     * scope === 'city'    : додаткові міста лише в радіусі NEARBY_RADIUS_KM від вибраного
     *                       (Ніцца ніколи не потягне за собою Париж чи Ліон);
     * scope === 'country' : як раніше, найближчі міста всієї країни.
     */
    function pickCities(params) {
        const data = window.ViaData;
        const inCountry = data.citiesOf(params.country.id).filter((city) => city.id !== params.city.id);
        const candidates = params.scope === 'country'
            ? inCountry
            : inCountry.filter((city) => distanceKm(params.city, city) <= NEARBY_RADIUS_KM);

        const wanted = Math.min(candidates.length + 1, Math.max(1, Math.ceil(params.days / DAYS_PER_CITY)));

        // Додаткові міста: найближчі до вибраного (так маршрут логічніший, а поїздки коротші).
        const others = candidates
            .sort((a, b) => distanceKm(params.city, a) - distanceKm(params.city, b)
                || a.id.localeCompare(b.id))
            .slice(0, wanted - 1);

        // Порядок «до найближчого сусіда», починаючи з вибраного міста
        const ordered = [params.city];
        const rest = others.slice();
        while (rest.length) {
            const last = ordered[ordered.length - 1];
            rest.sort((a, b) => distanceKm(last, a) - distanceKm(last, b));
            ordered.push(rest.shift());
        }
        return ordered;
    }

    /** Ділить дні між містами: залишок отримують перші міста (передусім вибране). */
    function splitDays(totalDays, cityCount) {
        const base = Math.floor(totalDays / cityCount);
        const extra = totalDays % cityCount;
        return Array.from({ length: cityCount }, (_, index) => base + (index < extra ? 1 : 0));
    }

    /* =========================================================
       5. Розкладання місць по днях
       ========================================================= */

    /**
     * Обирає зупинки для одного дня: найкраще місце, потім ті, що дають інший час доби
     * (щоб день не складався з трьох ранкових візитів).
     */
    function pickDayStops(pool, count) {
        const chosen = [];
        while (chosen.length < count && pool.length) {
            const usedSlots = chosen.map((place) => place.slot);
            let index = pool.findIndex((place) => !usedSlots.includes(place.slot));
            if (index === -1) index = 0;
            chosen.push(pool.splice(index, 1)[0]);
        }
        return chosen.sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]);
    }

    /** Призначає час початку кожній зупинці без накладок. */
    function scheduleStops(stops, isArrivalDay) {
        let cursor = isArrivalDay ? ARRIVAL_MIN_START : 0;
        return stops.map((place) => {
            const start = Math.min(Math.max(SLOT_START[place.slot], cursor), LATEST_START);
            cursor = start + place.hours + 0.5;   // півгодини на дорогу між місцями
            return {
                placeId: place.id,
                name: place.name,
                time: formatTime(start),
                hours: place.hours,
                tags: place.tags.slice(),
                image: place.image,
                description: place.description
            };
        });
    }

    function describeDay(city, stops, isFirstOfTrip, isArrivalDay) {
        if (!stops.length) {
            return 'Вільний день: відпочинок, кав’ярні й прогулянки за настроєм.';
        }
        // Через кому, бо в назвах місць уже є сполучник «і»
        const list = stops.map((stop) => stop.name).join(', ');
        if (isFirstOfTrip) return `Знайомство з містом: ${list}.`;
        if (isArrivalDay) return `Переїзд до міста й перша прогулянка: ${list}.`;
        return `${list}.`;
    }

    /* =========================================================
       6. Бюджет
       ========================================================= */

    function buildBudget(params, month) {
        const calc = window.ViaTripCalculator.calculate;
        const common = { country: params.country.id, days: params.days, people: params.people, month };
        const full = calc({ ...common, interests: params.interests });
        if (!full) return null;

        // Базова частина (без інтересів) і «враження» (додаток за інтереси)
        const baseOnly = calc({ ...common, interests: [] });
        const perPerson = (value) => Math.round(value / params.people);

        const experiences = Math.max(0, perPerson(full.total - baseOnly.total));
        const baseTotal = Math.max(0, full.perPerson - experiences);
        const lodging = Math.round(baseTotal * BASE_SHARE.lodging);
        const food = Math.round(baseTotal * BASE_SHARE.food);
        const transport = Math.max(0, baseTotal - lodging - food);   // залишок: сума завжди збігається

        const limit = window.ViaTripCalculator.getBudgetLimit(params.budget);
        const limited = Number.isFinite(limit);

        return {
            currency: 'EUR',
            total: full.total,
            perPerson: full.perPerson,
            perDay: full.perDay,
            breakdown: { lodging, food, transport, experiences },
            season: full.season.label,
            limit: limited ? limit : null,
            withinBudget: limited ? full.exactPerPerson <= limit : null
        };
    }

    /* =========================================================
       7. Основна функція
       ========================================================= */

    /**
     * Створює маршрут.
     * @returns {{ ok: true, route: Object } | { ok: false, message: string }}
     */
    function generate(rawParams) {
        const checked = validateParams(rawParams);
        if (!checked.ok) {
            return checked;
        }
        const params = checked.value;
        const data = window.ViaData;
        const pace = PACE[params.pace];

        // Місяць початку для сезонного коефіцієнта
        const month = params.startParts ? params.startParts.month : null;
        const budget = buildBudget(params, month);
        if (!budget) {
            return { ok: false, message: 'Не вдалося розрахувати вартість. Перевірте параметри.' };
        }

        const cities = pickCities(params);
        const dayCounts = splitDays(params.days, cities.length);

        const days = [];
        const cityBlocks = [];
        let dayNumber = 1;

        cities.forEach((city, cityIndex) => {
            const pool = data.placesOf(city.id)
                .slice()
                .sort((a, b) => scorePlace(b, params.interests) - scorePlace(a, params.interests)
                    || b.rank - a.rank || a.id.localeCompare(b.id));

            const fromDay = dayNumber;
            for (let i = 0; i < dayCounts[cityIndex]; i += 1) {
                const isFirstOfTrip = dayNumber === 1;
                const isArrivalDay = i === 0 && cityIndex > 0;
                const stops = scheduleStops(pickDayStops(pool, pace.stops), isArrivalDay);
                days.push({
                    day: dayNumber,
                    date: params.startParts ? addDays(params.startParts, dayNumber - 1) : null,
                    cityId: city.id,
                    cityName: city.name,
                    description: describeDay(city, stops, isFirstOfTrip, isArrivalDay),
                    free: stops.length === 0,
                    stops
                });
                dayNumber += 1;
            }
            cityBlocks.push({
                id: city.id, name: city.name, page: city.page || '',
                lat: city.lat, lon: city.lon, fromDay, toDay: dayNumber - 1
            });
        });

        const freeDays = days.filter((day) => day.free).length;
        const stopsCount = days.reduce((sum, day) => sum + day.stops.length, 0);

        // Межі карти (з невеликим запасом навколо міст)
        const lats = cityBlocks.map((c) => c.lat);
        const lons = cityBlocks.map((c) => c.lon);
        const pad = cityBlocks.length === 1 ? 0.15 : 0.6;
        const bbox = [Math.min(...lons) - pad, Math.min(...lats) - pad, Math.max(...lons) + pad, Math.max(...lats) + pad]
            .map((n) => Math.round(n * 10000) / 10000);

        const interestsText = params.interests.map((key) => INTEREST_LABEL[key]).join(', ');
        const dayWord = pluralDays(params.days);
        const place = cities.length === 1
            ? placePhrase(dayWord, params.city.id, null)
            : placePhrase(dayWord, null, params.country.id);
        const title = `${params.days} ${dayWord} ${place}`;
        const route = cityBlocks.map((c) => c.name).join(' → ');

        // Практичні нотатки: icon це назва іконки Font Awesome для сторінки маршруту
        const notes = [];
        notes.push({
            icon: 'calendar-days',
            text: budget.season
                ? `Сезон початку подорожі: ${budget.season}, це враховано в розрахунку вартості.`
                : 'Дату початку не вказано, тому сезонний коефіцієнт не застосовано.'
        });
        if (cityBlocks.length > 1) {
            notes.push({ icon: 'train', text: 'Квитки на потяги чи автобуси між містами бронюй наперед.' });
        }
        notes.push({ icon: 'ticket', text: 'Музеї й пам’ятки краще бронювати онлайн.' });
        notes.push({ icon: 'passport', text: 'Перед поїздкою перевір актуальні вимоги до в’їзду.' });
        notes.push({ icon: 'plane', text: 'Вартість орієнтовна й не містить квитків до країни.' });
        if (freeDays > 0) {
            notes.push({
                icon: 'circle-info',
                text: `У маршруті ${freeDays} вільних днів: для такого терміну в базі поки замало місць, тому ці дні залишено на ваш розсуд.`
            });
        }

        return {
            ok: true,
            route: {
                sourceId: makeId(),
                createdAt: new Date().toISOString(),
                title,
                summary: `${pace.label} маршрут: ${route}.`
                    + (interestsText ? ` Місця підібрано за вашими інтересами: ${interestsText}.` : ''),
                params: {
                    country: params.country.id,
                    city: params.city.id,
                    days: params.days,
                    people: params.people,
                    interests: params.interests,
                    pace: params.pace,
                    start: params.start,
                    budget: params.budget,
                    wishes: params.wishes,
                    scope: params.scope
                },
                stats: {
                    days: params.days,
                    daysLabel: `${params.days} ${dayWord}`,
                    cities: cityBlocks.length,
                    stops: stopsCount,
                    stopsPerDay: pace.stops,
                    freeDays,
                    paceLabel: pace.label
                },
                cities: cityBlocks,
                map: { bbox },
                days,
                budget,
                notes
            }
        };
    }

    window.ViaRouteGenerator = Object.freeze({ generate, PACE, INTEREST_LABEL, pluralDays });
}());