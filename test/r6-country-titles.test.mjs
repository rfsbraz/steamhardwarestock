import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as seo from '../lib/seo.mjs';
import { renderProductPage, renderRegionPage } from '../lib/landing.mjs';
import { renderStatusPage, STATUS_PAGE_PRODUCTS } from '../lib/status-page.mjs';
import { PRODUCTS, REGIONS, productById, regionByCode } from '../lib/products.mjs';

// R6 country page title test. Group A country pages get
// "<Short> Stock in <Country>: Live Tracker", falling back to ": Tracker",
// then to no suffix. Every other page keeps its title.
const GROUP_A = ['us', 'gb', 'mt', 'ie', 'it', 'nl', 'ro', 'bg', 'dk', 'at', 'ee', 'lu', 'si', 'ae', 'be', 'pl', 'fr', 'jp', 'ph'];
const IN_SCOPE = ['steam-frame', 'steam-deck', 'steam-deck-refurbished', 'steam-machine', 'steam-controller', 'steam-dock', 'valve-index', 'steam-frame-replacement-kit', 'steam-hardware-power-supply'];
const KIT = 'steam-frame-ergonomic-kit';

// Trimmed from the live status.json, history and prices of 27 Oct 2026.
const fx = JSON.parse(readFileSync(new URL('./fixtures/live-2026-10-27.json', import.meta.url)));
// Country page titles from main at 0f14061 with that fixture, for every page
// outside Group A and every ergo kit page.
const CONTROL = JSON.parse(readFileSync(new URL('./fixtures/r6-control-titles.json', import.meta.url)));

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const meta = (html) => {
  const pick = (re) => decode((html.match(re) || [])[1] || '');
  return { title: pick(/<title>([^<]*)<\/title>/), description: pick(/<meta name="description" content="([^"]*)"/), h1: pick(/<h1[^>]*>([\s\S]*?)<\/h1>/) };
};
const live = (id, cc) => renderRegionPage(productById(id), regionByCode(cc.toUpperCase()), fx.history, fx.status, { prices: fx.prices });
const empty = (id, cc) => renderRegionPage(productById(id), regionByCode(cc.toUpperCase()), {}, null, {});
const inA = (r) => GROUP_A.includes(r.code.toLowerCase());

test('Group A is one list of 19 lowercase codes, matched without case', () => {
  assert.deepEqual(seo.R6_TITLE_COUNTRIES, GROUP_A);
  for (const cc of GROUP_A) assert.ok(REGIONS.some((r) => r.code.toLowerCase() === cc), `${cc} has country pages`);
  assert.equal(seo.inR6TitleTest('GB'), true);
  assert.equal(seo.inR6TitleTest('gb'), true);
  assert.equal(seo.inR6TitleTest('DE'), false);
});

test('the test covers the nine products without their own country titles', () => {
  const covered = PRODUCTS.filter((p) => !seo.seoFor(p).countryTitles).map((p) => p.id);
  assert.deepEqual([...covered].sort(), [...IN_SCOPE].sort());
});

test('the title takes the first of the three forms that fits 60 characters, without slicing', () => {
  // Form 1 at exactly 60 characters.
  assert.equal(seo.r6CountryTitle('Refurbished Steam Deck', 'United Kingdom'), 'Refurbished Steam Deck Stock in United Kingdom: Live Tracker');
  // Form 1 is 70 characters, form 2 fits at exactly 60.
  assert.equal(seo.r6CountryTitle('Frame Replacement Kit', 'United Arab Emirates'), 'Frame Replacement Kit Stock in United Arab Emirates: Tracker');
  // Both suffixes go over 60 (66 and 61), so the bare form is used.
  assert.equal(seo.r6CountryTitle('Refurbished Steam Deck', 'United Arab Emirates'), 'Refurbished Steam Deck Stock in United Arab Emirates');
  // The bare form is not cut even when it is itself over 60.
  const long = 'A Very Long Product Name For Testing';
  assert.equal(seo.r6CountryTitle(long, 'United Arab Emirates'), `${long} Stock in United Arab Emirates`);
  assert.ok(seo.r6CountryTitle(long, 'United Arab Emirates').length > 60);
});

test('Group A country pages get the R6 title, whatever the stock, Komodo or Valve note', () => {
  const examples = {
    '/steam-deck/gb': 'Steam Deck Stock in United Kingdom: Live Tracker',
    '/steam-deck/jp': 'Steam Deck Stock in Japan: Live Tracker',
    '/steam-controller/jp': 'Steam Controller Stock in Japan: Live Tracker',
    '/steam-frame/ae': 'Steam Frame Stock in United Arab Emirates: Live Tracker',
    '/steam-deck-refurbished/gb': 'Refurbished Steam Deck Stock in United Kingdom: Live Tracker',
    '/steam-frame-replacement-kit/ae': 'Frame Replacement Kit Stock in United Arab Emirates: Tracker',
    '/steam-hardware-power-supply/ae': 'Steam Power Supply Stock in United Arab Emirates: Tracker',
    '/steam-deck-refurbished/ae': 'Refurbished Steam Deck Stock in United Arab Emirates'
  };
  for (const [path, want] of Object.entries(examples)) {
    const [, id, cc] = path.split('/');
    assert.equal(meta(live(id, cc)).title, want, path);
    assert.equal(meta(empty(id, cc)).title, want, `${path} without a status doc`);
  }
  for (const id of IN_SCOPE) {
    const short = seo.seoFor(productById(id)).short;
    for (const r of REGIONS.filter(inA)) {
      const base = `${short} Stock in ${r.name}`;
      const want = [`${base}: Live Tracker`, `${base}: Tracker`].find((t) => t.length <= 60) || base;
      for (const html of [live(id, r.code), empty(id, r.code)]) {
        assert.equal(meta(html).title, want, `/${id}/${r.code}`);
        assert.ok(html.includes(`<meta property="og:title" content="${want}">`), `/${id}/${r.code} og:title`);
        assert.ok(html.includes(`<meta name="twitter:title" content="${want}">`), `/${id}/${r.code} twitter:title`);
      }
    }
  }
});

test('every other country page keeps its title', () => {
  assert.equal(meta(live('steam-deck', 'de')).title, 'Steam Deck Stock in Germany: In stock');
  assert.equal(meta(empty('steam-deck', 'de')).title, 'Steam Deck Stock in Germany: Stock Tracker');
  for (const id of IN_SCOPE) {
    for (const r of REGIONS.filter((x) => !inA(x))) {
      const cc = r.code.toLowerCase();
      assert.equal(meta(live(id, cc)).title, CONTROL[id][cc], `/${id}/${cc}`);
    }
  }
});

test('ergo kit country pages keep their titles, in Group A too', () => {
  for (const r of REGIONS) {
    const cc = r.code.toLowerCase();
    assert.equal(meta(live(KIT, cc)).title, CONTROL[KIT][cc], `/${KIT}/${cc}`);
  }
  assert.equal(meta(live(KIT, 'gb')).title, 'Steam Frame Ergonomic Accessories Kit in United Kingdom');
});

test('Group A pages keep their description, H1 and body', () => {
  const gb = meta(live('steam-deck', 'gb'));
  assert.equal(gb.description, 'Steam Deck in United Kingdom: out of stock on the Steam Store. The 512GB OLED costs £649.00. Last in stock 17 Sept 2026. Get a free restock alert.');
  assert.equal(gb.h1, 'Steam Deck stock in United Kingdom');
  const jp = meta(live('steam-deck', 'jp'));
  assert.equal(jp.description, "Steam Deck in Japan: sold through Komodo, Valve's official distributor, not the Steam Store. Komodo stock status and links. Where to buy it there.");
  assert.equal(jp.h1, 'Steam Deck stock in Japan');
  const ae = meta(live('steam-deck-refurbished', 'ae'));
  assert.equal(ae.description, 'Steam does not sell the Refurbished Steam Deck in United Arab Emirates. See the 30 countries where Valve sells it on Steam. Stock for each one.');
  assert.equal(ae.h1, 'Steam Deck (Refurbished) stock in United Arab Emirates');
  // The new title is only in the head: <title>, og:title and twitter:title.
  for (const id of IN_SCOPE) {
    for (const r of REGIONS.filter(inA)) {
      const html = live(id, r.code);
      const title = meta(html).title;
      assert.equal(html.split(title).length - 1, 3, `/${id}/${r.code} uses the title three times`);
      assert.doesNotMatch(html.slice(html.indexOf('</head>')), /Live Tracker|: Tracker\b/, `/${id}/${r.code} body`);
    }
  }
});

test('main product pages and /status pages keep their titles', () => {
  for (const p of PRODUCTS) {
    const main = meta(renderProductPage(p, fx.history, fx.status, { prices: fx.prices }));
    assert.equal(main.title, seo.seoFor(p).title, `/${p.id}`);
    if (STATUS_PAGE_PRODUCTS.includes(p.id)) assert.doesNotMatch(meta(renderStatusPage(p, fx.status)).title, /Live Tracker|: Tracker\b/, `/${p.id}/status`);
  }
});
