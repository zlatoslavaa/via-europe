/**
 * storage.js: шар збереження даних Via Europe (облікові записи, сесія, маршрути, улюблене).
 *
 * ВАЖЛИВО: це навчальна демо-версія без сервера. Усе зберігається в браузері користувача
 * (localStorage), тому дані не синхронізуються між пристроями, а безпека не є справжньою.
 * Паролі ніколи не зберігаються відкритим текстом: використовується PBKDF2-SHA256 із
 * випадковою сіллю (вбудований crypto.subtle; працює лише на https або localhost).
 *
 * Усі публічні функції асинхронні та повертають Promise. Це зроблено навмисно: якщо пізніше
 * сайт перейде на справжній бекенд (наприклад, Supabase), потрібно буде замінити лише цей файл,
 * а решта сторінок користуватиметься тими самими викликами.
 *
 * Помилки: кожна має поле code та зрозуміле українське повідомлення message,
 * яке можна одразу показати користувачу.
 */
(function () {
    'use strict';

    // Захист: якщо файл підключено двічі (наприклад, у шапці й на сторінці), другий запуск нічого не робить
    if (window.ViaStorage) {
        return;
    }

    /* =========================================================
       1. Константи
       ========================================================= */

    const PREFIX = 'via.v1.';           // версія формату: за потреби можна мігрувати
    const MAX_ROUTES = 50;              // ліміт збережених маршрутів на користувача
    const MAX_ROUTE_BYTES = 200 * 1024; // максимальний розмір одного маршруту
    const PBKDF2_ITERATIONS = 100000;   // складність хешування пароля
    const MAX_FAILED_LOGINS = 5;        // після цього вхід блокується тимчасово
    const LOCK_SECONDS = 30;

    const DEFAULT_PREFS = { language: 'uk', currency: 'eur', notifyTrips: false, notifyNews: false };
    const LANGUAGES = ['uk', 'en'];
    const CURRENCIES = ['eur', 'uah', 'usd'];

    const MESSAGES = {
        INVALID_NAME: 'Введіть ім’я від 2 до 50 символів.',
        INVALID_EMAIL: 'Вкажіть коректну електронну пошту.',
        WEAK_PASSWORD: 'Пароль має містити від 8 до 128 символів.',
        EMAIL_TAKEN: 'Обліковий запис із такою поштою вже існує.',
        INVALID_CREDENTIALS: 'Невірна пошта або пароль.',
        NOT_AUTHENTICATED: 'Увійдіть в обліковий запис, щоб виконати цю дію.',
        INVALID_ROUTE: 'Маршрут містить некоректні дані.',
        ROUTE_NOT_FOUND: 'Маршрут не знайдено.',
        LIMIT_REACHED: `Можна зберегти не більше ${MAX_ROUTES} маршрутів. Видаліть зайві.`,
        INVALID_PROFILE: 'Дані профілю некоректні.',
        STORAGE_UNAVAILABLE: 'Браузер не дозволяє зберігати дані на цьому сайті.',
        INSECURE_CONTEXT: 'Захищене збереження пароля працює лише на https або localhost.'
    };

    /** Помилка з кодом і готовим до показу повідомленням. */
    class StorageError extends Error {
        constructor(code, message) {
            super(message || MESSAGES[code] || 'Сталася помилка.');
            this.name = 'StorageError';
            this.code = code;
        }
    }

    /* =========================================================
       2. Безпечний доступ до сховищ браузера
       ========================================================= */

    /** localStorage / sessionStorage можуть бути заблоковані (приватний режим, налаштування). */
    function getStore(kind) {
        try {
            return window[kind] || null;
        } catch (error) {
            return null;
        }
    }

    /** Читає й розбирає JSON; пошкоджені дані не ламають сайт, а замінюються значенням за замовчуванням. */
    function read(kind, key, fallback) {
        const store = getStore(kind);
        if (!store) {
            return fallback;
        }
        try {
            const raw = store.getItem(PREFIX + key);
            return raw === null ? fallback : JSON.parse(raw);
        } catch (error) {
            return fallback;
        }
    }

    function write(kind, key, value) {
        const store = getStore(kind);
        if (!store) {
            throw new StorageError('STORAGE_UNAVAILABLE');
        }
        try {
            store.setItem(PREFIX + key, JSON.stringify(value));
        } catch (error) {
            // Найчастіше: переповнене сховище або заборона запису
            throw new StorageError('STORAGE_UNAVAILABLE');
        }
    }

    function remove(kind, key) {
        const store = getStore(kind);
        if (store) {
            try {
                store.removeItem(PREFIX + key);
            } catch (error) {
                /* нічого не робимо: видалення не критичне */
            }
        }
    }

    /* =========================================================
       3. Допоміжні функції
       ========================================================= */

    function makeId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
        }
        return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
    const isValidEmail = (email) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

    function toBase64(bytes) {
        let binary = '';
        new Uint8Array(bytes).forEach((byte) => { binary += String.fromCharCode(byte); });
        return window.btoa(binary);
    }

    function fromBase64(text) {
        const binary = window.atob(text);
        return Uint8Array.from(binary, (char) => char.charCodeAt(0));
    }

    /** Порівнює рядки без раннього виходу (щоб час перевірки не залежав від збігу). */
    function safeEqual(a, b) {
        if (a.length !== b.length) {
            return false;
        }
        let diff = 0;
        for (let i = 0; i < a.length; i += 1) {
            diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
        }
        return diff === 0;
    }

    /** Хеш пароля: PBKDF2-SHA256. Потрібен crypto.subtle (https або localhost). */
    async function hashPassword(password, saltBase64) {
        const subtle = window.crypto && window.crypto.subtle;
        if (!subtle) {
            throw new StorageError('INSECURE_CONTEXT');
        }
        const keyMaterial = await subtle.importKey(
            'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']
        );
        const bits = await subtle.deriveBits(
            { name: 'PBKDF2', salt: fromBase64(saltBase64), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
            keyMaterial,
            256
        );
        return toBase64(bits);
    }

    function newSalt() {
        if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') {
            throw new StorageError('INSECURE_CONTEXT');
        }
        return toBase64(window.crypto.getRandomValues(new Uint8Array(16)));
    }

    /* =========================================================
       4. Користувачі та сесія
       ========================================================= */

    /** Список користувачів. Записи без потрібних полів відкидаються (захист від пошкоджених даних). */
    function readUsers() {
        const users = read('localStorage', 'users', []);
        return Array.isArray(users)
            ? users.filter((u) => u && typeof u.id === 'string' && typeof u.email === 'string'
                && typeof u.hash === 'string' && typeof u.salt === 'string')
            : [];
    }

    /** Користувач без секретних полів (хеша й солі): саме це віддається на сторінки. */
    function publicUser(user) {
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            createdAt: user.createdAt,
            prefs: { ...DEFAULT_PREFS, ...(user.prefs || {}) }
        };
    }

    const listeners = new Set();
    function emitAuthChange() {
        listeners.forEach((callback) => {
            try {
                callback();
            } catch (error) {
                console.error('Помилка в обробнику onAuthChange:', error);
            }
        });
    }

    // Зміна сесії в іншій вкладці теж оновлює інтерфейс
    if (window.addEventListener) {
        window.addEventListener('storage', (event) => {
            if (event.key === PREFIX + 'session') {
                emitAuthChange();
            }
        });
    }

    function validateCredentials({ name, email, password }, needName) {
        const cleanName = String(name || '').trim();
        const cleanEmail = normalizeEmail(email);
        const pass = typeof password === 'string' ? password : '';
        if (needName && (cleanName.length < 2 || cleanName.length > 50)) {
            throw new StorageError('INVALID_NAME');
        }
        if (!isValidEmail(cleanEmail)) {
            throw new StorageError('INVALID_EMAIL');
        }
        if (needName && (pass.length < 8 || pass.length > 128)) {
            throw new StorageError('WEAK_PASSWORD');
        }
        return { name: cleanName, email: cleanEmail, password: pass };
    }

    async function register(input) {
        const { name, email, password } = validateCredentials(input, true);
        const users = readUsers();
        if (users.some((u) => u.email === email)) {
            throw new StorageError('EMAIL_TAKEN');
        }
        const salt = newSalt();
        const user = {
            id: makeId(),
            name,
            email,
            salt,
            hash: await hashPassword(password, salt),
            createdAt: new Date().toISOString(),
            prefs: { ...DEFAULT_PREFS }
        };
        write('localStorage', 'users', users.concat(user));
        write('localStorage', 'session', { userId: user.id });
        emitAuthChange();
        return publicUser(user);
    }

    /** Тимчасове блокування після кількох невдалих спроб входу (діє в межах вкладки). */
    function checkLock() {
        const lock = read('sessionStorage', 'lock', { count: 0, until: 0 });
        const left = Math.ceil((lock.until - Date.now()) / 1000);
        if (left > 0) {
            throw new StorageError('LOCKED', `Забагато невдалих спроб. Спробуйте через ${left} с.`);
        }
    }

    function registerFailedLogin() {
        const lock = read('sessionStorage', 'lock', { count: 0, until: 0 });
        const count = (lock.until && lock.until < Date.now() ? 0 : lock.count) + 1;
        write('sessionStorage', 'lock', {
            count: count >= MAX_FAILED_LOGINS ? 0 : count,
            until: count >= MAX_FAILED_LOGINS ? Date.now() + LOCK_SECONDS * 1000 : 0
        });
    }

    async function login(input) {
        checkLock();
        const { email, password } = validateCredentials(input, false);
        const user = readUsers().find((u) => u.email === email);

        // Однакова помилка для «немає такої пошти» і «невірний пароль»: так не видно, хто зареєстрований
        const hash = user ? await hashPassword(password, user.salt) : null;
        if (!user || !safeEqual(hash, user.hash)) {
            registerFailedLogin();
            throw new StorageError('INVALID_CREDENTIALS');
        }
        remove('sessionStorage', 'lock');
        write('localStorage', 'session', { userId: user.id });
        emitAuthChange();
        return publicUser(user);
    }

    async function logout() {
        remove('localStorage', 'session');
        emitAuthChange();
    }

    async function getCurrentUser() {
        const session = read('localStorage', 'session', null);
        if (!session || typeof session.userId !== 'string') {
            return null;
        }
        const user = readUsers().find((u) => u.id === session.userId);
        return user ? publicUser(user) : null;
    }

    /** Повертає id поточного користувача або кидає помилку, якщо вхід не виконано. */
    async function requireUserId() {
        const user = await getCurrentUser();
        if (!user) {
            throw new StorageError('NOT_AUTHENTICATED');
        }
        return user.id;
    }

    /** Оновлює ім'я та налаштування профілю. */
    async function updateProfile({ name, prefs } = {}) {
        const userId = await requireUserId();
        const users = readUsers();
        const index = users.findIndex((u) => u.id === userId);
        if (index === -1) {
            throw new StorageError('NOT_AUTHENTICATED');
        }
        const next = { ...users[index] };

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (cleanName.length < 2 || cleanName.length > 50) {
                throw new StorageError('INVALID_NAME');
            }
            next.name = cleanName;
        }
        if (prefs !== undefined) {
            if (!prefs || typeof prefs !== 'object') {
                throw new StorageError('INVALID_PROFILE');
            }
            const merged = { ...DEFAULT_PREFS, ...(next.prefs || {}), ...prefs };
            if (!LANGUAGES.includes(merged.language) || !CURRENCIES.includes(merged.currency)
                || typeof merged.notifyTrips !== 'boolean' || typeof merged.notifyNews !== 'boolean') {
                throw new StorageError('INVALID_PROFILE');
            }
            next.prefs = {
                language: merged.language,
                currency: merged.currency,
                notifyTrips: merged.notifyTrips,
                notifyNews: merged.notifyNews
            };
        }
        users[index] = next;
        write('localStorage', 'users', users);
        emitAuthChange();
        return publicUser(next);
    }

    /* =========================================================
       5. Маршрути та улюблене
       ========================================================= */

    const routesKey = (userId) => `routes.${userId}`;

    function readRoutes(userId) {
        const routes = read('localStorage', routesKey(userId), []);
        return Array.isArray(routes) ? routes.filter((r) => r && typeof r.id === 'string') : [];
    }

    /** Мінімальна перевірка структури маршруту перед збереженням. */
    function validateRoute(route) {
        const ok = route && typeof route === 'object'
            && typeof route.title === 'string' && route.title.trim().length > 0 && route.title.length <= 120
            && route.params && typeof route.params === 'object'
            && Array.isArray(route.days) && route.days.length >= 1 && route.days.length <= 365
            && route.days.every((day) => day && typeof day === 'object' && Array.isArray(day.stops));
        if (!ok) {
            throw new StorageError('INVALID_ROUTE');
        }
        let copy;
        try {
            copy = JSON.parse(JSON.stringify(route)); // відкидає функції та цикли, робить чисту копію
        } catch (error) {
            throw new StorageError('INVALID_ROUTE');
        }
        if (JSON.stringify(copy).length > MAX_ROUTE_BYTES) {
            throw new StorageError('INVALID_ROUTE');
        }
        return copy;
    }

    /**
     * Зберігає маршрут у «Мої маршрути». Повторне збереження того самого маршруту
     * (однаковий sourceId) не створює дубліката, а повертає вже збережений.
     */
    async function saveRoute(route) {
        const userId = await requireUserId();
        const copy = validateRoute(route);
        const routes = readRoutes(userId);

        if (copy.sourceId) {
            const existing = routes.find((r) => r.sourceId === copy.sourceId);
            if (existing) {
                return existing;
            }
        }
        if (routes.length >= MAX_ROUTES) {
            throw new StorageError('LIMIT_REACHED');
        }
        const saved = { ...copy, id: makeId(), savedAt: new Date().toISOString(), favorite: false };
        write('localStorage', routesKey(userId), [saved].concat(routes));
        return saved;
    }

    async function listRoutes() {
        const userId = await requireUserId();
        return readRoutes(userId);
    }

    async function getRoute(id) {
        const userId = await requireUserId();
        const route = readRoutes(userId).find((r) => r.id === id);
        if (!route) {
            throw new StorageError('ROUTE_NOT_FOUND');
        }
        return route;
    }

    async function deleteRoute(id) {
        const userId = await requireUserId();
        const routes = readRoutes(userId);
        if (!routes.some((r) => r.id === id)) {
            throw new StorageError('ROUTE_NOT_FOUND');
        }
        write('localStorage', routesKey(userId), routes.filter((r) => r.id !== id));
    }

    /** Додає маршрут в «Улюблене» або прибирає з нього. */
    async function toggleFavorite(id) {
        const userId = await requireUserId();
        const routes = readRoutes(userId);
        const index = routes.findIndex((r) => r.id === id);
        if (index === -1) {
            throw new StorageError('ROUTE_NOT_FOUND');
        }
        routes[index] = { ...routes[index], favorite: !routes[index].favorite };
        write('localStorage', routesKey(userId), routes);
        return routes[index];
    }

    /* =========================================================
       6. Чернетка маршруту (між планером і сторінкою маршруту, без акаунта)
       ========================================================= */

    const draft = {
        set(route) {
            write('sessionStorage', 'draft', validateRoute(route));
        },
        get() {
            const route = read('sessionStorage', 'draft', null);
            return route && typeof route === 'object' ? route : null;
        },
        clear() {
            remove('sessionStorage', 'draft');
        }
    };

    /* =========================================================
       7. Публічний інтерфейс
       ========================================================= */

    window.ViaStorage = Object.freeze({
        StorageError,
        register,
        login,
        logout,
        getCurrentUser,
        updateProfile,
        saveRoute,
        listRoutes,
        getRoute,
        deleteRoute,
        toggleFavorite,
        draft,
        // Підписка на вхід/вихід (у цій і в інших вкладках). Повертає функцію для відписки.
        onAuthChange(callback) {
            listeners.add(callback);
            return () => listeners.delete(callback);
        },
        // Чи доступне безпечне хешування паролів (https або localhost)
        isSecureContextOk: () => Boolean(window.crypto && window.crypto.subtle)
    });
}());
