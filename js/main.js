(function () {
  'use strict';

  /* ── Header transparent → opaque au scroll ── */
  var header = document.getElementById('site-header');
  window.addEventListener('scroll', function () {
    header.classList.toggle('scrolled', window.scrollY > 60);
  }, { passive: true });

  /* ── Mobile menu ── */
  var burgerBtn     = document.getElementById('burger-btn');
  var mobileMenu    = document.getElementById('mobile-menu');
  var mobileOverlay = document.getElementById('mobile-overlay');
  var closeBtn      = document.getElementById('mobile-menu-close');

  function openMenu() {
    mobileMenu.classList.add('open');
    mobileOverlay.classList.add('open');
    mobileMenu.setAttribute('aria-hidden', 'false');
    mobileOverlay.setAttribute('aria-hidden', 'false');
    burgerBtn.classList.add('open');
    burgerBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  function closeMenu() {
    mobileMenu.classList.remove('open');
    mobileOverlay.classList.remove('open');
    mobileMenu.setAttribute('aria-hidden', 'true');
    mobileOverlay.setAttribute('aria-hidden', 'true');
    burgerBtn.classList.remove('open');
    burgerBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  burgerBtn.addEventListener('click', function () {
    mobileMenu.classList.contains('open') ? closeMenu() : openMenu();
  });
  closeBtn.addEventListener('click', closeMenu);
  mobileOverlay.addEventListener('click', closeMenu);
  mobileMenu.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', closeMenu);
  });

  /* ── Scroll reveal + cascade (stagger) ── */
  function applyStaggerDelays(el) {
    var kids = el.children, step = 70, d = 0;
    for (var i = 0; i < kids.length; i++) {
      kids[i].style.setProperty('--d', d);
      d += step;
    }
  }
  document.querySelectorAll('.stagger').forEach(applyStaggerDelays);

  var animEls = document.querySelectorAll('.reveal, .stagger');
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    animEls.forEach(function (el) { obs.observe(el); });
  } else {
    animEls.forEach(function (el) { el.classList.add('visible'); });
  }

  /* ── Smooth scroll sur les liens anchor ── */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var target = document.querySelector(this.getAttribute('href'));
      if (target) {
        e.preventDefault();
        var offset = header.offsetHeight + 12;
        var top = target.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: top, behavior: 'smooth' });
      }
    });
  });

  /* ── Horaires : statut ouvert/fermé en direct + jour surligné ── */
  var schedules = {
    /* clés = jour JS (0 = dimanche … 6 = samedi), minutes depuis minuit */
    kiosque:   { 0:[1110,1290], 1:null,        2:[1110,1290], 3:[1110,1290], 4:[1110,1290], 5:[1110,1320], 6:[1110,1320] },
    livraison: { 0:null,        1:null,        2:null,        3:null,        4:[1110,1290], 5:[1110,1350], 6:[1110,1350] },
    camion:    { 0:[1110,1290], 1:null,        2:null,        3:null,        4:null,        5:null,        6:[1110,1290] }
  };
  var dayNames = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  function fmtMin(m) { var h = Math.floor(m / 60), mm = m % 60; return h + 'h' + (mm < 10 ? '0' + mm : mm); }

  (function liveHours() {
    var now = new Date(), day = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();

    document.querySelectorAll('.place-badge').forEach(function (badge) {
      var sched = schedules[badge.dataset.place];
      if (!sched) return;
      var slot = sched[day];
      var open = slot && mins >= slot[0] && mins < slot[1];
      badge.classList.remove('is-open', 'is-closed');

      if (open) {
        badge.classList.add('is-open');
        badge.innerHTML = '<span class="dot"></span>Ouvert · jusqu’à ' + fmtMin(slot[1]);
      } else {
        badge.classList.add('is-closed');
        var label = 'Fermé';
        for (var i = 0; i <= 7; i++) {
          var d = (day + i) % 7, s = sched[d];
          if (i === 0 && s && mins < s[0]) { label = 'Fermé · ouvre à ' + fmtMin(s[0]); break; }
          if (i >= 1 && s) {
            label = (i === 1 ? 'Fermé · ouvre demain ' : 'Fermé · ouvre ' + dayNames[d] + ' ') + fmtMin(s[0]);
            break;
          }
        }
        badge.innerHTML = '<span class="dot"></span>' + label;
      }
    });

    document.querySelectorAll('.place-hours li[data-d="' + day + '"]').forEach(function (li) {
      li.classList.add('today');
    });
  })();

})();

/* ============================================================
   DISTRIBUTEURS — liste + recherche + "autour de moi"

   ► POUR AJOUTER UN DISTRIBUTEUR : copie une ligne ci-dessous.
     nom   : le nom affiché sur la carte
     ville : ville (sert à la recherche)
     cp    : code postal (sert aussi à la recherche)
     adr   : adresse complète, affichée et utilisée pour l'itinéraire
     lat / lng : coordonnées GPS — servent au tri "le plus proche".
                 Pour les obtenir : Google Maps > clic droit sur le point
                 > le premier élément du menu copie "50.4312, 2.6489".
                 Si tu n'as pas encore les coordonnées, laisse lat/lng à null :
                 le distributeur reste listé et cherchable, il ne sera juste
                 pas trié par distance.
   ============================================================ */
var DISTRIBUTEURS = [
  /* --- ⚠ EMPLACEMENTS PROVISOIRES — À CONFIRMER PAR LE CLIENT ⚠ ---
     Communes réelles du secteur avec coordonnées de centre-ville, mises ici
     pour visualiser et tester la section avec un volume réaliste.
     AVANT MISE EN LIGNE : confirmer quelles communes ont réellement un
     distributeur, puis remplacer "adr" par l'adresse exacte (rue + n°)
     et "lat"/"lng" par les coordonnées du distributeur lui-même. */
  { nom: 'Distributeur Béthune',              ville: 'Béthune',              cp: '62400', adr: 'Béthune (62400)',              lat: 50.5303, lng: 2.6407 },
  { nom: 'Distributeur Bruay-la-Buissière',   ville: 'Bruay-la-Buissière',   cp: '62700', adr: 'Bruay-la-Buissière (62700)',   lat: 50.4839, lng: 2.5470 },
  { nom: 'Distributeur Nœux-les-Mines',       ville: 'Nœux-les-Mines',       cp: '62290', adr: 'Nœux-les-Mines (62290)',       lat: 50.4797, lng: 2.6636 },
  { nom: 'Distributeur Barlin',               ville: 'Barlin',               cp: '62620', adr: 'Barlin (62620)',               lat: 50.4553, lng: 2.6144 },
  { nom: 'Distributeur Bully-les-Mines',      ville: 'Bully-les-Mines',      cp: '62160', adr: 'Bully-les-Mines (62160)',      lat: 50.4453, lng: 2.7256 },
  { nom: 'Distributeur Sains-en-Gohelle',     ville: 'Sains-en-Gohelle',     cp: '62114', adr: 'Sains-en-Gohelle (62114)',     lat: 50.4425, lng: 2.6889 },
  { nom: 'Distributeur Houdain',              ville: 'Houdain',              cp: '62150', adr: 'Houdain (62150)',              lat: 50.4544, lng: 2.5406 },
  { nom: 'Distributeur Divion',               ville: 'Divion',               cp: '62460', adr: 'Divion (62460)',               lat: 50.4692, lng: 2.5111 },
  { nom: 'Distributeur Auchel',               ville: 'Auchel',               cp: '62260', adr: 'Auchel (62260)',               lat: 50.5050, lng: 2.4736 },
  { nom: 'Distributeur Lillers',              ville: 'Lillers',              cp: '62190', adr: 'Lillers (62190)',              lat: 50.5631, lng: 2.4842 },
  { nom: 'Distributeur Isbergues',            ville: 'Isbergues',            cp: '62330', adr: 'Isbergues (62330)',            lat: 50.6236, lng: 2.4553 },
  { nom: 'Distributeur Aire-sur-la-Lys',      ville: 'Aire-sur-la-Lys',      cp: '62120', adr: 'Aire-sur-la-Lys (62120)',      lat: 50.6383, lng: 2.3969 },
  { nom: 'Distributeur Beuvry',               ville: 'Beuvry',               cp: '62660', adr: 'Beuvry (62660)',               lat: 50.5233, lng: 2.6867 },
  { nom: 'Distributeur Vermelles',            ville: 'Vermelles',            cp: '62980', adr: 'Vermelles (62980)',            lat: 50.4767, lng: 2.7561 },
  { nom: 'Distributeur Douvrin',              ville: 'Douvrin',              cp: '62138', adr: 'Douvrin (62138)',              lat: 50.5081, lng: 2.8264 },
  { nom: 'Distributeur Liévin',               ville: 'Liévin',               cp: '62800', adr: 'Liévin (62800)',               lat: 50.4222, lng: 2.7761 },
  { nom: 'Distributeur Lens',                 ville: 'Lens',                 cp: '62300', adr: 'Lens (62300)',                 lat: 50.4292, lng: 2.8318 },
  { nom: 'Distributeur Carvin',               ville: 'Carvin',               cp: '62220', adr: 'Carvin (62220)',               lat: 50.4936, lng: 2.9578 },
  { nom: 'Distributeur Hénin-Beaumont',       ville: 'Hénin-Beaumont',       cp: '62110', adr: 'Hénin-Beaumont (62110)',       lat: 50.4139, lng: 2.9522 },
  { nom: 'Distributeur Arras',                ville: 'Arras',                cp: '62000', adr: 'Arras (62000)',                lat: 50.2910, lng: 2.7778 },
  { nom: 'Distributeur Saint-Pol-sur-Ternoise', ville: 'Saint-Pol-sur-Ternoise', cp: '62130', adr: 'Saint-Pol-sur-Ternoise (62130)', lat: 50.3800, lng: 2.3372 },
  { nom: 'Distributeur Fruges',               ville: 'Fruges',               cp: '62310', adr: 'Fruges (62310)',               lat: 50.5122, lng: 2.1339 },
  { nom: 'Distributeur Montreuil-sur-Mer',    ville: 'Montreuil-sur-Mer',    cp: '62170', adr: 'Montreuil-sur-Mer (62170)',    lat: 50.4650, lng: 1.7639 }
];

(function () {
  var listEl   = document.getElementById('distribList');
  var statusEl = document.getElementById('distribStatus');
  var geoBtn   = document.getElementById('distribGeo');
  var searchEl = document.getElementById('distribSearch');
  var moreWrap = document.getElementById('distribMore');
  if (!listEl) return;

  var userPos = null;

  function distanceKm(a, b, c, d) {
    var R = 6371, toRad = Math.PI / 180;
    var dLat = (c - a) * toRad, dLng = (d - b) * toRad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(a * toRad) * Math.cos(c * toRad) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function formatDist(km) {
    return km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1).replace('.', ',') + ' km';
  }

  var expanded = false;
  var animateToggle = false;

  /* Nombre de cartes repliées = 2 rangées pleines.
     On lit le nombre de colonnes réellement calculé par la grille (il change
     selon la largeur), pour ne jamais laisser une rangée incomplète. */
  function visibleCount() {
    var cols = getComputedStyle(listEl).gridTemplateColumns.split(' ').filter(Boolean).length;
    return Math.max(2, cols) * 2;
  }

  /* Mise en avant du distributeur le plus proche, une fois la position connue */
  var nearEl = document.createElement('div');
  nearEl.className = 'distrib-nearest';
  nearEl.hidden = true;
  nearEl.setAttribute('aria-live', 'polite');
  listEl.parentNode.insertBefore(nearEl, listEl);

  function showNearest(d) {
    nearEl.hidden = !d || d.km == null;
    if (nearEl.hidden) return;
    var maps = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d.lat + ',' + d.lng);
    nearEl.innerHTML =
      '<div><p>Le plus proche de toi</p><h3>' + d.nom + '</h3>' +
      '<span>' + formatDist(d.km) + ' à vol d\'oiseau · ' + d.adr + '</span></div>' +
      '<a href="' + maps + '" target="_blank" rel="noopener">Y aller →</a>';
  }

  function render() {
    var q = (searchEl.value || '').trim().toLowerCase();

    var items = DISTRIBUTEURS.filter(function (d) {
      if (!q) return true;
      return (d.ville + ' ' + d.cp + ' ' + d.nom + ' ' + d.adr).toLowerCase().indexOf(q) !== -1;
    }).map(function (d) {
      var copy = Object.assign({}, d);
      copy.km = (userPos && d.lat != null && d.lng != null)
        ? distanceKm(userPos.lat, userPos.lng, d.lat, d.lng)
        : null;
      return copy;
    });

    if (userPos) {
      items.sort(function (x, y) {
        if (x.km == null) return 1;
        if (y.km == null) return -1;
        return x.km - y.km;
      });
    }

    showNearest(userPos && items[0]);

    if (!items.length) {
      statusEl.textContent = '';
      listEl.innerHTML = '<div class="distrib-empty">Aucun distributeur trouvé pour « ' +
        q.replace(/[<>&]/g, '') + ' ». Essaie une autre ville ou un code postal.</div>';
      return;
    }

    if (userPos) {
      statusEl.textContent = items.length + ' distributeur' + (items.length > 1 ? 's' : '') +
        ', du plus proche au plus loin.';
    } else if (q) {
      statusEl.textContent = items.length + ' distributeur' + (items.length > 1 ? 's' : '') + ' trouvé' +
        (items.length > 1 ? 's' : '') + ' pour « ' + q + ' ».';
    } else {
      statusEl.textContent = items.length + ' distributeurs ouverts 24h/24. ' +
        'Clique sur « Autour de moi » pour voir les plus proches.';
    }

    var visible = visibleCount();
    var hidden  = Math.max(0, items.length - visible);
    var shown   = (expanded || !hidden) ? items : items.slice(0, visible);
    var wasVisible = listEl.__shownCount || 0;
    var doAnimate = animateToggle;
    animateToggle = false;

    listEl.innerHTML = shown.map(function (d, i) {
      var dest = (d.lat != null && d.lng != null) ? (d.lat + ',' + d.lng) : d.adr;
      var maps = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest);
      // Au clic "voir plus/réduire" : seules les cartes nouvellement visibles
      // entrent en fondu, avec un léger décalage — pas de flash sur toute la grille.
      var isNew = doAnimate && i >= Math.min(wasVisible, shown.length);
      var animAttr = isNew ? ' class="distrib-card is-entering" style="animation-delay:' + ((i - wasVisible) * 45) + 'ms"' : ' class="distrib-card"';
      return '<article' + animAttr + '>' +
        '<div class="distrib-card-top">' +
          '<h3>' + d.nom + '</h3>' +
          (d.km != null ? '<span class="distrib-dist">' + formatDist(d.km) + '</span>' : '') +
        '</div>' +
        '<p class="distrib-addr">' + d.adr + '</p>' +
        '<div class="distrib-tags">' +
          '<span class="distrib-tag">24h/24 · 7j/7</span>' +
          '<span class="distrib-tag">Chaude en 3 min</span>' +
          '<span class="distrib-tag">CB &amp; sans contact</span>' +
        '</div>' +
        '<a class="distrib-route" href="' + maps + '" target="_blank" rel="noopener">Itinéraire →</a>' +
      '</article>';
    }).join('');
    listEl.__shownCount = shown.length;

    listEl.classList.toggle('is-clipped', !expanded && hidden > 0);

    if (!hidden) {
      moreWrap.innerHTML = '';
    } else if (!expanded) {
      moreWrap.innerHTML = '<button type="button" class="distrib-more-btn">' +
        'Voir les ' + hidden + ' autres distributeurs' +
        '<span class="chev" aria-hidden="true">▾</span></button>';
    } else {
      moreWrap.innerHTML = '<button type="button" class="distrib-more-btn is-open">' +
        'Réduire la liste<span class="chev" aria-hidden="true">▴</span></button>';
    }
  }

  geoBtn.addEventListener('click', function () {
    if (!navigator.geolocation) {
      statusEl.textContent = "La géolocalisation n'est pas disponible sur ce navigateur. Tape ta ville dans la recherche.";
      return;
    }
    geoBtn.disabled = true;
    statusEl.textContent = 'Recherche de ta position…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      userPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      geoBtn.disabled = false;
      expanded = false;
      render();
    }, function () {
      geoBtn.disabled = false;
      statusEl.textContent = "Impossible de te localiser. Tape ta ville ou ton code postal ci-dessus.";
    }, { timeout: 8000 });
  });

  searchEl.addEventListener('input', function () { expanded = false; render(); });

  // Bouton "voir plus / réduire" (délégation : le bouton est re-créé à chaque rendu)
  moreWrap.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.distrib-more-btn') : null;
    if (!btn) return;
    var collapsing = expanded;
    expanded = !expanded;
    animateToggle = true;
    render();
    if (collapsing) {
      document.getElementById('distributeur').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  // Le nombre de colonnes change avec la largeur : on recalcule le repli
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 150);
  });

  render();
})();

/* ── Formulaire Événementiel : bascule date unique / plusieurs jours ── */
(function () {
  var multiDay    = document.getElementById('evtMultiDay');
  var singleInput = document.getElementById('evtDate');
  var rangeInputs = document.getElementById('evtDateRangeInputs');
  var label       = document.getElementById('evtDateLabel');
  if (!multiDay) return;

  function sync() {
    var isMulti = multiDay.checked;
    singleInput.hidden = isMulti;
    rangeInputs.hidden = !isMulti;
    label.textContent = isMulti ? 'Dates de l\'événement' : 'Date de l\'événement';
  }
  multiDay.addEventListener('change', sync);
  sync();
})();

/* ── Formulaire Événementiel : ouvre la messagerie avec le message pré-rempli ── */
(function () {
  var form = document.getElementById('evtForm');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nom = form.nom.value.trim();
    var email = form.email.value.trim();
    var tel = form.telephone.value.trim();
    var personnes = form.personnes.value.trim();
    var message = form.message.value.trim();

    var dateLine;
    if (form.plusieursJours.checked) {
      var debut = form.dateDebut.value;
      var fin = form.dateFin.value;
      dateLine = (debut || fin)
        ? 'Dates de l\'événement : du ' + (debut || '?') + ' au ' + (fin || '?')
        : null;
    } else {
      var date = form.date.value;
      dateLine = date ? 'Date de l\'événement : ' + date : null;
    }

    var lines = [
      'Nom : ' + nom,
      'Email : ' + email,
      tel ? 'Téléphone : ' + tel : null,
      dateLine,
      personnes ? 'Nombre de personnes : ' + personnes : null,
      '',
      message
    ].filter(function (l) { return l !== null; }).join('\n');

    var subject = 'Demande événementiel — ' + nom;
    var mailto = 'mailto:contact@pizzafamily.fr'
      + '?subject=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(lines);
    window.location.href = mailto;
  });
})();

/* ── Bouton de la bannière : descend au localisateur et lance la géolocalisation ── */
(function () {
  var btn = document.getElementById('heroGeo');
  var geo = document.getElementById('distribGeo');
  if (!btn || !geo) return;
  btn.addEventListener('click', function () {
    document.getElementById('distributeur').scrollIntoView({ behavior: 'smooth', block: 'start' });
    geo.click();
  });
})();

/* ── Bloc Facebook : flèches de défilement ── */
document.querySelectorAll('.social-arrow').forEach(function (arrow) {
  arrow.addEventListener('click', function () {
    var rail = arrow.closest('.social-section').querySelector('.social-scroll');
    rail.scrollBy({ left: Number(arrow.dataset.dir) * rail.clientWidth * 0.7, behavior: 'smooth' });
  });
});

/* ── Mobile : invite à choisir une section, jusqu'au premier défilement ── */
(function () {
  var hint = document.querySelector('.tab-hint');
  var bar = document.querySelector('.tabbar');
  if (!hint || !bar || window.scrollY > 40) return;
  function stop() {
    hint.classList.remove('show');
    bar.classList.remove('is-hinting');
    clearTimeout(start);
    window.removeEventListener('scroll', onScroll);
  }
  function onScroll() { if (window.scrollY > 40) stop(); }
  var start = setTimeout(function () {
    hint.classList.add('show');
    bar.classList.add('is-hinting');
  }, 900);
  window.addEventListener('scroll', onScroll, { passive: true });
  bar.addEventListener('click', stop);
})();

/* ---- Recrutement : candidature envoyée par la messagerie du visiteur ---- */
(function () {
  var form = document.getElementById('jobForm');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    function v(n) { return form.elements[n].value.trim(); }
    var body = [
      'Nom : ' + v('nom'),
      'Téléphone : ' + v('telephone'),
      'Email : ' + v('email'),
      'Ville : ' + (v('ville') || '-'),
      'Poste souhaité : ' + v('poste'),
      'Disponibilités : ' + (v('disponibilites') || '-'),
      'Permis B : ' + (form.elements.permis.checked ? 'oui' : 'non'),
      '',
      v('message'),
      '',
      'Fichiers à joindre à cet email : ' + (Array.from(form.querySelectorAll('input[type="file"]'))
        .map(function (i) { return i.files[0] && i.files[0].name; }).filter(Boolean).join(', ') || 'CV et lettre de motivation')
    ].join('\n');
    window.location.href = 'mailto:pizzafamily62@gmail.com'
      + '?subject=' + encodeURIComponent('Candidature - ' + v('poste') + ' - ' + v('nom'))
      + '&body=' + encodeURIComponent(body);
  });
})();

/* ---- Recrutement : nom du fichier choisi ---- */
document.querySelectorAll('.job-upload input').forEach(function (input) {
  input.addEventListener('change', function () {
    var span = input.parentNode.querySelector('[data-file]');
    span.textContent = input.files[0] ? '✓ ' + input.files[0].name : 'Ajouter un fichier';
  });
});
