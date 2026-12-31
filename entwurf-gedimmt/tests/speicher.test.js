'use strict';
/* Speicher und Cloud: dieselben Tests wie für die App (../../tests/speicher.test.js). Nur die Wege sind hier andere, darum laufen sie mit den Hilfen dieses Entwurfs. */
const {Device} = require('./harness');
const text = Device.prototype.text;
/* Die Gewichte aller Übungen stehen in der App auf der Startseite, hier im Plan. */
Device.prototype.text = async function (sel, page = this.page) {
  const name = /^li:has-text\((.+)\)$/.exec(sel);
  if (!name) return text.call(this, sel, page);
  await this.act('tab', 'plan', page);
  const found = await text.call(this, `summary:has-text(${name[1]})`, page);
  await this.act('tab', 'home', page);
  return found;
};
require.cache[require.resolve('../../tests/harness')] = require.cache[require.resolve('./harness')];
require('../../tests/speicher.test.js');
