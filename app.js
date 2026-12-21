// cinéstar, partie 1 : entrée dans le groupe et accueil.
{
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
const enClair = e => { if (e.clair) return e.message; console.error(e); return navigator.onLine ? 'Un souci est survenu. Réessaie dans un instant.' : HORS_LIGNE; };
// Chaque téléphone reçoit une identité anonyme ; le serveur la relie ensuite à un prénom.
const identifier = async () => {
  const { data } = await sb.auth.getSession();
  if (data.session) return;
  const { error } = await sb.auth.signInAnonymously();
  if (error) throw error;
};

// ---------- Photos ----------
let liens = {};
const chargerLiens = async membres => {
  const manquants = membres.map(m => m.photo).filter(p => p && !(liens[p]?.fin > Date.now()));
  if (!manquants.length) return;
  const { data } = await sb.storage.from('photos').createSignedUrls(manquants, 86400);
  for (const l of data || []) if (l.signedUrl) liens[l.path] = { url: l.signedUrl, fin: Date.now() + 72e6 };
};
// Recadre en carré et allège la photo avant l'envoi.
const reduire = fichier => new Promise((ok, non) => {
  const img = new Image(), url = URL.createObjectURL(fichier);
  img.onload = () => {
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
    const t = Math.min(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, (img.naturalWidth - t) / 2, (img.naturalHeight - t) / 2, t, t, 0, 0, 512, 512);
    URL.revokeObjectURL(url);
    c.toBlob(b => b ? ok(b) : non(new Error('photo')), 'image/jpeg', .86);
  };
  img.onerror = () => { URL.revokeObjectURL(url); non(Object.assign(new Error('Cette photo ne peut pas être lue. Essaie avec une autre.'), { clair: true })); };
  img.src = url;
});
const envoyerPhoto = async (id, blob) => {
  const chemin = `profils/${id}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from('photos').upload(chemin, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  await appeler('changer_photo', { p_chemin: chemin });
};
const avatar = (m, i, plus = '') => {
  const url = liens[m.photo]?.url;
  return `<span class="av ${plus}" style="background:${COULEURS[i % 4]}">${url ? `<img src="${esc(url)}" alt="">` : esc([...m.prenom][0].toUpperCase())}</span>`;
};
const logo = t => `<img class="logo" src="icones/logo.svg" alt="" width="${t}" height="${t}">`;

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
    dessous = `<div class="carte rang"><div><b>${joli(prochaine.jour)}</b>${prochaine.par ? `<div class="doux petit">Proposé par ${esc(prochaine.par)}</div>` : ''}</div><button class="mini" data-a="date">Modifier</button></div>`;
  } else {
    const n = derniere && ecart(derniere, aujourdhui());
    texte = n ? `<div class="gros">${n}</div>${n > 1 ? 'jours' : 'jour'} sans se voir` : '<div class="gros mots">On se voit quand ?</div>';
    dessous = `<div class="pile"><button class="btn" data-a="date">Proposer une date</button><button class="btn clair" data-a="derniere">${derniere ? 'Corriger la dernière fois' : 'Indiquer la dernière fois'}</button></div>`;
  }
  ecran.innerHTML = `<header class="haut">${logo(38)}<span class="marque">cinéstar</span><button data-a="profil" aria-label="Mon profil et le groupe">${avatar(membres[moi], moi)}</button></header>
  <section class="scene">${DESSINS.cinema}<div class="texte">${texte}</div></section>${dessous}
  <section class="carte"><div class="bande">${membres.map((m, i) => `<div>${avatar(m, i)}${esc(m.prenom)}</div>`).join('')}</div>
  ${etat.invitation ? `<div style="margin-top:14px"><button class="btn clair" data-a="inviter">Inviter mes amies (${membres.length} sur ${places})</button></div>` : ''}</section>`;
};

const rafraichir = async (force) => {
  const nouveau = await appeler('mon_etat', { p_aujourdhui: aujourdhui() });
  if (!nouveau) { etat = null; vu = ''; return false; }
  await chargerLiens(nouveau.membres);
  const trace = JSON.stringify(nouveau) + aujourdhui();
  etat = nouveau;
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
    etat = null; vu = ''; feuille.close(); voirConnexion();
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
  try { await actions[b.dataset.a](); } catch (x) { annoncer(enClair(x)); } finally { b.disabled = false; }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, b = f.querySelector('.btn'), zone = f.querySelector('.erreur');
  if (b.disabled) return;
  b.disabled = true; zone.textContent = '';
  try { await envois[f.id](f); } catch (x) { zone.textContent = enClair(x); } finally { b.disabled = false; }
});
document.addEventListener('change', async e => {
  const fichier = e.target.files?.[0];
  if (!fichier) return;
  const zone = e.target.closest('form,dialog').querySelector('.erreur');
  zone.textContent = '';
  try {
    const blob = await reduire(fichier);
    if (e.target.id === 'photo') {
      photoChoisie = blob;
      const a = $('#apercu'), img = new Image();
      img.src = URL.createObjectURL(blob); img.alt = 'Ta photo';
      a.classList.remove('vide'); a.replaceChildren(img);
    } else {
      annoncer('Envoi de la photo…');
      await envoyerPhoto(etat.moi, blob); await rafraichir(true); feuille.close(); annoncer('Nouvelle photo enregistrée');
    }
  } catch (x) { zone.textContent = enClair(x); }
});

// Le décompte et le groupe se mettent à jour quand on revient sur l'appli, puis chaque minute.
const surveiller = () => { if (etat && document.visibilityState === 'visible') rafraichir().then(ok => { if (!ok) voirConnexion(); }).catch(() => {}); };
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
demarrer().finally(() => $('#demarrage').classList.add('fini'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(console.error);
}
