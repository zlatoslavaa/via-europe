/**
 * account.js: сторінка «Мій профіль» (account.html).
 *
 * Що робить:
 *  1. Екран входу: вкладки «Увійти» / «Реєстрація» (за поштою; Google, Apple і телефон поки недоступні),
 *     показ пароля, шкала надійності, екран «Вітаємо» після входу.
 *  2. Показує розділи залежно від того, чи користувач увійшов (атрибут data-auth).
 *  3. «Мої маршрути» та «Улюблене»: картки збережених маршрутів, сердечко, видалення.
 *  4. «Особисті дані»: ім'я та налаштування профілю.
 *  5. Кнопка «Вийти» та повернення на сторінку, з якої користувач прийшов (?next=...).
 *
 * Дані зберігає js/storage.js (демо без сервера: усе лишається в цьому браузері).
 * Увесь текст вставляється через textContent, innerHTML не використовується.
 */
(function () {
    'use strict';

    /* =========================================================
       1. Допоміжні функції
       ========================================================= */

    const byId = (id) => document.getElementById(id);

    const str = (value, max) => (value === null || value === undefined ? '' : String(value)).slice(0, max);

    /** Показує або ховає елемент через клас hidden (атрибут hidden перебивається утилітами display). */
    function setVisible(node, visible) {
        node.classList.toggle('hidden', !visible);
    }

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

    /** Лише шлях до зображення всередині assets/images (без «..» та схем на кшталт javascript:). */
    function safeImage(path) {
        const text = String(path || '');
        return /^[\w\-/]+\.(?:jpe?g|png|webp)$/i.test(text) && !text.includes('..') ? `assets/images/${text}` : '';
    }

    /** Куди повернути користувача після входу: лише проста сторінка сайту (rome.html), без зовнішніх адрес. */
    function safeNext() {
        const next = new URLSearchParams(window.location.search).get('next') || '';
        return /^[a-z0-9_-]+\.html$/i.test(next) ? next : '';
    }

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    /* Tailwind-класи станів поля: ті самі, що в планері (звичайний, помилка, правильне значення) */
    const STATE_CLASSES = {
        normal: ['border-border', 'bg-white', 'focus-visible:outline-primary'],
        error: ['border-red-500', 'bg-white', 'focus-visible:outline-red-500'],
        success: ['border-muted/40', 'bg-secondary', 'focus-visible:outline-primary']
    };

    function setFieldState(input, state) {
        Object.values(STATE_CLASSES).forEach((classes) => input.classList.remove(...classes));
        input.classList.add(...STATE_CLASSES[state]);
    }

    /* =========================================================
       2. Поля форм: перевірка й показ помилок
       ========================================================= */

    /**
     * Описує поле: input, елемент помилки та функцію перевірки (повертає текст помилки або '').
     * Помилка з'являється після виходу з поля або після спроби надіслати форму,
     * далі перевіряється під час введення.
     */
    function createField(input, errorEl, validate) {
        const field = { input, errorEl, validate, active: false };

        field.show = function show() {
            const message = validate(input.value);
            if (message && field.active) {
                setFieldState(input, 'error');
                errorEl.textContent = message;
                setVisible(errorEl, true);
                input.setAttribute('aria-invalid', 'true');
            } else {
                setFieldState(input, !message && input.value ? 'success' : 'normal');
                setVisible(errorEl, false);
                input.setAttribute('aria-invalid', 'false');
            }
            return message;
        };

        input.addEventListener('input', () => field.show());
        input.addEventListener('blur', () => {
            field.active = true;
            field.show();
        });
        return field;
    }

    /** Перевіряє всі поля; повертає false, якщо є помилка (фокус переходить на перше помилкове поле). */
    function validateAll(fields) {
        let firstBad = null;
        fields.forEach((field) => {
            field.active = true;
            if (field.show() && !firstBad) {
                firstBad = field;
            }
        });
        if (firstBad && typeof firstBad.input.focus === 'function') {
            firstBad.input.focus();
        }
        return firstBad === null;
    }

    function resetField(field) {
        field.active = false;
        field.input.value = '';
        field.show();
    }

    const BUSY_CLASSES = ['opacity-60', 'cursor-not-allowed'];

    function setBusy(button, busy, busyText, normalText) {
        button.disabled = busy;
        button.textContent = busy ? busyText : normalText;
        BUSY_CLASSES.forEach((name) => button.classList.toggle(name, busy));
    }

    function showStatus(node, text, isError) {
        node.textContent = text;
        setVisible(node, Boolean(text));
        node.classList.toggle('text-red-600', Boolean(isError));
        node.classList.toggle('text-muted', !isError);
    }

    /* =========================================================
       3. Картки маршрутів
       ========================================================= */

    /** Дані для картки; усе, що прийшло зі сховища, проходить перевірку типів і довжини. */
    function cardInfo(route) {
        const stats = route && route.stats && typeof route.stats === 'object' ? route.stats : {};
        const cities = (Array.isArray(route.cities) ? route.cities : []).slice(0, 12)
            .map((city) => str(city && city.name, 60)).filter(Boolean);
        const firstDay = Array.isArray(route.days) && route.days[0] && typeof route.days[0] === 'object' ? route.days[0] : {};
        const firstStop = Array.isArray(firstDay.stops) && firstDay.stops[0] && typeof firstDay.stops[0] === 'object'
            ? firstDay.stops[0] : {};
        return {
            id: str(route.id, 80),
            title: str(route.title, 120) || 'Мій маршрут',
            badge: (str(stats.daysLabel, 30) || (Number.isInteger(stats.days) ? `${stats.days} дн.` : 'МАРШРУТ')).toUpperCase(),
            subtitle: cities.join(' → '),
            image: safeImage(firstStop.image),
            favorite: route.favorite === true
        };
    }

    function cardImage(info) {
        const sizes = 'h-[160px] w-full sm:h-[250px]';   // як на картках країн
        const placeholder = () => {
            const box = el('div', `flex ${sizes} items-center justify-center bg-secondary text-muted`);
            const icon = el('i', 'fa-regular fa-image text-2xl');
            icon.setAttribute('aria-hidden', 'true');
            box.appendChild(icon);
            return box;
        };
        if (!info.image) {
            return placeholder();
        }
        const img = el('img', `${sizes} bg-secondary object-cover`);
        img.alt = info.title;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => img.replaceWith(placeholder()));
        img.src = info.image;
        return img;
    }

    const ICON_BTN = 'inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

    /** Картка маршруту: посилання на сторінку маршруту, а під ним кнопки «Улюблене» та (за потреби) «Видалити». */
    function routeCard(route, actions) {
        const info = cardInfo(route);
        const card = el('article', 'flex h-full flex-col overflow-hidden rounded-xl border border-border bg-white transition-shadow duration-300 hover:shadow-md');

        const link = el('a', 'block flex-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary');
        link.href = `itinerary.html?id=${encodeURIComponent(info.id)}`;
        link.appendChild(cardImage(info));
        const body = el('div', 'p-3 sm:p-[18px]');
        body.appendChild(el('span', 'mb-2 inline-block rounded bg-secondary px-2 py-1 text-[10px] font-semibold tracking-[1.5px] text-muted', info.badge));
        body.appendChild(el('h3', 'mb-1 mt-0 font-heading text-sm font-bold sm:text-base', info.title));
        body.appendChild(el('p', 'm-0 text-xs leading-snug text-muted sm:text-[13px]', info.subtitle));
        link.appendChild(body);
        card.appendChild(link);

        const bar = el('div', 'flex items-center justify-between gap-2 border-t border-border px-3 py-2 sm:px-[18px]');

        const fav = el('button', `${ICON_BTN} ${info.favorite ? 'text-red-600' : 'text-primary'}`);
        fav.type = 'button';
        fav.setAttribute('aria-pressed', String(info.favorite));
        fav.setAttribute('aria-label', `${info.favorite ? 'Прибрати з улюбленого' : 'Додати в улюблене'}: ${info.title}`);
        const heart = el('i', `${info.favorite ? 'fa-solid' : 'fa-regular'} fa-heart`);
        heart.setAttribute('aria-hidden', 'true');
        fav.appendChild(heart);
        fav.appendChild(el('span', '', info.favorite ? 'В улюбленому' : 'В улюблене'));
        fav.addEventListener('click', () => actions.toggleFavorite(info));
        bar.appendChild(fav);

        if (actions.removeRoute) {
            const del = el('button', `${ICON_BTN} text-muted hover:text-red-600`);
            del.type = 'button';
            del.setAttribute('aria-label', `Видалити маршрут: ${info.title}`);
            const trash = el('i', 'fa-regular fa-trash-can');
            trash.setAttribute('aria-hidden', 'true');
            del.appendChild(trash);
            del.appendChild(el('span', '', 'Видалити'));
            del.addEventListener('click', () => actions.removeRoute(info));
            bar.appendChild(del);
        }
        card.appendChild(bar);
        return card;
    }

    /* =========================================================
       4. Ініціалізація сторінки
       ========================================================= */

    function init() {
        const storage = window.ViaStorage;
        const required = ['login-form', 'register-form', 'logout-btn', 'routes-list', 'saved-list', 'profile-subtitle',
            'auth', 'auth-view-main', 'auth-view-welcome', 'welcome-title', 'welcome-text',
            'auth-tab-login', 'auth-tab-register', 'auth-tab-indicator', 'auth-panel-login', 'auth-panel-register', 'auth-note'];
        if (!storage || required.some((id) => !byId(id))) {
            console.warn('Профіль: не знайдено модуль збереження або частину розмітки.');
            return;
        }

        /* ---------- Показ розділів залежно від входу ---------- */

        let currentUser = null;
        let welcoming = false;   // поки true, екран входу не ховається: користувач бачить «Вітаємо»

        async function render() {
            if (welcoming) {
                return;
            }
            currentUser = await storage.getCurrentUser();
            if (!currentUser) {
                setVisible(byId('auth-view-welcome'), false);
                setVisible(byId('auth-view-main'), true);
            }
            document.querySelectorAll('[data-auth]').forEach((node) => {
                setVisible(node, node.getAttribute('data-auth') === (currentUser ? 'in' : 'out'));
            });
            byId('profile-subtitle').textContent = currentUser
                ? `Ви увійшли як ${currentUser.name} (${currentUser.email}).`
                : 'Увійдіть або зареєструйтеся, щоб керувати особистими даними.';
            if (currentUser) {
                fillSettings(currentUser);
                await renderRoutes();
            }
        }

        /** Після входу або реєстрації: повертаємо користувача на попередню сторінку або показуємо кабінет. */
        async function onSignedIn() {
            const next = safeNext();
            if (next) {
                window.location.href = next;
                return;
            }
            await render();
            window.history.replaceState(null, '', 'account.html#routes');
            const target = byId('routes');
            if (target && typeof target.scrollIntoView === 'function') {
                target.scrollIntoView();
            }
        }

        /* ---------- Екран входу: вкладки «Увійти» / «Реєстрація» ---------- */

        const TABS = ['login', 'register'];
        const tabButtons = { login: byId('auth-tab-login'), register: byId('auth-tab-register') };
        const panels = { login: byId('auth-panel-login'), register: byId('auth-panel-register') };
        const indicator = byId('auth-tab-indicator');

        /** Показує вкладку: рухає «пігулку», перемикає панелі з м'яким появленням, оновлює ARIA. */
        function setTab(name, withFocus) {
            TABS.forEach((key) => {
                const active = key === name;
                const button = tabButtons[key];
                button.setAttribute('aria-selected', String(active));
                button.setAttribute('tabindex', active ? '0' : '-1');
                button.classList.toggle('text-primary', active);
                button.classList.toggle('text-muted', !active);
                const wasHidden = panels[key].classList.contains('hidden');
                setVisible(panels[key], active);
                if (active && wasHidden) {
                    // Перезапускаємо анімацію появи панелі
                    panels[key].classList.remove('auth-fade');
                    void panels[key].offsetWidth;
                    panels[key].classList.add('auth-fade');
                }
            });
            indicator.classList.toggle('translate-x-full', name === 'register');
            if (withFocus && typeof tabButtons[name].focus === 'function') {
                tabButtons[name].focus();
            }
        }

        /** Вкладка за адресою: #register відкриває реєстрацію, усе інше вхід. */
        function viewFromHash() {
            return window.location.hash === '#register' ? 'register' : 'login';
        }

        const hasAuthHash = () => ['#login', '#register'].includes(window.location.hash);

        /** Оновлює адресу, не втрачаючи параметр ?next=... (він потрібен для повернення на маршрут). */
        function setHash(hash) {
            window.history.replaceState(null, '', `account.html${window.location.search}${hash}`);
        }

        function scrollToAuth() {
            const section = byId('auth');
            if (section && typeof section.scrollIntoView === 'function') section.scrollIntoView();
        }

        TABS.forEach((name) => {
            tabButtons[name].addEventListener('click', () => { setTab(name, false); setHash(`#${name}`); });
            // Клавіатура: стрілки, Home і End перемикають вкладки (шаблон ARIA Tabs)
            tabButtons[name].addEventListener('keydown', (event) => {
                const keys = { ArrowLeft: 'login', ArrowRight: 'register', Home: 'login', End: 'register' };
                if (Object.prototype.hasOwnProperty.call(keys, event.key)) {
                    event.preventDefault();
                    setTab(keys[event.key], true);
                    setHash(`#${keys[event.key]}`);
                }
            });
        });
        // Посилання на #login / #register (навігація профілю, сторінка маршруту, зміна адреси вручну)
        window.addEventListener('hashchange', () => {
            setTab(viewFromHash(), false);
            scrollToAuth();
        });

        // Google, Apple і номер телефону показано в дизайні, але вони ще не працюють: чесно про це кажемо
        ['auth-google', 'auth-apple', 'auth-phone'].forEach((id) => {
            const button = byId(id);
            if (!button) return;
            button.addEventListener('click', () => {
                const note = byId('auth-note');
                note.classList.remove('text-muted');
                note.classList.add('font-medium', 'text-primary');
            });
        });

        /* ---------- Зручності в полях: показ пароля, надійність пароля ---------- */

        // Кнопка-«око»: перемикає тип поля між password і text
        document.querySelectorAll('[data-toggle-password]').forEach((button) => {
            const input = byId(button.getAttribute('data-toggle-password'));
            if (!input) return;
            button.addEventListener('click', () => {
                const show = input.type === 'password';
                input.type = show ? 'text' : 'password';
                button.setAttribute('aria-pressed', String(show));
                button.setAttribute('aria-label', show ? 'Сховати пароль' : 'Показати пароль');
                const icon = button.querySelector('i');
                if (icon) icon.className = `fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'} text-sm`;
            });
        });

        const STRENGTH = [
            { label: '', bar: '' },
            { label: 'Слабкий', bar: 'bg-red-500' },
            { label: 'Середній', bar: 'bg-amber-500' },
            { label: 'Добрий', bar: 'bg-primary' },
            { label: 'Надійний', bar: 'bg-primary' }
        ];

        /** Оцінка пароля від 0 до 4 (довжина, регістри, цифри, символи). Лише підказка, не правило. */
        function passwordScore(value) {
            if (!value) return 0;
            let score = 0;
            if (value.length >= 8) score += 1;
            if (value.length >= 12) score += 1;
            if (/[a-zа-яіїєґ]/.test(value) && /[A-ZА-ЯІЇЄҐ]/.test(value)) score += 1;
            if (/\d/.test(value)) score += 1;
            if (/[^\w\sа-яіїєґА-ЯІЇЄҐ]/.test(value)) score += 1;
            return value.length < 8 ? 1 : Math.max(1, Math.min(4, score));
        }

        const strengthBars = [...document.querySelectorAll('[data-strength-bar]')];
        const strengthLabel = byId('password-strength-label');
        byId('register-password').addEventListener('input', () => {
            const level = passwordScore(byId('register-password').value);
            strengthBars.forEach((bar, index) => {
                Object.values(STRENGTH).forEach((item) => item.bar && bar.classList.remove(item.bar));
                bar.classList.toggle('bg-border', index >= level);
                if (index < level) bar.classList.add(STRENGTH[level].bar);
            });
            if (strengthLabel) strengthLabel.textContent = STRENGTH[level].label;
        });

        /* ---------- Екран «Вітаємо» після входу ---------- */

        const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';
        const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
        // Тривалість екрана «Вітаємо», мс (можна змінити з консолі для перевірки: ViaAccountOptions.welcomeMs)
        const welcomeMs = () => (window.ViaAccountOptions && Number.isFinite(window.ViaAccountOptions.welcomeMs)
            ? window.ViaAccountOptions.welcomeMs : 1100);

        /** Короткий екран «Вітаємо, Ім'я!», а потім перехід до кабінету чи на сторінку, звідки прийшли. */
        async function finishSignIn(user) {
            welcoming = true;
            byId('welcome-title').textContent = `Вітаємо, ${firstName(user.name)}!`;
            byId('welcome-text').textContent = safeNext()
                ? 'Повертаємо вас до вашого маршруту…'
                : 'Переходимо до вашого кабінету…';
            setVisible(byId('auth-view-main'), false);
            setVisible(byId('auth-view-welcome'), true);
            await wait(welcomeMs());
            welcoming = false;
            await onSignedIn();
        }

        /* ---------- Вхід ---------- */

        const loginEmail = createField(byId('login-email'), byId('login-email-error'), (value) => {
            if (!value.trim()) return 'Вкажіть електронну пошту.';
            return EMAIL_RE.test(value.trim()) ? '' : 'Вкажіть коректну електронну пошту.';
        });
        const loginPassword = createField(byId('login-password'), byId('login-password-error'),
            (value) => (value ? '' : 'Вкажіть пароль.'));
        const loginFields = [loginEmail, loginPassword];
        const loginButton = byId('login-submit');
        const loginStatus = byId('login-status');

        byId('login-form').addEventListener('submit', async (event) => {
            event.preventDefault();
            if (loginButton.disabled) {
                return;
            }
            showStatus(loginStatus, '', false);
            if (!validateAll(loginFields)) {
                return;
            }
            setBusy(loginButton, true, 'Входимо…', 'Увійти');
            // render() не повинен ховати екран входу, поки триває вхід і показується «Вітаємо»:
            // подія входу від storage спрацьовує раніше, ніж ми покажемо привітання
            let signedIn = false;
            welcoming = true;
            try {
                const user = await storage.login({ email: loginEmail.input.value, password: loginPassword.input.value });
                signedIn = true;
                loginFields.forEach(resetField);
                await finishSignIn(user);
            } catch (error) {
                showStatus(loginStatus, error && error.message ? error.message : 'Не вдалося увійти.', true);
                loginPassword.input.value = '';
                loginPassword.show();
            } finally {
                if (!signedIn) welcoming = false;
                setBusy(loginButton, false, '', 'Увійти');
            }
        });

        /* ---------- Реєстрація ---------- */

        const regName = createField(byId('register-name'), byId('register-name-error'), (value) => {
            const length = value.trim().length;
            return length >= 2 && length <= 50 ? '' : 'Введіть ім’я від 2 до 50 символів.';
        });
        const regEmail = createField(byId('register-email'), byId('register-email-error'), (value) => {
            if (!value.trim()) return 'Вкажіть електронну пошту.';
            return EMAIL_RE.test(value.trim()) ? '' : 'Вкажіть коректну електронну пошту.';
        });
        const regPassword = createField(byId('register-password'), byId('register-password-error'), (value) => {
            if (!value) return 'Вкажіть пароль.';
            return value.length >= 8 && value.length <= 128 ? '' : 'Пароль має містити від 8 до 128 символів.';
        });
        const regConfirm = createField(byId('register-password-confirm'), byId('register-confirm-error'), (value) => {
            if (!value) return 'Підтвердіть пароль.';
            return value === byId('register-password').value ? '' : 'Паролі не збігаються.';
        });
        const regFields = [regName, regEmail, regPassword, regConfirm];
        // Зміна пароля одразу перевіряє підтвердження
        byId('register-password').addEventListener('input', () => {
            if (regConfirm.input.value) regConfirm.show();
        });
        const regButton = byId('register-submit');
        const regStatus = byId('register-status');

        byId('register-form').addEventListener('submit', async (event) => {
            event.preventDefault();
            if (regButton.disabled) {
                return;
            }
            showStatus(regStatus, '', false);
            if (!validateAll(regFields)) {
                return;
            }
            setBusy(regButton, true, 'Створюємо…', 'Створити акаунт');
            let signedIn = false;
            welcoming = true;   // див. коментар у формі входу
            try {
                const user = await storage.register({
                    name: regName.input.value,
                    email: regEmail.input.value,
                    password: regPassword.input.value
                });
                signedIn = true;
                regFields.forEach(resetField);
                await finishSignIn(user);
            } catch (error) {
                const message = error && error.message ? error.message : 'Не вдалося створити обліковий запис.';
                if (error && error.code === 'EMAIL_TAKEN') {
                    // Помилку показуємо біля поля пошти
                    regEmail.active = true;
                    setFieldState(regEmail.input, 'error');
                    regEmail.errorEl.textContent = message;
                    setVisible(regEmail.errorEl, true);
                    regEmail.input.setAttribute('aria-invalid', 'true');
                } else {
                    showStatus(regStatus, message, true);
                }
            } finally {
                if (!signedIn) welcoming = false;
                setBusy(regButton, false, '', 'Створити акаунт');
            }
        });

        // Захищене хешування паролів потребує https або localhost
        if (!storage.isSecureContextOk()) {
            ['login-insecure', 'register-insecure'].forEach((id) => {
                const note = byId(id);
                if (note) setVisible(note, true);
            });
        }

        /* ---------- Вихід ---------- */

        byId('logout-btn').addEventListener('click', async () => {
            await storage.logout();
            await render();
            setTab('login', false);
            window.history.replaceState(null, '', 'account.html');
            window.scrollTo(0, 0);
        });

        /* ---------- Особисті дані ---------- */

        const nameInput = byId('name');
        const settingsName = createField(nameInput, byId('name-error'), (value) => {
            const length = value.trim().length;
            return length >= 2 && length <= 50 ? '' : 'Введіть ім’я від 2 до 50 символів.';
        });
        const settingsStatus = byId('settings-status');
        const saveButton = byId('settings-save');

        /** Вибір у власному списку без переведення фокуса (як робить скрипт списків при кліку). */
        function setDropdown(valueId, value) {
            const hidden = byId(valueId);
            if (!hidden) return;
            const box = hidden.parentElement;
            hidden.value = value;
            box.querySelectorAll('[role="option"]').forEach((option) => {
                const selected = option.getAttribute('data-value') === value;
                option.setAttribute('aria-selected', String(selected));
                if (selected) {
                    box.querySelector('[data-dropdown-value]').textContent = option.textContent;
                }
            });
        }

        function fillSettings(user) {
            nameInput.value = user.name;
            settingsName.active = false;
            settingsName.show();
            byId('email').value = user.email;
            setDropdown('language-value', user.prefs.language);
            setDropdown('currency-value', user.prefs.currency);
            byId('notify-trips').checked = user.prefs.notifyTrips === true;
            byId('notify-news').checked = user.prefs.notifyNews === true;
        }

        saveButton.addEventListener('click', async () => {
            if (saveButton.disabled) {
                return;
            }
            showStatus(settingsStatus, '', false);
            if (!validateAll([settingsName])) {
                return;
            }
            setBusy(saveButton, true, 'Зберігаємо…', 'Зберегти зміни');
            try {
                await storage.updateProfile({
                    name: nameInput.value,
                    prefs: {
                        language: byId('language-value').value,
                        currency: byId('currency-value').value,
                        notifyTrips: byId('notify-trips').checked,
                        notifyNews: byId('notify-news').checked
                    }
                });
                showStatus(settingsStatus, 'Зміни збережено.', false);
            } catch (error) {
                showStatus(settingsStatus, error && error.message ? error.message : 'Не вдалося зберегти зміни.', true);
            } finally {
                setBusy(saveButton, false, '', 'Зберегти зміни');
            }
        });

        /* ---------- Мої маршрути та улюблене ---------- */

        const routesStatus = byId('routes-status');

        async function renderRoutes() {
            let routes = [];
            try {
                routes = await storage.listRoutes();
            } catch (error) {
                showStatus(routesStatus, error && error.message ? error.message : 'Не вдалося завантажити маршрути.', true);
            }
            const favorites = routes.filter((route) => route.favorite === true);

            const actions = {
                toggleFavorite: async (info) => {
                    try {
                        await storage.toggleFavorite(info.id);
                        showStatus(routesStatus, '', false);
                    } catch (error) {
                        showStatus(routesStatus, error && error.message ? error.message : 'Не вдалося змінити улюблене.', true);
                    }
                    await renderRoutes();
                },
                removeRoute: async (info) => {
                    if (!window.confirm(`Видалити маршрут «${info.title}»?`)) {
                        return;
                    }
                    try {
                        await storage.deleteRoute(info.id);
                        showStatus(routesStatus, 'Маршрут видалено.', false);
                    } catch (error) {
                        showStatus(routesStatus, error && error.message ? error.message : 'Не вдалося видалити маршрут.', true);
                    }
                    await renderRoutes();
                }
            };

            const routesList = byId('routes-list');
            routesList.replaceChildren();
            routes.forEach((route) => routesList.appendChild(routeCard(route, actions)));
            setVisible(byId('routes-empty'), routes.length === 0);

            const savedList = byId('saved-list');
            savedList.replaceChildren();
            favorites.forEach((route) => savedList.appendChild(routeCard(route, { toggleFavorite: actions.toggleFavorite })));
            setVisible(byId('saved-empty'), favorites.length === 0);
        }

        // Вхід або вихід в іншій вкладці оновлює сторінку
        storage.onAuthChange(() => { render(); });

        // Початковий вигляд: #register відкриває реєстрацію, інакше вкладка «Увійти»
        setTab(viewFromHash(), false);
        render().then(() => {
            if (hasAuthHash() && !currentUser) scrollToAuth();
        });
    }

    document.addEventListener('DOMContentLoaded', init);
}());