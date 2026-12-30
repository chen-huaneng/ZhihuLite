'use strict';
const fs = require('node:fs');
const browsers = process.argv.slice(2);
if (!browsers.length) browsers.push('edge', 'chrome');
if (browsers.some(b => !['edge', 'chrome'].includes(b))) {
  throw new Error('Use npm test -- edge or npm test -- chrome');
}
fs.mkdirSync('test-results', {recursive:true});
(async () => {
  for (const browser of browsers) {
    for (const suite of ['question', 'feed', 'export', 'audit', 'width', 'regression']) {
      console.log(browser, suite);
      await require('./' + suite + '.cjs')(browser);
    }
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
