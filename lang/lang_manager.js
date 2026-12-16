const en = require("./en");
const id = require("./id");
const dictionaries = { en, id };
function getLanguage(code) { return dictionaries[code] ? code : "en"; }
function t(code, key) {
  const lang = dictionaries[getLanguage(code)];
  return lang[key] || en[key] || key;
}
module.exports = { getLanguage, t, dictionaries };
