/**
 * planner-route.js: кнопка «Створити маршрут» на сторінці планера.
 *
 * Що робить:
 *  1. Вмикає кнопку лише тоді, коли обрано країну та місто, а в полях немає помилок.
 *  2. Після натискання збирає параметри форми, створює маршрут (js/route-generator.js),
 *     кладе його в чернетку (js/storage.js) і відкриває itinerary.html.
 *  3. Показує зрозумілі повідомлення замість технічних помилок.
 *
 * Створити маршрут можна без акаунта; зберегти його можна лише після входу
 * (це робить сторінка маршруту).
 */
(function () {
    'use strict';

    function init() {
        const button = document.getElementById('create-route');
        const status = document.getElementById('create-route-status');
        const daysInput = document.getElementById('days');
        const form = daysInput ? daysInput.closest('form') : null;

        // Захист: якщо розмітки немає, тихо виходимо, щоб не ламати сторінку
        if (!button || !status || !form) {
            return;
        }

        const generator = window.ViaRouteGenerator;
        const storage = window.ViaStorage;
        if (!generator || !storage || !window.ViaData) {
            status.textContent = 'Створення маршруту тимчасово недоступне. Оновіть сторінку.';
            return;
        }

        const field = (selector) => form.querySelector(selector);

        /** Збирає параметри маршруту зі значень форми. */
        function collectParams() {
            const pace = field('input[name="pace"]:checked');
            return {
                country: field('input[name="destination"]').value,
                city: field('input[name="city"]').value,
                days: field('#days').value.trim(),
                people: field('#people').value.trim(),
                start: field('#start').value,
                interests: [...form.querySelectorAll('input[name="interests"]:checked')].map((box) => box.value),
                pace: pace ? pace.value : 'balanced',
                budget: field('input[name="budget"]').value,
                wishes: field('#wishes').value
            };
        }

        const ENABLED = ['hover:bg-secondary'];
        const DISABLED = ['cursor-not-allowed', 'opacity-60'];

        function setStatus(text, isError) {
            status.textContent = text;
            status.classList.toggle('text-red-300', isError);
            status.classList.toggle('text-text-light', !isError);
        }

        let busy = false;

        /** Вмикає кнопку, коли форма готова до створення маршруту. */
        function refresh() {
            if (busy) {
                return;
            }
            const hasPlace = field('input[name="destination"]').value !== '' && field('input[name="city"]').value !== '';
            const hasErrors = form.querySelector('[aria-invalid="true"]') !== null;
            const ready = hasPlace && !hasErrors;

            button.disabled = !ready;
            button.classList.toggle(DISABLED[0], !ready);
            button.classList.toggle(DISABLED[1], !ready);
            button.classList.toggle(ENABLED[0], ready);

            if (ready) {
                setStatus('Маршрут створюється за вашими параметрами. Зберегти його можна після входу в кабінет.', false);
            } else if (!hasPlace) {
                setStatus('Оберіть країну й місто, щоб створити маршрут.', false);
            } else {
                setStatus('Виправте виділені поля, щоб створити маршрут.', false);
            }
        }

        button.addEventListener('click', () => {
            if (button.disabled || busy) {
                return;
            }
            const result = generator.generate(collectParams());
            if (!result.ok) {
                setStatus(result.message, true);
                return;
            }
            try {
                storage.draft.set(result.route);
            } catch (error) {
                setStatus(error.message || 'Не вдалося підготувати маршрут.', true);
                return;
            }
            // Блокуємо повторні натискання, поки відкривається сторінка маршруту
            busy = true;
            button.disabled = true;
            button.classList.add(...DISABLED);
            setStatus('Створюємо маршрут…', false);
            window.location.href = 'itinerary.html';
        });

        // Оновлюємо стан кнопки під час будь-яких змін у формі
        ['input', 'change', 'focusout'].forEach((type) => form.addEventListener(type, refresh));

        // Сторінка може відновитися з кешу браузера (кнопка «Назад»): знімаємо блокування
        window.addEventListener('pageshow', () => {
            busy = false;
            refresh();
        });

        refresh();
    }

    document.addEventListener('DOMContentLoaded', init);
}());