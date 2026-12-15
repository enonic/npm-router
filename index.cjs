// Keep require('@enonic/router') callable alongside TypeScript default imports.
module.exports = require('./dist/index.js').default;
module.exports.default = module.exports;
