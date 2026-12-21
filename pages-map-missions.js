// cinéstar : la map et les missions secrètes.

// ---------- La map ----------
let carte = null, vueCarte = { centre: [30, 8], zoom: 1 }, brouillonLieu = null, trouves = [];
const point = l => `<span class="point ${l.jour ? '' : 'reve'}"></span>`;
PAGES.map = {
  charger: async () => { const d = await appeler('voir_lieux'); await chargerLiens(d.flatMap(l => l.photos)); return d; },
  dessiner: d => `<h1>La map</h1><p class="legende petit"><span class="point"></span>On y est allées <span class="point reve"></span>On en rêve</p>
    <div id="carte"></div><div class="pile"><button class="btn" data-a="ajouterLieu">Ajouter un endroit</button></div>
    ${d.map(l => `<button class="carte rang large" data-a="lieu" data-v="${l.id}">${point(l)}<div><b>${esc(l.nom)}</b><div class="doux petit">${l.jour ? joli(l.jour) : 'On en rêve'}</div></div></button>`).join('')
      || '<p class="rien">Ajoutez un endroit où vous êtes allées, ou dont vous rêvez.</p>'}`,
  apres: d => {
    carte = L.map('carte', { minZoom: 1, worldCopyJump: true, zoomControl: false, attributionControl: false }).setView(vueCarte.centre, vueCarte.zoom);
    L.control.zoom({ zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(carte);
    L.control.attribution({ prefix: false }).addTo(carte);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(carte);
    for (const l of d) L.marker([l.lat, l.lon], { title: l.nom, alt: l.nom, icon: L.divIcon({ className: 'epingle', iconSize: [44, 44], html: point(l) }) }).addTo(carte).on('click', () => actions.lieu(l.id));
    carte.on('moveend', () => { const c = carte.getCenter(); vueCarte = { centre: [c.lat, c.lng], zoom: carte.getZoom() }; });
  },
  quitter: () => { carte?.remove(); carte = null; },
};
const feuilleRecherche = (base = {}) => {
  brouillonLieu = base; trouves = [];
  ouvrir(`<h2>C’est où ?</h2><form class="ajout" id="chercher"><input id="ou" type="text" maxlength="80" placeholder="Ville, pays, adresse…" aria-label="Endroit" autocomplete="off" required><button class="btn">OK</button></form><p class="erreur" role="alert"></p><div id="trouves"></div>
  <div class="pile"><button class="btn clair" data-a="fermer">Fermer</button></div>`);
};
actions.ajouterLieu = () => feuilleRecherche();
envois.chercher = async f => {
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q: f.querySelector('#ou').value, format: 'jsonv2', limit: 5, 'accept-language': 'fr' }), { referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!r.ok) throw new Error('recherche ' + r.status);
  trouves = await r.json();
  $('#trouves').innerHTML = trouves.map((t, k) => `<button class="carte rang large" data-a="choisirLieu" data-v="${k}"><div><b>${esc(nomTrouve(t))}</b><div class="doux petit">${esc(t.display_name)}</div></div></button>`).join('') || '<p class="rien">Rien trouvé. Essaie avec le nom de la ville.</p>';
};
const nomTrouve = t => t.name || t.display_name.split(',')[0];
actions.choisirLieu = k => {
  const t = trouves[k], nom = nomTrouve(t);
  feuilleLieu({ ...brouillonLieu, nom: (brouillonLieu.titre ? `${brouillonLieu.titre} (${nom})` : nom).slice(0, 80), lat: +t.lat, lon: +t.lon, membres: etat.membres.map(m => m.id) });
};
const feuilleLieu = l => {
  brouillonLieu = l;
  ouvrir(`<h2>${l.id ? 'Modifier' : 'Nouvel endroit'}</h2><form class="pile" id="lieu"><label class="champ">Nom<input id="nomLieu" type="text" maxlength="80" value="${esc(l.nom)}" autocomplete="off" required></label>
  <div class="duo"><label><input type="radio" name="genre" value="visite" ${l.jour ? 'checked' : ''}><span>On y est allées</span></label><label class="reve"><input type="radio" name="genre" value="reve" ${l.jour ? '' : 'checked'}><span>On en rêve</span></label></div>
  <div class="siVisite"><label class="champ">Quand ?<input id="jourLieu" type="date" max="${aujourdhui()}" value="${l.jour || aujourdhui()}"></label>
  <fieldset><legend>Qui était là ?</legend>${etat.membres.map(m => `<label class="qui"><input type="checkbox" name="membres" value="${m.id}" ${l.membres.includes(m.id) ? 'checked' : ''}><span>${esc(m.prenom)}</span></label>`).join('')}</fieldset>
  <label class="champ">Ajouter des photos (10 maximum)<input id="photosLieu" type="file" accept="image/*" multiple></label></div>
  <p class="erreur" role="alert"></p><button class="btn">Enregistrer</button><button type="button" class="btn clair" data-a="fermer">Annuler</button></form>`);
};
envois.lieu = async f => {
  const l = brouillonLieu, visite = f.querySelector('[name=genre]:checked').value === 'visite', jour = f.querySelector('#jourLieu').value;
  if (visite && !jour) throw Object.assign(new Error('Choisis une date.'), { clair: true });
  const photos = [];
  if (visite) for (const p of [...f.querySelector('#photosLieu').files].slice(0, 10)) { annoncer('Envoi des photos…'); photos.push(await envoyer('lieux', await reduire(p, 1600))); }
  await appeler('enregistrer_lieu', { p_id: l.id || null, p_nom: f.querySelector('#nomLieu').value, p_lat: l.lat, p_lon: l.lon, p_jour: visite ? jour : null,
    p_membres: [...f.querySelectorAll('[name=membres]:checked')].map(c => c.value), p_photos: photos, p_idee: l.idee || null });
  vueCarte = { centre: [l.lat, l.lon], zoom: Math.max(vueCarte.zoom, 5) };
  feuille.close(); await ouvrirPage('map', true); annoncer('C’est sur la map !');
};
actions.lieu = id => {
  const l = donnees.find(x => x.id === id);
  ouvrir(`<div class="rang">${point(l)}<div><h2>${esc(l.nom)}</h2><p class="doux">${l.jour ? joli(l.jour) : 'On en rêve'}</p></div></div>
  ${l.membres.length ? `<div class="presentes">${l.membres.map(m => `<span>${rond(m)}${prenom(m)}</span>`).join('')}</div>` : ''}${l.photos.map(p => image(p, l.nom)).join('')}
  <div class="pile"><button class="btn" data-a="modifierLieu" data-v="${l.id}">${l.jour ? 'Modifier ou ajouter des photos' : 'On y est allées !'}</button>${l.par === etat.moi ? `<button class="btn clair" data-a="oterLieu" data-v="${l.id}">Supprimer</button>` : ''}<button class="btn clair" data-a="fermer">Fermer</button></div>`);
};
actions.modifierLieu = id => { const l = donnees.find(x => x.id === id); feuilleLieu({ ...l, jour: l.jour || aujourdhui(), membres: l.jour ? l.membres : etat.membres.map(m => m.id) }); };
actions.oterLieu = id => confirmer('Supprimer cet endroit ?', 'Il disparaîtra de la map pour tout le groupe.', async () => { await appeler('supprimer_lieu', { p_id: id }); await ouvrirPage('map', true); });

// ---------- Missions secrètes ----------
let voirRevelations = false;
const RESULTAT = { reussie: 'Mission réussie', demasquee: 'Démasquée' };
const retour = '<button class="btn clair" data-a="aller" data-v="accueil">Retour à l’accueil</button>';
const enveloppe = (texte, boutons) => `<div class="centre"><h1>Mission secrète</h1><div class="boite">${DESSINS.enveloppe}</div>${texte}</div><div class="pile">${boutons}${retour}</div>`;
PAGES.mission = {
  charger: () => appeler('ma_mission'),
  dessiner: d => {
    if (d.attente) return enveloppe(`<p>Les missions commenceront quand vous serez ${etat.places} dans le groupe.</p>`, '');
    if (d.revelations.length && (d.revelee || voirRevelations)) return `<h1>Les révélations</h1><p class="doux">Semaine du ${joli(d.semaine_revelee).toLowerCase()}</p>
      ${d.revelations.map(r => `<article class="carte"><div class="rang">${rond(r.agente)}<div><b>${prenom(r.agente)}</b> avait pour cible <b>${prenom(r.cible)}</b></div></div><p class="texteMission">${esc(r.mission)}</p><b class="petit ${r.statut === 'reussie' ? 'fait' : 'rouge'}">${RESULTAT[r.statut] || 'Pas terminée'}</b></article>`).join('')}
      <div class="pile">${d.revelee ? '<p class="doux centre">Nouvelle enveloppe lundi !</p>' : '<button class="btn" data-a="maMission">Revenir à ma mission</button>'}${retour}</div>`;
    const plus = (d.revelations.length ? '<button class="btn clair" data-a="revelations">Les dernières révélations</button>' : '') + '<button class="btn clair" data-a="proposerMission">Inventer une mission</button>';
    if (!d.cible) return enveloppe('<p>Ta première enveloppe arrive lundi.</p>', plus);
    if (memoire.lire('enveloppe') !== etat.moi + d.semaine) return enveloppe('<b>Pour tes yeux seulement</b><p class="doux">Vérifie que personne ne regarde ton écran.</p>', `<button class="btn" data-a="decacheter">Ouvrir l’enveloppe</button>${plus}`);
    const suite = d.statut === 'en cours'
      ? `<button class="btn" data-a="finir" data-v="reussie">Mission réussie</button><button class="btn clair" data-a="finir" data-v="demasquee">Elle m’a démasquée</button>${d.changee ? '' : '<button class="btn clair" data-a="autreMission">Changer de mission (1 fois)</button>'}`
      : `<div class="carte" style="margin:0"><b>${d.statut === 'reussie' ? `Bien joué, agente ${prenom(etat.moi)} !` : 'Aïe, démasquée !'}</b><div class="doux petit">Le secret est gardé jusqu’à dimanche 18 h.</div></div><button class="btn clair" data-a="finir" data-v="en cours">Je me suis trompée</button>`;
    return `<h1>Ta mission</h1><p class="doux">À accomplir avant dimanche 18 h.</p><article class="carte lettre"><div class="rang">${rond(d.cible, 'grand')}<div><span class="doux petit">Ta cible</span><h2>${prenom(d.cible)}</h2></div></div><p class="ordre">${esc(d.mission)}</p><p class="doux petit">Elle ne doit se douter de rien.</p></article><div class="pile">${suite}${plus}${retour}</div>`;
  },
};
actions.decacheter = async () => { memoire.ecrire('enveloppe', etat.moi + donnees.semaine); await ouvrirPage('mission', true); };
actions.finir = async s => { await appeler('finir_mission', { p_statut: s }); await ouvrirPage('mission', true); };
actions.autreMission = async () => { await appeler('changer_mission'); await ouvrirPage('mission', true); };
actions.revelations = async () => { voirRevelations = true; await ouvrirPage('mission', true); };
actions.maMission = async () => { voirRevelations = false; await ouvrirPage('mission', true); };
actions.proposerMission = () => ouvrir(`<h2>Inventer une mission</h2><p class="doux">Elle sera tirée au sort une semaine. Il faut pouvoir la faire à distance.</p><form class="pile" id="inventer"><label class="champ">La mission<input id="texteMission" type="text" minlength="5" maxlength="140" placeholder="Lui faire…" autocomplete="off" required></label><p class="erreur" role="alert"></p><button class="btn">Ajouter</button><button type="button" class="btn clair" data-a="fermer">Fermer</button></form>`);
envois.inventer = async f => { await appeler('ajouter_mission', { p_texte: f.querySelector('#texteMission').value }); feuille.close(); annoncer('Mission ajoutée au chapeau !'); };
