/* Immodrim — scripts. Aucun traceur n'est chargé avant le consentement de l'utilisateur. */
(function () {
  'use strict';

  /* ===== À renseigner avant la mise en ligne ===== */
  var CONFIG = {
    ga4Id: '',          // ex. 'G-XXXXXXXXXX' (laisser vide = pas de mesure d'audience)
    metaPixelId: '967785569025653', // ex. '1234567890' (laisser vide = pas de pixel Meta)
    consentMonths: 6    // recommandation CNIL : renouveler le choix au plus tard tous les 6 mois
  };

  /* ===== Statistiques de visites Vercel Web Analytics : sans cookie, sans donnée personnelle, donc sans consentement ===== */
  if (location.hostname === 'immodrim.com' || location.hostname === 'www.immodrim.com') {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    var vaScript = document.createElement('script');
    vaScript.defer = true;
    vaScript.src = '/_vercel/insights/script.js';
    document.head.appendChild(vaScript);
  }

  /* ===== Numéro de version (discret, pied de page) : numéro seul, sans date ; à mettre à jour à chaque grosse mise en ligne ===== */
  var VERSION = 'v5.0';
  var note = document.querySelector('.legal-note');
  if (note) {
    var ver = document.createElement('span');
    ver.className = 'site-version';
    ver.textContent = ' ' + VERSION;
    note.appendChild(ver);
  }

  /* ===== Apparition douce au scroll (désactivée si l'utilisateur préfère moins d'animations) ===== */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ('IntersectionObserver' in window && !reduce) {
    document.documentElement.classList.add('js');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    document.querySelectorAll('.grid, .steps, .checks').forEach(function (g) { Array.prototype.forEach.call(g.children, function (ch, n) { ch.style.setProperty('--d', n % 4); }); });
    document.querySelectorAll('.callout').forEach(function (el) { el.classList.add('reveal'); io.observe(el); });
    document.querySelectorAll('.section-head, .why-head, .card, .steps li, .faq details, .panel').forEach(function (el) {
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  /* ===== Mouvement au scroll (accueil) : parallaxe, cartes empilées, ligne de temps, citation, compteurs ===== */
  var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
  var heroVideo = document.querySelector('.home .hero-video');
  document.querySelectorAll('.page-photo').forEach(function (p) { p.setAttribute('data-parallax', ''); });
  var parallax = document.querySelectorAll('[data-parallax], [data-parallax-orb]');
  var timelines = document.querySelectorAll('[data-progress]');
  var quote = document.querySelector('[data-words]');
  var words = quote ? quote.querySelectorAll('.w') : [];
  var stack = document.querySelectorAll('.why-card');
  var counters = document.querySelectorAll('[data-count]');

  if (reduce) {
    document.querySelectorAll('.timeline').forEach(function (t) { t.style.setProperty('--p', 1); t.querySelectorAll('li').forEach(function (li) { li.classList.add('on'); }); });
  } else {
    if (quote) { quote.parentNode.classList.add('js-words'); }
    var ticking = false;
    var update = function () {
      ticking = false;
      var vh = window.innerHeight, y = window.scrollY;
      if (heroVideo && y < vh * 1.2) { heroVideo.style.setProperty('--hy', (y * 0.18).toFixed(1) + 'px'); }
      parallax.forEach(function (el) {
        var r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -150 || r.top > vh + 150) { return; }
        var c = (r.top + r.height / 2 - vh / 2);
        var k = el.hasAttribute('data-parallax-orb') ? 0.12 : 0.1;
        el.style.setProperty('--py', (-c * k).toFixed(1) + 'px');
      });
      timelines.forEach(function (sec) {
        var tl = sec.querySelector('.timeline'); if (!tl) { return; }
        var r = tl.getBoundingClientRect();
        tl.style.setProperty('--p', clamp((vh * 0.62 - r.top) / r.height, 0, 1).toFixed(3));
        tl.querySelectorAll('li').forEach(function (li) { li.classList.toggle('on', li.getBoundingClientRect().top < vh * 0.62); });
      });
      if (words.length) {
        var qr = quote.getBoundingClientRect();
        var p = clamp((vh * 0.8 - qr.top) / (qr.height + vh * 0.25), 0, 1);
        var n = Math.round(p * words.length);
        words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
      }
      stack.forEach(function (card, i) {
        var next = stack[i + 1];
        if (!next) { return; }
        var h = card.offsetHeight;
        var stuck = parseFloat(getComputedStyle(next).top) || 0;
        var t = clamp(1 - (next.getBoundingClientRect().top - stuck) / (h * 0.9), 0, 1);
        card.style.setProperty('--s', (1 - 0.045 * t).toFixed(3));
      });
    };
    var onScroll = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();

    /* Compteurs : de 0 à la valeur finale quand la bande entre à l'écran */
    if ('IntersectionObserver' in window && counters.length) {
      var co = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) { return; }
          co.unobserve(en.target);
          var el = en.target, to = parseFloat(el.getAttribute('data-count')), dec = parseInt(el.getAttribute('data-dec') || '0', 10);
          var suf = (el.getAttribute('data-suffix') || '').replace(' ', '\u00a0'), t0 = null, dur = 1600;
          var step = function (ts) {
            if (t0 === null) { t0 = ts; }
            var k = clamp((ts - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
            el.textContent = (to * e).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
            if (k < 1) { window.requestAnimationFrame(step); }
          };
          window.requestAnimationFrame(step);
        });
      }, { threshold: 0.6 });
      counters.forEach(function (el) { co.observe(el); });
    }
  }

  /* ===== Avis clients : carrousel (défilement natif + boutons) ===== */
  var rTrack = document.getElementById('review-track');
  if (rTrack) {
    var rStep = function () { var c = rTrack.querySelector('.review'); return c ? c.offsetWidth + 20 : 300; };
    var rPrev = document.getElementById('review-prev'), rNext = document.getElementById('review-next');
    var rGo = function (dir) {
      var max = rTrack.scrollWidth - rTrack.clientWidth - 4;
      if (dir > 0 && rTrack.scrollLeft >= max) { rTrack.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' }); return; }
      if (dir < 0 && rTrack.scrollLeft <= 4) { rTrack.scrollTo({ left: max, behavior: reduce ? 'auto' : 'smooth' }); return; }
      rTrack.scrollBy({ left: dir * rStep(), behavior: reduce ? 'auto' : 'smooth' });
    };
    if (rPrev) { rPrev.addEventListener('click', function () { rGo(-1); }); }
    if (rNext) { rNext.addEventListener('click', function () { rGo(1); }); }
    rTrack.querySelectorAll('.review').forEach(function (card) {
      var text = card.querySelector('.review-text'), btn = card.querySelector('.review-more');
      if (text.scrollHeight > text.clientHeight + 2) { btn.hidden = false; }
      btn.addEventListener('click', function () {
        var open = card.classList.toggle('open');
        btn.textContent = open ? 'Réduire' : 'Lire la suite';
        btn.setAttribute('aria-expanded', String(open));
      });
    });
    var dotsBox = document.getElementById('review-dots'), cards = rTrack.querySelectorAll('.review');
    if (dotsBox) {
      cards.forEach(function (c, n) { var b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.addEventListener('click', function () { rTrack.scrollTo({ left: c.offsetLeft - cards[0].offsetLeft, behavior: reduce ? 'auto' : 'smooth' }); }); dotsBox.appendChild(b); });
      var dots = dotsBox.children, setDot = function () {
        var max = rTrack.scrollWidth - rTrack.clientWidth, idx = 0;
        if (rTrack.scrollLeft >= max - 4) { idx = cards.length - 1; } else { idx = Math.round(rTrack.scrollLeft / rStep()); }
        for (var i = 0; i < dots.length; i++) { dots[i].classList.toggle('on', i === idx); }
      };
      rTrack.addEventListener('scroll', function () { window.requestAnimationFrame(setDot); }, { passive: true });
      setDot();
    }
    rTrack.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { rGo(1); } else if (e.key === 'ArrowLeft') { rGo(-1); }
    });
  }

  /* ===== Menu mobile ===== */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ===== Préremplissage du type de projet depuis les liens ===== */
  document.querySelectorAll('[data-projet]').forEach(function (el) {
    el.addEventListener('click', function () {
      var select = document.getElementById('projet');
      if (select) { select.value = el.getAttribute('data-projet'); }
    });
  });

  /* ===== Vidéo du hero : désactivée si l'utilisateur préfère moins d'animations ou économise des données ===== */
  var hv = document.querySelector('.hero-video');
  if (hv) {
    var conn = navigator.connection || {};
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || conn.saveData) {
      hv.removeAttribute('autoplay'); hv.pause();
    }
  }

  /* ===== Formulaire de contact ===== */
  var SHEET_URL = 'https://script.google.com/macros/s/AKfycbygs1WZYLfGrk5Ck1CdbRle-MC4G7F86mM_5bEAir6wjYl6URcg-rRpKQ6EBS6LEHeM/exec'; /* URL du script Google Apps Script (registre des estimations) */
  var HUBSPOT_URL = 'https://api-eu1.hsforms.com/submissions/v3/integration/submit/149488423/6660e385-b2ea-47ee-ad42-4515968c87e8';
  var form = document.getElementById('contact-form');
  if (form) {
    var status = document.getElementById('form-status');
    var setStatus = function (msg, cls) {
      status.textContent = msg;
      status.className = 'form-status ' + cls;
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('[name="website"]').value) { return; } // champ piège anti-spam
      if (!form.checkValidity()) {
        form.reportValidity();
        setStatus('Merci de compléter les champs obligatoires.', 'err');
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      setStatus('Envoi en cours…', '');
      var v = function (n) { return (form.elements[n] && form.elements[n].value || '').trim(); };
      var projet = form.elements.projet ? form.elements.projet.options[form.elements.projet.selectedIndex].text : '';
      var ville = form.getAttribute('data-ville');
      var msg = 'Projet : ' + projet + (ville ? '\nVille recherchée : ' + ville : '') + (v('message') ? '\n\n' + v('message') : '');
      var payload = {
        fields: [
          { name: 'firstname', value: v('prenom') },
          { name: 'lastname', value: v('nom') },
          { name: 'email', value: v('email') },
          { name: 'phone', value: v('telephone') },
          { name: 'message', value: msg }
        ],
        context: { pageUri: location.href, pageName: document.title }
      };
      fetch(HUBSPOT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (r) {
        if (!r.ok) { throw new Error('http ' + r.status); }
        form.reset();
        setStatus('Merci, votre demande est bien envoyée. Nous revenons vers vous rapidement.', 'ok');
        if (window.fbq && getConsent().ads) { window.fbq('track', 'Lead', { content_name: 'contact' }); }
        if (window.gtag && getConsent().audience) { window.gtag('event', 'generate_lead', { form: 'contact' }); }
      }).catch(function () {
        setStatus("L'envoi a échoué. Merci de réessayer dans un instant.", 'err');
      }).then(function () { btn.disabled = false; });
    });
  }

  /* ===== Simulateur d'estimation (parcours en 7 écrans -> HubSpot) ===== */
  var est = document.getElementById('estim-form');
  if (est) {
    var steps = est.querySelectorAll('.estim-step');
    var estStatus = document.getElementById('estim-status');
    var estCount = document.getElementById('estim-count');
    var cur = 0;
    var top = function (f) { var r = f.getBoundingClientRect(); if (Math.abs(r.top - 84) > 24) { var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; window.scrollTo({ top: Math.max(0, r.top + window.pageYOffset - 84), behavior: rm ? 'auto' : 'smooth' }); } };
    var shown = false;
    var show = function (i) {
      cur = i;
      steps.forEach(function (st, k) { st.classList.toggle('is-active', k === i); });
      estCount.textContent = 'Étape ' + (i + 1) + ' sur ' + steps.length;
      est.style.setProperty('--sp', i + 1);
      estStatus.textContent = '';
      var first = steps[i].querySelector('input[type="text"],input[type="email"]');
      if (first && window.matchMedia('(min-width: 800px)').matches) { first.focus({ preventScroll: true }); }
      if (shown) { top(est); } shown = true;
    };
    /* Écran d'attente : cycliste (jambes calculées) + messages */
    var waitBox = document.getElementById('estim-wait'), waitRaf = 0, waitTimer = 0, choiceTimer = 0, wantMail = false, pendingId = '';
    var choiceBox = document.getElementById('wait-choice');
    var legPts = function (hx, hy, px, py) {
      var L1 = 46, L2 = 46, dx = px - hx, dy = py - hy, d = Math.min(Math.sqrt(dx * dx + dy * dy), L1 + L2 - 0.5);
      var a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      var ux = dx / d, uy = dy / d, mx = hx + a * ux, my = hy + a * uy;
      return hx + ',' + hy + ' ' + (mx + hh * uy).toFixed(1) + ',' + (my - hh * ux).toFixed(1) + ' ' + px.toFixed(1) + ',' + py.toFixed(1);
    };
    var startWait = function () {
      if (!waitBox) { return; }
      est.hidden = true; waitBox.hidden = false;
      var l1 = document.getElementById('w-leg1'), l2 = document.getElementById('w-leg2'), msg = document.getElementById('wait-msg');
      var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var draw = function (t) {
        var an = t / 1000 * 5;
        l1.setAttribute('points', legPts(136, 98, 152 + 17 * Math.cos(an), 150 + 17 * Math.sin(an)));
        l2.setAttribute('points', legPts(136, 98, 152 + 17 * Math.cos(an + Math.PI), 150 + 17 * Math.sin(an + Math.PI)));
      };
      if (still) { draw(0); } else { var loop = function (t) { draw(t); waitRaf = requestAnimationFrame(loop); }; waitRaf = requestAnimationFrame(loop); }
      var msgs = ['Nous cherchons les ventes autour de chez vous…', 'Nous comparons les prix au m²…', 'Nous repérons les biens les plus proches du vôtre…', 'Nous préparons votre fiche d\u2019estimation…', 'Encore un petit coup de pédale…'], i = 0;
      msg.textContent = msgs[0];
      choiceBox.hidden = true; clearTimeout(choiceTimer);
      choiceTimer = setTimeout(function () { choiceBox.hidden = false; }, 20000);
      waitTimer = setInterval(function () { i = (i + 1) % msgs.length; msg.classList.add('fade'); setTimeout(function () { msg.textContent = msgs[i]; msg.classList.remove('fade'); }, 300); }, 3800);
    };
    var stopWait = function () { if (waitBox) { waitBox.hidden = true; } cancelAnimationFrame(waitRaf); clearInterval(waitTimer); clearTimeout(choiceTimer); };
    var moreBtn = document.getElementById('wait-more'), mailBtn = document.getElementById('wait-mail');
    if (moreBtn) {
      moreBtn.addEventListener('click', function () { choiceBox.hidden = true; clearTimeout(choiceTimer); choiceTimer = setTimeout(function () { choiceBox.hidden = false; }, 40000); });
      mailBtn.addEventListener('click', function () {
        wantMail = true; stopWait();
        try { fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'mail', id: pendingId }) }).catch(function () {}); } catch (x) {}
        est.hidden = true; var t = document.getElementById('estim-thanks-mail'); t.hidden = false; t.focus();
      });
    }
    var syncType = function () {
      var t = est.querySelector('input[name="type"]:checked'), ty = t ? t.value : '';
      est.querySelectorAll('[data-for]').forEach(function (blk) {
        var on = blk.dataset.for === ty; blk.hidden = !on;
        blk.querySelectorAll('input,select').forEach(function (x) {
          x.disabled = !on;
          if (!on) { if (x.type === 'checkbox') { x.checked = false; } else { x.value = ''; } }
        });
      });
      var l = document.getElementById('l-surface');
      if (l) { l.textContent = ty === 'Appartement' ? 'Surface (loi Carrez, en m²)' : 'Surface habitable (en m²)'; }
    };
    est.querySelectorAll('input[name="type"]').forEach(function (r) { r.addEventListener('change', syncType); });
    syncType();
    var manual = false;
    var rules = {
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Adresse e-mail invalide. Format attendu : prenom.nom@exemple.fr'; },
      telephone: function (v) {
        var s = v.replace(/[\s.\-()]/g, '');
        return (/^(?:\+33|0033|0)[1-9]\d{8}$/.test(s) || /^\+(?!33)\d{8,14}$/.test(s)) ? '' : 'Numéro invalide. Format attendu : 06 12 34 56 78 ou +33 6 12 34 56 78';
      },
      surface: function (v) { var n = +v; return n >= 9 && n <= 2000 ? '' : 'Indiquez une surface comprise entre 9 et 2 000 m².'; },
      terrain: function (v) { var n = +v; return n >= 1 && n <= 100000 ? '' : 'Indiquez une surface de terrain comprise entre 1 et 100 000 m².'; },
      cp_manuel: function (v) { return /^\d{5}$/.test(v) ? '' : 'Code postal à 5 chiffres, par exemple 78000.'; },
      adresse: function () { return (manual || est.elements.cp.value) ? '' : 'Merci de choisir votre adresse dans la liste proposée (tapez le numéro et la rue, puis cliquez sur la bonne ligne).'; }
    };
    var errBox = function (el) {
      var box = el.closest('.field'); if (!box) { return null; }
      var m = box.querySelector('.field-err');
      if (!m) { m = document.createElement('small'); m.className = 'field-err'; m.setAttribute('role', 'alert'); box.appendChild(m); }
      return m;
    };
    est.addEventListener('input', function (e) { var m = e.target.closest && e.target.closest('.field') && e.target.closest('.field').querySelector('.field-err'); if (m && e.target.name !== 'adresse') { m.textContent = ''; } });
    var validStep = function (i) {
      var ok = true;
      steps[i].querySelectorAll('input,select').forEach(function (el) {
        if (el.type === 'hidden' || el.disabled || !ok) { return; }
        var box = el.closest('.field') || el.closest('.opts'), v = (el.value || '').trim(), msg = '';
        if (el.type !== 'radio' && el.type !== 'checkbox' && rules[el.name] && (v || el.name === 'adresse')) { msg = rules[el.name](v); }
        var bad = !!msg || !el.checkValidity();
        if (box) { box.classList.toggle('invalid', bad); }
        if (!bad) { return; }
        ok = false;
        if (msg) { var eb = errBox(el); if (eb) { eb.textContent = msg; } el.setAttribute('aria-invalid', 'true'); el.focus(); }
        else if (el.type === 'radio') { estStatus.textContent = 'Merci de choisir une réponse.'; estStatus.className = 'form-status err'; }
        else { el.reportValidity(); }
      });
      return ok;
    };
    est.querySelectorAll('[data-next]').forEach(function (b) { b.addEventListener('click', function () { if (validStep(cur)) { show(cur + 1); } }); });
    est.querySelectorAll('[data-prev]').forEach(function (b) { b.addEventListener('click', function () { show(cur - 1); }); });
    est.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && cur < steps.length - 1) { e.preventDefault(); if (validStep(cur)) { show(cur + 1); } }
    });
    est.querySelectorAll('[data-stepper]').forEach(function (s) {
      var inp = s.querySelector('input'), mn = +s.dataset.min, mx = +s.dataset.max;
      var set = function (v) { inp.value = Math.max(mn, Math.min(mx, v)); };
      s.querySelector('[data-inc]').addEventListener('click', function () { var v = parseInt(inp.value, 10); set(isNaN(v) ? Math.max(mn, 1) : v + 1); });
      s.querySelector('[data-dec]').addEventListener('click', function () { var v = parseInt(inp.value, 10); set(isNaN(v) ? mn : v - 1); });
      inp.addEventListener('input', function () { inp.value = inp.value.replace(/[^0-9]/g, ''); });
    });
    ['surface', 'prix', 'terrain', 'cp_manuel'].forEach(function (n) { est.elements[n].addEventListener('input', function (e) { e.target.value = e.target.value.replace(/[^0-9]/g, ''); }); });

    /* Suggestions d'adresse : Base Adresse Nationale (service public) */
    var adr = est.elements.adresse, list = document.getElementById('ac-list'), acT, acI = -1;
    var manBtn = document.getElementById('ac-manual-btn'), manBox = document.getElementById('ac-manual');
    var setManual = function (on) {
      manual = on; manBox.hidden = !on; manBtn.hidden = true;
      manBox.querySelectorAll('input').forEach(function (x) { x.disabled = !on; });
    };
    manBtn.addEventListener('click', function () { var eb = errBox(adr); if (eb) { eb.textContent = ''; } setManual(true); est.elements.cp_manuel.focus(); });
    var acClose = function () { list.hidden = true; adr.setAttribute('aria-expanded', 'false'); acI = -1; };
    var acPick = function (li) {
      setManual(false); var eb0 = errBox(adr); if (eb0) { eb0.textContent = ''; } adr.value = li.dataset.label; est.elements.cp.value = li.dataset.cp; est.elements.ville.value = li.dataset.city; acClose();
    };
    adr.addEventListener('input', function () {
      est.elements.cp.value = ''; est.elements.ville.value = ''; manBtn.hidden = true;
      var eb1 = errBox(adr); if (eb1) { eb1.textContent = ''; }
      clearTimeout(acT);
      var q = adr.value.trim();
      if (q.length < 4) { acClose(); return; }
      acT = setTimeout(function () {
        fetch('https://api-adresse.data.gouv.fr/search/?limit=5&autocomplete=1&q=' + encodeURIComponent(q))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            list.innerHTML = '';
            (d.features || []).forEach(function (f) {
              var li = document.createElement('li'); li.setAttribute('role', 'option');
              li.textContent = f.properties.label; li.dataset.label = f.properties.label;
              li.dataset.cp = f.properties.postcode || ''; li.dataset.city = f.properties.city || '';
              li.addEventListener('mousedown', function (e) { e.preventDefault(); acPick(li); });
              list.appendChild(li);
            });
            list.hidden = !list.children.length; adr.setAttribute('aria-expanded', String(!list.hidden));
            if (!list.children.length && !manual) { var eb2 = errBox(adr); if (eb2) { eb2.textContent = 'Nous ne trouvons pas cette adresse. Vérifiez l’orthographe ou ajoutez le numéro et la rue.'; } manBtn.hidden = false; }
          }).catch(acClose);
      }, 250);
    });
    adr.addEventListener('keydown', function (e) {
      var items = list.children;
      if (list.hidden || !items.length) { return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); acI = (acI + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        for (var k = 0; k < items.length; k++) { items[k].setAttribute('aria-selected', String(k === acI)); }
      } else if (e.key === 'Enter' && acI >= 0) { e.preventDefault(); e.stopPropagation(); acPick(items[acI]); }
      else if (e.key === 'Escape') { acClose(); }
    }, true);
    adr.addEventListener('blur', function () { setTimeout(acClose, 150); });

    show(0);
    est.addEventListener('submit', function (e) {
      e.preventDefault();
      if (est.querySelector('[name="website"]').value) { return; }
      if (!validStep(cur)) { return; }
      var btn = est.querySelector('button[type="submit"]');
      btn.disabled = true;
      estStatus.textContent = 'Envoi en cours…'; estStatus.className = 'form-status';
      var g = function (n) {
        if (manual) {
          if (n === 'cp') { return (est.elements.cp_manuel.value || '').trim(); }
          if (n === 'ville') { return (est.elements.ville_manuel.value || '').trim(); }
          if (n === 'adresse') { return (est.elements.adresse.value || '').trim() + ', ' + (est.elements.cp_manuel.value || '').trim() + ' ' + (est.elements.ville_manuel.value || '').trim(); }
        }
        var el = est.elements[n]; return el ? (el.value || '').trim() : '';
      };
      var exc = Array.prototype.map.call(est.querySelectorAll('input[name="exc"]:checked'), function (x) { return x.value; });
      if (g('exc_note')) { exc.push('Précision : ' + g('exc_note')); }
      var isMaison = g('type') === 'Maison';
      var specs = Array.prototype.map.call(est.querySelectorAll('input[name="spec"]:checked'), function (x) { return x.value; });
      var lines = [
        "DEMANDE D'ESTIMATION (simulateur)",
        'Type : ' + g('type'), 'Adresse : ' + g('adresse'),
        'Surface : ' + g('surface') + ' m²' + (isMaison ? ' · Terrain : ' + g('terrain') + ' m²' : ''), 'Pièces : ' + g('pieces') + ' · Chambres : ' + g('chambres'),
        (isMaison ? 'Niveaux : ' + g('niveaux') + ' · ' + g('mitoyennete') : 'Étage : ' + g('etage') + ' (immeuble de ' + g('etages') + ' étages)'),
        'Construction : ' + (g('annee') || 'non précisé'), 'État : ' + g('etat'), 'DPE : ' + (g('dpe') || 'non précisé'),
        'Atouts exceptionnels : ' + (exc.join(', ') || 'aucun'),
        'Spécificités : ' + (specs.join(', ') || 'aucune'),
        'Prix souhaité : ' + (g('prix') ? g('prix') + ' €' : 'non précisé'),
        'Projet de vente : ' + g('delai'), 'Civilité : ' + (g('civilite') || 'non précisée')
      ];
      var fields = [
        { name: 'firstname', value: g('prenom') }, { name: 'lastname', value: g('nom') },
        { name: 'email', value: g('email') }, { name: 'message', value: lines.join('\n') }
      ];
      fields.push({ name: 'phone', value: g('telephone') });
      var payload = { fields: fields, context: { pageUri: location.href, pageName: document.title } };
      var sheetP = Promise.resolve(null);
      if (SHEET_URL) {
        var row = { id: 'EST-' + Date.now().toString(36).toUpperCase(), date: new Date().toISOString(), civilite: g('civilite'), prenom: g('prenom'), nom: g('nom'), email: g('email'), telephone: g('telephone'), type: g('type'), adresse: g('adresse'), cp: g('cp'), ville: g('ville'), surface: g('surface'), terrain: g('terrain'), niveaux: g('niveaux'), mitoyennete: g('mitoyennete'), dpe: g('dpe'), exceptionnel: exc.join(', '), pieces: g('pieces'), chambres: g('chambres'), etage: g('etage'), etages: g('etages'), annee: g('annee'), etat: g('etat'), specs: specs.join(', '), prix: g('prix'), delai: g('delai') };
        pendingId = row.id; wantMail = false; estStatus.textContent = ''; startWait();
        sheetP = Promise.race([
          fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(row) }).then(function (r) { return r.json(); }),
          new Promise(function (res) { setTimeout(function () { res(null); }, 120000); })
        ]).catch(function () { return null; });
      }
      var hubP = fetch(HUBSPOT_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return true; });
      Promise.all([hubP, sheetP])
        .then(function (res) {
          if (window.fbq && getConsent().ads) { window.fbq('track', 'Lead', { content_name: 'estimation' }); }
          if (window.gtag && getConsent().audience) { window.gtag('event', 'generate_lead', { form: 'estimation' }); }
          if (wantMail) { return; }
          var s = res[1];
          if (s && s.ok && s.id && s.t) { location.href = '/fiche?id=' + encodeURIComponent(s.id) + '&t=' + encodeURIComponent(s.t); return; }
          stopWait(); est.hidden = true;
          var t = document.getElementById('estim-thanks');
          t.hidden = false; t.focus();
        })
        .catch(function () { if (wantMail) { return; } stopWait(); est.hidden = false; estStatus.textContent = "L'envoi a échoué. Merci de réessayer dans un instant."; estStatus.className = 'form-status err'; })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ===== Consentement cookies (conforme CNIL : refuser aussi simple qu'accepter) ===== */
  var KEY = 'immodrim_consent';
  var banner = document.getElementById('cookie-banner');
  var prefs = document.getElementById('cookie-prefs');
  var chkAudience = document.getElementById('pref-audience');
  var chkAds = document.getElementById('pref-ads');

  function getConsent() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) { return { set: false, audience: false, ads: false }; }
      var c = JSON.parse(raw);
      if (!c.expires || Date.now() > c.expires) { localStorage.removeItem(KEY); return { set: false, audience: false, ads: false }; }
      return { set: true, audience: !!c.audience, ads: !!c.ads };
    } catch (err) { return { set: false, audience: false, ads: false }; }
  }
  function saveConsent(audience, ads) {
    var expires = Date.now() + CONFIG.consentMonths * 30 * 24 * 3600 * 1000;
    try { localStorage.setItem(KEY, JSON.stringify({ audience: audience, ads: ads, expires: expires })); } catch (err) { /* stockage indisponible */ }
    banner.hidden = true;
    applyConsent({ audience: audience, ads: ads });
  }
  function loadScript(src) {
    var s = document.createElement('script');
    s.src = src; s.async = true;
    document.head.appendChild(s);
  }
  var loaded = { ga: false, meta: false };
  function applyConsent(c) {
    if (c.audience && CONFIG.ga4Id && !loaded.ga) {
      loaded.ga = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', CONFIG.ga4Id, { anonymize_ip: true });
      loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CONFIG.ga4Id));
    }
    if (c.ads && CONFIG.metaPixelId && !loaded.meta) {
      loaded.meta = true;
      (function (f, b, e, v, n, t, s) {
        if (f.fbq) { return; }
        n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) { f._fbq = n; }
        n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
        t = b.createElement(e); t.async = true; t.src = v;
        s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', CONFIG.metaPixelId);
      window.fbq('track', 'PageView');
    }
  }
  function openSettings() {
    var c = getConsent();
    chkAudience.checked = c.audience;
    chkAds.checked = c.ads;
    banner.hidden = false;
    var h = banner.querySelector('h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }

  if (banner) {
    var current = getConsent();
    if (current.set) { applyConsent(current); } else { banner.hidden = false; }

    document.getElementById('cookie-accept').addEventListener('click', function () { saveConsent(true, true); });
    document.getElementById('cookie-refuse').addEventListener('click', function () { saveConsent(false, false); });
    document.getElementById('cookie-custom').addEventListener('click', function () {
      var hidden = prefs.hidden;
      prefs.hidden = !hidden;
      this.setAttribute('aria-expanded', String(hidden));
    });
    document.getElementById('cookie-save').addEventListener('click', function () {
      saveConsent(chkAudience.checked, chkAds.checked);
    });
    document.querySelectorAll('[data-cookie-settings]').forEach(function (el) {
      el.addEventListener('click', function (e) { e.preventDefault(); prefs.hidden = false; openSettings(); });
    });
  }

  /* ===== Conversion « rendez-vous » : clic vers l'agenda de prise de rendez-vous (uniquement si l'utilisateur a accepté les cookies concernés).
     On mesure le clic, pas la confirmation du rendez-vous (l'agenda est chez Google). ===== */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="calendar.app.google"]') : null;
    if (!a) { return; }
    var c = getConsent();
    if (window.fbq && c.ads) { window.fbq('track', 'Schedule', { content_name: 'prise-rdv', page: location.pathname }); }
    if (window.gtag && c.audience) { window.gtag('event', 'prise_rdv_clic', { page: location.pathname }); }
  });

  /* Blocs qui s'animent à l'apparition (barres, étapes) */
  (function () {
    var els = document.querySelectorAll('[data-inview]');
    if (!els.length) { return; }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window) || reduce) {
      els.forEach(function (el) { el.classList.add('inview'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('inview'); io.unobserve(e.target); } });
    }, { threshold: 0.25 });
    els.forEach(function (el) { io.observe(el); });
  })();
})();

(function(){
  if(!document.body.classList.contains('home')) return;
  var h=document.querySelector('.site-header'); if(!h) return;
  function f(){ h.classList.toggle('scrolled', window.scrollY>40); }
  f(); window.addEventListener('scroll', f, {passive:true});
})();

(function(){
  var tl=document.querySelector('[data-timeline]'); if(!tl) return;
  var items=tl.querySelectorAll('li');
  function f(){
    var r=tl.getBoundingClientRect(), vh=window.innerHeight, mid=vh*0.6;
    var p=Math.min(1,Math.max(0,(mid-r.top)/r.height)); tl.style.setProperty('--p',p);
    items.forEach(function(li){ li.classList.toggle('on', li.getBoundingClientRect().top<mid); });
  }
  f(); window.addEventListener('scroll',f,{passive:true}); window.addEventListener('resize',f);
})();

(function(){
  var t=document.querySelector('[data-tabs]');
  if(t){
    var tabs=[].slice.call(t.querySelectorAll('.tab')), panels=[].slice.call(t.querySelectorAll('.tab-panel')), cur=0, timer=null;
    var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(i){cur=i;tabs.forEach(function(b,k){var on=k===i;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;panels[k].hidden=!on;var bar=b.querySelector('i');bar.style.animation='none';void bar.offsetWidth;bar.style.animation='';});}
    function stop(){t.classList.add('paused');clearInterval(timer);}
    function start(){if(reduce)return;timer=setInterval(function(){show((cur+1)%tabs.length);},5000);}
    tabs.forEach(function(b,i){b.addEventListener('click',function(){stop();show(i);});b.addEventListener('keydown',function(e){if(e.key==='ArrowDown'||e.key==='ArrowRight'){stop();show((i+1)%tabs.length);tabs[cur].focus();}if(e.key==='ArrowUp'||e.key==='ArrowLeft'){stop();show((i+tabs.length-1)%tabs.length);tabs[cur].focus();}});});
    if(reduce){t.classList.add('paused');} else { if('IntersectionObserver' in window){new IntersectionObserver(function(es,o){if(es[0].isIntersecting){start();o.disconnect();}}).observe(t);} else start(); }
  }
  var d=document.querySelector('[data-docs]');
  if(d){
    var bar=document.querySelector('[data-docs-bar]'),cnt=document.querySelector('[data-docs-count]'),boxes=d.querySelectorAll('input');
    function upd(){var n=d.querySelectorAll('input:checked').length;cnt.textContent=n;bar.style.width=(n/boxes.length*100)+'%';}
    boxes.forEach(function(b){b.addEventListener('change',upd);});upd();
  }
})();
