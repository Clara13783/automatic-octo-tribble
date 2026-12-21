// cinéstar, partie 1 : entrée dans le groupe et accueil.
const $ = s => document.querySelector(s);
const ecran = $('#ecran'), feuille = $('#feuille');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const COULEURS = ['#9c2447', '#256a71', '#9a5a08', '#6a4b8c'];
const HORS_LIGNE = 'Pas de connexion. Vérifie internet et réessaie.';

// ---------- Petits outils ----------
const memoire = {
  lire: k => { try { return localStorage.getItem(k); } catch { return null; } },
  ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
let minuterie;
const annoncer = texte => {
  const m = $('#message');
  m.textContent = texte; m.classList.add('vu');
  clearTimeout(minuterie); minuterie = setTimeout(() => m.classList.remove('vu'), 3200);
};
// Les dates sont au format AAAA-MM-JJ, selon l'heure du téléphone.
const versTexte = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const aujourdhui = () => versTexte(new Date());
const versUTC = t => { const [a, m, j] = t.split('-').map(Number); return Date.UTC(a, m - 1, j); };
const ecart = (a, b) => Math.round((versUTC(b) - versUTC(a)) / 864e5);
const joli = t => {
  const s = new Date(versUTC(t)).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return s[0].toUpperCase() + s.slice(1);
};

// ---------- Lien avec le serveur ----------
const { adresse, cle } = window.CONFIG;
const sb = cle ? supabase.createClient(adresse, cle, { auth: { detectSessionInUrl: false } }) : null;
const appeler = async (nom, args) => {
  const { data, error } = await sb.rpc(nom, args);
  if (error) throw error;
  if (data?.erreur) throw Object.assign(new Error(data.erreur), { clair: true });
  return data;
};
const enClair = e => {
  if (e.clair) return e.message;
  console.error(e);
  if (e.code === 'PGRST202') return 'Cette page arrive bientôt : la base de données doit encore être mise à jour.';
  return navigator.onLine ? 'Un souci est survenu. Réessaie dans un instant.' : HORS_LIGNE;
};
// Chaque téléphone reçoit une identité anonyme ; le serveur la relie ensuite à un prénom.
const identifier = async () => {
  const { data } = await sb.auth.getSession();
  if (data.session) return;
  const { error } = await sb.auth.signInAnonymously();
  if (error) throw error;
};

// ---------- Photos ----------
let liens = {};
const chargerLiens = async (chemins, seau = 'photos') => {
  const manquants = [...new Set(chemins)].filter(p => p && !(liens[p]?.fin > Date.now()));
  if (!manquants.length) return;
  const { data, error } = await sb.storage.from(seau).createSignedUrls(manquants, 86400);
  if (error) console.error(error);
  for (const l of data || []) if (l.signedUrl) liens[l.path] = { url: l.signedUrl, fin: Date.now() + 72e6 };
};
// Allège la photo avant l'envoi : carrée pour un profil, entière sinon. Efface aussi la position GPS.
const reduire = (fichier, max = 0) => new Promise((ok, non) => {
  const img = new Image(), url = URL.createObjectURL(fichier);
  img.onload = () => {
    const l = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas'), x = c.getContext('2d');
    if (max) {
      const r = Math.min(1, max / Math.max(l, h));
      c.width = Math.max(1, Math.round(l * r)); c.height = Math.max(1, Math.round(h * r));
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    } else {
      const t = Math.min(l, h); c.width = c.height = 512;
      x.drawImage(img, (l - t) / 2, (h - t) / 2, t, t, 0, 0, 512, 512);
    }
    URL.revokeObjectURL(url);
    c.toBlob(b => b ? ok(b) : non(new Error('photo')), 'image/jpeg', .84);
  };
  img.onerror = () => { URL.revokeObjectURL(url); non(Object.assign(new Error('Cette photo ne peut pas être lue. Essaie avec une autre.'), { clair: true })); };
  img.src = url;
});
const envoyer = async (dossier, blob, seau = 'photos', id = etat.moi, ext = 'jpg') => {
  const chemin = `${dossier}/${id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from(seau).upload(chemin, blob, { contentType: blob.type || 'image/jpeg' });
  if (error) throw error;
  return chemin;
};
const envoyerPhoto = async (id, blob) => appeler('changer_photo', { p_chemin: await envoyer('profils', blob, 'photos', id) });
const avatar = (m, i, plus = '') => {
  const url = liens[m.photo]?.url;
  return `<span class="av ${plus}" style="background:${COULEURS[i % 4]}">${url ? `<img src="${esc(url)}" alt="">` : esc([...m.prenom][0].toUpperCase())}</span>`;
};
const logo = t => `<img class="logo" src="icones/logo.svg" alt="" width="${t}" height="${t}">`;
const ICONES = {
  accueil: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', nouvelles: '<rect x="3" y="6" width="18" height="14" rx="4"/><circle cx="12" cy="13" r="3.500"/><path d="M9 6l1-2h4l1 2"/>',
  liste: '<path d="M4 6l1.500 1.500L8 5M4 13l1.500 1.500L8 12M12 6.500h8M12 13.500h8M5 20h15"/>', capsule: '<rect x="4" y="10" width="16" height="11" rx="4"/><path d="M8 10V7.500a4 4 0 0 1 8 0V10M12 14v3"/>',
  map: '<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', ok: '<path d="M5 13l4.500 4.500L19 7.500"/>',
};
const icone = k => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>`;
const dejaVus = () => { try { return JSON.parse(memoire.lire('souvenirsVus')) || []; } catch { return []; } };
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const membre = id => etat.membres.find(m => m.id === id);
const prenom = id => esc(membre(id)?.prenom || 'une amie');
const rond = (id, plus) => { const i = etat.membres.findIndex(m => m.id === id); return i < 0 ? '' : avatar(etat.membres[i], i, plus); };
const estVideo = c => /\.(mp4|mov|webm)$/i.test(c || '');
const image = (chemin, alt = 'Photo', apercu = false) => {
  const u = liens[chemin]?.url;
  if (!u) return '<div class="photo absente">Souvenir indisponible</div>';
  if (!estVideo(chemin)) return `<img class="photo" src="${esc(u)}" alt="${esc(alt)}" loading="lazy">`;
  return apercu ? `<video class="photo" src="${esc(u)}#t=0.1" muted playsinline preload="metadata"></video><span class="lecture" aria-hidden="true">▶</span>` : `<video class="photo" src="${esc(u)}" controls playsinline preload="metadata"></video>`;
};
const nomDuJour = j => j === aujourdhui() ? 'Aujourd’hui' : j === decaler(-1) ? 'Hier' : new Date(versUTC(j)).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const boutonPhoto = (texte, action, val = '', plusieurs = false) => `<label class="btn choix">${texte}<input type="file" accept="image/*" data-f="${action}" data-v="${esc(val)}" ${plusieurs ? 'multiple' : ''}></label>`;

// ---------- Entrée ----------
const invitationRecue = () => new URLSearchParams(location.hash.slice(1)).get('invitation') || memoire.lire('invitation');
let photoChoisie = null;

const voirInscription = () => {
  photoChoisie = null;
  ecran.innerHTML = `<div class="centre" style="padding-top:14px">${logo(96).replace('class="logo"', 'class="logo" style="margin:0 auto 14px"')}<h1>Bienvenue !</h1><p class="doux">Tu es invitée dans le groupe.</p></div>
  <form class="pile" id="inscription">
    <label class="choix"><span class="av grand vide" id="apercu">+</span><span><b>Ta photo</b><br><span class="doux petit">Touche pour en choisir une</span></span><input id="photo" type="file" accept="image/*"></label>
    <label class="champ">Ton prénom<input id="prenom" type="text" maxlength="20" autocomplete="given-name" required></label>
    <label class="champ">Choisis un code à 6 chiffres<input id="code" class="code" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="new-password" title="6 chiffres" required></label>
    <label class="champ">Encore une fois, pour être sûre<input id="code2" class="code" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="new-password" title="6 chiffres" required></label>
    <p class="doux petit">Retiens bien ce code : il te servira si tu changes de téléphone.</p>
    <p class="erreur" role="alert"></p>
    <button class="btn">Entrer</button>
  </form><p class="centre"><button class="lien" data-a="connexion">J’ai déjà un compte</button></p>`;
};
const voirConnexion = () => {
  ecran.innerHTML = `<div class="centre" style="padding-top:36px">${logo(112).replace('class="logo"', 'class="logo" style="margin:0 auto 14px"')}<h1>cinéstar</h1><p class="doux">Contente de te revoir !</p></div>
  <form class="pile" id="connexion">
    <label class="champ">Ton prénom<input id="prenom" type="text" maxlength="20" autocomplete="username" required></label>
    <label class="champ">Ton code à 6 chiffres<input id="code" class="code" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="current-password" title="6 chiffres" required></label>
    <p class="erreur" role="alert"></p>
    <button class="btn">Me connecter</button>
  </form><p class="centre doux petit" style="margin-top:14px">${invitationRecue() ? '<button class="lien" data-a="inscription">C’est ma première fois</button>' : 'Première fois ? Ouvre le lien d’invitation envoyé par une amie.'}</p>`;
};

// ---------- Accueil ----------
let etat = null, vu = '';
const voirAccueil = () => {
  const { prochaine, derniere, membres, places } = etat, moi = membres.findIndex(m => m.id === etat.moi);
  let texte, dessous;
  if (prochaine) {
    const n = ecart(aujourdhui(), prochaine.jour);
    texte = n ? `<div class="gros">J-${n}</div>avant de se revoir` : '<div class="gros mots">C’est aujourd’hui !</div>';
    dessous = `<div class="carte rang"><div><b>${joli(prochaine.jour)}</b>${prochaine.par ? `<div class="doux petit">Proposé par ${esc(prochaine.par)}</div>` : ''}</div><button class="mini" data-a="date">Calendrier</button></div>`;
  } else {
    const n = derniere && ecart(derniere, aujourdhui());
    texte = n ? `<div class="gros">${n}</div>${n > 1 ? 'jours' : 'jour'} sans se voir` : '<div class="gros mots">On se voit quand ?</div>';
    dessous = `<div class="pile"><button class="btn" data-a="date">Proposer une date</button><button class="btn clair" data-a="derniere">${derniere ? 'Corriger la dernière fois' : 'Indiquer la dernière fois'}</button></div>`;
  }
  const r = resume, semaine = r && `<button class="carte rang large" data-a="aller" data-v="mission"><span class="vignette">${DESSINS.enveloppe}</span><div><b>Mission secrète</b><div class="doux petit">Une cible, une mission, chut !</div></div></button>
  <button class="carte rang large ${r.gloire ? 'neuf' : ''}" data-a="aller" data-v="gloire"><span class="vignette">${DESSINS.gloire}</span><div><b>Pas de photo, pas de gloire</b><div class="${r.gloire ? 'rouge' : 'doux'} petit">${r.gloire ? (r.gloire > 1 ? r.gloire + ' missions t’attendent !' : 'Une mission t’attend !') : 'Donne une mission à une amie'}</div></div></button>
  ${r.reunion ? '<button class="carte rang large" data-a="aller" data-v="capsule"><span class="vignette">' + DESSINS.boite + '</span><div><b>La capsule s’ouvre !</b><div class="doux petit">Entre ton morceau de code</div></div></button>' : ''}
  ${(r.a_ouvrir || []).some(id => !dejaVus().includes(id)) ? '<button class="carte rang large" data-a="aller" data-v="capsule"><span class="vignette">' + DESSINS.boite + '</span><div><b>Un souvenir s’est ouvert !</b><div class="doux petit">Va vite le découvrir</div></div></button>' : ''}
  ${r.nouvelle ? `<button class="carte image large" data-a="aller" data-v="nouvelles">${image(r.nouvelle.chemin, 'Dernière nouvelle')}<div class="rang dedans">${rond(r.nouvelle.membre)}<div><b>${prenom(r.nouvelle.membre)}</b><span class="doux petit"> · ${nomDuJour(r.nouvelle.jour)}</span>${r.nouvelle.phrase ? `<div>${esc(r.nouvelle.phrase)}</div>` : ''}</div></div></button>` : ''}`;
  ecran.innerHTML = `${entete()}
  ${liens[photoGroupe] ? `<section class="affiche">${image(photoGroupe, 'Notre groupe')}<div class="texte">${texte}</div></section>` : `<section class="scene">${DESSINS.cinema}<div class="texte">${texte}</div></section>
  <div class="centre photoGroupe"><label class="mini choix">Mettre une photo de nous<input type="file" accept="image/*" data-f="groupe"></label></div>`}${dessous}${semaine || ''}
  <section class="carte"><div class="bande">${membres.map((m, i) => `<div>${avatar(m, i)}${esc(m.prenom)}</div>`).join('')}</div>
  ${etat.invitation ? `<div style="margin-top:14px"><button class="btn clair" data-a="inviter">Inviter mes amies (${membres.length} sur ${places})</button></div>` : ''}</section>${barre()}`;
};

// ---------- Navigation ----------
const PAGES = {}, fichiers = {};
let page = 'accueil', donnees = null, resume = null;
const oublier = () => { PAGES[page]?.quitter?.(); etat = null; vu = ''; donnees = null; resume = null; page = 'accueil'; liens = {}; photoGroupe = null; groupeLu = 0; };
const entete = () => { const i = etat.membres.findIndex(m => m.id === etat.moi); return `<header class="haut">${logo(38)}<span class="marque">cinéstar</span><button data-a="profil" aria-label="Mon profil et le groupe">${avatar(etat.membres[i], i)}</button></header>`; };
const barre = () => `<nav aria-label="Menu">${[['accueil', 'Accueil'], ['nouvelles', 'Nouvelles'], ['liste', 'Liste'], ['capsule', 'Capsule'], ['map', 'Map']].map(([p, t]) => `<button data-a="aller" data-v="${p}" ${p === page || (['mission', 'calendrier', 'gloire'].includes(page) && p === 'accueil') ? 'aria-current="page"' : ''}>${icone(p)}${t}</button>`).join('')}</nav>`;
// Avec force, on rafraîchit la page affichée ; si on l'a quittée entre-temps, on ne fait rien.
const ouvrirPage = async (p, force) => {
  if (force && page !== p) return;
  if (page !== p) { PAGES[page]?.quitter?.(); page = p; vu = ''; force = true; scrollTo(0, 0); }
  if (p === 'accueil') return rafraichir(force);
  if (!vu) ecran.innerHTML = `${entete()}<p class="rien">Un instant…</p>${barre()}`;
  try {
    const d = await PAGES[p].charger();
    if (page !== p) return;
    const trace = JSON.stringify(d) + aujourdhui();
    donnees = d;
    if (!force && trace === vu) return;
    vu = trace; PAGES[p].quitter?.();
    ecran.innerHTML = entete() + PAGES[p].dessiner(d) + barre();
    PAGES[p].apres?.(d);
  } catch (e) {
    if (page !== p || vu) throw e;
    ecran.innerHTML = `${entete()}<div class="rien">${esc(enClair(e))}</div><div class="pile"><button class="btn clair" data-a="aller" data-v="${p}">Réessayer</button></div>${barre()}`;
  }
};
// ---------- Photo du groupe ----------
// Rangée dans l'espace privé, jamais dans le code du site. La plus récente s'affiche chez toutes.
let photoGroupe = null, groupeLu = 0;
const dateGroupe = c => +(c.match(/groupe-(\d+)/)?.[1] || 0);
const chargerGroupe = async membres => {
  if (Date.now() - groupeLu < 6e5) return;
  const listes = await Promise.all(membres.map(async m => {
    const { data, error } = await sb.storage.from('photos').list('souvenirs/' + m.id, { search: 'groupe-', limit: 1, sortBy: { column: 'name', order: 'desc' } });
    if (error) throw error;
    return (data || []).map(f => `souvenirs/${m.id}/${f.name}`);
  }));
  photoGroupe = listes.flat().sort((a, b) => dateGroupe(b) - dateGroupe(a))[0] || null;
  groupeLu = Date.now();
};
fichiers.groupe = async ([f]) => {
  annoncer('Envoi de la photo…');
  const chemin = `souvenirs/${etat.moi}/groupe-${Date.now()}.jpg`, ancienne = photoGroupe;
  const { error } = await sb.storage.from('photos').upload(chemin, await reduire(f, 1600), { contentType: 'image/jpeg' });
  if (error) throw error;
  if (ancienne?.startsWith(`souvenirs/${etat.moi}/`)) await sb.storage.from('photos').remove([ancienne]);
  photoGroupe = chemin; groupeLu = Date.now();
  feuille.close();
  await ouvrirPage('accueil', page === 'accueil');
  annoncer('Votre photo est à l’affiche !');
};
const rafraichir = async force => {
  const nouveau = await appeler('mon_etat', { p_aujourdhui: aujourdhui() });
  if (!nouveau) { oublier(); return false; }
  let r = null;
  if (page === 'accueil') try { r = await appeler('resume', { p_aujourdhui: aujourdhui() }); } catch (e) { if (e.code !== 'PGRST202') console.error(e); }
  if (page === 'accueil') await chargerGroupe(nouveau.membres).catch(console.error);
  await chargerLiens([...nouveau.membres.map(m => m.photo), r?.nouvelle?.chemin, photoGroupe]);
  etat = nouveau;
  if (page !== 'accueil') return true;
  resume = r;
  const trace = JSON.stringify([nouveau, r, photoGroupe]) + aujourdhui();
  if (force || trace !== vu) { vu = trace; voirAccueil(); }
  return true;
};

// ---------- Feuilles qui montent du bas ----------
const ouvrir = html => { feuille.innerHTML = html; if (!feuille.open) feuille.showModal(); };
const decaler = n => { const d = new Date(); d.setDate(d.getDate() + n); return versTexte(d); };
const feuilleDate = passe => ouvrir(`<h2>${passe ? 'La dernière fois, c’était quand ?' : 'On se retrouve quand ?'}</h2>
  <form class="pile" id="${passe ? 'derniere' : 'date'}"><label class="champ">${passe ? 'Le jour où vous vous êtes vues' : 'Le jour des retrouvailles'}<input id="jour" type="date" ${passe ? `max="${decaler(-1)}" value="${etat.derniere || ''}"` : `min="${aujourdhui()}" value="${etat.prochaine?.jour || ''}"`} required></label>
  <p class="erreur" role="alert"></p><button class="btn">Enregistrer</button>
  ${!passe && etat.prochaine ? '<button type="button" class="btn clair" data-a="annuler">Annuler ces retrouvailles</button>' : ''}<button type="button" class="btn clair" data-a="fermer">Fermer</button></form>`);
const feuilleProfil = () => {
  const i = etat.membres.findIndex(m => m.id === etat.moi), m = etat.membres[i];
  ouvrir(`<div class="rang">${avatar(m, i, 'grand')}<div><h2>${esc(m.prenom)}</h2></div></div><p class="erreur" role="alert"></p>
  <div class="pile" style="margin-top:0"><label class="btn choix" style="justify-content:center">Changer ma photo<input id="nouvellePhoto" type="file" accept="image/*"></label>
  <label class="btn clair choix">Changer la photo de l’accueil<input type="file" accept="image/*" data-f="groupe"></label>
  <button class="btn clair" data-a="sortir">Me déconnecter de ce téléphone</button><button class="btn clair" data-a="fermer">Fermer</button></div>`);
};
const lienInvitation = () => location.href.split('#')[0] + '#invitation=' + etat.invitation;

// ---------- Actions ----------
const actions = {
  connexion: voirConnexion, inscription: voirInscription,
  date: () => feuilleDate(false), derniere: () => feuilleDate(true), profil: feuilleProfil,
  fermer: () => feuille.close(),
  annuler: async () => { await appeler('annuler_date', { p_aujourdhui: aujourdhui() }); feuille.close(); await rafraichir(true); annoncer('Retrouvailles annulées'); },
  sortir: async () => {
    await appeler('quitter_appareil'); await sb.auth.signOut({ scope: 'local' });
    oublier(); feuille.close(); voirConnexion();
  },
  inviter: async () => {
    const url = lienInvitation();
    if (navigator.share) { try { await navigator.share({ title: 'cinéstar', text: 'Rejoins-nous sur cinéstar !', url }); } catch {} return; }
    try { await navigator.clipboard.writeText(url); annoncer('Lien copié. Envoie-le à tes amies.'); }
    catch { ouvrir(`<h2>Le lien d’invitation</h2><div class="pile"><input type="text" readonly value="${esc(url)}" aria-label="Lien"><button class="btn clair" data-a="fermer">Fermer</button></div>`); }
  },
};
const envois = {
  inscription: async f => {
    const code = f.querySelector('#code').value;
    if (code !== f.querySelector('#code2').value) throw Object.assign(new Error('Les deux codes sont différents.'), { clair: true });
    await identifier();
    const r = await appeler('rejoindre', { p_invitation: invitationRecue(), p_prenom: f.querySelector('#prenom').value, p_code: code });
    history.replaceState(null, '', location.pathname + location.search);
    let souci = false;
    if (photoChoisie) try { await envoyerPhoto(r.id, photoChoisie); } catch (e) { console.error(e); souci = true; }
    await rafraichir(true);
    annoncer(souci ? 'Tu es entrée, mais la photo n’est pas partie. Réessaie depuis ton profil.' : 'Bienvenue dans le groupe !');
  },
  connexion: async f => {
    await identifier();
    await appeler('connexion', { p_prenom: f.querySelector('#prenom').value, p_code: f.querySelector('#code').value });
    await rafraichir(true);
  },
  date: async f => { await appeler('choisir_date', { p_jour: f.querySelector('#jour').value, p_aujourdhui: aujourdhui() }); feuille.close(); await rafraichir(true); annoncer('C’est noté !'); },
};
envois.derniere = envois.date;

document.addEventListener('click', async e => {
  if (e.target === feuille) return feuille.close();
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  b.disabled = true;
  try { await actions[b.dataset.a](b.dataset.v); } catch (x) { annoncer(enClair(x)); } finally { b.disabled = false; }
});
actions.aller = p => ouvrirPage(p);
let aConfirmer = null;
const confirmer = (titre, texte, suite) => {
  aConfirmer = suite;
  ouvrir(`<h2>${titre}</h2><p class="doux">${texte}</p><div class="pile"><button class="btn" data-a="confirme">Oui, supprimer</button><button class="btn clair" data-a="fermer">Non, garder</button></div>`);
};
actions.confirme = async () => { await aConfirmer(); aConfirmer = null; feuille.close(); };
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, b = f.querySelector('button'), zone = f.querySelector('.erreur') || f.parentElement.querySelector(':scope > .erreur');
  if (b.disabled) return;
  b.disabled = true; if (zone) zone.textContent = '';
  try { await envois[f.dataset.e || f.id](f); } catch (x) { zone ? zone.textContent = enClair(x) : annoncer(enClair(x)); } finally { b.disabled = false; }
});
document.addEventListener('change', async e => {
  const c = e.target;
  if (c.type !== 'file' || !c.files.length || c.id === 'photosLieu') return;
  const zone = c.closest('form,dialog')?.querySelector('.erreur'), choix = [...c.files];
  if (zone) zone.textContent = '';
  c.value = ''; c.disabled = true;
  try {
    if (c.dataset.f) await fichiers[c.dataset.f](choix, c.dataset.v);
    else if (c.id === 'photo') {
      photoChoisie = await reduire(choix[0]);
      const a = $('#apercu'), img = new Image();
      img.src = URL.createObjectURL(photoChoisie); img.alt = 'Ta photo';
      a.classList.remove('vide'); a.replaceChildren(img);
    } else {
      annoncer('Envoi de la photo…');
      await envoyerPhoto(etat.moi, await reduire(choix[0]));
      await rafraichir(true); if (page !== 'accueil') await ouvrirPage(page, true);
      feuille.close(); annoncer('Nouvelle photo enregistrée');
    }
  } catch (x) { zone ? zone.textContent = enClair(x) : annoncer(enClair(x)); } finally { c.disabled = false; }
});

// Tout se met à jour quand on revient sur l'appli, puis chaque minute, sans déranger une saisie.
const surveiller = async () => {
  if (!etat || document.visibilityState !== 'visible' || feuille.open || document.activeElement?.matches('input')) return;
  try { if (!await rafraichir()) return voirConnexion(); if (page !== 'accueil') await ouvrirPage(page); } catch (e) { console.error(e); }
};
document.addEventListener('visibilitychange', surveiller);
setInterval(surveiller, 60000);

// ---------- Démarrage ----------
const demarrer = async () => {
  const recu = new URLSearchParams(location.hash.slice(1)).get('invitation');
  if (recu) memoire.ecrire('invitation', recu);
  if (!sb) {
    ecran.innerHTML = '<div class="centre" style="padding-top:30vh"><h2>Il manque la clé Supabase</h2><p class="doux">Elle se met dans le fichier config.js.</p></div>';
    return;
  }
  try {
    const { data } = await sb.auth.getSession();
    if (data.session && await rafraichir(true)) return;
    invitationRecue() ? voirInscription() : voirConnexion();
  } catch (x) {
    ecran.innerHTML = `<div class="centre pile" style="padding-top:28vh"><h2>Oups</h2><p class="doux">${esc(enClair(x))}</p><button class="btn" data-a="relancer">Réessayer</button></div>`;
  }
};
actions.relancer = demarrer;
addEventListener('DOMContentLoaded', () => demarrer().finally(() => $('#demarrage').classList.add('fini')));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(console.error);
