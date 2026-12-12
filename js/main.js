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
  /* Adresses fournies par le client, classées d'ouest en est depuis Aubin-Saint-Vaast.
     lat / lng : position approchée, utilisée seulement pour le tri « autour de moi ».
     « fiche » ouvre la fiche Google de la machine ; sans elle, l'itinéraire va à l'adresse écrite. */
  { nom: 'Distributeur Aubin-Saint-Vaast', ville: 'Aubin-Saint-Vaast', cp: '62140', adr: '253 Route Nationale, 62140 Aubin-Saint-Vaast', lat: 50.39113, lng: 1.97368, fiche: '5704680820724212569' },
  { nom: 'Distributeur Hesdin-la-Forêt', ville: 'Hesdin-la-Forêt', cp: '62140', adr: '11 Avenue de Boulogne, 62140 Hesdin-la-Forêt', lat: 50.3715, lng: 2.02984, fiche: '1530382122622494721' },
  { nom: 'Distributeur Le Boisle', ville: 'Le Boisle', cp: '80150', adr: '48 Route Nationale, 80150 Le Boisle', lat: 50.2737, lng: 1.98608, fiche: '3468597741714922623' },
  { nom: 'Distributeur Fontaine-l’Étalon', ville: 'Fontaine-l’Étalon', cp: '62390', adr: 'Arrêt de bus de la mairie, Rue Principale, 62390 Fontaine-l’Étalon', lat: 50.30492, lng: 2.06394 },
  { nom: 'Distributeur Le Parcq', ville: 'Le Parcq', cp: '62770', adr: '22 Route Nationale, 62770 Le Parcq', lat: 50.37868, lng: 2.09782, fiche: '621489680962430178' },
  { nom: 'Distributeur Auchy-lès-Hesdin', ville: 'Auchy-lès-Hesdin', cp: '62770', adr: '2 Rue d’Hesdin, 62770 Auchy-lès-Hesdin', lat: 50.39648, lng: 2.103, fiche: '602195767194179920' },
  { nom: 'Distributeur Blangy-sur-Ternoise', ville: 'Blangy-sur-Ternoise', cp: '62770', adr: 'Place du Maréchal Leclerc, 62770 Blangy-sur-Ternoise', lat: 50.42264, lng: 2.17069 },
  { nom: 'Distributeur Anvin', ville: 'Anvin', cp: '62134', adr: 'Rue d’Hesdin, 62134 Anvin', lat: 50.44731, lng: 2.24803, fiche: '10100028478796083230' },
  { nom: 'Distributeur Humières', ville: 'Humières', cp: '62130', adr: '62 Route Nationale, 62130 Humières', lat: 50.39152, lng: 2.21, fiche: '10194153609681712072' },
  { nom: 'Distributeur Boubers-sur-Canche', ville: 'Boubers-sur-Canche', cp: '62270', adr: '18 Rue d’Hesdin, 62270 Boubers-sur-Canche', lat: 50.28909, lng: 2.23117, fiche: '9416097038525354633' },
  { nom: 'Distributeur Frévent', ville: 'Frévent', cp: '62270', adr: '224 Rue d’Hesdin, 62270 Frévent', lat: 50.27819, lng: 2.28076 },
  { nom: 'Distributeur Ramecourt', ville: 'Ramecourt', cp: '62130', adr: '670 Rue d’Hesdin, 62130 Ramecourt', lat: 50.37465, lng: 2.31259 },
  { nom: 'Distributeur Bailleul-aux-Cornailles', ville: 'Bailleul-aux-Cornailles', cp: '62127', adr: '1 Rue Haute, 62127 Bailleul-aux-Cornailles', lat: 50.37102, lng: 2.44384 },
  { nom: 'Distributeur La Thieuloye', ville: 'La Thieuloye', cp: '62130', adr: '41 Rue du 8 Mai, 62130 La Thieuloye', lat: 50.41448, lng: 2.42527, fiche: '2602829740411152650' },
  { nom: 'Distributeur Pernes', ville: 'Pernes', cp: '62550', adr: 'Éléphant Bleu, Avenue du Président Kennedy, 62550 Pernes', lat: 50.48341, lng: 2.40398, fiche: '13806243136677208132' },
  { nom: 'Distributeur Floringhem', ville: 'Floringhem', cp: '62550', adr: '2 Rue Amand Montois, 62550 Floringhem', lat: 50.49708, lng: 2.42587, fiche: '5667117637726269650' },
  { nom: 'Distributeur Auchel', ville: 'Auchel', cp: '62260', adr: 'Rue de Béthune, 62260 Auchel', lat: 50.50593, lng: 2.48028, fiche: '9072800785682389656' },
  { nom: 'Distributeur Lillers', ville: 'Lillers', cp: '62190', adr: '1 Rue de Verdun, 62190 Lillers', lat: 50.56023, lng: 2.48837, fiche: '7210720394305824842' },
  { nom: 'Distributeur Divion', ville: 'Divion', cp: '62460', adr: '12 Rue Achille Bodelot, 62460 Divion', lat: 50.46924, lng: 2.50765, fiche: '13401871451314881104' },
  { nom: 'Distributeur Maisnil-lès-Ruitz', ville: 'Maisnil-lès-Ruitz', cp: '62620', adr: '1 Place du 19 Mars 1962, 62620 Maisnil-lès-Ruitz', lat: 50.45418, lng: 2.58085, fiche: '14502861407938274055' },
  { nom: 'Distributeur Hersin-Coupigny', ville: 'Hersin-Coupigny', cp: '62530', adr: '140 Rue Victor Hugo, 62530 Hersin-Coupigny', lat: 50.4497, lng: 2.64225 },
  { nom: 'Distributeur Nœux-les-Mines', ville: 'Nœux-les-Mines', cp: '62290', adr: '49 Route Nationale, 62290 Nœux-les-Mines', lat: 50.48435, lng: 2.65883 },
  { nom: 'Distributeur Verquin', ville: 'Verquin', cp: '62131', adr: 'Place Roger Salengro, 62131 Verquin', lat: 50.50037, lng: 2.63676, fiche: '9885577281734619520' },
  { nom: 'Distributeur Béthune – Liebaut', ville: 'Béthune', cp: '62400', adr: '99 Rue du Bois Dérodé, 62400 Béthune', lat: 50.51767, lng: 2.63041 },
  { nom: 'Distributeur Béthune – Rue de Lille', ville: 'Béthune', cp: '62400', adr: '918 Rue de Lille, 62400 Béthune', lat: 50.52398, lng: 2.65368, fiche: '1548176995106514139' },

  /* --- Prochaines installations (modèle à remplir) ---
     Quand la machine est posée : remplace la ligne par nom, ville, cp, adr, lat, lng
     comme au-dessus, et supprime « bientot: true ». */
  { nom: 'Nouveau distributeur', ville: '', cp: '', adr: 'Adresse à venir', lat: null, lng: null, bientot: true },
  { nom: 'Nouveau distributeur', ville: '', cp: '', adr: 'Adresse à venir', lat: null, lng: null, bientot: true },
  { nom: 'Nouveau distributeur', ville: '', cp: '', adr: 'Adresse à venir', lat: null, lng: null, bientot: true },
  { nom: 'Nouveau distributeur', ville: '', cp: '', adr: 'Adresse à venir', lat: null, lng: null, bientot: true },
  { nom: 'Nouveau distributeur', ville: '', cp: '', adr: 'Adresse à venir', lat: null, lng: null, bientot: true }
];

(function () {
  var listEl   = document.getElementById('distribList');
  var statusEl = document.getElementById('distribStatus');
  var geoBtn   = document.getElementById('distribGeo');
  var searchEl = document.getElementById('distribSearch');
  var moreWrap = document.getElementById('distribMore');
  if (!listEl) return;

  var userPos = null;
  var searchPos = null;   // commune ou code postal tapé : { lat, lng, label }

  /* Position d'un code postal ou d'une commune (API publique geo.api.gouv.fr).
     Résout null si la saisie n'est pas un lieu reconnu. */
  var placeCache = {};
  function simplify(s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/\bste\b/g, 'sainte').replace(/\bst\b/g, 'saint');
  }
  function locate(q) {
    var isCp = /^\d{5}$/.test(q);
    if (!isCp && (/\d/.test(q) || q.length < 3)) return Promise.resolve(null);
    if (q in placeCache) return Promise.resolve(placeCache[q]);
    var url = 'https://geo.api.gouv.fr/communes?fields=nom,centre,population&' +
      (isCp ? 'codePostal=' + q : 'boost=population&limit=5&nom=' + encodeURIComponent(q));
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (list) {
      if (!isCp) list = list.filter(function (c) { return simplify(c.nom) === simplify(q); }).slice(0, 1);
      var place = null;
      if (list.length) {
        // plusieurs communes partagent le code postal : la plus peuplée sert de repère
        var main = list.sort(function (a, b) { return (b.population || 0) - (a.population || 0); })[0];
        place = { lat: main.centre.coordinates[1], lng: main.centre.coordinates[0],
                  label: isCp ? main.nom + ' (' + q + ')' : main.nom };
      }
      placeCache[q] = place;
      return place;
    });
  }

  // « de Lens » mais « d’Arras »
  function de(label) {
    return (/^[aeiouyàâéèêîïôûh]/i.test(label) ? 'd’' : 'de ') + label;
  }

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

  function showNearest(d, title) {
    nearEl.hidden = !d || d.km == null;
    if (nearEl.hidden) return;
    var maps = d.fiche
      ? 'https://www.google.com/maps?cid=' + d.fiche
      : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(d.adr + ', France');
    nearEl.innerHTML =
      '<div><p>' + title + '</p><h3>' + d.nom + '</h3>' +
      '<span>' + formatDist(d.km) + ' à vol d\'oiseau · ' + d.adr + '</span></div>' +
      '<a href="' + maps + '" target="_blank" rel="noopener">Y aller →</a>';
  }

  function render() {
    var q = (searchEl.value || '').trim().toLowerCase();

    // Un lieu reconnu classe tous les distributeurs par distance, sans filtrer par texte
    var from = searchPos || userPos;

    var items = DISTRIBUTEURS.filter(function (d) {
      if (searchPos) return !d.bientot;
      if (!q) return true;
      return (d.ville + ' ' + d.cp + ' ' + d.nom + ' ' + d.adr).toLowerCase().indexOf(q) !== -1;
    }).map(function (d) {
      var copy = Object.assign({}, d);
      copy.km = (from && d.lat != null && d.lng != null)
        ? distanceKm(from.lat, from.lng, d.lat, d.lng)
        : null;
      return copy;
    });

    if (from) {
      items.sort(function (x, y) {
        if (x.km == null) return 1;
        if (y.km == null) return -1;
        return x.km - y.km;
      });
    }

    showNearest(from && items[0], searchPos
      ? 'Le plus proche ' + de(searchPos.label.replace(/[<>&]/g, ''))
      : 'Le plus proche de toi');

    if (!items.length) {
      statusEl.textContent = '';
      listEl.innerHTML = '<div class="distrib-empty">Aucun distributeur trouvé pour « ' +
        q.replace(/[<>&]/g, '') + ' ». Tape le nom complet de ta commune ou ton code postal.</div>';
      return;
    }

    if (searchPos) {
      statusEl.textContent = 'Du plus proche au plus loin ' + de(searchPos.label) + ' (distances à vol d\'oiseau).';
    } else if (userPos) {
      statusEl.textContent = items.length + ' distributeur' + (items.length > 1 ? 's' : '') +
        ', du plus proche au plus loin.';
    } else if (q) {
      statusEl.textContent = items.length + ' distributeur' + (items.length > 1 ? 's' : '') + ' trouvé' +
        (items.length > 1 ? 's' : '') + ' pour « ' + q + ' ».';
    } else {
      var ouverts = items.filter(function (d) { return !d.bientot; }).length;
      statusEl.textContent = ouverts + ' distributeurs ouverts 24h/24. ' +
        'Clique sur « Autour de moi » pour voir les plus proches.';
    }

    var visible = visibleCount();
    var hidden  = Math.max(0, items.length - visible);
    var shown   = (expanded || !hidden) ? items : items.slice(0, visible);
    var wasVisible = listEl.__shownCount || 0;
    var doAnimate = animateToggle;
    animateToggle = false;

    listEl.innerHTML = shown.map(function (d, i) {
      var dest = d.adr + ', France';
      // « fiche » : identifiant de la fiche Google Pizza Family ; sinon itinéraire vers l'adresse
      var maps = d.fiche
        ? 'https://www.google.com/maps?cid=' + d.fiche
        : 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest);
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
        (d.bientot
          ? '<span class="soon-badge">Bientôt</span>'
          : '<a class="distrib-route" href="' + maps + '" target="_blank" rel="noopener">Itinéraire →</a>') +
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
      searchPos = null;
      searchEl.value = '';
      searchSeq++;
      geoBtn.disabled = false;
      expanded = false;
      render();
    }, function () {
      geoBtn.disabled = false;
      statusEl.textContent = "Impossible de te localiser. Tape ta ville ou ton code postal ci-dessus.";
    }, { timeout: 8000 });
  });

  var searchTimer, searchSeq = 0;
  searchEl.addEventListener('input', function () {
    var q = searchEl.value.trim();
    var seq = ++searchSeq;
    clearTimeout(searchTimer);
    expanded = false;
    searchPos = null;
    if (q) userPos = null;
    render();
    searchTimer = setTimeout(function () {
      locate(q).then(function (place) {
        if (seq !== searchSeq || !place) return;   // saisie modifiée entre-temps
        searchPos = place;
        render();
      }).catch(function () {});   // réseau indisponible : la recherche par texte reste affichée
    }, 300);
  });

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
