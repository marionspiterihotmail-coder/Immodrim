// Immodrim : registre des estimations (Google Apps Script) - v10
// La clé secrète de Cédric (lien de validation) n'est PAS écrite ici : elle est stockée dans
// les propriétés du script (Paramètres du projet > Propriétés du script > ADMIN_KEY).
// Pour en créer une nouvelle (ou la changer), exécuter une fois la fonction changerCle().
var KEY = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY') || '';
var SITE = 'https://immodrim.com'; // production
var COLS = ['id','date','statut','fiche','civilite','prenom','nom','email','telephone','type','adresse','cp','ville','surface','terrain','pieces','chambres','etage','etages','annee','etat','specs','prix','delai','fourchette_basse','fourchette_haute','note_cedric','validee_le','comparables','jeton','avis','commentaire_client','avis_le','envoi_mail','niveaux','mitoyennete','dpe','exceptionnel','ajustements'];
var PUBLIC = ['id','date','statut','type','adresse','surface','terrain','pieces','chambres','etage','etages','annee','etat','specs','fourchette_basse','fourchette_haute','note_cedric','comparables','avis','niveaux','mitoyennete','dpe','exceptionnel'];

function sheet_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) { sh.appendRow(COLS); sh.setFrozenRows(1); }
  return sh;
}
function rowOf_(sh, id) {
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var i = 1; i < ids.length; i++) { if (ids[i][0] === id) return i + 1; }
  return 0;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function col_(sh, r, c, v) { sh.getRange(r, COLS.indexOf(c) + 1).setValue(v); }
function val_(sh, r, c) { return sh.getRange(r, COLS.indexOf(c) + 1).getValue(); }

function doGet(e) {
  var p = e.parameter || {};
  var sh = sheet_(), r = rowOf_(sh, p.id);
  if (!r) return json_({ error: 'notfound' });
  var admin = !!KEY && p.k === KEY, client = !admin && p.t && p.t === String(val_(sh, r, 'jeton'));
  if (!admin && !client) return json_({ error: 'forbidden' });
  rattraper_(sh, r);
  var vals = sh.getRange(r, 1, 1, COLS.length).getDisplayValues()[0], o = {};
  COLS.forEach(function (c, i) { if (admin || PUBLIC.indexOf(c) >= 0) o[c] = vals[i]; });
  return json_(o);
}

var SIM_COLS = ['date', 'id', 'statut_suivi', 'civilite', 'prenom', 'nom', 'email', 'telephone', 'revenus', 'charges', 'apport', 'departement', 'zone_ptz', 'personnes', 'residence_principale', 'primo_accedant', 'action_logement', 'duree', 'taux', 'mensualite_max', 'eligible_ptz', 'ptz', 'prix_max_neuf', 'budget_neuf', 'prix_max_ancien', 'budget_ancien', 'ecart_neuf_ancien', 'page', 'note_commercial'];
// Garde le premier 0 du téléphone et empêche qu'un texte saisi soit lu comme une formule.
function texte_(v) { return typeof v === 'string' && /^[=+\-@0]/.test(v) ? "'" + v : v; }
function simulation_(d) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Simulations');
  if (!sh) { sh = ss.insertSheet('Simulations', ss.getSheets().length); sh.appendRow(SIM_COLS); sh.setFrozenRows(1); }
  d.statut_suivi = 'À rappeler'; d.note_commercial = '';
  sh.appendRow(SIM_COLS.map(function (c) { return d[c] === undefined ? '' : texte_(d[c]); }));
  return json_({ ok: true, id: d.id });
}

function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  if (d.action === 'simulation') return simulation_(d);
  var sh = sheet_(), r;
  if (d.action === 'valider') {
    if (!KEY || d.k !== KEY) return json_({ error: 'forbidden' });
    r = rowOf_(sh, d.id); if (!r) return json_({ error: 'notfound' });
    col_(sh, r, 'fourchette_basse', d.fourchette_basse); col_(sh, r, 'fourchette_haute', d.fourchette_haute);
    col_(sh, r, 'note_cedric', d.note_cedric || ''); col_(sh, r, 'statut', 'Validée'); col_(sh, r, 'validee_le', new Date());
    return json_({ ok: true });
  }
  if (d.action === 'avis') {
    r = rowOf_(sh, d.id);
    if (!r || !d.t || d.t !== String(val_(sh, r, 'jeton'))) return json_({ error: 'forbidden' });
    col_(sh, r, 'avis', String(d.avis || '').slice(0, 60)); col_(sh, r, 'commentaire_client', String(d.commentaire || '').slice(0, 1000)); col_(sh, r, 'avis_le', new Date());
    return json_({ ok: true });
  }
  if (d.action === 'mail') {
    r = rowOf_(sh, d.id);
    if (r) { envoyerMail_(sh, r); } else { CacheService.getScriptCache().put('mail_' + d.id, '1', 600); }
    return json_({ ok: true });
  }
  // nouvelle demande d'estimation
  d.statut = 'Estimation auto';
  d.jeton = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  d.fiche = SITE + '/fiche?id=' + encodeURIComponent(d.id) + '&k=' + KEY;
  d.comparables = comparables_(d);
  var rg = range_(d); if (rg) { d.fourchette_basse = rg[0]; d.fourchette_haute = rg[1]; d.ajustements = rg[2]; }
  sh.appendRow(COLS.map(function (c) { return d[c] === undefined ? '' : texte_(d[c]); }));
  if (CacheService.getScriptCache().get('mail_' + d.id)) { envoyerMail_(sh, rowOf_(sh, d.id)); }
  return json_({ ok: true, id: d.id, t: d.jeton });
}

// E-mail au visiteur avec le lien de sa fiche (uniquement s'il a choisi de la recevoir par e-mail).
function envoyerMail_(sh, r) {
  try {
    if (!r || val_(sh, r, 'envoi_mail')) return;
    var to = String(val_(sh, r, 'email')), id = val_(sh, r, 'id'), t = val_(sh, r, 'jeton'), pre = val_(sh, r, 'prenom');
    var lien = SITE + '/fiche?id=' + encodeURIComponent(id) + '&t=' + t;
    var html = '<p>Bonjour ' + String(pre).replace(/[<>&]/g, '') + ',</p><p>Voici votre estimation indicative Immodrim : <a href="' + lien + '">consulter mon estimation</a>.</p>' +
      '<p>Cédric Brachet, votre interlocuteur, vous contactera pour l\'affiner avec vous.</p><p>À très vite,<br>Immodrim</p>';
    MailApp.sendEmail({ to: to, subject: 'Votre estimation Immodrim', htmlBody: html, name: 'Immodrim', replyTo: 'cbrachet@immodrim.com' });
    col_(sh, r, 'envoi_mail', new Date());
  } catch (err) {}
}

// ===== Réglages : onglet "Réglages" du Sheet (modifiable à la main par Marion ou Cédric) =====
// [clé, libellé, valeur par défaut en %]. Les valeurs de départ s'appuient sur des ordres de grandeur publiés (Meilleurtaux, PAP) : à valider par Cédric.
var DEFAUTS = [
  ['cap_max', 'RÉGLAGE : plafond du cumul des hausses (%)', 15],
  ['cap_min', 'RÉGLAGE : plafond du cumul des baisses (%)', -25],
  ['largeur', 'RÉGLAGE : largeur de la fourchette autour de la valeur centrale (± %)', 5],
  ['etat|À rénover', 'État : à rénover', -15], ['etat|À rafraîchir', 'État : à rafraîchir', -7], ['etat|Bon état', 'État : bon état', 0], ['etat|Neuf ou refait à neuf (moins de 3 ans)', 'État : neuf ou refait à neuf', 8],
  ['dpe|A', 'DPE A', 4], ['dpe|B', 'DPE B', 3], ['dpe|C', 'DPE C', 1], ['dpe|D', 'DPE D', 0], ['dpe|E', 'DPE E', -2], ['dpe|F', 'DPE F', -7], ['dpe|G', 'DPE G', -12],
  ['exc|Vue exceptionnelle', 'Exceptionnel : vue exceptionnelle', 8], ['exc|Proche d’un monument ou site remarquable', 'Exceptionnel : proche d’un monument ou site remarquable', 4],
  ['exc|Calme absolu, sans vis-à-vis', 'Exceptionnel : calme absolu, sans vis-à-vis', 4], ['exc|Luminosité exceptionnelle', 'Exceptionnel : luminosité exceptionnelle', 3],
  ['exc|Prestations haut de gamme', 'Exceptionnel : prestations haut de gamme', 6], ['exc|Cachet ou caractère rare', 'Exceptionnel : cachet ou caractère rare', 5],
  ['spec|Terrasse', 'Équipement : terrasse', 8], ['spec|Balcon', 'Appartement : balcon', 2.5], ['spec|Ascenseur', 'Appartement : ascenseur', 3], ['spec|Cave', 'Appartement : cave', 1],
  ['spec|Parking', 'Appartement : parking', 3], ['spec|Box fermé', 'Appartement : box fermé', 4], ['spec|Gardien ou concierge', 'Appartement : gardien ou concierge', 1.5],
  ['app|rdc', 'Appartement : rez-de-chaussée', -5], ['app|haut_sans_ascenseur', 'Appartement : 3e étage ou plus sans ascenseur', -6],
  ['spec|Piscine', 'Maison : piscine', 8], ['spec|Garage', 'Maison : garage', 3], ['spec|Jardin', 'Maison : jardin', 2], ['spec|Cave ou sous-sol', 'Maison : cave ou sous-sol', 1],
  ['spec|Dépendance (abri, atelier…)', 'Maison : dépendance', 1.5], ['spec|Cheminée ou poêle', 'Maison : cheminée ou poêle', 0.5],
  ['mito|Mitoyenne d’un côté', 'Maison : mitoyenne d’un côté', -3], ['mito|Mitoyenne des deux côtés', 'Maison : mitoyenne des deux côtés', -6]
];
function num_(v) { var n = parseFloat(String(v).replace('%', '').replace(',', '.')); return isNaN(n) ? 0 : n; }
function reglages_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Réglages');
  if (!sh) { sh = ss.insertSheet('Réglages'); sh.appendRow(['Critère', 'Ajustement (%)', 'Clé technique (ne pas modifier)']); sh.setFrozenRows(1); sh.setColumnWidth(1, 460); sh.setColumnWidth(3, 330); }
  var rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues() : [], map = {};
  rows.forEach(function (r) { map[r[2]] = num_(r[1]); });
  DEFAUTS.forEach(function (d) { if (!(d[0] in map)) { sh.appendRow([d[1], d[2], d[0]]); map[d[0]] = d[2]; } });
  return map;
}

// Première estimation : médiane du prix au m² des ventes proches x surface, ajustée selon les critères du bien (onglet Réglages), avec fourchette ±.
function range_(d) {
  try {
    var cp = JSON.parse(d.comparables), s = parseFloat(d.surface) || 0;
    if (!cp.items || cp.items.length < 3 || !s) return null;
    var pm = cp.items.map(function (o) { return o.prix / o.sb; }).sort(function (a, b) { return a - b; });
    var n = pm.length, mid = n % 2 ? pm[(n - 1) / 2] : (pm[n / 2 - 1] + pm[n / 2]) / 2;
    var R = reglages_(), items = [], add = function (cle, label) { if (cle in R && R[cle] !== 0) items.push([label, R[cle]]); };
    add('etat|' + d.etat, 'état ' + String(d.etat).toLowerCase()); if (d.dpe) add('dpe|' + d.dpe, 'DPE ' + d.dpe);
    String(d.specs || '').split(', ').forEach(function (x) { if (x) add('spec|' + x, x.toLowerCase()); });
    String(d.exceptionnel || '').split(', ').forEach(function (x) { if (x) add('exc|' + x, x.toLowerCase()); });
    if (d.type === 'Maison') { add('mito|' + d.mitoyennete, String(d.mitoyennete).toLowerCase()); }
    else {
      var et = parseInt(d.etage, 10), asc = String(d.specs || '').indexOf('Ascenseur') >= 0;
      if (et === 0) add('app|rdc', 'rez-de-chaussée'); else if (et >= 3 && !asc) add('app|haut_sans_ascenseur', 'étage élevé sans ascenseur');
    }
    var total = items.reduce(function (q, it) { return q + it[1]; }, 0), brut = total;
    total = Math.max(R.cap_min, Math.min(R.cap_max, total));
    var w = (R.largeur || 5) / 100, centre = mid * s * (1 + total / 100), r5 = function (v) { return Math.round(v / 5000) * 5000; };
    var txt = items.map(function (it) { return it[0] + ' ' + (it[1] > 0 ? '+' : '') + it[1] + ' %'; }).join(', ');
    txt = 'Médiane ' + Math.round(mid) + ' €/m²' + (txt ? ' ; ' + txt : '') + ' ; total ' + (total > 0 ? '+' : '') + total + ' %' + (total !== brut ? ' (plafonné, cumul brut ' + brut + ' %)' : '');
    return [r5(centre * (1 - w)), r5(centre * (1 + w)), txt];
  } catch (err) { return null; }
}

// Les services publics (adresses, ventes) ont des pannes de quelques secondes : on réessaie avant d'abandonner.
function lire_(u, essais) {
  var err = '';
  for (var i = 0; i < essais; i++) {
    if (i) Utilities.sleep(i * 800);
    try {
      var rep = UrlFetchApp.fetch(u, { muteHttpExceptions: true }), code = rep.getResponseCode();
      if (code === 200) return JSON.parse(rep.getContentText());
      err = 'réponse ' + code;
    } catch (e) { err = String(e); }
  }
  throw new Error(u.split('/')[2] + ' : ' + err);
}
// Adresse -> coordonnées : Base Adresse Nationale, puis Géoplateforme (IGN) en secours.
function geocoder_(adresse) {
  var q = '/search/?limit=1&q=' + encodeURIComponent(adresse);
  try { return lire_('https://api-adresse.data.gouv.fr' + q, 2); }
  catch (e) { return lire_('https://data.geopf.fr/geocodage' + q.replace('/search/', '/search'), 3); }
}
// Si une panne a empêché le calcul du prix à l'envoi, on le refait à l'ouverture de la fiche.
function rattraper_(sh, r) {
  try {
    if (val_(sh, r, 'statut') !== 'Estimation auto' || val_(sh, r, 'fourchette_basse') || !val_(sh, r, 'adresse')) return;
    var c = String(val_(sh, r, 'comparables'));
    if (c.indexOf('"err"') < 0 || c.indexOf('adresse introuvable') >= 0) return;
    var vals = sh.getRange(r, 1, 1, COLS.length).getDisplayValues()[0], d = {};
    COLS.forEach(function (k, i) { d[k] = vals[i]; });
    d.comparables = comparables_(d); col_(sh, r, 'comparables', d.comparables);
    var rg = range_(d);
    if (rg) { col_(sh, r, 'fourchette_basse', rg[0]); col_(sh, r, 'fourchette_haute', rg[1]); col_(sh, r, 'ajustements', rg[2]); }
  } catch (err) {}
}

// Toutes les ventes d'une ville sur 6 ans : fichiers officiels « Demandes de valeurs foncières géolocalisées » (data.gouv.fr),
// un fichier par ville et par an, mis à jour deux fois par an. type : '1' = maison, '2' = appartement.
// On garde les ventes d'un seul logement, sans dépendance vendue avec, hors logements neufs sur plan.
function ventes_(code, type) {
  var an = new Date().getFullYear(), dep = /^97/.test(code) ? code.slice(0, 3) : code.slice(0, 2), reste = [], textes = [];
  for (var y = an; y >= an - 6; y--) reste.push('https://files.data.gouv.fr/geo-dvf/latest/csv/' + y + '/communes/' + dep + '/' + code + '.csv');
  for (var t = 0; t < 4 && reste.length; t++) {
    if (t) Utilities.sleep(t * 800);
    var rep = [], rates = [];
    try { rep = UrlFetchApp.fetchAll(reste.map(function (u) { return { url: u, muteHttpExceptions: true }; })); } catch (e) {}
    reste.forEach(function (u, i) { var c = rep[i] ? rep[i].getResponseCode() : 0;
      if (c === 200) textes.push(rep[i].getContentText()); else if (c !== 404) rates.push(u); }); // 404 : année pas encore (ou plus) publiée
    reste = rates;
  }
  if (reste.length || !textes.length) throw new Error('ventes indisponibles');
  var out = [];
  textes.forEach(function (txt) {
    var lignes = txt.split('\n'), col = {}, M = {};
    lignes[0].trim().split(',').forEach(function (n, i) { col[n] = i; });
    for (var k = 1; k < lignes.length; k++) {
      if (!lignes[k]) continue;
      var v = lignes[k].indexOf('"') >= 0 ? Utilities.parseCsv(lignes[k])[0] : lignes[k].split(','), g = function (n) { return v[col[n]] || ''; };
      var id = g('id_mutation'), m = M[id] || (M[id] = { ok: true, loc: {}, terr: {} });
      if (g('nature_mutation') !== 'Vente') m.ok = false;
      if (g('surface_terrain')) m.terr[g('id_parcelle') + g('nature_culture') + g('surface_terrain')] = +g('surface_terrain');
      if (g('code_type_local')) m.loc[[g('id_parcelle'), g('code_type_local'), g('surface_reelle_bati'), g('lot1_numero'), g('adresse_numero')].join('|')] =
        { t: g('code_type_local'), date: g('date_mutation'), prix: +g('valeur_fonciere'), sb: +g('surface_reelle_bati'), x: +g('longitude'), y: +g('latitude'),
          adresse: [g('adresse_numero') + g('adresse_suffixe').toLowerCase(), g('adresse_nom_voie').toLowerCase().replace(/(^|[ '-])([a-zà-ÿ])/g, function (z, p, c) { return p + c.toUpperCase(); })].join(' ').trim() + ', ' + g('code_postal') + ' ' + g('nom_commune') };
    }
    Object.keys(M).forEach(function (id) { var m = M[id], l = Object.keys(m.loc);
      if (!m.ok || l.length !== 1) return; var o = m.loc[l[0]];
      if (o.t !== type || !o.x || !o.y) return;
      o.terr = Object.keys(m.terr).reduce(function (q, c) { return q + m.terr[c]; }, 0); delete o.t; out.push(o); });
  });
  return out;
}

// Choix des ventes : jusqu'à 20, les plus récentes autour de l'adresse. On part du plus proche et du plus récent,
// et on élargit seulement s'il n'y a pas assez de ventes : [rayon en mètres, ancienneté en années, nombre de ventes suffisant].
var PALIERS = [[300, 3, 20], [500, 3, 20], [1000, 3, 10], [1000, 6, 5], [2000, 6, 5], [4000, 6, 3]];
function choisir_(liste, paliers, auj) {
  for (var i = 0; i < paliers.length; i++) {
    var P = paliers[i], min = new Date(auj.getFullYear() - P[1], auj.getMonth(), auj.getDate()).toISOString().slice(0, 10);
    var l = liste.filter(function (o) { return o.dist <= P[0] && o.date >= min; });
    if (l.length >= P[2]) return l.sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 20).sort(function (a, b) { return a.dist - b.dist; });
  }
  return null;
}

// Ventes proches de l'adresse. Ne bloque jamais l'enregistrement.
function comparables_(d) {
  try {
    var g = geocoder_(d.adresse || '');
    var f = g.features && g.features[0]; if (!f) return JSON.stringify({ err: 'adresse introuvable' });
    var x0 = f.geometry.coordinates[0], y0 = f.geometry.coordinates[1], s = parseFloat(d.surface) || 0;
    var liste = ventes_(f.properties.citycode, d.type === 'Maison' ? '1' : '2')
      .filter(function (o) { return o.prix > 100000 && o.sb > 0 && (!s || (o.sb >= s * 0.6 && o.sb <= s * 1.5)); });
    liste.forEach(function (o) { o.dist = Math.round(Math.sqrt(Math.pow((o.x - x0) * Math.cos(y0 * Math.PI / 180), 2) + Math.pow(o.y - y0, 2)) * 111320); });
    return JSON.stringify({ x: x0, y: y0, items: choisir_(liste, PALIERS, new Date()) || [] });
  } catch (err) { return JSON.stringify({ err: String(err) }); }
}
// À exécuter UNE fois à la main si Google redemande des autorisations.
function autoriser() { UrlFetchApp.fetch('https://api-adresse.data.gouv.fr/search/?q=test&limit=1'); MailApp.getRemainingDailyQuota(); }

// À exécuter à la main depuis l'éditeur Apps Script : génère une nouvelle clé secrète, l'enregistre
// dans les propriétés du script et met à jour les liens de la colonne « fiche ». L'ancienne clé ne
// fonctionne plus. La nouvelle clé s'affiche dans le journal d'exécution.
function changerCle() {
  var cle = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', cle);
  var sh = sheet_(), n = sh.getLastRow() - 1, c = COLS.indexOf('fiche') + 1;
  if (n > 0) {
    var ids = sh.getRange(2, 1, n, 1).getValues();
    sh.getRange(2, c, n, 1).setValues(ids.map(function (r) {
      return [r[0] ? SITE + '/fiche?id=' + encodeURIComponent(r[0]) + '&k=' + cle : ''];
    }));
  }
  Logger.log('Nouvelle clé enregistrée. Liens « fiche » mis à jour : ' + Math.max(n, 0));
}
