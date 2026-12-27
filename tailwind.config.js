import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.jsx',
    ],

    theme: {
        extend: {
            colors: {
                ink: 'var(--trac-ink)',
                sub: '#525866',
                mute: '#99A0AE',
                line: '#E1E4EA',
                hair: '#EDF0F4',
                weak: '#F5F7FA',
                late: 'oklch(50% 0.18 27)',
                soon: 'oklch(48% 0.12 55)',
                trac: {
                    DEFAULT: 'var(--trac-primary)',
                    50: 'var(--trac-primary-50)',
                    100: 'var(--trac-primary-100)',
                    200: 'var(--trac-primary-200)',
                    600: 'var(--trac-primary-600)',
                    800: 'var(--trac-primary-800)',
                    950: 'var(--trac-primary-950)',
                    lime: 'var(--trac-accent)',
                    orange: 'var(--trac-orange)',
                    danger: 'var(--trac-danger)',
                    success: 'var(--trac-success)',
                },
            },
            boxShadow: {
                xs: '0 1px 2px 0 rgba(10,13,20,.04)',
                lift: '0 0 0 1px rgba(51,51,51,.04), 0 16px 32px -12px rgba(14,18,27,.18), 0 5px 5px -2.5px rgba(51,51,51,.08)',
            },
            fontFamily: {
                sans: ['Figtree', ...defaultTheme.fontFamily.sans],
            },
        },
    },

    plugins: [forms],
};
