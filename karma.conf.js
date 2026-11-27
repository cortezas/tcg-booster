// Karma configuration file, see https://karma-runner.github.io/1.0/config/configuration-file.html
// `npm run test:ci` usa ChromeHeadlessCI (sin sandbox) para contenedores/CI.
// Si no tienes Chrome instalado, exporta CHROME_BIN con la ruta a Chromium.
const fs = require('fs');
if (!process.env.CHROME_BIN && fs.existsSync('/opt/pw-browsers/chromium')) {
  process.env.CHROME_BIN = '/opt/pw-browsers/chromium';
}

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
    ],
    client: {
      jasmine: {
        // you can add configuration options for Jasmine here
        // the possible options are listed at https://jasmine.github.io/api/edge/Configuration.html
        // for example, you can disable the random execution with `random: false`
        // or set a specific seed with `seed: 4321`
      },
    },
    jasmineHtmlReporter: {
      suppressAll: true // removes the duplicated traces
    },
    coverageReporter: {
      dir: require('path').join(__dirname, './coverage/tcg-booster'),
      subdir: '.',
      reporters: [
        { type: 'html' },
        { type: 'text-summary' }
      ]
    },
    reporters: ['progress', 'kjhtml'],
    browsers: ['Chrome'],
    customLaunchers: {
      ChromeHeadlessCI: { base: 'ChromeHeadless', flags: ['--no-sandbox', '--disable-gpu'] },
    },
    restartOnFileChange: true
  });
};
