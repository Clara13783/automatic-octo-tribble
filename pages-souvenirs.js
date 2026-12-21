// cinéstar : les nouvelles, notre liste et la capsule.

// ---------- Les nouvelles ----------
let jourVu = null, brouillon = null;
PAGES.nouvelles = {
  charger: async () => {
    const d = await appeler('voir_nouvelles', { p_jour: jourVu || aujourdhui() });
    await chargerLiens(d.liste.map(n => n.chemin));
    return d;
  },
  dessiner: d => {
    const auj = aujourdhui(), jour = jourVu || auj, jours = [...new Set([auj, ...d.jours])];
    const postee = jour !== auj || d.liste.some(n => n.membre === etat.moi);
    return `<h1>Les nouvelles</h1><div class="puces">${jours.map(j => `<button data-a="jour" data-v="${j}" aria-pressed="${j === jour}">${nomDuJour(j)}</button>`).join('')}</div>
    ${postee ? '' : `<div class="pile">${boutonPhoto('Poster ma photo du jour', 'nouvelle')}</div>`}
    ${d.liste.map(n => `<article class="carte image">${image(n.chemin, n.phrase || 'Photo du jour')}<div class="rang dedans">${rond(n.membre)}<div><b>${prenom(n.membre)}</b>${n.phrase ? `<div>${esc(n.phrase)}</div>` : ''}</div>${n.membre === etat.moi ? `<button class="lien petit" data-a="oterNouvelle" data-v="${n.id}">Supprimer</button>` : ''}</div></article>`).join('')
      || `<p class="rien">${jour === auj ? 'Personne n’a encore posté aujourd’hui. Lance-toi !' : 'Pas de photo ce jour-là.'}</p>`}`;
  },
};
actions.jour = async j => { jourVu = j === aujourdhui() ? null : j; await ouvrirPage('nouvelles', true); };
actions.oterNouvelle = id => {
  const n = donnees.liste.find(x => x.id === id);
  confirmer('Supprimer ta photo ?', 'Elle disparaîtra pour tout le groupe.', async () => {
    await appeler('supprimer_nouvelle', { p_id: id });
    await sb.storage.from('photos').remove([n.chemin]);
    await ouvrirPage('nouvelles', true);
  });
};
fichiers.nouvelle = async ([f]) => {
  brouillon = await reduire(f, 1600);
  ouvrir(`<h2>Ta photo du jour</h2><form class="pile" id="nouvelle"><img class="photo arrondie" src="${URL.createObjectURL(brouillon)}" alt="Ta photo">
  <label class="champ">Une petite phrase<input id="phrase" type="text" maxlength="140" autocomplete="off" placeholder="Facultatif"></label><p class="erreur" role="alert"></p>
  <button class="btn">Poster</button><button type="button" class="btn clair" data-a="fermer">Annuler</button></form>`);
};
envois.nouvelle = async f => {
  const chemin = await envoyer('nouvelles', brouillon);
  await appeler('publier_nouvelle', { p_jour: aujourdhui(), p_chemin: chemin, p_phrase: f.querySelector('#phrase').value });
  brouillon = null; jourVu = null; feuille.close();
  await ouvrirPage('nouvelles', true); annoncer('C’est posté !');
};

// ---------- Notre liste ----------
let vientDeCocher = null;
PAGES.liste = {
  charger: async () => { const d = await appeler('voir_idees'); await chargerLiens(d.map(i => i.photo)); return d; },
  dessiner: d => {
    const n = d.filter(i => i.faite_le).length;
    return `<h1>Notre liste</h1><p class="doux">${n} ${n > 1 ? 'faites' : 'faite'}, ${d.length - n} à vivre</p>
    <form class="ajout" id="idee"><input id="texte" type="text" maxlength="80" placeholder="Une idée à faire ensemble" aria-label="Nouvelle idée" autocomplete="off" required><button class="btn" aria-label="Ajouter">+</button></form>
    ${d.map(carteIdee).join('') || '<p class="rien">Votre liste est vide. Quelle est votre première envie ?</p>'}`;
  },
};
const carteIdee = i => {
  const boutons = !i.faite_le ? '' : (i.photo ? '' : `<label class="mini choix">Ajouter une photo<input type="file" accept="image/*" data-f="souvenir" data-v="${i.id}"></label>`)
    + (i.sur_map ? '' : `<button class="mini" data-a="ideeSurMap" data-v="${i.id}">Ajouter à la map</button>`);
  return `<article class="carte image ${i.faite_le ? 'faite' : ''} ${vientDeCocher === i.id ? 'joie' : ''}"><div class="rang dedans">
  <button class="coche" data-a="cocher" data-v="${i.id}" aria-pressed="${!!i.faite_le}" aria-label="Fait : ${esc(i.texte)}"><span>${icone('ok')}</span></button>
  <div><b>${esc(i.texte)}</b><div class="doux petit">${i.faite_le ? 'Fait : ' + joli(i.faite_le).toLowerCase() : 'Idée de ' + prenom(i.par)}</div></div>
  ${!i.faite_le && i.par === etat.moi ? `<button class="lien petit" data-a="oterIdee" data-v="${i.id}">Supprimer</button>` : ''}</div>
  ${i.photo ? image(i.photo, 'Souvenir : ' + i.texte) : ''}${boutons ? `<div class="boutons">${boutons}</div>` : ''}</article>`;
};
envois.idee = async f => { await appeler('ajouter_idee', { p_texte: f.querySelector('#texte').value }); await ouvrirPage('liste', true); };
actions.cocher = async id => {
  const faite = !donnees.find(i => i.id === id).faite_le;
  await appeler('cocher_idee', { p_id: id, p_faite: faite, p_aujourdhui: aujourdhui() });
  vientDeCocher = faite ? id : null; await ouvrirPage('liste', true); vientDeCocher = null;
  if (faite) annoncer('Et un souvenir de plus !');
};
actions.oterIdee = id => confirmer('Supprimer cette idée ?', 'Elle disparaîtra pour tout le groupe.', async () => { await appeler('supprimer_idee', { p_id: id }); await ouvrirPage('liste', true); });
actions.ideeSurMap = id => { const i = donnees.find(x => x.id === id); feuilleRecherche({ idee: i.id, jour: i.faite_le, titre: i.texte }); };
fichiers.souvenir = async ([f], id) => {
  annoncer('Envoi de la photo…');
  const chemin = await envoyer('souvenirs', await reduire(f, 1600));
  await appeler('photo_idee', { p_id: id, p_chemin: chemin });
  await ouvrirPage('liste', true); annoncer('Souvenir enregistré');
};

// ---------- La capsule ----------
let capsuleOuverte = null;
PAGES.capsule = {
  charger: async () => {
    const d = await appeler('voir_capsule'), derniere = d.ouvertes[0];
    // La première visite après l'ouverture montre la fête, sur chaque téléphone.
    if (derniere && memoire.lire('capsuleVue') !== derniere.id && Date.now() - new Date(derniere.ouverte_le) < 6048e5) capsuleOuverte = derniere.id;
    if (capsuleOuverte) {
      d.photos = await appeler('photos_capsule', { p_id: capsuleOuverte }) || [];
      await chargerLiens(d.photos.map(p => p.chemin), 'capsule');
    }
    await chargerLiens((d.programmes || []).map(p => p.chemin), 'capsule');
    return d;
  },
  dessiner: d => capsuleOuverte ? vueOuverte(d) : d.commence_le ? vueCodes(d) : vueFermee(d),
};
const vueOuverte = d => {
  const fete = memoire.lire('capsuleVue') !== capsuleOuverte && capsuleOuverte === d.ouvertes[0]?.id;
  if (fete) { memoire.ecrire('capsuleVue', capsuleOuverte); setTimeout(feter, 100); }
  return `<div class="centre"><h1>${fete ? 'Elle est ouverte !' : 'Vos souvenirs'}</h1><p class="doux">${pluriel(d.photos.length, 'souvenir')} rien que pour vous</p></div>
  <div class="grille ${fete ? 'fete' : ''}">${d.photos.map((p, k) => `<button data-a="grande" data-v="${esc(p.chemin)}" style="--d:${Math.min(k, 14) * .12}s" aria-label="Agrandir la photo de ${prenom(p.membre)}">${image(p.chemin, '', true)}</button>`).join('')}</div>
  <div class="pile"><button class="btn clair" data-a="refermer">Voir la nouvelle capsule</button></div>`;
};
const vueCodes = d => {
  const moi = d.entrees.find(e => e.membre === etat.moi);
  return `<h1>On est réunies !</h1><p class="doux">Entrez le morceau de chacune, sur un ou plusieurs téléphones.</p>
  ${moi ? `<div class="carte centre"><span class="doux">Ton morceau</span><div class="morceau">${esc(d.mon_code)}</div></div>` : '<p class="carte">Tu es arrivée après le début : regarde tes amies ouvrir la capsule.</p>'}
  ${d.entrees.map(e => `<div class="carte rang">${rond(e.membre)}<div><b>${prenom(e.membre)}</b>${e.entre ? `<div class="petit fait">${e.distance ? 'Envoyé à distance' : 'Morceau entré'}</div>` : ''}</div>${e.entre ? `<span class="valide">${icone('ok')}</span>` : `<form class="essai" data-e="morceau" data-v="${e.membre}"><input type="text" inputmode="numeric" pattern="[0-9]{3}" maxlength="3" placeholder="000" title="3 chiffres" aria-label="Morceau de ${prenom(e.membre)}" autocomplete="off" required><button class="mini">Entrer</button></form>`}</div>`).join('')}
  <div class="pile">${d.a_trois ? '<button class="btn" data-a="aTrois">Ouvrir sans celle qui manque</button>' : ''}
  ${moi && !moi.entre ? '<button class="btn clair" data-a="aDistance">Je suis absente : envoyer mon morceau</button>' : ''}
  <button class="btn clair" data-a="annulerOuverture">Annuler l’ouverture</button></div>
  <p class="doux petit" style="margin-top:14px">S’il ne manque qu’une amie et qu’elle ne répond pas, vous pourrez ouvrir sans elle au bout de 24 h.</p>`;
};
const vueFermee = d => {
  const liste = d.programmes || [], prets = liste.filter(p => p.chemin), attente = liste.filter(p => !p.chemin);
  const pourQui = p => p.pour ? (p.pour.includes(etat.moi) && p.pour.length === 1 ? 'pour toi' : 'pour ' + p.pour.map(x => x === etat.moi ? 'toi' : prenom(x)).join(', ')) : 'pour toutes';
  return `<div class="centre"><h1>La capsule</h1></div>
  ${prets.map(p => `<button class="carte rang large ${dejaVus().includes(p.id) ? '' : 'neuf'}" data-a="ouvrirSouvenir" data-v="${p.id}">${rond(p.membre)}<div><b>${dejaVus().includes(p.id) ? 'Souvenir' : 'À ouvrir : un souvenir'} de ${prenom(p.membre)}</b><div class="doux petit">${pourQui(p)}, depuis le ${moment(p.ouvre_le)}</div></div></button>`).join('')}
  <div class="centre"><div class="boite">${DESSINS.boite}</div><div class="gros rouge">${d.nombre}</div>
  <b>${d.nombre > 1 ? 'souvenirs vous attendent' : d.nombre ? 'souvenir vous attend' : 'souvenir pour le moment'}</b><p class="doux">Personne ne peut les voir avant l’ouverture, même pas toi.</p></div>
  <div class="pile">${boutonPhoto('Déposer des photos ou vidéos', 'capsule', '', true).replace('accept="image/*"', 'accept="image/*,video/*"')}${d.nombre ? '<button class="btn clair" data-a="reunies">On est réunies</button>' : ''}</div>
  ${attente.length ? `<h2 class="sous">Avec une date</h2>${attente.map(p => `<div class="carte rang">${rond(p.membre)}<div><b>${moment(p.ouvre_le)}</b><div class="doux petit">De ${p.membre === etat.moi ? 'toi' : prenom(p.membre)}, ${pourQui(p)}</div></div>${icone('capsule')}</div>`).join('')}` : ''}
  ${d.ouvertes.length ? `<h2 class="sous">Déjà ouvertes</h2>${d.ouvertes.map(o => `<button class="carte rang large" data-a="revoir" data-v="${o.id}"><div><b>${joli(versTexte(new Date(o.ouverte_le)))}</b><div class="doux petit">${pluriel(o.nombre, 'souvenir')}</div></div></button>`).join('')}` : ''}`;
};
const moment = t => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
actions.ouvrirSouvenir = async id => {
  const p = donnees.programmes.find(x => x.id === id), neuf = !dejaVus().includes(id);
  memoire.ecrire('souvenirsVus', JSON.stringify([...new Set([...dejaVus(), id])].slice(-400)));
  ouvrir(`<h2>De ${p.membre === etat.moi ? 'toi' : prenom(p.membre)}</h2>${image(p.chemin, 'Souvenir')}<div class="pile"><button class="btn clair" data-a="fermer">Fermer</button></div>`);
  if (neuf) feter();
  await ouvrirPage('capsule', true);
};
const suiteOuverture = async r => { if (r.ouverte) capsuleOuverte = r.id; await ouvrirPage('capsule', true); };
const MAX_VIDEO = 50 * 1024 * 1024, EXTENSIONS = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
let aDeposer = [];
fichiers.capsule = async liste => {
  const videos = liste.filter(f => f.type.startsWith('video/'));
  if (videos.some(f => !EXTENSIONS[f.type])) throw Object.assign(new Error('Ce format de vidéo n’est pas accepté. Essaie en MP4.'), { clair: true });
  if (videos.some(f => f.size > MAX_VIDEO)) throw Object.assign(new Error('Vidéo trop lourde : 50 Mo maximum, soit environ 30 secondes.'), { clair: true });
  if (liste.length > 20) throw Object.assign(new Error('20 fichiers maximum à la fois.'), { clair: true });
  aDeposer = liste;
  const demain = new Date(); demain.setDate(demain.getDate() + 1);
  ouvrir(`<h2>${pluriel(liste.length, 'souvenir')} à déposer</h2><form class="pile" id="depot">
  <fieldset><legend>Ça s’ouvre quand ?</legend><div class="duo" style="width:100%"><label><input type="radio" name="quand" value="reunion" checked><span>On est réunies</span></label><label><input type="radio" name="quand" value="date"><span>À une date</span></label></div></fieldset>
  <label class="champ siDate">Le jour et l’heure<input id="ouvreLe" type="datetime-local" value="${versTexte(demain)}T18:00"></label>
  <fieldset><legend>Qui pourra l’ouvrir ?</legend><div class="duo" style="width:100%"><label><input type="radio" name="qui" value="toutes" checked><span>Tout le monde</span></label><label><input type="radio" name="qui" value="choix"><span>Je choisis</span></label></div>
  <div class="siChoix">${etat.membres.filter(m => m.id !== etat.moi).map(m => `<label class="qui"><input type="checkbox" name="pour" value="${m.id}"><span>${esc(m.prenom)}</span></label>`).join('') || '<p class="doux">Tes amies ne sont pas encore dans le groupe.</p>'}</div></fieldset>
  <p class="doux petit">Une fois déposé, tu ne pourras plus le reprendre avant l’ouverture.</p><p class="erreur" role="alert"></p><button class="btn">Déposer</button><button type="button" class="btn clair" data-a="fermer">Annuler</button></form>`);
};
envois.depot = async f => {
  const val = n => f.querySelector(`[name=${n}]:checked`).value, clair = t => Object.assign(new Error(t), { clair: true });
  const quand = val('quand') === 'date' ? new Date(f.querySelector('#ouvreLe').value) : null;
  if (quand && !(quand > new Date())) throw clair('Choisis une date et une heure à venir.');
  const pour = val('qui') === 'choix' ? [...f.querySelectorAll('[name=pour]:checked')].map(c => c.value) : null;
  if (pour && !pour.length) throw clair('Choisis au moins une amie.');
  await appeler('voir_calendrier'); // Vérifie que la base est à jour avant tout envoi.
  const id = donnees.id, chemins = [], rates = [];
  for (const [k, x] of aDeposer.entries()) {
    annoncer(`Dépôt ${k + 1} sur ${aDeposer.length}…`);
    try { chemins.push(x.type.startsWith('video/') ? await envoyer(id, x, 'capsule', etat.moi, EXTENSIONS[x.type]) : await envoyer(id, await reduire(x, 1600), 'capsule')); } catch (e) { console.error(e); rates.push(x); }
  }
  if (chemins.length) await appeler('deposer_souvenirs', { p_chemins: chemins, p_pour: pour, p_ouvre_le: quand?.toISOString() ?? null });
  aDeposer = rates; await ouvrirPage('capsule', true);
  if (rates.length) throw clair(`${pluriel(rates.length, 'fichier')} pas encore envoyé${rates.length > 1 ? 's' : ''}. Touche « Déposer » pour réessayer.`);
  feuille.close(); annoncer('C’est bien à l’abri !');
};
envois.morceau = async f => suiteOuverture(await appeler('entrer_morceau', { p_membre: f.dataset.v, p_code: f.querySelector('input').value }));
actions.reunies = async () => { await appeler('commencer_ouverture'); await ouvrirPage('capsule', true); };
actions.annulerOuverture = async () => { await appeler('annuler_ouverture'); await ouvrirPage('capsule', true); };
actions.aDistance = async () => suiteOuverture(await appeler('envoyer_mon_morceau'));
actions.aTrois = async () => suiteOuverture(await appeler('ouvrir_a_trois'));
actions.revoir = async id => { capsuleOuverte = id; await ouvrirPage('capsule', true); };
actions.refermer = async () => { capsuleOuverte = null; await ouvrirPage('capsule', true); };
actions.grande = c => ouvrir(`${image(c)}<div class="pile"><button class="btn clair" data-a="fermer">Fermer</button></div>`);
const feter = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const f = document.createElement('div'); f.className = 'pluie'; f.setAttribute('aria-hidden', 'true');
  const etoile = 'M0-10L2.900-3.500L10-3L4.500 1.800L6.300 9L0 5L-6.300 9L-4.500 1.800L-10-3L-2.900-3.500Z';
  f.innerHTML = '<div class="eclat"></div>' + Array.from({ length: 80 }, (_, k) => `<svg viewBox="-11 -11 22 22" style="left:${Math.random() * 97}%;width:${16 + Math.random() * 18}px;--x:${Math.random() * 160 - 80}px;--r:${Math.random() * 1000 - 500}deg;animation-delay:${Math.random() * 2}s"><path d="${k % 2 ? DESSINS.erable : etoile}" fill="${['#f0b548', '#c4486c', '#6bbdc3', '#f3b9c9'][k % 4]}"/></svg>`).join('');
  document.body.append(f); navigator.vibrate?.([80, 60, 80, 60, 200]); setTimeout(() => f.remove(), 6500);
};
