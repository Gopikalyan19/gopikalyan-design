// Same theme the pages used with the Tailwind CDN. Rebuild CSS after editing classes: npm run build
module.exports = {
  content: ['./*.html', './assets/js/**/*.js'],
  theme: { extend: {
    colors: { paper: '#f4f4f4', ink: '#111111', mute: '#4a4a4a', line: '#d9d9d9', sel: '#2f6bff' },
    fontFamily: {
      sans: ['Satoshi', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      display: ['"Cabinet Grotesk"', 'Satoshi', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
    },
  } },
};
