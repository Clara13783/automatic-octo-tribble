// cinéstar : « Pas de photo, pas de gloire ». Une amie donne une mission, l'autre la prouve en photo.
DESSINS.gloire = '<svg viewBox="0 0 120 104" aria-hidden="true"><g transform="rotate(-6 60 52)"><rect x="20" y="6" width="80" height="92" rx="9" fill="#fff4e4"/><rect x="28" y="14" width="64" height="62" rx="5" fill="#256a71"/><path d="M46 28H37c0 12 5 17 12 18M74 28h9c0 12-5 17-12 18" fill="none" stroke="#f0b548" stroke-width="4.5" stroke-linecap="round"/><path d="M45 23h30v13c0 11-6 18-15 18s-15-7-15-18z" fill="#f0b548"/><path d="M57 52h6v9h-6zM48 60h24v7H48z" fill="#f0b548"/><path d="M60 28l2.600 5.300 5.900.8-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.300-4.100 5.900-.8z" fill="#9c2447"/><path d="M42 87h36" stroke="#9c2447" stroke-width="4" stroke-linecap="round"/></g></svg>';

const IDEES_GLOIRE = [
  'Porte tes vêtements à l’envers devant ta porte d’entrée.', 'Recrée une affiche de film avec ce que tu as chez toi.', 'Fais la statue la plus digne possible dans un lieu public.',
  'Construis une tour avec dix objets de ta cuisine.', 'Prends la pose comme une star à la sortie d’un café.', 'Dessine le portrait d’une de nous, les yeux fermés.',
  'Trouve un objet en forme de cœur dehors.', 'Mange un plat avec les couverts les plus absurdes possible.', 'Transforme un légume en personnage, avec un prénom.',
  'Fais un lit parfait, puis dors dedans avec des lunettes de soleil.', 'Écris nos quatre prénoms avec de la nourriture.', 'Fais le plus beau chapeau du monde avec du papier.',
  'Refais une vieille photo de toi, même pose et même tête.', 'Trinque avec un objet comme si c’était ta meilleure amie.', 'Photographie ton ombre en train de faire un animal.',
  'Trouve le nom de rue le plus drôle près de chez toi.',
];
const carteDefi = (d, haut, bas = '', photo = false) => `<article class="carte image">${photo && d.photo ? image(d.photo, 'Preuve : ' + d.texte) : ''}<div class="dedans"><div class="rang">${haut}</div><p class="ordre">${esc(d.texte)}</p>${bas}</div></article>`;
const partie = (titre, liste) => liste.length ? `<h2 class="sous">${titre}</h2>${liste.join('')}` : '';

PAGES.gloire = {
  charger: async () => { const d = await appeler('voir_defis'); await chargerLiens(d.map(x => x.photo)); return d; },
  dessiner: d => {
    const moi = etat.moi, en = (s, qui) => d.filter(x => x.statut === s && x[qui] === moi);
    const attente = [...en('a_faire', 'auteure'), ...en('a_valider', 'cible'), ...en('a_changer', 'cible')], mur = d.filter(x => x.statut === 'validee');
    const suite = { a_faire: 'Elle doit encore envoyer sa photo.', a_valider: 'Ta photo est chez la juge…', a_changer: 'Une autre mission arrive bientôt.' };
    return `<div class="centre"><div class="boite trophee">${DESSINS.gloire}</div><h1>Pas de photo, pas de gloire</h1><p class="doux">Donne une mission à une amie. Elle la fait, et elle le prouve.</p></div>
    <div class="pile"><button class="btn" data-a="lancer">Donner une mission</button></div>
    ${partie('À toi de jouer', en('a_faire', 'cible').map(x => carteDefi(x, `${rond(x.auteure)}<div><b>${prenom(x.auteure)}</b> t’a donné une mission</div>`,
      `${x.refusee ? '<p class="rouge"><b>Mouais… recommence !</b> Ta photo n’a pas convaincu.</p>' : ''}<div class="pile">${boutonPhoto('Envoyer ma preuve', 'preuve', x.id)}<button class="btn clair" data-a="refuserDefi" data-v="${x.id}">Impossible, donne-m’en une autre</button></div>`)))}
    ${partie('À toi de juger', en('a_valider', 'auteure').map(x => carteDefi(x, `${rond(x.cible)}<div><b>${prenom(x.cible)}</b> dit que c’est fait</div>`,
      `<div class="pile"><button class="btn" data-a="valider" data-v="${x.id}">Validé, gloire à elle !</button><button class="btn clair" data-a="recommencer" data-v="${x.id}">Mouais… recommence</button></div>`, true)))}
    ${partie('À réécrire', en('a_changer', 'auteure').map(x => carteDefi(x, `${rond(x.cible)}<div><b>${prenom(x.cible)}</b> en demande une autre</div>`,
      `<div class="pile"><button class="btn" data-a="reecrire" data-v="${x.id}">Écrire une autre mission</button>${x.photo ? '' : `<button class="btn clair" data-a="oterDefi" data-v="${x.id}">Laisser tomber</button>`}</div>`)))}
    ${partie('En attente', attente.map(x => carteDefi(x, x.auteure === moi ? `${rond(x.cible)}<div>Pour <b>${prenom(x.cible)}</b></div>` : `${rond(x.auteure)}<div>De <b>${prenom(x.auteure)}</b></div>`,
      `<p class="doux petit">${suite[x.statut]}</p>${x.auteure === moi && !x.photo ? `<button class="lien petit" data-a="oterDefi" data-v="${x.id}">Annuler cette mission</button>` : ''}`, x.statut === 'a_valider')))}
    <h2 class="sous">Le mur de la gloire</h2>${mur.map(x => carteDefi(x, `${rond(x.cible)}<div><b>${prenom(x.cible)}</b> l’a fait !<div class="doux petit">Une idée de ${prenom(x.auteure)}</div></div>`,
      x.cible === moi ? `<button class="lien petit" data-a="oterDefi" data-v="${x.id}">Retirer ma photo</button>` : '', true)).join('') || '<p class="rien">Encore vide. Qui sera la première ?</p>'}
    <div class="pile">${retour}</div>`;
  },
};

const champDefi = texte => `<label class="champ">Sa mission<textarea id="texteDefi" rows="3" minlength="5" maxlength="140" placeholder="Prends-toi en photo avec…" required>${esc(texte)}</textarea></label>`;
const boutonsDefi = (texte) => `<p class="erreur" role="alert"></p><button class="btn">${texte}</button><button type="button" class="btn clair" data-a="ideeDefi">Donne-moi une idée</button><button type="button" class="btn clair" data-a="fermer">Fermer</button></form>`;
actions.lancer = () => {
  const amies = etat.membres.filter(m => m.id !== etat.moi);
  if (!amies.length) return ouvrir('<h2>Il te faut une victime</h2><p class="doux">Dès qu’une amie aura rejoint le groupe, tu pourras lui donner une mission.</p><div class="pile"><button class="btn clair" data-a="fermer">Fermer</button></div>');
  ouvrir(`<h2>Donner une mission</h2><form class="pile" id="defi"><fieldset><legend>À qui ?</legend>${amies.map(m => `<label class="qui"><input type="radio" name="cible" value="${m.id}" ${amies.length === 1 ? 'checked' : ''}><span>${esc(m.prenom)}</span></label>`).join('')}</fieldset>
  ${champDefi('')}${boutonsDefi('Envoyer la mission')}`);
};
actions.reecrire = id => ouvrir(`<h2>Une autre mission</h2><form class="pile" id="defi" data-v="${id}">${champDefi(donnees.find(x => x.id === id).texte)}${boutonsDefi('Envoyer la mission')}`);
actions.ideeDefi = () => { const t = $('#texteDefi'), reste = IDEES_GLOIRE.filter(i => i !== t.value); t.value = reste[Math.floor(Math.random() * reste.length)]; };
envois.defi = async f => {
  const texte = f.querySelector('#texteDefi').value, id = f.dataset.v, cible = f.querySelector('[name=cible]:checked')?.value;
  if (!id && !cible) throw Object.assign(new Error('Choisis une amie.'), { clair: true });
  if (id) await appeler('reecrire_defi', { p_id: id, p_texte: texte }); else await appeler('lancer_defi', { p_cible: cible, p_texte: texte });
  feuille.close(); await ouvrirPage('gloire', true); annoncer('Mission envoyée. Elle n’a pas le choix !');
};
fichiers.preuve = async ([f], id) => {
  const ancienne = donnees.find(x => x.id === id)?.photo;
  annoncer('Envoi de la preuve…');
  const chemin = await envoyer('souvenirs', await reduire(f, 1600));
  try { await appeler('prouver_defi', { p_id: id, p_chemin: chemin }); } catch (e) { if (e.clair) await sb.storage.from('photos').remove([chemin]); throw e; }
  if (ancienne) await sb.storage.from('photos').remove([ancienne]);
  await ouvrirPage('gloire', true); annoncer('Preuve envoyée. Verdict bientôt…');
};
actions.valider = async id => { await appeler('juger_defi', { p_id: id, p_valide: true }); await ouvrirPage('gloire', true); feter(); annoncer('Gloire à elle !'); };
actions.recommencer = async id => { await appeler('juger_defi', { p_id: id, p_valide: false }); await ouvrirPage('gloire', true); annoncer('Elle va devoir recommencer !'); };
actions.refuserDefi = async id => { await appeler('refuser_defi', { p_id: id }); await ouvrirPage('gloire', true); annoncer('C’est demandé !'); };
actions.oterDefi = id => {
  const d = donnees.find(x => x.id === id);
  confirmer(d.photo ? 'Retirer ta photo ?' : 'Annuler cette mission ?', d.photo ? 'La mission et sa photo disparaîtront du mur.' : 'Elle disparaîtra pour vous deux.', async () => {
    await appeler('supprimer_defi', { p_id: id });
    if (d.photo) await sb.storage.from('photos').remove([d.photo]);
    await ouvrirPage('gloire', true);
  });
};
