(function () {
    'use strict';

    var storageKey = 'chinghsiang-theme';
    var systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    var savedTheme = null;

    try {
        savedTheme = window.localStorage.getItem(storageKey);
    } catch (error) {
        savedTheme = null;
    }

    function validTheme(theme) {
        return theme === 'dark' || theme === 'light';
    }

    function updateControls(theme) {
        var isDark = theme === 'dark';
        var actionLabel = isDark ? '切換為淺色模式' : '切換為深色模式';

        document.querySelectorAll('.theme-toggle').forEach(function (button) {
            button.setAttribute('aria-pressed', String(isDark));
            button.setAttribute('aria-label', actionLabel);

            var label = button.querySelector('.theme-toggle-label');
            if (label) {
                label.textContent = isDark ? '淺色模式' : '深色模式';
            }
        });

        var themeColor = document.querySelector('meta[name="theme-color"]');
        if (themeColor) {
            themeColor.setAttribute('content', isDark ? '#211f1b' : '#f7f5ef');
        }
    }

    function applyTheme(theme) {
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;

        if (document.readyState !== 'loading') {
            updateControls(theme);
        }
    }

    function saveTheme(theme) {
        savedTheme = theme;
        try {
            window.localStorage.setItem(storageKey, theme);
        } catch (error) {
            // Keep the choice for this page when storage is unavailable.
        }
    }

    function followSystemTheme() {
        if (!validTheme(savedTheme)) {
            applyTheme(systemTheme.matches ? 'dark' : 'light');
        }
    }

    if (validTheme(savedTheme)) {
        applyTheme(savedTheme);
    } else {
        followSystemTheme();
    }
    systemTheme.addEventListener('change', followSystemTheme);

    document.addEventListener('DOMContentLoaded', function () {
        updateControls(document.documentElement.dataset.theme);

        document.querySelectorAll('.theme-toggle').forEach(function (button) {
            button.addEventListener('click', function () {
                var nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
                saveTheme(nextTheme);
                applyTheme(nextTheme);
            });
        });
    });

}());
