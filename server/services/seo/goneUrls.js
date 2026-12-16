/**
 * 410 Gone for old site URLs that were removed for good (client's "MVP" spreadsheet, tab
 * "URLS for Mark Only"): the old WordPress ads. A 410 tells search engines the page is gone and
 * not coming back, so they drop it faster than a 404 and stop spending crawl budget on it.
 * Matching ignores letter case and the trailing slash; query strings are ignored.
 *
 * Not included: the tab's blog posts (marked "remain").
 */
const GONE_PATHS = new Set([
  '/ad/alphard/',
  '/ad/jdm-import-2006-subaru-sg5/',
  '/ad/nissan-370z-stock/',
  '/ad/mitsubishi-lancer-evo-7-gta/',
  '/ad/nissan-silvia-s15-200sx-spec-r-rear-bumper-bar-aero-extension-pods-spats-extensions-1/',
  '/ad/honda-integra-type-r-dc2r-oem-factory-original-steering-wheel-1/',
  '/ad/nissan-skyline-r33-gtst-series-2-s2-sedan-front-bumper-vent-cover/',
  '/ad/nissan-skyline-r33-gtst-series-2-s2-front-passenger-fog-light-indicator-housing-assembly/',
  '/ad/rays-volk-racing-f-zero-challenge-5x114-3/',
  '/ad/nissan-datsun-bluebird-gl-gxe-lx-trx-workshop-owners-service-manual-book/',
  '/ad/nissan-skyline-r33-gtr-rear-bumper-bar-aero-pods-spats/',
  '/ad/nissan-skyline-r34-gtt-gtr-steering-wheel/',
  '/ad/nissan-skyline-r32-r33-gtr-intercooler-brackets-mounts-left-right-set/',
  '/ad/toyota-corolla-holden-nova-ae90-ae92-gregorys-workshop-service-repair-manual/',
  '/ad/isuzu-piazza-impulse-jr120-jr130-recaro-seat-rails-sliders/',
  '/ad/momo-lotus-handling-steering-wheel-isuzu-holden-piazza-impulse-gemini-bighorn/',
  '/ad/2000-honda-integra-type-r/',
  '/ad/honda-legend-kb1-kb2-tein-coilovers-suspension-struts-springs-adjustable/',
  '/ad/1996-nissan-skyline-gtst/',
  '/ad/2002-subaru-impreza-wrx-club-spec/',
  '/ad/new-conrero-carbon-fibre-gear-knob-boot-leather-set-made-in-italy/',
  '/ad/subaru-forester-stb-sti-badge-emblem-sf-sg-sh-grille/',
  '/ad/autosalon-sexspec-steering-wheel-gear-shift-knob-set/',
  '/ad/r33-r34-s15-s14-s13-200sx-momo-optional-steering-wheel-nissan-skyline-silvia-180sx/',
  '/ad/nissan-skyline-r33-gtr-gtst-optional-stainless-sill-scuff-plates/',
  '/ad/nissan-skyline-r33-gtr-factory-oem-intercooler/',
  '/ad/subaru-impreza-wrx-sti-steering-wheel/',
  '/ad/subaru-impreza-wrx-gdb-sti-jdm-floor-mats-set/',
  '/ad/subaru-forester-sf5-sti-gt-bonnet-protector-headlight-covers/',
  '/ad/subaru-forester-sf5-sti-type-m-floor-mats-rare/',
  '/ad/npw-rb25de-rb26-water-pump/',
  '/ad/nissan-skyline-r33-gtr-floor-mats-set/',
  '/ad/hella-foglight-driving-headlight-sealed-beam-datsun-nos/',
  '/ad/nissan-datsun-bluebird-sss-910-trx-gear-knob/',
  '/ad/nissan-skyline-r33-gtst-stagea-oem-steering-wheel/',
  '/ad/subaru-impreza-wrx-sti-gd-gg-steering-wheel-oem-factory/',
  '/ad/subaru-impreza-wrx-gd-gg-bugeye-door-cards-trims/',
  '/ad/dba648s-dba649s-disc-brake-rotors-front-rear-set-of-4-subaru-impreza-wrx-liberty-legacy-forester-86/',
  '/ad/nissan-silvia-s15-200sx-spec-r-steering-wheel/',
  '/ad/nissan-silvia-s15-200sx-prodrive-floor-mats/',
  '/ad/nissan-silvia-200sx-s15-oem-confetti-floor-mats/',
  '/ad/new-old-stock-jvc-exad-car-head-unit-stereo-radio-cd-player-old-school/',
  '/ad/toyota-cressida-mx83-rear-bumper-bar/',
  '/ad/enkei-m5f-aero-bortex-jdm-wheels-rims-4x114-3/',
  '/ad/new-greddy-type-4b-blue-oil-cap-mazda-m35xp4-0/',
  '/ad/nissan-skyline-r33-gtst-gtr-oem-floor-mats/',
  '/ad/intercooler-style-air-intake-filter/',
  '/ad/nissan-skyline-r33-r34-gtr-momo-optional-steering-wheel-silvia-180sx/',
  '/ad/nissan-silvia-s15-200sx-spec-s-steering-wheel-skyline-r34-gt/',
  '/ad/recaro-seat-adapter-rails/',
  '/ad/nissan-skyline-r33-gtst-series-2-s2-door-cards-trims-front-rear-set/',
  '/ad/subaru-forester-sf5-stb-sti-type-2-m-front-bumper-bar/',
  '/ad/subaru-forester-sf5-stb-sti-type-2-m-rear-bumper-bar/',
  '/ad/nissan-skyline-r34-r33-r32-gtt-gtst-side-mount-intercooler/',
  '/ad/ultrex-subaru-impreza-wrx-gc-gd-gg-side-skirt-extensions/',
  '/ad/subaru-impreza-wrx-gda-gdb-rear-wing-spoiler/',
  '/ad/windscreen-wiper-refill-packs-6mm-or-8mm-20-pack/',
  '/ad/ryco-z441-fuel-filter-toyota-corolla-paseo-sera-camry-echo/',
  '/ad/subaru-forester-sf5-stb-sti-type-2-m-jdm-floor-mats/',
  '/ad/nissan-datsun-bluebird-gl-gxe-trx-910-door-trims-cards-nos-new/',
  '/ad/new-rebuilt-oem-nissan-r32-gtr-gtst-copper-core-radiator/',
  '/ad/zerosports-subaru-impreza-wrx-gc8-gf8-air-intake-radiator-cooling-panel/',
  '/ad/toyota-corolla-ae90-ae92-ae94-glovebox-holden-nova/',
  '/ad/new-nissan-skyline-r33-gtst-gts-oem-wheel/',
  '/ad/subaru-impreza-gc8-wrx-sti-zerosports-sway-bars/',
  '/ad/vdo-dayton-car-head-unit-stereo-cd-player-radio-speakers/',
  '/ad/nissan-skyline-r33-s2-gtst-foglights/',
  '/ad/nissan-skyline-r33-gtst-silvia-s14-wheel-rim-centre-caps/',
  '/ad/aerpro-windscreen-washer-nozzle-blue-led-lights/',
  '/ad/rare-nissan-skyline-r33-gtst-optional-7-5-wheel-rim/',
  '/ad/nissan-200sx-silvia-s14-s15-stock-factory-oem-front-springs/',
  '/ad/subaru-forester-sf5-roof-racks-rails-oem-factory-option-mont-blanc/',
  '/ad/subaru-ej205-turbo-impreza-wrx-forester-crank-alternator-power-steering-pulleys-and-belts/',
  '/ad/rare-subaru-impreza-wrx-sti-gc8-gf8-forester-sf5-dash-top-gauge-holder-pod/',
  '/ad/new-nissan-skyline-r33-gts-gtst-nismo-rear-shock-absorbers/',
  '/ad/toms-racing-080t-rays-engineering-toyota-motorsport-wheels-rims-5x100/',
  '/ad/rays-re-b20-subaru-sti-optional-wheels-tyres/',
  '/ad/defi-link-a1-bf-cr-advance-control-unit-controller-boost-gauge/',
  '/ad/jdm-subaru-forester-sf5-front-grille-2000-2002/',
  '/ad/toyota-corolla-sprinter-gti-sx-ae92-ae90-front-strut-brace-bar/',
  '/ad/toyota-corolla-ae92-ae90-fxgt-holden-nova-headlight-covers-protectors/',
  '/ad/new-original-910-nissan-bluebird-series-3-gl-gxe-lx-trx-boot-trunk-decal-sticker/',
  '/ad/new-original-910-nissan-bluebird-series-3-trx-fender-flags-decal-sticker/',
  '/ad/new-oem-910-nissan-bluebird-series-1-and-2-trx-boot-trunk-decal-sticker/',
  '/ad/new-original-910-nissan-bluebird-series-3-trx-boot-trunk-decal-sticker/',
  '/ad/3-3-4-95mm-boost-gauge-mechanical-aca-motorsport/',
  '/ad/rare-rays-vesta-nismo-jtc-wheels-rims-114-3/',
  '/ad/new-toyota-paseo-cynos-headlight-covers-protectors/',
  '/ad/nissan-skyline-r33-gts-gtst-gtr-door-scuff-kick-plate/',
  '/ad/nissan-skyline-r33-gts-gtst-airbox-lid/',
  '/ad/nissan-silvia-s15-200sx-front-bumper-bar-wv2-silver/',
  '/ad/nissan-skyline-r33-gtst-gtr-3-juran-stainless-exhaust-system/',
  '/ad/sparco-crimson-wheels-rims-tyres-4x100-4x114-3-jdm/',
  '/ad/subaru-forester-sf-jdm-sti-window-windshield-visors/',
  '/ad/new-italvolanti-mirage-steering-wheel/',
  '/ad/fischer-gear-knob-new-old-stock/',
  '/ad/r33-skyline-gtst-series-2-s2-front-seats/',
  '/ad/sparco-ns2-nsii-python-crimson-racing-wheels-rims-5x114-3-4x114-3/',
  '/ad/impul-fz-hoshino-racing-4x114-3-wheels-rims/',
  '/ad/nissan-skyline-r32-gtr-wheels-r33-silvia-s15-s14/',
  '/ad/honda-integra-type-r-dc2r-oem-floor-mats/',
  '/ad/universal-mesh-head-rests-recaro-old-school-seats/',
  '/ad/subaru-forester-sf-ej205-mines-ecu/',
  '/ad/subaru-forester-sf-owners-manual-books-logbooks/',
  '/ad/subaru-forester-sf-facelift-oem-headlight-masks-covers/',
  '/ad/subaru-forester-sf-sg-sh-number-plate-frames-covers/',
  '/ad/sony-cdx-l490x-car-head-unit-cd-player-stereo-radio/',
  '/ad/bridgestone-blizzak-tyres-225-50-16/',
  '/ad/new-riken-stx-retro-wheels-rims-4x114-3/',
  '/ad/sparco-d-spec-ds1-wheels-rims-jdm-5x100-5x114-3-subaru-wrx-toyota-celica-mrs-caldina-swift-crx/',
  '/ad/nissan-silvia-s15-200sx-front-bumper-bar-spoiler-lip/',
  '/ad/r33-gtst-series-2-front-bumper-bar/',
  '/ad/1998-r34-nissan-skyline-gtt/',
  '/ad/2002-s15-nissan-silvia-200sx/',
  '/ad/2011-subaru-wrx/',
  '/ad/1985-mazda-rx7-sa22c/',
  '/ad/2013-subaru-wrx/',
  '/ad/2008-subaru-wrx-sti-spec-r/',
  '/ad/1998-nissan-pulsar/',
  '/ad/1989-nissan-300zx/',
  '/ad/1994-nissan-180sx/',
  '/ad/1998-mazda-mx-5-miata/',
  '/ad/2007-nissan-350z-revup/',
  '/ad/2008-nissan-gt-r/',
  '/ad/2003-mitsubishi-lancer/',
  '/ad/2011-nissan-370z/',
  '/ad/2004-nissan-skyline-3550g/',
  '/ad/1997-nissan-series-2-skyline-r33-gtst/',
  '/ad/2003-toyota-crown/',
  '/ad/2010-mitsubishi-lancer/',
  '/ad/1995-honda-prelude-coupe-2d/',
  '/ad/2006-honda-legend/',
  '/ad/1992-toyota-cressida-mx83-2jzgte/',
  '/ad/suzuki-cappuccino-1991/',
  '/ad/1993-mazda-rx-7-coupe-2d-75000-kilos/',
]);

/**
 * Whether an old site URL is gone for good.
 *
 * @param {string} url request URL (path and query string)
 * @returns {boolean}
 */
const isGoneUrl = url => {
  const path = url.split('?')[0].toLowerCase();
  const withSlash = path.endsWith('/') ? path : `${path}/`;
  return GONE_PATHS.has(withSlash);
};

/**
 * Express middleware: 410 Gone for removed old site URLs, with the given page as the body.
 *
 * @param {string} body HTML page to send (the site's not found page)
 */
const respondGoneForRemovedUrls = body => (req, res, next) => {
  if ((req.method !== 'GET' && req.method !== 'HEAD') || !isGoneUrl(req.url)) {
    return next();
  }
  return res.status(410).send(body);
};

module.exports = { GONE_PATHS, isGoneUrl, respondGoneForRemovedUrls };
