import chapterData from '../data/chapitre-1-communication.json';
import chapter2Data from '../data/chapitre-2-securite.json';
import chapter3Data from '../data/chapitre-3-ia.json';
import chapter4Data from '../data/chapitre-4-donnees.json';
import chapter5Data from '../data/chapitre-5-creation.json';
import competencesData from '../data/competences-fmttn.json';
import module0Data from '../data/module-0-introduction.json';
import altxBank from '../data/altx-bank.json';
import altxTome1bBank from '../data/altx-tome1b-bank.json';
import escapeGameData from '../data/escape-game-data.json';
import { marked } from 'marked';
import { savePresentationConfig } from '../services/firebase.js';

/**
 * Mélange de façon déterministe ou aléatoire par session un tableau d'options
 * pour que la bonne réponse ne soit JAMAIS systématiquement en première position.
 */
function shuffleChoicesArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Pré-mélanger une fois par session toutes les questions de altxBank (Chapitre 1 & Chapitre 2)
Object.values(altxBank.comm || {}).forEach(sub => {
  (sub.questions || []).forEach(q => {
    if (Array.isArray(q.choices) && q.choices.length > 1) {
      q.choices = shuffleChoicesArray(q.choices);
    }
  });
});
Object.values(altxBank.secu || {}).forEach(sub => {
  (sub.questions || []).forEach(q => {
    if (Array.isArray(q.choices) && q.choices.length > 1) {
      q.choices = shuffleChoicesArray(q.choices);
    }
  });
});

// Tome 1b : mélanger aussi les options (la bonne réponse n'est plus toujours à la même place).
(altxTome1bBank.questions || []).forEach(q => {
  if (!Array.isArray(q.options) || q.options.length < 2 || typeof q.correctIndex !== 'number') return;
  const tagged = shuffleChoicesArray(q.options.map((text, i) => ({ text, ok: i === q.correctIndex })));
  q.options = tagged.map(o => o.text);
  q.correctIndex = tagged.findIndex(o => o.ok);
});

// Sous-thème QCM -> compétences validées quand au moins 80 % de ses questions sont réussies.
const BANK_MASTERY_RATIO = 0.8;
const BANK_COMPETENCES = {
  comm: {
    reseaux: ['NUM-1.D1', 'NUM-1.D2'],
    messagerie: ['NUM-1.D5', 'NUM-1.P1'],
    ethique: ['NUM-1.D6', 'NUM-1.D7', 'NUM-1.D8', 'NUM-1.P5', 'NUM-1.P7'],
    collaboration: ['NUM-1.D3', 'NUM-1.D4', 'NUM-1.P9']
  },
  secu: {
    profil: ['NUM-2.D1', 'NUM-2.P4'],
    signaletique: ['NUM-2.D2', 'NUM-2.D3'],
    cyber: ['NUM-2.D6', 'NUM-2.D7', 'NUM-2.D9', 'NUM-2.P2'],
    confidentialite: ['NUM-2.D5', 'NUM-2.P1', 'NUM-2.P3', 'NUM-2.P5'],
    identite: ['NUM-2.D4', 'NUM-2.D8', 'NUM-2.M2']
  }
};
// Part de bonnes réponses exigée pour valider un quizz du Tome 1b (4 sur 6).
const TOME1B_QUIZ_PASS_RATIO = 0.66;

/**
 * Convertit le texte brut `lecon` de altxBank en cartes HTML visuelles et aérées pour des élèves de 11-12 ans,
 * avec mise en évidence des encadrés officiels @lt_X : 🧠 Cerveau, 💡 Le savais-tu ?, 💼 Métier, 🤖 IA.
 */
function formatAltxLeconHtml(rawLecon) {
  if (!rawLecon) return '';
  const blocks = String(rawLecon).trim().split(/\n\s*\n/);

  return blocks.map(block => {
    const lines = block.trim().split('\n');
    const firstLine = lines[0].trim();

    // Si le bloc commence par un titre en **gras**
    const titleMatch = firstLine.match(/^\*\*(.+?)\*\*$/);
    if (titleMatch) {
      const titleText = titleMatch[1];
      const bodyLines = lines.slice(1);

      if (bodyLines.length === 0) {
        return `<div class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-xs shadow-2xs">${titleText}</div>`;
      }

      // Détection des encadrés pédagogiques officiels @lt_X
      const isCerveau = titleText.includes('🧠') || titleText.toLowerCase().includes('cerveau');
      const isSavaisTu = titleText.includes('💡') || titleText.toLowerCase().includes('savais-tu');
      const isMetier = titleText.includes('💼') || titleText.toLowerCase().includes('métier');
      const isIA = titleText.includes('🤖') || titleText.toLowerCase().includes('ia');

      let cardClasses = 'bg-slate-50 border-slate-200/90';
      let headerClasses = 'text-indigo-950 border-slate-200/70';
      let dotColor = 'bg-blue-600';
      let bulletColor = 'text-blue-600';

      if (isCerveau) {
        cardClasses = 'bg-purple-50/80 border-purple-200';
        headerClasses = 'text-purple-950 border-purple-200/70';
        dotColor = 'bg-purple-600';
        bulletColor = 'text-purple-600';
      } else if (isSavaisTu) {
        cardClasses = 'bg-amber-50/80 border-amber-200';
        headerClasses = 'text-amber-950 border-amber-200/70';
        dotColor = 'bg-amber-500';
        bulletColor = 'text-amber-600';
      } else if (isMetier) {
        cardClasses = 'bg-emerald-50/80 border-emerald-200';
        headerClasses = 'text-emerald-950 border-emerald-200/70';
        dotColor = 'bg-emerald-600';
        bulletColor = 'text-emerald-600';
      } else if (isIA) {
        cardClasses = 'bg-indigo-50/80 border-indigo-200';
        headerClasses = 'text-indigo-950 border-indigo-200/70';
        dotColor = 'bg-indigo-600';
        bulletColor = 'text-indigo-600';
      }

      const itemsHtml = bodyLines.map(l => {
        const clean = l.trim().replace(/^(→|•)\s*/, '');
        const formatted = clean
          .replace(/\*\*(.+?)\*\*/g, '<strong class="text-slate-900 font-extrabold">$1</strong>')
          .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 font-mono text-[11px] text-indigo-900">$1</code>');
        if (l.trim().startsWith('→') || l.trim().startsWith('•')) {
          return `<li class="flex items-start gap-2 py-0.5"><span class="${bulletColor} font-black mt-0.5">▸</span><span>${formatted}</span></li>`;
        }
        return `<p class="text-slate-700 leading-relaxed">${formatted}</p>`;
      }).join('');

      const hasList = bodyLines.some(l => l.trim().startsWith('→') || l.trim().startsWith('•'));
      return `<div class="p-3.5 rounded-2xl border space-y-1.5 ${cardClasses}">
        <div class="font-black text-xs flex items-center gap-1.5 border-b pb-1.5 ${headerClasses}">
          <span class="w-2 h-2 rounded-full ${dotColor} shrink-0"></span>
          <span>${titleText}</span>
        </div>
        ${hasList ? `<ul class="space-y-1 text-xs text-slate-700 pt-0.5">${itemsHtml}</ul>` : `<div class="text-xs text-slate-700 pt-0.5 space-y-1">${itemsHtml}</div>`}
      </div>`;
    }

    // Bloc sur une seule ligne de type "**Terme :** définition"
    const singleFormatted = block
      .replace(/^\*\*(.+?)\*\*\s*(.*)$/gm, '<div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/80 text-xs"><strong class="text-blue-950 font-black">$1</strong> <span class="text-slate-700">$2</span></div>')
      .replace(/^→\s*(.+)$/gm, '<div class="flex items-start gap-2 text-xs text-slate-700 pl-2"><span class="text-blue-600 font-bold">▸</span><span>$1</span></div>');

    return singleFormatted;
  }).join('');
}

export function createFmttnStore() {
  return {
    selectedModuleId: 'module-0',
    activeTab: 'cours',
    activeFmttnMissionId: 'm0-charte',
    fmttnUnlockedBadges: [],
    showQuizCourseHint: false,

    module0: module0Data,
    chapter: chapterData,
    chapter2: chapter2Data,
    chapter3: chapter3Data,
    chapter4: chapter4Data,
    chapter5: chapter5Data,
    competences: competencesData.chapitres?.[0]?.competences || {},
    competencesCh2: competencesData.chapitres?.[1]?.competences || {},
    altxBank: altxBank,
    altxTome1b: altxTome1bBank,
    escapeGame: escapeGameData,

    tome1bQuiz: {
      ch3: { idx: 0, selected: null, submitted: false, isCorrect: false, score: 0, completed: false, finished: false },
      ch4: { idx: 0, selected: null, submitted: false, isCorrect: false, score: 0, completed: false, finished: false },
      ch5: { idx: 0, selected: null, submitted: false, isCorrect: false, score: 0, completed: false, finished: false }
    },
    // Les ateliers démarrent vides : c'est l'élève qui produit la réponse.
    tome1bAtelier: {
      ch3: { role: '', tache: '', contexte: '', format: '', ajustement: '', feedback: '', validated: false },
      ch4: { order: '', exportFormat: '', folderName: '', feedback: '', validated: false },
      ch5: { logigrammeCondition: '', fakeNewsType: '', scratchAngle: '', feedback: '', validated: false }
    },

    activeSlideIndex: 0,
    presentationOpen: false,
    notebooklmUrl: 'https://notebooklm.google.com',

    activeSubthemeKey: 'reseaux',
    bankQuestionIndex: 0,
    bankUserSelection: null,
    bankSubmitted: false,
    bankIsCorrect: false,
    bankScore: 0,

    // Mission 2 du Module 0 : Déconnexion 1-3-4-2 & Mot de passe blindé
    m0DecoState: {
      selectedOrder: '',
      selectedPassword: '',
      validated: false,
      completed: false,
      feedback: ''
    },
    bilanCh1Validated: false,
    bilanCh2Validated: false,

    eleveCompetences: {
      'NUM-1.D1': 'en_cours',
      'NUM-1.D2': 'en_cours',
      'NUM-1.D3': 'en_cours',
      'NUM-1.D4': 'en_cours',
      'NUM-1.D5': 'en_cours',
      'NUM-1.D6': 'en_cours',
      'NUM-1.D7': 'en_cours',
      'NUM-1.D8': 'en_cours',
      'NUM-1.P1': 'en_cours',
      'NUM-1.P2': 'en_cours',
      'NUM-1.P3': 'en_cours',
      'NUM-1.P4': 'en_cours',
      'NUM-1.P5': 'en_cours',
      'NUM-1.P6': 'en_cours',
      'NUM-1.P7': 'en_cours',
      'NUM-1.P8': 'en_cours',
      'NUM-1.P9': 'en_cours',
      'NUM-1.M1': 'en_cours',
      'NUM-2.D1': 'en_cours',
      'NUM-2.D2': 'en_cours',
      'NUM-2.D3': 'en_cours',
      'NUM-2.D4': 'en_cours',
      'NUM-2.D5': 'en_cours',
      'NUM-2.D6': 'en_cours',
      'NUM-2.D7': 'en_cours',
      'NUM-2.D8': 'en_cours',
      'NUM-2.D9': 'en_cours',
      'NUM-2.P1': 'en_cours',
      'NUM-2.P2': 'en_cours',
      'NUM-2.P3': 'en_cours',
      'NUM-2.P4': 'en_cours',
      'NUM-2.P5': 'en_cours',
      'NUM-2.M1': 'en_cours',
      'NUM-2.M2': 'en_cours'
    },

    bilanPersonnel: {
      'NUM-1.D1': 'bien',
      'NUM-1.D2': 'bien',
      'NUM-1.D3': 'moyen',
      'NUM-1.D4': 'bien',
      'NUM-1.D5': 'moyen',
      'NUM-1.D6': 'bien',
      'NUM-1.D7': 'bien',
      'NUM-1.D8': 'moyen',
      'NUM-1.P1': 'bien',
      'NUM-1.P2': 'moyen',
      'NUM-1.P5': 'bien',
      'NUM-1.P7': 'bien',
      'NUM-1.P9': 'moyen',
      'NUM-1.M1': 'moyen'
    },

    charteState: {
      currentIndex: 0,
      userChoice: null,
      hasAnswered: false,
      score: 0,
      finished: false
    },

    egState: {
      teamName: 'Équipe Nexus',
      activeDossier: 1,
      dossierUnlocked: [1],
      inputCode: '',
      feedback: '',
      isSuccess: false,
      timer: '38:42',
      finished: false,
      foundPhish: new Set(),
      phishDigits: ['_', '_', '_', '_'],
      searchFile: '',
      selectedFile: null,
      dossier5Selections: {
        'histoire.docx': '',
        'paysage.png': '',
        'jingle.mp3': '',
        'expose.pptx': ''
      }
    },

    emailSim: {
      destinataire: 'secretariat@ecole.be',
      cc: '',
      cci: 'direction@ecole.be, professeur@ecole.be',
      objet: 'Demande de renseignement concernant la sortie scolaire',
      corps: 'Bonjour Madame, Monsieur,\n\nJe vous écris pour savoir à quelle heure est prévu le retour de la visite vendredi.\n\nEn vous remerciant d\'avance,\nCordialement,\nLucas Moreau (1A)',
      hasAttachment: false,
      validationResults: null
    },

    missionApp: {
      nom: 'ClasseConnect 1A',
      cible: 'Élèves et professeurs de l\'école pour les devoirs',
      fonctionUnique: 'Mode silence qui bloque les notifications de jeux pendant les révisions de 17h à 19h.',
      reglesUsage: 'Respect absolu de la vie privée, interdiction de partager les photos sans accord écrit, modération bienveillante.',
      isSubmitted: false,
      aiFeedback: ''
    },

    activeSubthemeKeySecu: 'profil',
    bankQuestionIndexSecu: 0,
    bankUserSelectionSecu: null,
    bankSubmittedSecu: false,
    bankIsCorrectSecu: false,
    bankScoreSecu: 0,

    httpSim: {
      scenarioActif: 'ecole',
      scenarios: {
        ecole: {
          titre: 'Portail de l\'école (Wi-Fi public)',
          url: 'http://connexion-college.be/login.php',
          isHttps: false,
          protocole: 'HTTP',
          statut: 'Non sécurisé ⚠️',
          couleur: 'rose',
          explication: 'Alerte ! Ce site utilise HTTP sans chiffrement. Si tu te connectes sur le Wi-Fi de l\'école ou un hotspot public, ton mot de passe passe en texte clair (comme une carte postale) et peut être intercepté par n\'importe qui !'
        },
        banque: {
          titre: 'Espace Bancaire & Scolaire',
          url: 'https://banque-securisee.be/espace-client',
          isHttps: true,
          protocole: 'HTTPS',
          statut: 'Chiffré & Certifié 🔒',
          couleur: 'emerald',
          explication: 'Excellent ! Le cadenas et le "S" de HTTPS confirment que la communication est chiffrée avec un certificat SSL/TLS. Les données sont illisibles pendant le transport.'
        },
        piege: {
          titre: 'Site Promo Cadeaux Gratuits',
          url: 'https://cadeaux-gratuits-gagne-un-iphone.xyz/',
          isHttps: true,
          protocole: 'HTTPS',
          statut: 'Chiffré mais frauduleux ⚠️',
          couleur: 'amber',
          explication: 'Attention au piège classique (@lt_X p. 106-107) ! Le cadenas HTTPS prouve que personne n\'intercepte les données en route, mais cela ne prouve PAS que le site est honnête ! Un escroc peut très bien obtenir un certificat HTTPS gratuit pour son site de phishing.'
        }
      }
    },

    triDonnees: {
      items: [
        { id: 1, label: "Une photo de mon chat postée en story publique ou un formulaire rempli", typeReel: "active", choixEleve: null, icone: "📸" },
        { id: 2, label: "Les métadonnées cachées d'une photo (heure, GPS, modèle de smartphone)", typeReel: "passive", choixEleve: null, icone: "🌐" },
        { id: 3, label: "Mon commentaire ou ma réponse à un sondage en ligne", typeReel: "active", choixEleve: null, icone: "💬" },
        { id: 4, label: "Les cookies publicitaires et le temps exact passé sur une vidéo", typeReel: "passive", choixEleve: null, icone: "⏱️" },
        { id: 5, label: "Mon historique de navigation et ma géolocalisation en arrière-plan", typeReel: "passive", choixEleve: null, icone: "📍" },
        { id: 6, label: "Le message privé envoyé volontairement à mon binôme de classe", typeReel: "active", choixEleve: null, icone: "✉️" }
      ],
      score: 0,
      valide: false,
      feedback: ''
    },

    bilanPersonnelCh2: {
      'NUM-2.D1': 'bien',
      'NUM-2.D2': 'bien',
      'NUM-2.D3': 'moyen',
      'NUM-2.D4': 'moyen',
      'NUM-2.D5': 'bien',
      'NUM-2.D6': 'bien',
      'NUM-2.D7': 'bien',
      'NUM-2.D8': 'moyen',
      'NUM-2.D9': 'bien',
      'NUM-2.P1': 'bien',
      'NUM-2.P2': 'moyen',
      'NUM-2.P3': 'moyen',
      'NUM-2.P4': 'bien',
      'NUM-2.P5': 'bien',
      'NUM-2.M1': 'moyen',
      'NUM-2.M2': 'moyen'
    },

    missionSecu: {
      typeCampagne: 'cyberharcelement',
      slogan: 'L\'écran n\'est pas un masque : ce que tu ne dirais pas en face, ne l\'écris pas en ligne !',
      reflexe1: 'Faire une capture d\'écran immédiate comme preuve avant toute suppression.',
      reflexe2: 'Bloquer le compte harceleur et signaler le comportement aux modérateurs.',
      reflexe3: 'En parler immédiatement à un adulte de confiance ou appeler le 103 (Écoute-Enfants) / 116 000 (Child Focus).',
      isSubmitted: false,
      aiFeedback: ''
    },

    // 🎨 SCHÉMAS INTERACTIFS & EXPLORATEURS VISUELS (@lt_X Tome 1a)
    activeEmailAnatomyKey: 'champ_cci',
    emailAnatomyZones: {
      identifiant: {
        badge: '1. Identifiant',
        exemple: 'lucas.dupont2',
        titre: 'Identifiant personnel (Nom d\'utilisateur)',
        couleur: 'blue',
        explication: 'C\'est la partie avant le @ qui désigne la boîte précise de l\'utilisateur. Pas d\'espace, pas d\'accent (é, è, à), uniquement lettres, chiffres, points ou tirets (@lt_X p. 13).',
        piege: '⚠️ Piège : « zoé@outlook.fr » ou « club jeunes@gmail.com » sont invalides (accent ou espace interdit) !'
      },
      arrobase: {
        badge: '2. Symbole @',
        exemple: '@ (« chez » / at)',
        titre: 'L\'arrobase (@) — Séparateur universel',
        couleur: 'rose',
        explication: 'Indispensable dans toute adresse e-mail : il sépare le nom de l\'utilisateur du serveur (domaine) qui héberge sa boîte aux lettres numérique.',
        piege: '⚠️ Piège : Il faut un seul et unique @ par adresse (« younes@@gmail.com » est invalide).'
      },
      domaine: {
        badge: '3. Domaine',
        exemple: 'ecole-segec.be / proton.me',
        titre: 'Nom de domaine & extension géographique',
        couleur: 'emerald',
        explication: 'Indique l\'organisation ou le service webmail (gmail.com, outlook.com, icloud.com, proton.me) suivi d\'un point et de l\'extension (.be pour la Belgique, .com, .org).',
        piege: '⚠️ Piège : Vérifie toujours le vrai domaine après le @ pour déjouer les mails de phishing !'
      },
      champ_a_cc: {
        badge: 'Champs [ À ] et [ Cc ]',
        exemple: 'professeur@ecole.be',
        titre: 'Destinataire principal (À) & Copie Carbone visible (Cc)',
        couleur: 'indigo',
        explication: 'Le champ [ À ] désigne la personne de qui tu attends une action. Le champ [ Cc ] informe un tiers en transparence (ex. ton binôme d\'exposé).',
        piege: '⚠️ Attention : Toutes les adresses placées dans [ À ] et [ Cc ] sont visibles par tous les destinataires !'
      },
      champ_cci: {
        badge: 'Champ [ Cci ] 🛡️ RGPD',
        exemple: '28 parents ou élèves en Cci',
        titre: 'Copie Carbone Invisible (Protection de la vie privée)',
        couleur: 'amber',
        explication: 'Règle d\'or @lt_X (p. 37 & 64) : obligatoire dès que tu envoies un e-mail groupé à plusieurs personnes qui ne se connaissent pas, afin de masquer leurs adresses.',
        piege: '⚠️ Oublier le Cci lors d\'un envoi groupé expose les adresses privées de tout le monde au spam et viole le RGPD.'
      },
      cci: {
        badge: 'Champ [ Cci ] 🛡️ RGPD',
        exemple: '28 parents ou élèves en Cci',
        titre: 'Copie Carbone Invisible (Protection de la vie privée)',
        couleur: 'amber',
        explication: 'Règle d\'or @lt_X (p. 37 & 64) : obligatoire dès que tu envoies un e-mail groupé à plusieurs personnes qui ne se connaissent pas, afin de masquer leurs adresses.',
        piege: '⚠️ Oublier le Cci lors d\'un envoi groupé expose les adresses privées de tout le monde au spam et viole le RGPD.'
      },
      objet: {
        badge: 'Objet du courriel',
        exemple: 'Question exposé Histoire - 1A',
        titre: 'Objet court, précis et informatif',
        couleur: 'purple',
        explication: 'C\'est le titre qui résume le sujet du message en quelques mots pour que le destinataire comprenne immédiatement son contenu avant même de l\'ouvrir.',
        piege: '⚠️ Piège : Ne laisse jamais l\'objet vide (« Sans objet ») et n\'écris JAMAIS tout ton message dans le champ Objet !'
      },
      piece_jointe: {
        badge: '📎 Pièce jointe (≤ 25 Mo)',
        exemple: 'Exposé_Histoire_Lucas.pdf',
        titre: 'Trombone : Téléverser (Upload ⬆️) un fichier',
        couleur: 'teal',
        explication: 'Permet de joindre un fichier (préfère le format PDF pour figer la mise en page). Mentionne toujours la pièce jointe dans le texte de ton message.',
        piege: '⚠️ Au-delà de 25 Mo, la pièce jointe est bloquée : utilise alors un lien de partage Cloud (Google Drive, OneDrive).'
      }
    },

    selectEmailAnatomy(key) {
      this.activeEmailAnatomyKey = key;
    },

    getActiveEmailAnatomy() {
      return this.emailAnatomyZones[this.activeEmailAnatomyKey] || this.emailAnatomyZones.champ_cci;
    },

    e2eeVisualMode: 'e2ee', // 'e2ee' | 'plain'
    toggleE2eeMode(mode) {
      this.e2eeVisualMode = mode;
    },

    activeCcLicenseKey: 'BY',
    ccLicensesData: {
      BY: {
        code: 'BY',
        icon: '👤',
        icone: '👤',
        nom: 'Attribution (Obligatoire dans toutes les licences CC)',
        regle: 'Tu dois TOUJOURS citer le nom de l\'auteur original, le titre de l\'œuvre et le lien vers la licence.',
        desc: 'Tu dois TOUJOURS citer le nom de l\'auteur original, le titre de l\'œuvre et le lien vers la licence.',
        exemple: 'Tu utilises une photo de Wikimedia Commons dans ton diaporama d\'histoire : tu ajoutes « Photo : M. Peeters (CC BY) » en bas de la diapo.'
      },
      NC: {
        code: 'NC',
        icon: '💶🚫',
        icone: '💶🚫',
        nom: 'Non Commercial (Pas d\'utilisation commerciale)',
        regle: 'Tu peux utiliser l\'œuvre gratuitement pour l\'école ou ton usage personnel, mais INTERDICTION de la vendre ou de gagner de l\'argent avec.',
        desc: 'Tu peux utiliser l\'œuvre gratuitement pour l\'école ou ton usage personnel, mais INTERDICTION de la vendre ou de gagner de l\'argent avec.',
        exemple: 'Une musique CC BY-NC peut illustrer ton exposé en classe, mais pas une publicité payante.'
      },
      SA: {
        code: 'SA',
        icon: '🔄',
        icone: '🔄',
        nom: 'Share Alike (Partage dans les mêmes conditions)',
        regle: 'Si tu modifies ou remixes l\'œuvre, tu dois obligatoirement publier ta nouvelle création sous la MÊME licence libre.',
        desc: 'Si tu modifies ou remixes l\'œuvre, tu dois obligatoirement publier ta nouvelle création sous la MÊME licence libre.',
        exemple: 'Si tu traduis ou améliores un schéma CC BY-SA, ton nouveau schéma reste libre en CC BY-SA.'
      },
      ND: {
        code: 'ND',
        icon: '🟰',
        icone: '🟰',
        nom: 'No Derivatives (Pas de modification)',
        regle: 'Tu peux partager l\'œuvre telle quelle (en citant l\'auteur), mais tu n\'as PAS le droit de la recadrer, la retoucher ou la modifier.',
        desc: 'Tu peux partager l\'œuvre telle quelle (en citant l\'auteur), mais tu n\'as PAS le droit de la recadrer, la retoucher ou la modifier.',
        exemple: 'Interdit d\'ajouter un filtre ou de couper une illustration sous licence CC BY-ND.'
      }
    },

    selectCcLicense(key) {
      this.activeCcLicenseKey = key;
    },

    getActiveCcLicense() {
      return this.ccLicensesData[this.activeCcLicenseKey] || this.ccLicensesData.BY;
    },

    activeIcebergLayer: 'passive', // 'active' | 'passive'
    selectIcebergLayer(layer) {
      this.activeIcebergLayer = layer;
    },

    activePegiBienvuTab: 'pegi', // 'pegi' | 'bienvu'
    selectedPictoCode: 'pegi-12',
    pegiPictosData: [
      { id: 'pegi-3', code: 'pegi-3', icone: '🟢', nom: 'PEGI 3', label: 'PEGI 3', color: 'bg-emerald-600', desc: 'Convient à tous les âges. Aucun son ou image susceptible d\'effrayer de jeunes enfants.' },
      { id: 'pegi-7', code: 'pegi-7', icone: '🟢', nom: 'PEGI 7', label: 'PEGI 7', color: 'bg-emerald-500', desc: 'Scènes ou sons pouvant effrayer les plus jeunes (violence très légère / cartoon).' },
      { id: 'pegi-12', code: 'pegi-12', icone: '🟠', nom: 'PEGI 12', label: 'PEGI 12', color: 'bg-amber-500', desc: 'Violence plus graphique envers des personnages imaginaires ou langage grossier léger.' },
      { id: 'pegi-16', code: 'pegi-16', icone: '🟠', nom: 'PEGI 16', label: 'PEGI 16', color: 'bg-orange-600', desc: 'Violence réaliste, langage grossier, tabac/alcool ou jeux de hasard.' },
      { id: 'pegi-18', code: 'pegi-18', icone: '🔴', nom: 'PEGI 18', label: 'PEGI 18', color: 'bg-rose-700', desc: 'Réservé aux adultes : violence crue, réservé aux 18 ans et plus.' },
      { id: 'pegi-inapp', code: 'pegi-inapp', icone: '💳', nom: 'Achats intégrés (In-Game)', label: '💳 Achats intégrés', color: 'bg-indigo-700', desc: 'Attention piège : permet de dépenser du VRAI argent (skins, lootboxes, V-Bucks) !' }
    ],
    bienvuPictosData: [
      { id: 'bv-tous', code: 'bv-tous', icone: '🇧🇪', nom: 'AL — Tous publics', label: 'Tous publics', color: 'bg-emerald-600', desc: 'Signalétique belge BienVu (mars 2026) : programme TV/cinéma adapté à tous.' },
      { id: 'bv-6', code: 'bv-6', icone: '6️⃣', nom: 'BienVu 6 ans', label: 'BienVu 6', color: 'bg-emerald-500', desc: 'Déconseillé aux moins de 6 ans.' },
      { id: 'bv-9', code: 'bv-9', icone: '9️⃣', nom: 'BienVu 9 ans', label: 'BienVu 9', color: 'bg-teal-600', desc: 'Déconseillé aux moins de 9 ans.' },
      { id: 'bv-12', code: 'bv-12', icone: '🔞', nom: 'BienVu 12 ans', label: 'BienVu 12', color: 'bg-amber-500', desc: 'Déconseillé aux moins de 12 ans (âge d\'entrée en 1re secondaire).' },
      { id: 'bv-14', code: 'bv-14', icone: '⚠️', nom: 'BienVu 14 ans', label: 'BienVu 14', color: 'bg-orange-500', desc: 'Déconseillé aux moins de 14 ans (tensions psychologiques ou violence).' },
      { id: 'bv-16', code: 'bv-16', icone: '🚫', nom: 'BienVu 16 / 18 ans', label: 'BienVu 16/18', color: 'bg-rose-600', desc: 'Déconseillé aux moins de 16 ou 18 ans (+ 6 descripteurs : violence, peur, sexe, drogues, discrimination, langage).' }
    ],

    // 🎮 MINI-DÉFIS LUDIQUES & PÉDAGOGIQUES (@lt_X Tome 1a — 1 seule récompense XP par défi maîtrisé)
    defisLudiques: {
      // Défi 1 (Ch.1) : Le Traducteur Nétiquette & Citoyenneté (p. 43 & 59)
      netiquette: {
        currentIndex: 0,
        selectedChoice: null,
        completed: false,
        validated: false,
        score: 0,
        feedback: ''
      },
      // Défi 2 (Ch.2) : Inspecteur de Profil — Le compte de Lucas (p. 125)
      lucasProfil: {
        foundFlaws: [],
        fixedFlaws: [],
        completed: false,
        lastFeedback: ''
      },
      // Défi 3 (Ch.2) : Révélateur de Permissions — L'appli Lampe de poche de Lina (p. 114)
      linaPermissions: {
        items: [
          { id: 'flash_led', icone: '🔦', nom: 'Flash LED de l\'appareil photo', justification: 'Allumer la lumière du flash pour éclairer dans le noir.', autorise: true, legitime: true },
          { id: 'gps', icone: '📍', nom: 'Position GPS précise en arrière-plan', justification: 'Suivre tous les déplacements de Lina 24h/24.', autorise: true, legitime: false },
          { id: 'contacts', icone: '📒', nom: 'Carnet d\'adresses & Contacts', justification: 'Copier les numéros de téléphone des amis et parents de Lina.', autorise: true, legitime: false },
          { id: 'microphone', icone: '🎙️', nom: 'Microphone & Enregistrement vocal', justification: 'Écouter les conversations autour du téléphone.', autorise: true, legitime: false },
          { id: 'galerie', icone: '🖼️', nom: 'Accès complet aux photos privées', justification: 'Lire toutes les photos et vidéos stockées dans le téléphone.', autorise: true, legitime: false }
        ],
        completed: false,
        validated: false,
        isCorrect: false,
        feedback: ''
      }
    },

    netiquetteScenarios: [
      {
        id: 's1',
        contexte: 'Situation 1/3 • Courriel tardif au professeur (p. 43 & 64)',
        messageBrut: '« HÉ MONSIEUR LE FICHIER MARCHE PAS C\'EST QUOI CE TRUC ?? RÉPONDEZ VITE SVP !! »',
        options: [
          { id: 'a', texte: 'Renvoyer le même message 5 fois d\'affilée en MAJUSCULES pour faire sonner son téléphone.', correct: false, explication: 'En nétiquette, écrire en MAJUSCULES équivaut à CRIER, et harceler de messages le soir ne respecte pas le droit à la déconnexion.' },
          { id: 'b', texte: 'Objet précis + « Bonjour Monsieur, je n\'arrive pas à ouvrir le PDF de la p. 14. Pourriez-vous m\'aider demain en classe ? Cordialement, Yassine (1A) ».', correct: true, explication: 'Parfait ! Objet clair, formule d\'appel polie, question précise et signature complète.' },
          { id: 'c', texte: 'Écrire uniquement dans le champ Objet : « Monsieur le fichier est cassé aidez-moi » sans texte ni signature.', correct: false, explication: 'On n\'écrit jamais son message entier dans la ligne Objet, et on signe toujours son courriel.' }
        ]
      },
      {
        id: 's2',
        contexte: 'Situation 2/3 • Groupe de classe & Droit à l\'image (p. 59 & 66)',
        messageBrut: '« 😂😂 Regardez sa tête à la cantine sur cette photo floue, partagez à toute l\'école !! »',
        options: [
          { id: 'a', texte: 'Mettre un émoji 😂 et transférer au groupe d\'une autre classe (effet boule de neige).', correct: false, explication: 'Partager ou liker une photo humiliante amplifie le cyberharcèlement et viole le droit à l\'image.' },
          { id: 'b', texte: 'Refuser de relayer la photo (droit à l\'image), demander calmement son retrait et soutenir le camarade.', correct: true, explication: 'Bravo ! En Belgique, le droit à l\'image exige l\'accord de la personne avant toute prise ET avant toute publication.' },
          { id: 'c', texte: 'Insulter violemment l\'auteur en MAJUSCULES sur le groupe public (Flaming).', correct: false, explication: 'Répondre par des insultes (Flaming) envenime le conflit au lieu de protéger la victime.' }
        ]
      },
      {
        id: 's3',
        contexte: 'Situation 3/3 • Envoi groupé & Protection RGPD (p. 37 & 62)',
        messageBrut: 'La déléguée veut envoyer un sondage à 28 parents d\'élèves en mettant les 28 adresses dans le champ [ À ] visible par tous.',
        options: [
          { id: 'a', texte: 'Placer les 28 adresses dans le champ [ Cci ] (Copie Carbone Invisible) pour masquer les adresses personnelles (RGPD).', correct: true, explication: 'Exactement ! Le champ Cci protège la confidentialité des destinataires qui ne se connaissent pas.' },
          { id: 'b', texte: 'Placer les 28 adresses dans le champ [ Cc ] (Copie Carbone).', correct: false, explication: 'Le champ Cc laisse toutes les adresses visibles par tout le monde !' },
          { id: 'c', texte: 'Publier la liste des 28 adresses e-mail en story publique sur les réseaux.', correct: false, explication: 'Une adresse e-mail est une donnée personnelle protégée par le RGPD.' }
        ]
      }
    ],

    lucasProfileFlawsData: [
      {
        id: 'visibilite',
        zone: '1. Paramètre du compte',
        texte: '🌍 Compte en mode PUBLIC (Tout Internet peut voir ses photos et stories)',
        explication: 'Bascule le compte en mode PRIVÉ (Amis uniquement) pour empêcher des inconnus de collecter tes photos (@lt_X p. 94 & 125).'
      },
      {
        id: 'photo_ecole',
        zone: '2. Photo de profil',
        texte: '🏫 Selfie devant le panneau « Collège Saint-Jean - Bruxelles » avec son badge scolaire',
        explication: 'Ne montre jamais le nom exact de ton école ou ton uniforme : un inconnu saurait immédiatement où te trouver.'
      },
      {
        id: 'date_naissance',
        zone: '3. Biographie publique',
        texte: '🎂 « Né le 14/05/2013 • Mot de passe préféré : Lucas2013 »',
        explication: 'Ta date de naissance complète facilite l\'usurpation d\'identité et permet de deviner un mot de passe faible en 1 seconde.'
      },
      {
        id: 'telephone',
        zone: '4. Coordonnées affichées',
        texte: '📱 « Mon GSM : 0470 / 12 34 56 — Ajoutez-moi tous ! »',
        explication: 'Ne publie jamais ton numéro de GSM personnel en public (risques de spam, smishing et harcèlement).'
      },
      {
        id: 'statut_absent',
        zone: '5. Story géolocalisée',
        texte: '🏠 « Seul à la maison tout le week-end au 12 rue des Lilas ! 🎉 »',
        explication: 'Annoncer publiquement son adresse postale et qu\'on est seul chez soi est un danger physique direct.'
      }
    ],

    getFormatLeconByTheme(chapterKey, subthemeKey) {
      const raw = this.altxBank?.[chapterKey]?.[subthemeKey]?.lecon || '';
      return formatAltxLeconHtml(raw);
    },

    isRewardedKey(key) {
      return Array.isArray(this.rewardedActivities) && this.rewardedActivities.includes(key);
    },

    hasAnyRewardPrefix(prefix) {
      return Array.isArray(this.rewardedActivities) && this.rewardedActivities.some(k => String(k).startsWith(prefix));
    },

    getAltxMasteryBadges() {
      const c = this.eleveCompetences || {};
      const savedBadges = Array.isArray(this.fmttnUnlockedBadges) ? this.fmttnUnlockedBadges : [];
      const charteDone = Boolean(
        savedBadges.includes('badge-charte') ||
        (this.charteState?.finished && this.charteState?.score >= 40) ||
        this.isRewardedKey('module0:charte-complete') ||
        (Array.isArray(this.rewardedActivities) && this.rewardedActivities.filter(k => String(k).startsWith('charte:sit-')).length >= 4)
      );
      const egDone = Boolean(
        savedBadges.includes('badge-eg') ||
        this.egState?.finished ||
        this.isRewardedKey('eg:dossier-5')
      );
      const ch1Done = Boolean(
        savedBadges.includes('badge-ch1') ||
        c['NUM-1.P2'] === 'acquis' ||
        this.defisLudiques?.netiquette?.completed ||
        this.isRewardedKey('defi:netiquette-ch1') ||
        this.isRewardedKey('atelier:email-sim') ||
        this.isRewardedKey('atelier:mission-app') ||
        c['NUM-1.M1'] === 'acquis'
      );
      const ch2Done = Boolean(
        savedBadges.includes('badge-ch2') ||
        c['NUM-2.D4'] === 'acquis' ||
        this.defisLudiques?.lucasProfil?.completed ||
        this.defisLudiques?.linaPermissions?.completed ||
        this.isRewardedKey('defi:lucas-profil') ||
        this.isRewardedKey('defi:lina-permissions') ||
        this.isRewardedKey('atelier:tri-donnees') ||
        this.isRewardedKey('atelier:mission-secu') ||
        c['NUM-2.M1'] === 'acquis'
      );

      return [
        {
          id: 'badge-charte',
          icon: '📜',
          title: 'Gardien du Poste',
          desc: 'Module 0 • Charte & Déconnexion 1-3-4-2',
          unlocked: charteDone
        },
        {
          id: 'badge-eg',
          icon: '🕵️',
          title: 'Détective des 5 Dossiers',
          desc: 'Escape Game • Serveur restauré (5/5)',
          unlocked: egDone
        },
        {
          id: 'badge-ch1',
          icon: '✉️',
          title: 'Maître Courriel & Cci',
          desc: 'Chapitre 1 • Nétiquette, Cci & E2EE',
          unlocked: ch1Done
        },
        {
          id: 'badge-ch2',
          icon: '🛡️',
          title: 'Citoyen Cyber-Responsable',
          desc: 'Chapitre 2 • Traces, Profil & 103/116 000',
          unlocked: ch2Done
        }
      ];
    },

    getUnlockedAltxBadgesIds() {
      return this.getAltxMasteryBadges().filter(b => b.unlocked).map(b => b.id);
    },

    /**
     * Retourne la liste structurée des missions d'un module FMTTN (comme UAA3 !)
     * Chaque mission indique clairement son statut ('valide' | 'todo')
     */
    getFmttnMissionsForModule(moduleId) {
      const mod = moduleId || this.selectedModuleId || 'module-0';
      const c = this.eleveCompetences || {};
      const unlockedDossiers = this.egState?.dossierUnlocked || [1];

      if (mod === 'module-0') {
        const m1Done = Boolean(
          this.charteState?.finished ||
          this.isRewardedKey('module0:charte-complete') ||
          (Array.isArray(this.rewardedActivities) && this.rewardedActivities.filter(k => String(k).startsWith('charte:sit-')).length >= 4)
        );
        const m2Done = Boolean(
          this.m0DecoState?.completed ||
          this.isRewardedKey('module0:deco-mdp')
        );
        return [
          {
            id: 'm0-charte',
            moduleId: 'module-0',
            num: 1,
            titre: 'Jeu : OK ou PAS OK ? (Charte informatique)',
            shortTitle: 'Charte : OK ou PAS OK ?',
            isQuizz: true,
            status: m1Done ? 'valide' : null
          },
          {
            id: 'm0-mdp-deco',
            moduleId: 'module-0',
            num: 2,
            titre: 'Atelier : Mot de passe blindé & Déconnexion (1-3-4-2)',
            shortTitle: 'Mot de passe & Déconnexion',
            isQuizz: false,
            status: m2Done ? 'valide' : null
          }
        ];
      }

      if (mod === 'escape-game') {
        return [
          {
            id: 'eg-1',
            moduleId: 'escape-game',
            dossierNum: 1,
            num: 1,
            titre: 'Dossier 1 : Le Message Codé (Radio Morse)',
            shortTitle: 'Dossier 1 : Morse',
            isQuizz: false,
            status: (unlockedDossiers.includes(2) || this.isRewardedKey('eg:dossier-1') || this.egState?.finished) ? 'valide' : null
          },
          {
            id: 'eg-2',
            moduleId: 'escape-game',
            dossierNum: 2,
            num: 2,
            titre: 'Dossier 2 : Alerte Hameçonnage (Phishing)',
            shortTitle: 'Dossier 2 : Phishing',
            isQuizz: false,
            status: (unlockedDossiers.includes(3) || this.isRewardedKey('eg:dossier-2') || this.egState?.finished) ? 'valide' : null
          },
          {
            id: 'eg-3',
            moduleId: 'escape-game',
            dossierNum: 3,
            num: 3,
            titre: 'Dossier 3 : L\'Hallucination de l\'IA (Atomium)',
            shortTitle: 'Dossier 3 : IA Atomium',
            isQuizz: false,
            status: (unlockedDossiers.includes(4) || this.isRewardedKey('eg:dossier-3') || this.egState?.finished) ? 'valide' : null
          },
          {
            id: 'eg-4',
            moduleId: 'escape-game',
            dossierNum: 4,
            num: 4,
            titre: 'Dossier 4 : Le Fichier Fantôme (Serveur)',
            shortTitle: 'Dossier 4 : Fichier Fantôme',
            isQuizz: false,
            status: (unlockedDossiers.includes(5) || this.isRewardedKey('eg:dossier-4') || this.egState?.finished) ? 'valide' : null
          },
          {
            id: 'eg-5',
            moduleId: 'escape-game',
            dossierNum: 5,
            num: 5,
            titre: 'Dossier 5 : Réparer les Extensions (.docx, .png, .mp3, .pptx)',
            shortTitle: 'Dossier 5 : Extensions',
            isQuizz: false,
            status: (this.egState?.finished || this.isRewardedKey('eg:dossier-5')) ? 'valide' : null
          }
        ];
      }

      if (mod === 'ch1-communication') {
        return [
          {
            id: 'ch1-q-reseaux',
            moduleId: 'ch1-communication',
            subthemeKey: 'reseaux',
            num: 1,
            titre: 'Quiz : Réseaux socio-numériques (' + (this.altxBank?.comm?.reseaux?.questions?.length || 14) + ' Q)',
            shortTitle: 'Quiz Réseaux',
            isQuizz: true,
            status: (c['NUM-1.D1'] === 'acquis' || this.hasAnyRewardPrefix('bank:comm:reseaux:')) ? 'valide' : null
          },
          {
            id: 'ch1-q-messagerie',
            moduleId: 'ch1-communication',
            subthemeKey: 'messagerie',
            num: 2,
            titre: 'Quiz : Messagerie & Courriel (' + (this.altxBank?.comm?.messagerie?.questions?.length || 27) + ' Q)',
            shortTitle: 'Quiz Messagerie',
            isQuizz: true,
            status: (c['NUM-1.D5'] === 'acquis' || this.hasAnyRewardPrefix('bank:comm:messagerie:')) ? 'valide' : null
          },
          {
            id: 'ch1-q-ethique',
            moduleId: 'ch1-communication',
            subthemeKey: 'ethique',
            num: 3,
            titre: 'Quiz : Éthique, Droits & IA (' + (this.altxBank?.comm?.ethique?.questions?.length || 24) + ' Q)',
            shortTitle: 'Quiz Éthique & IA',
            isQuizz: true,
            status: (c['NUM-1.D6'] === 'acquis' || this.hasAnyRewardPrefix('bank:comm:ethique:')) ? 'valide' : null
          },
          {
            id: 'ch1-q-collab',
            moduleId: 'ch1-communication',
            subthemeKey: 'collaboration',
            num: 4,
            titre: 'Quiz : Outils collaboratifs & Cloud (' + (this.altxBank?.comm?.collaboration?.questions?.length || 20) + ' Q)',
            shortTitle: 'Quiz Outils & Cloud',
            isQuizz: true,
            status: (c['NUM-1.D3'] === 'acquis' || this.hasAnyRewardPrefix('bank:comm:collaboration:')) ? 'valide' : null
          },
          {
            id: 'ch1-atelier-email',
            moduleId: 'ch1-communication',
            num: 5,
            titre: 'Atelier : Rédiger un e-mail officiel avec Cci (p. 64)',
            shortTitle: 'Atelier Courriel Cci',
            isQuizz: false,
            status: (this.emailSim?.validationResults?.scoreGlobal >= 5 || this.isRewardedKey('atelier:email-sim') || c['NUM-1.P2'] === 'acquis') ? 'valide' : null
          },
          {
            id: 'ch1-defi-netiquette',
            moduleId: 'ch1-communication',
            num: 6,
            titre: 'Défi : Le Traducteur Nétiquette (p. 43 & 59)',
            shortTitle: 'Défi Nétiquette',
            isQuizz: false,
            status: (this.defisLudiques?.netiquette?.completed || this.defisLudiques?.netiquette?.validated || this.isRewardedKey('defi:netiquette-ch1')) ? 'valide' : null
          },
          {
            id: 'ch1-projet-app',
            moduleId: 'ch1-communication',
            num: 7,
            titre: 'Projet : Invente ton application collaborative (p. 84)',
            shortTitle: 'Projet Application',
            isQuizz: false,
            status: (this.missionApp?.isSubmitted || this.isRewardedKey('atelier:mission-app') || c['NUM-1.M1'] === 'acquis') ? 'valide' : null
          },
          {
            id: 'ch1-bilan',
            moduleId: 'ch1-communication',
            num: 8,
            titre: 'Bilan : Auto-évaluation des compétences Ch. 1 (p. 83)',
            shortTitle: 'Bilan Chapitre 1',
            isQuizz: false,
            status: (this.bilanCh1Validated || this.isRewardedKey('bilan:ch1')) ? 'valide' : null
          }
        ];
      }

      if (mod === 'ch2-securite') {
        return [
          {
            id: 'ch2-q-profil',
            moduleId: 'ch2-securite',
            subthemeKeySecu: 'profil',
            num: 1,
            titre: 'Quiz : Profil & Vie privée (' + (this.altxBank?.secu?.profil?.questions?.length || 23) + ' Q)',
            shortTitle: 'Quiz Profil',
            isQuizz: true,
            status: (c['NUM-2.D1'] === 'acquis' || this.hasAnyRewardPrefix('bank:secu:profil:')) ? 'valide' : null
          },
          {
            id: 'ch2-q-signaletique',
            moduleId: 'ch2-securite',
            subthemeKeySecu: 'signaletique',
            num: 2,
            titre: 'Quiz : Signalétiques PEGI & BienVu (' + (this.altxBank?.secu?.signaletique?.questions?.length || 20) + ' Q)',
            shortTitle: 'Quiz PEGI & BienVu',
            isQuizz: true,
            status: (c['NUM-2.D2'] === 'acquis' || this.hasAnyRewardPrefix('bank:secu:signaletique:')) ? 'valide' : null
          },
          {
            id: 'ch2-q-cyber',
            moduleId: 'ch2-securite',
            subthemeKeySecu: 'cyber',
            num: 3,
            titre: 'Quiz : Cyberrisques & HTTPS (' + (this.altxBank?.secu?.cyber?.questions?.length || 28) + ' Q)',
            shortTitle: 'Quiz Cyberrisques',
            isQuizz: true,
            status: (c['NUM-2.D6'] === 'acquis' || this.hasAnyRewardPrefix('bank:secu:cyber:')) ? 'valide' : null
          },
          {
            id: 'ch2-q-attention',
            moduleId: 'ch2-securite',
            subthemeKeySecu: 'confidentialite',
            num: 4,
            titre: 'Quiz : Économie de l\'attention & 3P (' + (this.altxBank?.secu?.confidentialite?.questions?.length || 20) + ' Q)',
            shortTitle: 'Quiz Attention & 3P',
            isQuizz: true,
            status: (c['NUM-2.D5'] === 'acquis' || this.hasAnyRewardPrefix('bank:secu:confidentialite:')) ? 'valide' : null
          },
          {
            id: 'ch2-q-traces',
            moduleId: 'ch2-securite',
            subthemeKeySecu: 'identite',
            num: 5,
            titre: 'Quiz : Traces numériques & Adresse IP (' + (this.altxBank?.secu?.identite?.questions?.length || 17) + ' Q)',
            shortTitle: 'Quiz Traces & IP',
            isQuizz: true,
            status: (c['NUM-2.D8'] === 'acquis' || this.hasAnyRewardPrefix('bank:secu:identite:')) ? 'valide' : null
          },
          {
            id: 'ch2-atelier-https',
            moduleId: 'ch2-securite',
            num: 6,
            titre: 'Atelier : Inspecteur d\'Adresses Web HTTP vs HTTPS (p. 106)',
            shortTitle: 'Inspecteur HTTPS',
            isQuizz: false,
            status: (this.isRewardedKey('atelier:http-banque') || c['NUM-2.D3'] === 'acquis') ? 'valide' : null
          },
          {
            id: 'ch2-atelier-tri',
            moduleId: 'ch2-securite',
            num: 7,
            titre: 'Atelier : Données Actives vs Traces Passives (p. 114)',
            shortTitle: 'Tri Actif vs Passif',
            isQuizz: false,
            status: ((this.triDonnees?.valide && this.triDonnees?.score === 6) || this.isRewardedKey('atelier:tri-donnees') || c['NUM-2.D4'] === 'acquis') ? 'valide' : null
          },
          {
            id: 'ch2-defi-lucas',
            moduleId: 'ch2-securite',
            num: 8,
            titre: 'Défi : Inspecteur de Profil — Le compte de Lucas (p. 125)',
            shortTitle: 'Défi Profil Lucas',
            isQuizz: false,
            status: (this.defisLudiques?.lucasProfil?.completed || (this.defisLudiques?.lucasProfil?.foundFlaws?.length || 0) >= 5 || this.isRewardedKey('defi:lucas-profil')) ? 'valide' : null
          },
          {
            id: 'ch2-defi-lina',
            moduleId: 'ch2-securite',
            num: 9,
            titre: 'Défi : Révélateur de Permissions — Lampe de Lina (p. 114)',
            shortTitle: 'Défi Permissions Lina',
            isQuizz: false,
            status: (this.defisLudiques?.linaPermissions?.completed || this.isRewardedKey('defi:lina-permissions')) ? 'valide' : null
          },
          {
            id: 'ch2-projet-citoyen',
            moduleId: 'ch2-securite',
            num: 10,
            titre: 'Projet Citoyen : Campagne des 3 Réflexes (p. 158)',
            shortTitle: 'Projet 3 Réflexes',
            isQuizz: false,
            status: (this.missionSecu?.isSubmitted || this.isRewardedKey('atelier:mission-secu') || c['NUM-2.M1'] === 'acquis') ? 'valide' : null
          },
          {
            id: 'ch2-bilan',
            moduleId: 'ch2-securite',
            num: 11,
            titre: 'Bilan : Auto-évaluation des compétences Ch. 2 (p. 147)',
            shortTitle: 'Bilan Chapitre 2',
            isQuizz: false,
            status: (this.bilanCh2Validated || this.isRewardedKey('bilan:ch2')) ? 'valide' : null
          }
        ];
      }

      if (mod === 'ch3-ia') {
        return [
          {
            id: 'ch3-quizz-ia',
            moduleId: 'ch3-ia',
            num: 1,
            titre: 'Quizz @lt_X : Intelligence Artificielle, Limites & Éthique (15 questions)',
            shortTitle: 'Quizz Ch. 3 (15 Q)',
            isQuizz: true,
            status: (this.tome1bQuiz?.ch3?.completed || this.isRewardedKey('quiz:tome1b-ch3')) ? 'valide' : null
          },
          {
            id: 'ch3-atelier-prompt',
            moduleId: 'ch3-ia',
            num: 2,
            titre: 'Atelier Pratique : Construire un Prompt en 5 étapes (Rôle, Tâche, Contexte, Format, Ajustement)',
            shortTitle: 'Atelier Prompt 5 étapes',
            isQuizz: false,
            status: (this.tome1bAtelier?.ch3?.validated || this.isRewardedKey('atelier:tome1b-ch3')) ? 'valide' : null
          }
        ];
      }

      if (mod === 'ch4-donnees') {
        return [
          {
            id: 'ch4-quizz-donnees',
            moduleId: 'ch4-donnees',
            num: 1,
            titre: 'Quizz @lt_X : Hardware, Extensions, Réseau & Tailles de fichiers (15 questions)',
            shortTitle: 'Quizz Ch. 4 (15 Q)',
            isQuizz: true,
            status: (this.tome1bQuiz?.ch4?.completed || this.isRewardedKey('quiz:tome1b-ch4')) ? 'valide' : null
          },
          {
            id: 'ch4-atelier-fichiers',
            moduleId: 'ch4-donnees',
            num: 2,
            titre: 'Atelier Pratique : Unités (o → To), Nommage de dossiers & Export PDF',
            shortTitle: 'Atelier Fichiers & Export',
            isQuizz: false,
            status: (this.tome1bAtelier?.ch4?.validated || this.isRewardedKey('atelier:tome1b-ch4')) ? 'valide' : null
          }
        ];
      }

      if (mod === 'ch5-creation') {
        return [
          {
            id: 'ch5-quizz-creation',
            moduleId: 'ch5-creation',
            num: 1,
            titre: 'Quizz @lt_X : Traitement de texte, Variables, Fake News & Logigramme (15 questions)',
            shortTitle: 'Quizz Ch. 5 (15 Q)',
            isQuizz: true,
            status: (this.tome1bQuiz?.ch5?.completed || this.isRewardedKey('quiz:tome1b-ch5')) ? 'valide' : null
          },
          {
            id: 'ch5-atelier-algo',
            moduleId: 'ch5-creation',
            num: 2,
            titre: 'Atelier Pratique : Logigramme, Culture numérique & Scratch (Triangle 120°)',
            shortTitle: 'Atelier Logigramme & Scratch',
            isQuizz: false,
            status: (this.tome1bAtelier?.ch5?.validated || this.isRewardedKey('atelier:tome1b-ch5')) ? 'valide' : null
          }
        ];
      }

      return [];
    },

    getCurrentFmttnModuleMissions() {
      return this.getFmttnMissionsForModule(this.selectedModuleId);
    },

    getCurrentFmttnMission() {
      const list = this.getCurrentFmttnModuleMissions();
      return list.find(m => m.id === this.activeFmttnMissionId) || list[0] || null;
    },

    isLastFmttnMission() {
      const list = this.getCurrentFmttnModuleMissions();
      if (!list.length) return true;
      return list[list.length - 1]?.id === this.activeFmttnMissionId;
    },

    relireLeconFmttn() {
      this.activeTab = 'cours';
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },

    selectFmttnModule(moduleId, defaultTab = 'cours') {
      this.selectedModuleId = moduleId;
      this.activeTab = defaultTab;
      const list = this.getFmttnMissionsForModule(moduleId);
      if (list.length > 0) {
        this.selectFmttnMission(list[0].id, false);
      }
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },

    ouvrirAtelierFmttn(moduleId = null, missionId = null) {
      if (moduleId && moduleId !== this.selectedModuleId) {
        this.selectedModuleId = moduleId;
      }
      this.activeTab = 'pratique';
      const list = this.getFmttnMissionsForModule(this.selectedModuleId);
      if (missionId && list.some(m => m.id === missionId)) {
        this.selectFmttnMission(missionId, false);
      } else if (!list.some(m => m.id === this.activeFmttnMissionId) && list.length > 0) {
        const firstTodo = list.find(m => m.status !== 'valide') || list[0];
        this.selectFmttnMission(firstTodo.id, false);
      }
      if (typeof window !== 'undefined' && window.scrollTo) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },

    selectFmttnMission(missionId, switchToPratique = true) {
      const list = this.getCurrentFmttnModuleMissions();
      const found = list.find(m => m.id === missionId) || list[0];
      if (!found) return;
      this.activeFmttnMissionId = found.id;
      this.showQuizCourseHint = false;
      if (switchToPratique) {
        this.activeTab = 'pratique';
      }
      if (found.subthemeKey) {
        this.changeSubtheme(found.subthemeKey);
      }
      if (found.subthemeKeySecu) {
        this.changeSubthemeSecu(found.subthemeKeySecu);
      }
      if (found.dossierNum) {
        this.egState.activeDossier = found.dossierNum;
        if (!this.egState.dossierUnlocked.includes(found.dossierNum)) {
          this.egState.dossierUnlocked.push(found.dossierNum);
        }
      }
    },

    nextFmttnMission() {
      const list = this.getCurrentFmttnModuleMissions();
      const idx = list.findIndex(m => m.id === this.activeFmttnMissionId);
      if (idx !== -1 && idx < list.length - 1) {
        this.selectFmttnMission(list[idx + 1].id, true);
        if (typeof window !== 'undefined' && window.scrollTo) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      // Sinon passer à la leçon du module suivant
      const order = ['module-0', 'escape-game', 'ch1-communication', 'ch2-securite', 'ch3-ia', 'ch4-donnees', 'ch5-creation'];
      const mIdx = order.indexOf(this.selectedModuleId);
      if (mIdx !== -1 && mIdx < order.length - 1) {
        this.selectFmttnModule(order[mIdx + 1], 'cours');
      }
    },

    prevFmttnMission() {
      if (this.activeTab === 'pratique') {
        const list = this.getCurrentFmttnModuleMissions();
        const idx = list.findIndex(m => m.id === this.activeFmttnMissionId);
        if (idx > 0) {
          this.selectFmttnMission(list[idx - 1].id, true);
          return;
        }
        this.activeTab = 'cours';
        return;
      }
      const order = ['module-0', 'escape-game', 'ch1-communication', 'ch2-securite', 'ch3-ia', 'ch4-donnees', 'ch5-creation'];
      const mIdx = order.indexOf(this.selectedModuleId);
      if (mIdx > 0) {
        this.selectFmttnModule(order[mIdx - 1], 'cours');
      }
    },

    validerM0Deco() {
      if (!this.m0DecoState.selectedOrder || !this.m0DecoState.selectedPassword) {
        this.m0DecoState.validated = true;
        this.m0DecoState.completed = false;
        this.m0DecoState.feedback = '👉 Choisis d\'abord un mot de passe ET un ordre de déconnexion.';
        return;
      }
      const orderOk = this.m0DecoState.selectedOrder === '1-3-4-2';
      const pwdOk = this.m0DecoState.selectedPassword === 'PommeVelo!27';
      this.m0DecoState.validated = true;
      this.m0DecoState.completed = orderOk && pwdOk;
      if (orderOk && pwdOk) {
        this.m0DecoState.feedback = '✅ Parfait ! Ordre 1-3-4-2 (Enregistrer ➔ Se déconnecter du compte ➔ Fermer le navigateur ➔ Fermer la session PC) et mot de passe de 12+ caractères avec majuscules, minuscules, chiffres et symbole validés !';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('module0:deco-mdp', 20, 'Module 0 : Mot de passe & Déconnexion 1-3-4-2');
        }
        this.syncCurrentStudentProgress();
      } else {
        const aRevoir = [];
        if (!pwdOk) aRevoir.push('le mot de passe (longueur, majuscules, minuscules, chiffres, symbole : lequel coche tout ?)');
        if (!orderOk) aRevoir.push('l\'ordre de déconnexion (que faut-il faire AVANT de fermer ? relis la p. 16 du manuel)');
        this.m0DecoState.feedback = '❌ Pas encore. À revoir : ' + aRevoir.join(' et ') + '.';
      }
    },

    validerBilanCh1() {
      this.bilanCh1Validated = true;
      if (typeof this.attribuerXpUnique === 'function') {
        this.attribuerXpUnique('bilan:ch1', 15, 'Auto-évaluation Chapitre 1');
      }
      this.syncCurrentStudentProgress();
    },

    validerBilanCh2() {
      this.bilanCh2Validated = true;
      if (typeof this.attribuerXpUnique === 'function') {
        this.attribuerXpUnique('bilan:ch2', 15, 'Auto-évaluation Chapitre 2');
      }
      this.syncCurrentStudentProgress();
    },

    getCurrentNetiquetteScenario() {
      const idx = Number(this.defisLudiques?.netiquette?.currentIndex || 0);
      return this.netiquetteScenarios[idx] || this.netiquetteScenarios[0];
    },

    choisirOptionNetiquette(oIdx) {
      if (!this.defisLudiques.netiquette || typeof this.defisLudiques.netiquette.currentIndex !== 'number') {
        this.defisLudiques.netiquette = { currentIndex: 0, selectedChoice: null, completed: false, validated: false, score: 0, feedback: '' };
      }
      this.defisLudiques.netiquette.selectedChoice = oIdx;
      const sc = this.getCurrentNetiquetteScenario();
      const opt = sc.options[oIdx];
      if (opt?.correct) {
        this.defisLudiques.netiquette.feedback = `✅ ${opt.explication}`;
      } else {
        this.defisLudiques.netiquette.feedback = `❌ ${opt?.explication || 'Ce choix ne respecte pas la Nétiquette @lt_X. Réessaie !'}`;
      }
    },

    questionSuivanteNetiquette() {
      const net = this.defisLudiques.netiquette;
      if ((net.currentIndex || 0) < this.netiquetteScenarios.length - 1) {
        net.currentIndex = (net.currentIndex || 0) + 1;
        net.selectedChoice = null;
        net.feedback = '';
      } else {
        net.completed = true;
        net.validated = true;
        net.feedback = '🎉 Sans-faute (3/3) ! Tu maîtrises la Nétiquette, le droit à l\'image et le champ Cci (RGPD) !';
        this.eleveCompetences['NUM-1.D6'] = 'acquis';
        this.eleveCompetences['NUM-1.P6'] = 'acquis';
        this.eleveCompetences['NUM-1.P7'] = 'acquis';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('defi:netiquette-ch1', 25, 'Défi Nétiquette & Citoyenneté');
        }
        this.syncCurrentStudentProgress();
      }
    },

    reinitialiserDefiNetiquette() {
      this.defisLudiques.netiquette = {
        currentIndex: 0,
        selectedChoice: null,
        completed: false,
        validated: true,
        score: 3,
        feedback: ''
      };
    },

    hasFoundLucasFlaw(flawId) {
      const list = this.defisLudiques?.lucasProfil?.foundFlaws || this.defisLudiques?.lucasProfil?.fixedFlaws || [];
      return Array.isArray(list) && list.includes(flawId);
    },

    cliquerFailleLucas(flawId) {
      if (!this.defisLudiques.lucasProfil || !Array.isArray(this.defisLudiques.lucasProfil.foundFlaws)) {
        this.defisLudiques.lucasProfil = { foundFlaws: [], fixedFlaws: [], completed: false, lastFeedback: '' };
      }
      const flaw = this.lucasProfileFlawsData.find(f => f.id === flawId);
      if (!this.defisLudiques.lucasProfil.foundFlaws.includes(flawId)) {
        this.defisLudiques.lucasProfil.foundFlaws.push(flawId);
      }
      this.defisLudiques.lucasProfil.lastFeedback = flaw
        ? `🔍 ${flaw.zone} sécurisée : ${flaw.explication}`
        : 'Faille corrigée !';

      if (this.defisLudiques.lucasProfil.foundFlaws.length >= 5 && !this.defisLudiques.lucasProfil.completed) {
        this.defisLudiques.lucasProfil.completed = true;
        this.defisLudiques.lucasProfil.lastFeedback = '🎉 Bravo ! Les 5 failles du profil de Lucas sont corrigées : son compte est maintenant privé et sécurisé !';
        this.eleveCompetences['NUM-2.D1'] = 'acquis';
        this.eleveCompetences['NUM-2.P4'] = 'acquis';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('defi:lucas-profil', 25, 'Inspecteur de Profil (Lucas)');
        }
      }
      this.syncCurrentStudentProgress();
    },

    basculerPermissionLina(permId) {
      const items = this.defisLudiques?.linaPermissions?.items || [];
      const item = items.find(i => i.id === permId);
      if (item) {
        item.autorise = !item.autorise;
      }
    },

    validerPermissionsLina() {
      const items = this.defisLudiques?.linaPermissions?.items || [];
      const allCorrect = items.every(i => i.autorise === i.legitime);
      this.defisLudiques.linaPermissions.validated = true;
      this.defisLudiques.linaPermissions.completed = allCorrect;
      this.defisLudiques.linaPermissions.isCorrect = allCorrect;

      if (allCorrect) {
        this.defisLudiques.linaPermissions.feedback = '🎉 Bravo ! Une lampe de poche n\'a besoin QUE du Flash LED (ON) : tu as bloqué le GPS, les contacts, le micro et la galerie (OFF) !';
        this.eleveCompetences['NUM-2.D4'] = 'acquis';
        this.eleveCompetences['NUM-2.P4'] = 'acquis';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('defi:lina-permissions', 25, 'Révélateur de Permissions (Lina)');
        }
      } else {
        this.defisLudiques.linaPermissions.feedback = '⚠️ Attention : laisse uniquement le « Flash LED » sur AUTORISÉ (ON) et bascule les 4 permissions espionnes (GPS, Contacts, Micro, Photos) sur BLOQUÉ (OFF) !';
      }
      this.syncCurrentStudentProgress();
    },

    getAllCompetencesCh1() {
      const c = this.competences || {};
      return [...(c.je_decouvre || []), ...(c.je_pratique || []), ...(c.je_maitrise || [])];
    },

    getAllCompetencesCh2() {
      const c = this.competencesCh2 || {};
      return [...(c.je_decouvre || []), ...(c.je_pratique || []), ...(c.je_maitrise || [])];
    },

    getCurrentCharteSituation() {
      const situations = this.module0?.parties?.[1]?.situations || [];
      return situations[this.charteState.currentIndex] || { 
        id: "none", 
        scenario: "Théo termine son travail, se déconnecte de sa session et éteint l'écran de l'ordinateur.", 
        est_ok: true, 
        explication: "Bravo ! Théo respecte le matériel et protège ses données personnelles en fermant sa session." 
      };
    },

    repondreCharte(choice) {
      if (this.charteState.hasAnswered) return;
      const sit = this.getCurrentCharteSituation();
      this.charteState.userChoice = choice;
      this.charteState.hasAnswered = true;

      if (choice === sit.est_ok) {
        this.charteState.score += 10;
        const charteKey = `charte:sit-${sit.id || this.charteState.currentIndex}`;
        this.attribuerXpUnique(charteKey, 15, `Situation Charte #${this.charteState.currentIndex + 1}`);
        this.tutorMood = 'happy';
      } else {
        this.tutorMood = 'thinking';
      }

      this.syncCurrentStudentProgress();
    },

    charteSuivante() {
      const situations = this.module0?.parties?.[1]?.situations || [];
      if (this.charteState.currentIndex < situations.length - 1) {
        this.charteState.currentIndex++;
        this.charteState.userChoice = null;
        this.charteState.hasAnswered = false;
      } else {
        this.charteState.finished = true;
        if (!Array.isArray(this.fmttnUnlockedBadges)) this.fmttnUnlockedBadges = [];
        if (!this.fmttnUnlockedBadges.includes('badge-charte')) {
          this.fmttnUnlockedBadges.push('badge-charte');
        }
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('module0:charte-complete', 20, 'Charte Informatique validée');
        }
        this.syncCurrentStudentProgress();
      }
    },

    situationCharteSuivante() {
      this.charteSuivante();
    },

    recommencerCharte() {
      this.charteState.currentIndex = 0;
      this.charteState.userChoice = null;
      this.charteState.hasAnswered = false;
      this.charteState.score = 0;
      this.charteState.finished = false;
    },

    reinitialiserCharte() {
      this.recommencerCharte();
    },

    clickPhishSusp(key) {
      if (this.egState.foundPhish.has(key)) return;
      this.egState.foundPhish.add(key);
      const order = ['sender', 'urgent', 'password', 'link'];
      const map = { sender: '7', urgent: '3', password: '1', link: '9' };
      this.egState.phishDigits = order.map(k => this.egState.foundPhish.has(k) ? map[k] : '_');
    },

    getFichiersServeurFiltres() {
      const list = this.escapeGame?.dossiers?.[3]?.fichiers_serveur || [];
      const q = (this.egState.searchFile || '').toLowerCase().trim();
      if (!q) return list;
      return list.filter(f => 
        f.nom.toLowerCase().includes(q) || 
        f.proprio.toLowerCase().includes(q) || 
        f.type.toLowerCase().includes(q)
      );
    },

    selectionnerFichierDossier4(fichier) {
      this.egState.selectedFile = fichier;
      this.egState.inputCode = fichier.nom;
    },

    validerDossier5() {
      const sel = this.egState.dossier5Selections;
      const correct = (
        sel['histoire.docx'] === 'Traitement de texte' &&
        sel['paysage.png'] === 'Éditeur d\'image' &&
        sel['jingle.mp3'] === 'Lecteur audio' &&
        sel['expose.pptx'] === 'Logiciel de présentation'
      );

      if (correct) {
        this.egState.isSuccess = true;
        this.egState.feedback = 'Bravo ! Tu as associé chaque extension au bon outil numérique ! Dossier 5 restauré 🎉';
        this.egState.finished = true;
        this.attribuerXpUnique('eg:dossier-5', 50, 'Escape Game : Dossier 5 restauré');
        this.syncCurrentStudentProgress();
      } else {
        this.egState.feedback = 'Certaines associations sont incorrectes. Vérifie : .docx pour le texte, .png pour l\'image, .mp3 pour le son et .pptx pour la présentation.';
      }
    },

    validerCodeDossier() {
      const code = this.egState.inputCode.trim().toUpperCase().replace(/\s/g, '');
      const current = this.egState.activeDossier;

      if (current === 1) {
        if (code === 'COMMUNIQUER') {
          this.egState.isSuccess = true;
          this.egState.feedback = 'Bravo ! Le Dossier 1 (COMMUNICATION) est déverrouillé !';
          this.attribuerXpUnique('eg:dossier-1', 25, 'Escape Game : Dossier 1');
          this.debloquerDossierSuivant(2);
        } else {
          this.egState.feedback = 'Code incorrect. Indice : assemble les 2 parties ("COMM" du chat + radio morse "UNIQUER").';
        }
      } else if (current === 2) {
        if (code === '7319') {
          this.egState.isSuccess = true;
          this.egState.feedback = 'Alerte neutralisée ! Le Dossier 2 (SÉCURITÉ) est déverrouillé !';
          this.attribuerXpUnique('eg:dossier-2', 25, 'Escape Game : Dossier 2');
          this.debloquerDossierSuivant(3);
        } else {
          this.egState.feedback = 'Code erroné. Repère les 4 indices suspects dans le mail de phishing.';
        }
      } else if (current === 3) {
        if (code === 'FER') {
          this.egState.isSuccess = true;
          this.egState.feedback = 'Exact ! L\'Atomium est un cristal de fer, pas de cuivre ! Dossier 3 (IA) débloqué.';
          this.attribuerXpUnique('eg:dossier-3', 25, 'Escape Game : Dossier 3');
          this.debloquerDossierSuivant(4);
        } else {
          this.egState.feedback = 'Indice : quel matériau compose réellement le cristal de l\'Atomium ?';
        }
      } else if (current === 4) {
        if (code === 'AURORE.PNG' || code === 'AURORE') {
          this.egState.isSuccess = true;
          this.egState.feedback = 'Fichier fantôme identifié avec succès (aurore.png) ! Dossier 4 (DONNÉES) déverrouillé.';
          this.attribuerXpUnique('eg:dossier-4', 25, 'Escape Game : Dossier 4');
          this.debloquerDossierSuivant(5);
        } else {
          this.egState.feedback = 'Vérifie dans l\'explorateur : Image de Sam du 12/09 pesant plus de 5 Mo.';
        }
      }
    },

    debloquerDossierSuivant(num) {
      if (!this.egState.dossierUnlocked.includes(num)) {
        this.egState.dossierUnlocked.push(num);
      }
      this.syncCurrentStudentProgress();

      setTimeout(() => {
        this.egState.activeDossier = num;
        this.activeFmttnMissionId = `eg-${num}`;
        this.egState.inputCode = '';
        this.egState.feedback = '';
        this.egState.isSuccess = false;
      }, 1500);
    },

    getActiveSubtheme() {
      return this.altxBank?.comm?.[this.activeSubthemeKey] || this.altxBank?.comm?.reseaux || { questions: [], lecon: '' };
    },

    getFormattedActiveLecon() {
      return formatAltxLeconHtml(this.getActiveSubtheme()?.lecon || '');
    },

    getCurrentBankQuestion() {
      const st = this.getActiveSubtheme();
      return st.questions[this.bankQuestionIndex] || st.questions[0] || { choices: [], corrige_enseignant: '', question: '' };
    },

    selectBankChoice(choice) {
      if (this.bankSubmitted) return;
      this.bankUserSelection = choice;
    },

    /** Nombre de questions réussies / total pour un sous-thème de la banque de QCM. */
    getBankSubthemeProgress(domain, subKey) {
      const total = (this.altxBank?.[domain]?.[subKey]?.questions || []).length;
      const prefix = `bank:${domain}:${subKey}:q`;
      const done = new Set((this.rewardedActivities || []).filter(k => String(k).startsWith(prefix))).size;
      const needed = Math.max(1, Math.ceil(total * BANK_MASTERY_RATIO));
      return { done: Math.min(done, total), total, needed, mastered: total > 0 && done >= needed };
    },

    /** Une compétence passe à « acquis » seulement quand 80 % du sous-thème est réussi. */
    updateBankCompetences(domain, subKey) {
      const codes = BANK_COMPETENCES[domain]?.[subKey] || [];
      if (!this.getBankSubthemeProgress(domain, subKey).mastered) return;
      codes.forEach(code => { this.eleveCompetences[code] = 'acquis'; });
    },

    validerBankReponse() {
      if (!this.bankUserSelection) return;
      const q = this.getCurrentBankQuestion();
      this.bankSubmitted = true;
      this.bankIsCorrect = (this.bankUserSelection === q.rep);

      if (this.bankIsCorrect) {
        const bankKey = `bank:comm:${this.activeSubthemeKey}:q${this.bankQuestionIndex}`;
        const granted = this.attribuerXpUnique(bankKey, 10, `QCM ${this.activeSubthemeKey} Q${this.bankQuestionIndex + 1}`);
        if (granted) this.bankScore += 10;
        this.tutorMood = 'happy';

        this.updateBankCompetences('comm', this.activeSubthemeKey);
      } else {
        this.tutorMood = 'thinking';
      }

      this.syncCurrentStudentProgress();
    },

    bankQuestionSuivante() {
      const st = this.getActiveSubtheme();
      if (this.bankQuestionIndex < st.questions.length - 1) {
        this.bankQuestionIndex++;
        this.bankUserSelection = null;
        this.bankSubmitted = false;
        this.bankIsCorrect = false;
      } else {
        this.notify(`Entraînement terminé ! Score : ${this.bankScore} points.`);
        this.bankQuestionIndex = 0;
        this.bankUserSelection = null;
        this.bankSubmitted = false;
      }
    },

    changeSubtheme(key) {
      this.activeSubthemeKey = key;
      this.bankQuestionIndex = 0;
      this.bankUserSelection = null;
      this.bankSubmitted = false;
      this.bankIsCorrect = false;
    },

    resetEmailSim() {
      this.emailSim = {
        destinataire: 'secretariat@ecole.be',
        cc: '',
        cci: '',
        objet: '',
        corps: '',
        hasAttachment: false,
        validationResults: null
      };
    },

    analyserEmailSimule() {
      const corps = String(this.emailSim.corps || '');
      const text = corps.toLowerCase();
      const obj = String(this.emailSim.objet || '').trim();
      const dest = String(this.emailSim.destinataire || '').trim();
      const cci = String(this.emailSim.cci || '').trim();
      const userFirst = String(this.user?.nom || '').toLowerCase().trim().split(/\s+/)[0] || '';
      const userClass = String(this.user?.classe || '').toLowerCase().trim();

      const results = {
        destOk: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dest),
        objetOk: obj.length >= 5 && obj.length <= 80,
        politesseDebut: /\b(bonjour|bonsoir|madame|monsieur|cher|chère)\b/.test(text),
        politesseFin: /\b(cordialement|salutations|bien à vous|merci|bonne journée)\b/.test(text),
        signature: (userFirst.length >= 2 && text.includes(userFirst)) || (userClass.length >= 2 && text.includes(userClass)) || text.includes('moreau') || /\n[^\n]{2,35}$/.test(corps.trim()),
        cciProtege: cci.includes('@'),
        pasMajuscules: corps.trim().length > 0 && !/[A-Z]{8,}/.test(corps)
      };

      // Score sur les 6 critères affichés dans la grille @lt_X
      const scoredKeys = ['objetOk', 'politesseDebut', 'politesseFin', 'signature', 'cciProtege', 'pasMajuscules'];
      results.scoreGlobal = scoredKeys.filter(k => results[k]).length;
      this.emailSim.validationResults = results;

      if (results.scoreGlobal >= 5 && results.destOk) {
        this.eleveCompetences['NUM-1.P2'] = 'acquis';
        this.eleveCompetences['NUM-1.P6'] = 'acquis';
        this.eleveCompetences['NUM-1.P8'] = 'acquis';
        this.attribuerXpUnique('atelier:email-sim', 20, 'Simulateur Courriel Professionnel');
      } else {
        this.eleveCompetences['NUM-1.P2'] = 'en_cours';
      }

      this.syncCurrentStudentProgress();
    },

    setBilanItem(code, niveau) {
      this.bilanPersonnel[code] = niveau;
      this.syncCurrentStudentProgress();
    },

    soumettreMissionApp() {
      this.missionApp.isSubmitted = true;
      this.missionApp.aiFeedback = `Excellente proposition pour ton outil "${this.missionApp.nom}" ! L'idée du ${this.missionApp.fonctionUnique} répond parfaitement à l'objectif de concentration numérique. Tes règles d'éthique sont claires et conformes à la nétiquette @lt_X. Compétence NUM-1.M1 validée !`;
      this.eleveCompetences['NUM-1.M1'] = 'acquis';
      this.attribuerXpUnique('atelier:mission-app', 30, 'Mission Créative Chapitre 1');
      this.syncCurrentStudentProgress();
    },

    getActiveSubthemeSecu() {
      return this.altxBank?.secu?.[this.activeSubthemeKeySecu] || this.altxBank?.secu?.profil || { questions: [], lecon: '' };
    },

    getFormattedActiveLeconSecu() {
      return formatAltxLeconHtml(this.getActiveSubthemeSecu()?.lecon || '');
    },

    getCurrentBankQuestionSecu() {
      const st = this.getActiveSubthemeSecu();
      return st.questions[this.bankQuestionIndexSecu] || st.questions[0] || { choices: [], corrige_enseignant: '', question: '' };
    },

    selectBankChoiceSecu(choice) {
      if (this.bankSubmittedSecu) return;
      this.bankUserSelectionSecu = choice;
    },

    validerBankReponseSecu() {
      if (!this.bankUserSelectionSecu) return;
      const q = this.getCurrentBankQuestionSecu();
      this.bankSubmittedSecu = true;
      this.bankIsCorrectSecu = (this.bankUserSelectionSecu === q.rep);

      if (this.bankIsCorrectSecu) {
        const bankSecuKey = `bank:secu:${this.activeSubthemeKeySecu}:q${this.bankQuestionIndexSecu}`;
        const granted = this.attribuerXpUnique(bankSecuKey, 10, `QCM Sécurité ${this.activeSubthemeKeySecu} Q${this.bankQuestionIndexSecu + 1}`);
        if (granted) this.bankScoreSecu += 10;
        this.tutorMood = 'happy';

        this.updateBankCompetences('secu', this.activeSubthemeKeySecu);
      } else {
        this.tutorMood = 'thinking';
      }

      this.syncCurrentStudentProgress();
    },

    bankQuestionSuivanteSecu() {
      const st = this.getActiveSubthemeSecu();
      if (this.bankQuestionIndexSecu < st.questions.length - 1) {
        this.bankQuestionIndexSecu++;
        this.bankUserSelectionSecu = null;
        this.bankSubmittedSecu = false;
        this.bankIsCorrectSecu = false;
      } else {
        this.notify(`Entraînement Sécurité terminé ! Score : ${this.bankScoreSecu} points.`);
        this.bankQuestionIndexSecu = 0;
        this.bankUserSelectionSecu = null;
        this.bankSubmittedSecu = false;
      }
    },

    changeSubthemeSecu(key) {
      this.activeSubthemeKeySecu = key;
      this.bankQuestionIndexSecu = 0;
      this.bankUserSelectionSecu = null;
      this.bankSubmittedSecu = false;
      this.bankIsCorrectSecu = false;
    },

    choisirScenarioHttp(key) {
      this.httpSim.scenarioActif = key;
      if (key === 'banque') {
        this.eleveCompetences['NUM-2.D3'] = 'acquis';
        this.attribuerXpUnique('atelier:http-banque', 15, 'Inspecteur HTTPS & Certificat TLS');
        this.syncCurrentStudentProgress();
      }
    },

    classerDonneeTri(itemId, typeChoisi) {
      const item = this.triDonnees.items.find(i => i.id === itemId);
      if (item) {
        item.choixEleve = typeChoisi;
      }
    },

    validerTriDonnees() {
      let score = 0;
      let toutRempli = true;
      this.triDonnees.items.forEach(item => {
        if (!item.choixEleve) toutRempli = false;
        if (item.choixEleve === item.typeReel) score++;
      });

      if (!toutRempli) {
        this.notify('Veuillez classer les 6 éléments avant de valider.');
        return;
      }

      this.triDonnees.score = score;
      this.triDonnees.valide = true;
      if (score === 6) {
        this.triDonnees.feedback = 'Bravo ! 6/6 sans faute ! Tu distingues parfaitement ce que tu publies (données actives / explicites) des traces automatiques (données passives / implicites : métadonnées, cookies, GPS). Compétence NUM-2.D4 validée ! 🎉';
        this.attribuerXpUnique('atelier:tri-donnees', 25, 'Tri Actif vs Passif (6/6)');
        this.eleveCompetences['NUM-2.D4'] = 'acquis';
      } else {
        this.triDonnees.feedback = `Score : ${score}/6. Rappel (@lt_X p. 114-115) : les données passives sont celles récoltées automatiquement sans que tu tapes du texte (métadonnées GPS/heure d'une photo, cookies, adresse IP, temps d'écran).`;
        this.eleveCompetences['NUM-2.D4'] = 'en_cours';
      }
      this.syncCurrentStudentProgress();
    },

    setBilanItemCh2(code, niveau) {
      this.bilanPersonnelCh2[code] = niveau;
      this.syncCurrentStudentProgress();
    },

    soumettreMissionSecu() {
      this.missionSecu.isSubmitted = true;
      this.missionSecu.aiFeedback = `Excellente campagne citoyenne ! Ton slogan "${this.missionSecu.slogan}" est percutant et responsabilisant pour des élèves de 1re. Tes 3 réflexes (conserver la preuve par capture d'écran, bloquer & signaler, alerter un adulte ou le 103 Écoute-Enfants / 116 000 Child Focus) respectent exactement le protocole de prévention FWB / SeGEC et l'article 442bis du Code pénal belge. Compétences NUM-2.M1 et NUM-2.M2 validées !`;
      this.attribuerXpUnique('atelier:mission-secu', 30, 'Campagne Stop Cyberharcèlement');
      this.eleveCompetences['NUM-2.M1'] = 'acquis';
      this.eleveCompetences['NUM-2.M2'] = 'acquis';
      this.syncCurrentStudentProgress();
    },

    openPresentationMode() {
      this.activeSlideIndex = 0;
      this.presentationOpen = true;
    },

    getCompetencesForChapterId(chId) {
      const ch = (competencesData.chapitres || []).find(c => c.id === chId);
      if (!ch || !ch.competences) return [];
      return [
        ...(ch.competences.je_decouvre || []),
        ...(ch.competences.je_pratique || []),
        ...(ch.competences.je_maitrise || [])
      ];
    },

    getCurrentModuleSlides() {
      if (this.selectedModuleId === 'module-0') {
        return this.module0?.support_cours?.slides || [];
      }
      if (this.selectedModuleId === 'ch2-securite') {
        return this.chapter2?.support_cours?.slides || [];
      }
      if (this.selectedModuleId === 'ch3-ia') {
        return this.chapter3?.support_cours?.slides || [];
      }
      if (this.selectedModuleId === 'ch4-donnees') {
        return this.chapter4?.support_cours?.slides || [];
      }
      if (this.selectedModuleId === 'ch5-creation') {
        return this.chapter5?.support_cours?.slides || [];
      }
      return this.chapter?.support_cours?.slides || [];
    },

    getCurrentSlide() {
      const slides = this.getCurrentModuleSlides();
      return slides[this.activeSlideIndex] || slides[0] || { titre: "Présentation", contenu: "Support en cours de préparation." };
    },

    nextSlide() {
      const slides = this.getCurrentModuleSlides();
      if (this.activeSlideIndex < slides.length - 1) {
        this.activeSlideIndex++;
      } else {
        this.activeSlideIndex = 0;
      }
    },

    prevSlide() {
      const slides = this.getCurrentModuleSlides();
      if (this.activeSlideIndex > 0) {
        this.activeSlideIndex--;
      } else {
        this.activeSlideIndex = slides.length - 1;
      }
    },

    getNotebookLMUrl() {
      if (this.selectedModuleId === 'module-0') {
        return this.module0?.support_cours?.notebooklm_url || 'https://notebooklm.google.com';
      }
      if (this.selectedModuleId === 'ch2-securite') {
        return this.chapter2?.support_cours?.notebooklm_url || 'https://notebooklm.google.com';
      }
      return this.chapter?.support_cours?.notebooklm_url || 'https://notebooklm.google.com';
    },

    async sauvegarderNotebookLMConfig(moduleId, newUrl) {
      if (!newUrl) return;
      if (moduleId === 'module-0') {
        if (!this.module0.support_cours) this.module0.support_cours = {};
        this.module0.support_cours.notebooklm_url = newUrl;
      } else if (moduleId === 'ch2-securite') {
        if (!this.chapter2.support_cours) this.chapter2.support_cours = {};
        this.chapter2.support_cours.notebooklm_url = newUrl;
      } else {
        if (!this.chapter.support_cours) this.chapter.support_cours = {};
        this.chapter.support_cours.notebooklm_url = newUrl;
      }
      await savePresentationConfig(moduleId, { notebooklm_url: newUrl });
      this.notify('Lien NotebookLM enregistré avec succès dans Firestore !');
    },

    getFmttnModuleLabel(moduleId = this.selectedModuleId) {
      const map = {
        'module-0': 'Module 0',
        'escape-game': 'Escape Game',
        'ch1-communication': 'Chapitre 1',
        'ch2-securite': 'Chapitre 2',
        'ch3-ia': 'Chapitre 3',
        'ch4-donnees': 'Chapitre 4',
        'ch5-creation': 'Chapitre 5'
      };
      return map[moduleId] || 'Chapitre 1';
    },

    getFmttnModuleIcon(moduleId = this.selectedModuleId) {
      const map = {
        'module-0': '🚀',
        'escape-game': '🎮',
        'ch1-communication': '💬',
        'ch2-securite': '🛡️',
        'ch3-ia': '🤖',
        'ch4-donnees': '💾',
        'ch5-creation': '📝'
      };
      return map[moduleId] || '💬';
    },

    getFmttnModuleTitle(moduleId = this.selectedModuleId) {
      if (moduleId === 'module-0') return this.module0.titre;
      if (moduleId === 'escape-game') return this.escapeGame.titre;
      if (moduleId === 'ch2-securite') return this.chapter2.titre;
      if (moduleId === 'ch3-ia') return `Chapitre 3 : ${this.chapter3.titre}`;
      if (moduleId === 'ch4-donnees') return `Chapitre 4 : ${this.chapter4.titre}`;
      if (moduleId === 'ch5-creation') return `Chapitre 5 : ${this.chapter5.titre}`;
      return this.chapter.titre;
    },

    getFmttnModuleIntro(moduleId = this.selectedModuleId) {
      if (moduleId === 'module-0') return this.module0.sous_titre;
      if (moduleId === 'escape-game') return this.escapeGame.contexte;
      if (moduleId === 'ch2-securite') return this.chapter2.introduction;
      if (moduleId === 'ch3-ia') return this.chapter3.introduction;
      if (moduleId === 'ch4-donnees') return this.chapter4.introduction;
      if (moduleId === 'ch5-creation') return this.chapter5.introduction;
      return this.chapter.introduction;
    },

    getTome1bQuizQuestions(chKey) {
      return (this.altxTome1b?.questions || []).filter(q => q.chapter === chKey);
    },

    getCurrentTome1bQuestion(chKey) {
      const qs = this.getTome1bQuizQuestions(chKey);
      const st = this.tome1bQuiz?.[chKey];
      if (!qs.length || !st) return null;
      return qs[st.idx] || qs[0];
    },

    getTome1bQuizPassMark(chKey) {
      const n = this.getTome1bQuizQuestions(chKey).length;
      return Math.max(1, Math.ceil(n * TOME1B_QUIZ_PASS_RATIO));
    },

    /** Fin de quizz : réussi seulement si le seuil est atteint (sinon l'élève recommence). */
    finishTome1bQuiz(chKey) {
      const st = this.tome1bQuiz?.[chKey];
      if (!st) return;
      st.finished = true;
      if (st.score >= this.getTome1bQuizPassMark(chKey)) {
        st.completed = true;
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`quiz:tome1b-${chKey}`, 20, `Quizz réussi Tome 1b (${chKey.toUpperCase()})`);
        }
      }
    },

    getTome1bQuizResultText(chKey) {
      const st = this.tome1bQuiz?.[chKey];
      if (!st || !st.finished) return '';
      const total = this.getTome1bQuizQuestions(chKey).length;
      const need = this.getTome1bQuizPassMark(chKey);
      if (st.score >= need) {
        return `🏆 Quizz réussi : ${st.score} / ${total}. Bravo !`;
      }
      return `💪 ${st.score} / ${total} : il faut au moins ${need} bonnes réponses pour valider ce quizz. Relis la théorie puis recommence, tu vas y arriver !`;
    },

    submitTome1bQuizAnswer(chKey) {
      const st = this.tome1bQuiz?.[chKey];
      const q = this.getCurrentTome1bQuestion(chKey);
      if (!st || !q || st.selected === null || st.submitted) return;
      st.submitted = true;
      st.isCorrect = st.selected === q.correctIndex;
      if (st.isCorrect) {
        st.score += 1;
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`quiz:${q.id}`, 10, `Quizz Tome 1b (${chKey.toUpperCase()})`);
        }
      }
      const qs = this.getTome1bQuizQuestions(chKey);
      if (st.idx >= qs.length - 1) {
        this.finishTome1bQuiz(chKey);
      }
      this.syncCurrentStudentProgress();
    },

    nextTome1bQuizQuestion(chKey) {
      const st = this.tome1bQuiz?.[chKey];
      const qs = this.getTome1bQuizQuestions(chKey);
      if (!st || !qs.length) return;
      if (st.idx < qs.length - 1) {
        st.idx += 1;
        st.selected = null;
        st.submitted = false;
        st.isCorrect = false;
      }
    },

    resetTome1bQuiz(chKey) {
      const st = this.tome1bQuiz?.[chKey];
      if (!st) return;
      st.idx = 0;
      st.selected = null;
      st.submitted = false;
      st.isCorrect = false;
      st.score = 0;
      st.finished = false;
    },

    /** État Tome 1b enregistré dans la progression (quizz réussis + réponses des ateliers). */
    getTome1bStateForSave() {
      const quiz = {};
      const atelier = {};
      ['ch3', 'ch4', 'ch5'].forEach(k => {
        quiz[k] = { completed: Boolean(this.tome1bQuiz?.[k]?.completed) };
        const { feedback, ...answers } = this.tome1bAtelier?.[k] || {};
        atelier[k] = answers;
      });
      return { quiz, atelier };
    },

    applyTome1bSavedState(saved) {
      if (!saved || typeof saved !== 'object') return;
      ['ch3', 'ch4', 'ch5'].forEach(k => {
        if (saved.quiz?.[k]?.completed && this.tome1bQuiz?.[k]) this.tome1bQuiz[k].completed = true;
        const at = saved.atelier?.[k];
        if (at && this.tome1bAtelier?.[k]) {
          Object.keys(this.tome1bAtelier[k]).forEach(field => {
            if (field === 'feedback' || at[field] === undefined || at[field] === null) return;
            // Ne pas écraser une saisie en cours par une valeur vide venue du serveur.
            if (field !== 'validated' && String(at[field]) === '' && String(this.tome1bAtelier[k][field]) !== '') return;
            this.tome1bAtelier[k][field] = field === 'validated'
              ? Boolean(at[field]) || Boolean(this.tome1bAtelier[k].validated)
              : String(at[field]).slice(0, 300);
          });
        }
      });
    },

    validerTome1bAtelier(chKey) {
      const at = this.tome1bAtelier?.[chKey];
      if (!at) return;
      const fail = (msg) => {
        at.feedback = msg;
        this.syncCurrentStudentProgress();
      };
      if (chKey === 'ch3') {
        const steps = [
          ['Rôle', at.role], ['Tâche', at.tache], ['Contexte', at.contexte],
          ['Format', at.format], ['Ajustement', at.ajustement]
        ].map(([label, v]) => [label, String(v || '').trim()]);
        const wordCount = (v) => v.split(/\s+/).filter(w => w.length > 1).length;
        const tooShort = steps.filter(([, v]) => wordCount(v) < 3).map(([l]) => l);
        if (tooShort.length) {
          return fail(`❌ Étape(s) à développer : ${tooShort.join(', ')}. Écris une vraie consigne d'au moins 3 mots pour chacune.`);
        }
        const normalized = steps.map(([, v]) => v.toLowerCase());
        if (new Set(normalized).size < normalized.length) {
          return fail('❌ Deux étapes contiennent le même texte. Chaque étape a un rôle différent : relis la méthode en 5 étapes.');
        }
        const all = normalized.join(' ');
        if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(all) || /(\+?\d[\s./-]?){9,}/.test(all)) {
          return fail('❌ Attention : ton prompt contient une adresse e-mail ou un numéro. On ne donne jamais de données personnelles à une IA. Retire-les.');
        }
        at.validated = true;
        at.feedback = '✅ Bravo ! Ton prompt comporte bien les 5 étapes de la méthode @lt_X (+20 XP). Compare-le avec celui de ton voisin : lequel est le plus précis ?';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('atelier:tome1b-ch3', 20, 'Atelier Prompt 5 étapes (Ch. 3)');
        }
      } else if (chKey === 'ch4') {
        const folder = String(at.folderName || '').trim();
        if (!at.order || !at.exportFormat || !folder) {
          return fail('👉 Réponds aux 3 étapes avant de valider.');
        }
        const wrong = [];
        if (at.order !== 'o < Ko < Mo < Go < To') wrong.push('étape 1 (du plus petit au plus grand : relis le tableau des unités)');
        if (at.exportFormat !== '.pdf') wrong.push('étape 2 (quel format garde la mise en page partout ?)');
        if (folder.length < 3 || !/^[A-Za-z0-9_-]+$/.test(folder)) wrong.push('étape 3 (ni espace, ni accent, ni caractère spécial ; au moins 3 caractères)');
        if (wrong.length) {
          return fail('❌ Pas encore. À revoir : ' + wrong.join(' ; ') + '.');
        }
        at.validated = true;
        at.feedback = '✅ Parfait ! Tu maîtrises les ordres de grandeur numériques, le nommage propre et l\'export PDF (+20 XP) !';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('atelier:tome1b-ch4', 20, 'Atelier Fichiers & Export PDF (Ch. 4)');
        }
      } else if (chKey === 'ch5') {
        const angleRaw = String(at.scratchAngle || '').trim();
        if (!at.logigrammeCondition || !at.fakeNewsType || !angleRaw) {
          return fail('👉 Réponds aux 3 défis avant de valider.');
        }
        const angle = Number(angleRaw.replace(/[°\s]/g, '').replace(',', '.'));
        const wrong = [];
        if (at.logigrammeCondition !== 'Losange') wrong.push('défi 1 (revois le schéma du logigramme : quelle forme pose une question Oui/Non ?)');
        if (at.fakeNewsType !== 'mesinformation') wrong.push('défi 2 (la personne voulait-elle tromper ?)');
        if (angle !== 120) wrong.push('défi 3 (un tour complet fait 360° : combien de virages pour un triangle ?)');
        if (wrong.length) {
          return fail('❌ Pas encore. À revoir : ' + wrong.join(' ; ') + '.');
        }
        at.validated = true;
        at.feedback = '✅ Excellent ! Logigramme, Culture numérique et programmation Scratch validés (+20 XP) !';
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique('atelier:tome1b-ch5', 20, 'Atelier Logigramme & Scratch (Ch. 5)');
        }
      }
      this.syncCurrentStudentProgress();
    }
  };
}
