// cinéstar : le calendrier commun.
let moisVu = null, modeLibre = false;
const moisDe = j => j.slice(0, 7);
const decalerMois = (m, n) => { const [a, k] = m.split('-').map(Number), d = new Date(Date.UTC(a, k - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const couleurDe = id => COULEURS[etat.membres.findIndex(m => m.id === id) % 4];
PAGES.calendrier = {
  charger: () => appeler('voir_calendrier'),
  dessiner: d => {
    const auj = aujourdhui(), mois = moisVu || moisDe(auj), [a, k] = mois.split('-').map(Number), total = etat.membres.length;
    const vides = (new Date(Date.UTC(a, k - 1, 1)).getUTCDay() + 6) % 7, nb = new Date(Date.UTC(a, k, 0)).getUTCDate();
    const titre = new Date(Date.UTC(a, k - 1, 1)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const prevues = new Set(d.dates.map(x => x.jour)), aVenir = d.dates.filter(x => x.jour >= auj);
    const toutes = total > 1 ? Object.keys(d.libres).filter(j => j >= auj && !prevues.has(j) && d.libres[j].length === total).sort() : [];
    const jours = Array.from({ length: nb }, (_, n) => {
      const j = `${mois}-${String(n + 1).padStart(2, '0')}`, qui = d.libres[j] || [], passe = j < auj;
      const dit = `${joli(j)}${prevues.has(j) ? ', retrouvailles' : ''}${qui.length ? `, libres : ${qui.map(q => membre(q)?.prenom).join(', ')}` : ''}`;
      return `<button data-a="jourCal" data-v="${j}" aria-label="${esc(dit)}" ${passe && !prevues.has(j) ? 'disabled' : ''} class="${prevues.has(j) ? 'prevu' : total > 1 && qui.length === total && !passe ? 'toutes' : ''} ${j === auj ? 'auj' : ''}">${n + 1}<span class="points">${passe ? '' : qui.map(q => `<i style="background:${couleurDe(q)}"></i>`).join('')}</span></button>`;
    }).join('');
    return `<h1>Nos dates</h1><p class="doux">${modeLibre ? 'Touche tous les jours où tu es libre.' : 'Touche un jour pour voir qui est libre ou fixer une date.'}</p>
    <section class="carte calendrier ${modeLibre ? 'libre' : ''}"><div class="rang"><button class="fleche" data-a="mois" data-v="-1" aria-label="Mois précédent">‹</button><div class="centre"><b>${titre[0].toUpperCase() + titre.slice(1)}</b></div><button class="fleche" data-a="mois" data-v="1" aria-label="Mois suivant">›</button></div>
    <div class="jours entetes" aria-hidden="true">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}</div><div class="jours">${'<span></span>'.repeat(vides)}${jours}</div></section>
    <div class="cles petit">${etat.membres.map(m => `<span><i style="background:${couleurDe(m.id)}"></i>${esc(m.prenom)}</span>`).join('')}</div>
    <div class="pile"><button class="btn ${modeLibre ? '' : 'clair'}" data-a="modeLibre">${modeLibre ? 'J’ai fini' : 'Cocher mes jours libres'}</button></div>
    ${toutes.length ? `<h2 class="sous">Toutes libres</h2>${toutes.slice(0, 6).map(j => `<div class="carte rang"><div><b>${joli(j)}</b></div><button class="mini" data-a="fixer" data-v="${j}">On se voit !</button></div>`).join('')}` : ''}
    <h2 class="sous">Nos retrouvailles</h2>${aVenir.map(x => `<div class="carte rang"><div><b>${joli(x.jour)}</b>${membre(x.par) ? `<div class="doux petit">Proposé par ${prenom(x.par)}</div>` : ''}</div><button class="lien petit" data-a="defixer" data-v="${x.jour}">Annuler</button></div>`).join('') || '<p class="doux">Aucune date prévue pour le moment.</p>'}
    <div class="pile"><button class="btn clair" data-a="aller" data-v="accueil">Retour à l’accueil</button></div>`;
  },
  quitter: () => {},
};
const noter = async j => { const libre = !(donnees.libres[j] || []).includes(etat.moi); await appeler('noter_dispo', { p_jour: j, p_libre: libre }); await ouvrirPage('calendrier', true); };
actions.mois = async n => { moisVu = decalerMois(moisVu || moisDe(aujourdhui()), +n); await ouvrirPage('calendrier', true); };
actions.modeLibre = async () => { modeLibre = !modeLibre; await ouvrirPage('calendrier', true); };
actions.jourCal = async j => {
  if (modeLibre && j >= aujourdhui()) return noter(j);
  const qui = donnees.libres[j] || [], date = donnees.dates.find(x => x.jour === j), passe = j < aujourdhui();
  ouvrir(`<h2>${joli(j)}</h2>${date ? `<p class="fait">${passe ? 'Vous vous êtes vues ce jour-là.' : 'Vos retrouvailles sont prévues ce jour-là !'}</p>` : ''}
  ${passe ? '' : `<p class="doux">${qui.length ? 'Libres ce jour-là :' : 'Personne n’a encore dit être libre.'}</p><div class="presentes">${qui.map(q => `<span>${rond(q)}${prenom(q)}</span>`).join('')}</div>`}
  <div class="pile">${passe ? '' : `<button class="btn" data-a="${date ? 'defixer' : 'fixer'}" data-v="${j}">${date ? 'Annuler cette date' : 'On se voit ce jour-là !'}</button><button class="btn clair" data-a="noterJour" data-v="${j}">${qui.includes(etat.moi) ? 'Je ne suis plus libre' : 'Je suis libre'}</button>`}<button class="btn clair" data-a="fermer">Fermer</button></div>`);
};
actions.noterJour = async j => { await noter(j); feuille.close(); };
actions.fixer = async j => { await appeler('fixer_date', { p_jour: j, p_prevue: true }); feuille.close(); await ouvrirPage('calendrier', true); annoncer('C’est noté, vivement !'); };
actions.defixer = async j => { await appeler('fixer_date', { p_jour: j, p_prevue: false }); feuille.close(); await ouvrirPage('calendrier', true); annoncer('Date annulée'); };
actions.date = async () => {
  try { await appeler('voir_calendrier'); } catch (e) { if (e.code === 'PGRST202') return feuilleDate(false); throw e; }
  moisVu = etat.prochaine ? moisDe(etat.prochaine.jour) : null; modeLibre = false; await ouvrirPage('calendrier');
};
