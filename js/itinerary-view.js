/**
 * itinerary-view.js: сторінка маршруту (itinerary.html).
 *
 * Показує маршрут, створений планером (чернетка) або збережений в акаунті (?id=...):
 * заголовок, статистику, карту, план по днях, бюджет, практичні нотатки.
 * Також керує кнопками «Зберегти в кабінеті», «Улюблене» та «Видалити».
 *
 * Безпека: весь текст вставляється через textContent, innerHTML не використовується.
 * Дані з localStorage вважаються «брудними», тому перед показом проходять нормалізацію:
 * перевіряються типи, довжини, шляхи зображень, посилання, дати та числа.
 *
 * Залежності: js/storage.js (window.ViaStorage).
 */
(function () {
    'use strict';

    /* =========================================================
       1. Перевірка й нормалізація даних маршруту
       ========================================================= */

    const ALLOWED_ICONS = ['calendar-days', 'train', 'ticket', 'passport', 'plane', 'circle-info'];

    const str = (value, max) => (value === null || value === undefined ? '' : String(value)).slice(0, max);
    const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
    const int = (value) => (Number.isInteger(value) ? value : null);

    /** Дозволяємо лише шлях до зображення всередині assets/images (без «..» та схем на кшталт javascript:). */
    function safeImage(path) {
        const text = String(path || '');
        return /^[\w\-/]+\.(?:jpe?g|png|webp)$/i.test(text) && !text.includes('..')
            ? `assets/images/${text}`
            : '';
    }

    /** Дозволяємо лише посилання на сторінку сайту виду rome.html. */
    const safePage = (page) => (/^[a-z0-9-]+\.html$/i.test(String(page || '')) ? page : '');

    const safeIso = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? String(value) : '');

    /** Межі карти: чотири скінченні числа в межах можливих координат. */
    function safeBbox(bbox) {
        if (!Array.isArray(bbox) || bbox.length !== 4 || !bbox.every((n) => typeof n === 'number' && Number.isFinite(n))) {
            return null;
        }
        const [minLon, minLat, maxLon, maxLat] = bbox;
        const valid = minLon >= -180 && maxLon <= 180 && minLat >= -90 && maxLat <= 90 && minLon < maxLon && minLat < maxLat;
        return valid ? bbox : null;
    }

    function normalizeBudget(raw) {
        const budget = raw && typeof raw === 'object' ? raw : {};
        const breakdown = budget.breakdown && typeof budget.breakdown === 'object' ? budget.breakdown : {};
        return {
            total: num(budget.total),
            perPerson: num(budget.perPerson),
            perDay: num(budget.perDay),
            breakdown: {
                lodging: num(breakdown.lodging),
                food: num(breakdown.food),
                transport: num(breakdown.transport),
                experiences: num(breakdown.experiences)
            },
            season: budget.season ? str(budget.season, 30) : '',
            limit: num(budget.limit),
            withinBudget: typeof budget.withinBudget === 'boolean' ? budget.withinBudget : null
        };
    }

    /** Повертає безпечну копію маршруту або null, якщо даних замало для показу. */
    function normalizeRoute(raw) {
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.days) || raw.days.length === 0) {
            return null;
        }
        const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
        const params = raw.params && typeof raw.params === 'object' ? raw.params : {};

        return {
            id: str(raw.id, 80),
            title: str(raw.title, 120) || 'Мій маршрут',
            summary: str(raw.summary, 400),
            favorite: raw.favorite === true,
            params: { people: int(params.people) || 1 },
            stats: {
                days: int(stats.days) || raw.days.length,
                daysLabel: str(stats.daysLabel, 30),
                cities: int(stats.cities),
                stopsPerDay: int(stats.stopsPerDay),
                paceLabel: str(stats.paceLabel, 30)
            },
            cities: (Array.isArray(raw.cities) ? raw.cities : []).slice(0, 12).map((city) => ({
                name: str(city && city.name, 60),
                page: safePage(city && city.page),
                fromDay: int(city && city.fromDay),
                toDay: int(city && city.toDay),
                lat: num(city && city.lat),
                lon: num(city && city.lon)
            })),
            bbox: safeBbox(raw.map && raw.map.bbox),
            days: raw.days.slice(0, 365).map((day, index) => {
                const item = day && typeof day === 'object' ? day : {};
                return {
                    day: int(item.day) || index + 1,
                    date: safeIso(item.date),
                    cityName: str(item.cityName, 60),
                    description: str(item.description, 300),
                    free: item.free === true,
                    stops: (Array.isArray(item.stops) ? item.stops : []).slice(0, 6).map((stop) => ({
                        name: str(stop && stop.name, 120),
                        time: /^\d{2}:\d{2}$/.test(String(stop && stop.time)) ? stop.time : '',
                        image: safeImage(stop && stop.image),
                        description: str(stop && stop.description, 200)
                    }))
                };
            }),
            budget: normalizeBudget(raw.budget),
            notes: (Array.isArray(raw.notes) ? raw.notes : []).slice(0, 12).map((note) => ({
                icon: ALLOWED_ICONS.includes(note && note.icon) ? note.icon : 'circle-info',
                text: str(note && note.text, 300)
            })).filter((note) => note.text)
        };
    }

    /* =========================================================
       2. Допоміжні функції відображення
       ========================================================= */

    const byId = (id) => document.getElementById(id);

    /** Показує або ховає елемент. Клас hidden потрібен, бо утиліти на кшталт inline-flex перебивають атрибут hidden. */
    function setVisible(node, visible) {
        node.hidden = !visible;
        node.classList.toggle('hidden', !visible);
    }

    /** Створює елемент із класами та текстом (текст вставляється безпечно). */
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) {
            node.className = className;
        }
        if (text !== undefined) {
            node.textContent = text;
        }
        return node;
    }

    function icon(name, extra) {
        const node = el('i', `fa-solid fa-${name} ${extra || ''}`.trim());
        node.setAttribute('aria-hidden', 'true');
        return node;
    }

    const euro = (value) => (value === null ? '—' : `${new Intl.NumberFormat('uk-UA').format(Math.round(value))}\u00A0€`);

    /** «10 травня» з рядка РРРР-ММ-ДД (UTC, щоб часовий пояс не зсував дату). */
    function formatDate(iso) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
        if (!match) {
            return '';
        }
        const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
        const date = new Date(Date.UTC(year, month - 1, day));
        // Date «виправляє» неіснуючі дати (30 лютого стає 2 березня), тому перевіряємо збіг частин
        const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
        return real
            ? new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date)
            : '';
    }

    /** «1 мандрівника», «2 мандрівників» (родовий відмінок після «для»). */
    function travelersGenitive(n) {
        return n % 10 === 1 && n % 100 !== 11 ? `${n} мандрівника` : `${n} мандрівників`;
    }

    const PLAN_TEXT = {
        1: 'Кожен день — одна головна зупинка й багато часу на каву, прогулянки та несподівані знахідки.',
        2: 'Кожен день — дві головні зупинки й запас часу на каву, прогулянки та несподівані знахідки.',
        3: 'Кожен день — три головні зупинки, а між ними час на каву й невеликі відкриття.'
    };

    /* =========================================================
       3. Побудова частин сторінки
       ========================================================= */

    /** Зображення зупинки; якщо файлу немає, показуємо нейтральну заглушку. */
    function stopImage(stop) {
        const sizes = 'h-[160px] w-full sm:h-[250px]';   // як на картках країн
        const placeholder = () => {
            const box = el('div', `flex ${sizes} items-center justify-center bg-secondary text-muted`);
            box.appendChild(el('i', 'fa-regular fa-image text-xl'));
            box.firstChild.setAttribute('aria-hidden', 'true');
            return box;
        };
        if (!stop.image) {
            return placeholder();
        }
        const img = el('img', `${sizes} bg-secondary object-cover`);
        img.alt = stop.name;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => img.replaceWith(placeholder()));
        img.src = stop.image;
        return img;
    }

    function stopCard(stop) {
        const card = el('div', 'overflow-hidden rounded-xl border border-border bg-white transition-shadow duration-300 hover:shadow-md');
        card.appendChild(stopImage(stop));
        const body = el('div', 'p-3 sm:p-[18px]');
        if (stop.time) {
            body.appendChild(el('span', 'mb-2 inline-block rounded bg-secondary px-2 py-1 text-[10px] font-semibold tracking-[1.5px] text-muted', stop.time));
        }
        body.appendChild(el('h4', 'mb-1 mt-0 font-heading text-sm font-bold sm:text-[17px]', stop.name));
        if (stop.description) {
            body.appendChild(el('p', 'm-0 text-xs leading-snug text-muted sm:text-[13px]', stop.description));
        }
        card.appendChild(body);
        return card;
    }

    function dayCard(day) {
        const article = el('article', 'rounded-xl border border-border bg-white p-4 sm:p-5');
        const grid = el('div', 'grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:items-center');

        const head = el('div');
        const date = formatDate(day.date);
        head.appendChild(el('p', 'mb-1 mt-0 text-[10px] font-semibold uppercase tracking-[1.5px] text-muted',
            date ? `ДЕНЬ ${day.day} · ${date}` : `ДЕНЬ ${day.day}`));
        head.appendChild(el('h3', 'mb-1 mt-0 font-heading text-base font-bold sm:text-[17px]', day.cityName));
        head.appendChild(el('p', 'm-0 text-[13px] leading-snug text-muted', day.description));
        grid.appendChild(head);

        if (day.stops.length === 0) {
            // Вільний день: замість карток зупинок показуємо спокійний блок
            const free = el('div', 'flex items-center gap-3 rounded-lg border border-dashed border-border bg-secondary p-4 text-[13px] text-muted');
            free.appendChild(icon('mug-hot', 'text-primary'));
            free.appendChild(el('span', '', 'Вільний час: відпочинок, прогулянки й каву залишено на ваш розсуд.'));
            grid.appendChild(free);
        } else {
            const columns = day.stops.length >= 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2';
            const stops = el('div', `grid ${columns} gap-3 sm:gap-4`);
            day.stops.forEach((stop) => stops.appendChild(stopCard(stop)));
            grid.appendChild(stops);
        }
        article.appendChild(grid);
        return article;
    }

    function renderIntro(route) {
        byId('trip-title').textContent = route.title;
        byId('trip-summary').textContent = route.summary;
        byId('stat-duration').textContent = route.stats.daysLabel || `${route.stats.days} дн.`;
        byId('stat-cities').textContent = String(route.stats.cities || route.cities.length || 1);
        byId('stat-budget').textContent = route.budget.perPerson === null ? '—' : `≈ ${euro(route.budget.perPerson)}`;
        byId('stat-pace').textContent = route.stats.paceLabel || '—';
    }

    function renderMap(route) {
        const names = route.cities.map((city) => city.name).filter(Boolean);
        byId('route-map-text').textContent = route.cities.length > 1
            ? 'Міста маршруту розташовані поруч, тому переїзди між ними короткі.'
            : 'Усі дні проходять в одному місті.';

        const frame = byId('route-map-frame');
        const wrapper = byId('route-map-wrap');
        if (route.bbox) {
            const bbox = route.bbox.map((n) => n.toFixed(4)).join('%2C');
            const single = route.cities.length === 1 && route.cities[0].lat !== null && route.cities[0].lon !== null
                ? `&marker=${route.cities[0].lat.toFixed(4)}%2C${route.cities[0].lon.toFixed(4)}`
                : '';
            frame.title = `Карта маршруту: ${names.join(', ')}`;
            frame.src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${single}`;
            setVisible(wrapper, true);
        } else {
            setVisible(wrapper, false);   // без коректних координат карту не показуємо
        }

        const list = byId('route-cities');
        list.replaceChildren();
        route.cities.forEach((city, index) => {
            const item = el('li', 'flex items-center gap-3 rounded-xl border border-border bg-white p-3.5');
            item.appendChild(el('span', 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white', String(index + 1)));
            const text = el('span');
            if (city.page) {
                const link = el('a', 'block rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', city.name);
                link.href = city.page;
                text.appendChild(link);
            } else {
                text.appendChild(el('span', 'block text-sm font-semibold', city.name));
            }
            const range = city.fromDay !== null && city.toDay !== null
                ? (city.fromDay === city.toDay ? `День ${city.fromDay}` : `Дні ${city.fromDay}–${city.toDay}`)
                : '';
            text.appendChild(el('span', 'block text-xs text-muted', range));
            item.appendChild(text);
            list.appendChild(item);
        });
    }

    function renderPlan(route) {
        byId('plan-text').textContent = PLAN_TEXT[route.stats.stopsPerDay] || PLAN_TEXT[2];
        const container = byId('plan-days');
        container.replaceChildren();
        route.days.forEach((day) => container.appendChild(dayCard(day)));
    }

    function renderBudget(route) {
        const b = route.budget;
        const rows = [
            ['Житло', b.breakdown.lodging],
            ['Їжа', b.breakdown.food],
            ['Місцевий транспорт', b.breakdown.transport],
            ['Враження', b.breakdown.experiences]
        ];
        const list = byId('budget-rows');
        list.replaceChildren();
        rows.forEach(([label, value]) => {
            const row = el('div', 'flex justify-between gap-4 border-b border-border py-2.5 text-[13px]');
            row.appendChild(el('dt', 'text-muted', label));
            row.appendChild(el('dd', 'm-0 font-semibold', euro(value)));
            list.appendChild(row);
        });
        const total = el('div', 'mt-3 flex justify-between gap-4 rounded-lg bg-primary px-4 py-3 text-[13px] text-white');
        total.appendChild(el('dt', 'font-semibold', 'Разом на людину'));
        total.appendChild(el('dd', 'm-0 font-semibold', b.perPerson === null ? '—' : `≈ ${euro(b.perPerson)}`));
        list.appendChild(total);

        byId('budget-group').textContent = b.total === null
            ? ''
            : `Усього для ${travelersGenitive(route.params.people)}: ≈ ${euro(b.total)}.`;

        const status = byId('budget-status');
        status.classList.remove('bg-green-100', 'text-green-800', 'bg-amber-100', 'text-amber-800');
        if (b.withinBudget === null || b.limit === null) {
            setVisible(status, false);
        } else {
            status.textContent = `${b.withinBudget ? 'У межах бюджету' : 'Перевищує бюджет'} (до ${euro(b.limit)} на людину)`;
            status.classList.add(...(b.withinBudget ? ['bg-green-100', 'text-green-800'] : ['bg-amber-100', 'text-amber-800']));
            setVisible(status, true);
        }
    }

    function renderNotes(route) {
        const list = byId('route-notes');
        list.replaceChildren();
        route.notes.forEach((note) => {
            const item = el('li', 'flex items-start gap-3 text-[13px] leading-snug text-muted');
            item.appendChild(icon(note.icon, 'mt-0.5 w-4 text-[13px] text-primary'));
            item.appendChild(document.createTextNode(note.text));
            list.appendChild(item);
        });
    }

    function renderRoute(route) {
        document.title = `${route.title} — Via Europe`;
        renderIntro(route);
        renderMap(route);
        renderPlan(route);
        renderBudget(route);
        renderNotes(route);
        setVisible(byId('route-state'), false);
        setVisible(byId('route-content'), true);
    }

    /* =========================================================
       4. Стани сторінки: порожньо, помилка, потрібен вхід
       ========================================================= */

    const BTN_PRIMARY = 'inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';
    const BTN_SECONDARY = 'inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-border bg-white px-5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';

    function showState(title, text, links) {
        document.title = `${title} — Via Europe`;
        byId('route-state-title').textContent = title;
        byId('route-state-text').textContent = text;
        const actions = byId('route-state-actions');
        actions.replaceChildren();
        links.forEach(({ label, href, primary }) => {
            const link = el('a', primary ? BTN_PRIMARY : BTN_SECONDARY, label);
            link.href = href;
            actions.appendChild(link);
        });
        setVisible(byId('route-state'), true);
        setVisible(byId('route-content'), false);
    }

    /* =========================================================
       5. Кнопки: зберегти, улюблене, видалити
       ========================================================= */

    function setupActions(storage, initial) {
        const saveBtn = byId('save-route');
        const favBtn = byId('favorite-route');
        const delBtn = byId('delete-route');
        const myLink = byId('my-routes-link');
        const status = byId('save-status');

        let route = initial.route;
        let mode = initial.mode;   // 'draft' або 'saved'
        let busy = false;

        function say(text, isError) {
            status.replaceChildren();
            status.textContent = text;
            status.classList.toggle('text-red-600', Boolean(isError));
            status.classList.toggle('text-muted', !isError);
        }

        /** Повідомлення з посиланнями «Увійти» / «Зареєструватися» для гостя. */
        function askToLogin() {
            status.replaceChildren();
            status.classList.remove('text-red-600');
            status.classList.add('text-muted');
            status.appendChild(document.createTextNode('Щоб зберегти маршрут, увійдіть в обліковий запис або зареєструйтесь: '));
            [['Увійти', 'account.html?next=itinerary.html#login'], ['Зареєструватися', 'account.html?next=itinerary.html#register']]
                .forEach(([label, href], index) => {
                    if (index) {
                        status.appendChild(document.createTextNode(' · '));
                    }
                    const link = el('a', 'font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', label);
                    link.href = href;
                    status.appendChild(link);
                });
        }

        /** Оновлює вигляд кнопок залежно від режиму (чернетка чи збережений маршрут). */
        function refresh() {
            const saved = mode === 'saved';
            saveBtn.textContent = saved ? 'Збережено' : 'Зберегти в кабінеті';
            saveBtn.disabled = saved || busy;
            saveBtn.classList.toggle('opacity-60', saved);
            saveBtn.classList.toggle('cursor-not-allowed', saved);
            setVisible(favBtn, saved);
            setVisible(delBtn, saved);
            setVisible(myLink, saved);
            if (saved) {
                const on = route.favorite === true;
                favBtn.setAttribute('aria-pressed', String(on));
                favBtn.textContent = on ? 'В улюбленому' : 'Додати в улюблене';
            }
        }

        saveBtn.addEventListener('click', async () => {
            if (mode === 'saved' || busy) {
                return;
            }
            busy = true;
            refresh();
            try {
                const user = await storage.getCurrentUser();
                if (!user) {
                    askToLogin();
                    return;
                }
                const source = storage.draft.get();
                if (!source) {
                    say('Чернетку маршруту не знайдено. Створіть маршрут у планері ще раз.', true);
                    return;
                }
                const savedRoute = await storage.saveRoute(source);
                route = normalizeRoute(savedRoute) || route;
                mode = 'saved';
                storage.draft.clear();
                // Після оновлення сторінки показується вже збережений маршрут
                window.history.replaceState(null, '', `itinerary.html?id=${encodeURIComponent(savedRoute.id)}`);
                say('Маршрут збережено в кабінеті.', false);
            } catch (error) {
                say(error && error.message ? error.message : 'Не вдалося зберегти маршрут.', true);
            } finally {
                busy = false;
                refresh();
            }
        });

        favBtn.addEventListener('click', async () => {
            if (mode !== 'saved' || busy || !route.id) {
                return;
            }
            busy = true;
            try {
                const updated = await storage.toggleFavorite(route.id);
                route.favorite = updated.favorite === true;
                say(route.favorite ? 'Додано в улюблене.' : 'Прибрано з улюбленого.', false);
            } catch (error) {
                say(error && error.message ? error.message : 'Не вдалося змінити улюблене.', true);
            } finally {
                busy = false;
                refresh();
            }
        });

        delBtn.addEventListener('click', async () => {
            if (mode !== 'saved' || busy || !route.id) {
                return;
            }
            if (!window.confirm('Видалити цей маршрут із кабінету?')) {
                return;
            }
            busy = true;
            try {
                await storage.deleteRoute(route.id);
                window.location.href = 'account.html#routes';
            } catch (error) {
                busy = false;
                say(error && error.message ? error.message : 'Не вдалося видалити маршрут.', true);
            }
        });

        refresh();
    }

    /* =========================================================
       6. Завантаження маршруту
       ========================================================= */

    async function init() {
        const storage = window.ViaStorage;
        const required = ['route-state', 'route-content', 'trip-title', 'plan-days', 'save-route', 'save-status'];
        if (required.some((id) => !byId(id))) {
            console.warn('Сторінка маршруту: не знайдено частину елементів розмітки.');
            return;
        }
        if (!storage) {
            showState('Маршрут недоступний', 'Не вдалося завантажити модуль збереження. Оновіть сторінку.',
                [{ label: 'До планера', href: 'planner.html', primary: true }]);
            return;
        }

        const id = new URLSearchParams(window.location.search).get('id');
        let raw = null;
        let mode = 'draft';

        if (id) {
            // Збережений маршрут із кабінету
            const user = await storage.getCurrentUser();
            if (!user) {
                showState('Увійдіть, щоб переглянути маршрут', 'Збережені маршрути доступні лише після входу в обліковий запис.',
                    [{ label: 'Увійти', href: 'account.html?next=itinerary.html#login', primary: true },
                        { label: 'До планера', href: 'planner.html' }]);
                return;
            }
            try {
                raw = await storage.getRoute(id);
                mode = 'saved';
            } catch (error) {
                showState('Маршрут не знайдено', 'Можливо, його було видалено або він збережений в іншому обліковому записі.',
                    [{ label: 'Мої маршрути', href: 'account.html#routes', primary: true },
                        { label: 'Створити новий', href: 'planner.html' }]);
                return;
            }
        } else {
            // Чернетка, створена планером
            raw = storage.draft.get();
        }

        const route = normalizeRoute(raw);
        if (!route) {
            showState('Маршрут ще не створено', 'Оберіть країну, місто й параметри подорожі в планері, і ми підберемо маршрут.',
                [{ label: 'До планера', href: 'planner.html', primary: true }]);
            return;
        }

        renderRoute(route);
        setupActions(storage, { route, mode });
    }

    document.addEventListener('DOMContentLoaded', init);

    // Для перевірки у Node.js (у браузері не використовується)
    window.ViaItineraryView = { normalizeRoute, safeImage, safePage, safeBbox, formatDate, travelersGenitive };
}());