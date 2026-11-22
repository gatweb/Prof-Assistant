import { interrogerTuteurIA } from '../services/firebase.js';

function buildCourseWelcomeMessage(course) {
  const id = course?.id || 'fmttn-1re';
  const title = course?.title || 'Numérique FMTTN 1re (@lt_X)';
  if (id === 'fmttn-1re') {
    return "Salut ! Je suis ton assistant @lt_X (Tomes 1a & 1b). Pose-moi tes questions sur la charte, le courriel, la cybersécurité, l'IA & les prompts, les fichiers/données ou les logigrammes !";
  }
  if (id === 'bureautique-3e') {
    return "Salut ! Je suis ton tuteur pour Bureautique & Google Workspace (3e). Besoin d'aide sur Google Drive, la mise en page A4, les styles/sommaires automatiques ou les règles de typographie ?";
  }
  if (id === 'dactylo-3e') {
    return "Salut ! Je suis ton coach de Dactylographie (3e) sur clavier AZERTY belge. Demande-moi des astuces de posture, de doigté, d'accents ou d'espaces insécables !";
  }
  if (id === 'creation-site-web') {
    return "Salut ! Je suis ton mentor HTML5 & CSS3. Bloque sur une balise, Flexbox, le modèle de boîte ou un lien ? Montre-moi où tu bloques et je te guide !";
  }
  if (id === 'js-uaa5-classic') {
    return "Salut ! Je suis ton tuteur JavaScript (UAA5). Pose-moi tes questions sur les variables, conditions, boucles ou fonctions — je t'aide à déboguer sans te spoiler la solution !";
  }
  return `Salut ! Je suis ton tuteur socratique dédié au cours « ${title} ». Pose-moi une question sur la leçon ou l'exercice en cours !`;
}

export function createTutorStore() {
  return {
    tutorOpen: false,
    tutorLoading: false,
    tutorMood: 'happy',
    tutorErrorMsg: '',
    tutorActiveCourseId: 'fmttn-1re',
    tutorHistoriesByCourse: {},
    tutorMessage: buildCourseWelcomeMessage({ id: 'fmttn-1re' }),
    tutorHistory: [
      { sender: 'bot', role: 'model', text: buildCourseWelcomeMessage({ id: 'fmttn-1re' }) }
    ],
    studentQuestion: '',
    tutorQuickActions: [
      { id: 'consigne', label: '🤔 Je ne comprends pas la consigne', prompt: 'Je ne comprends pas bien la consigne de cet exercice. Peux-tu me l\'expliquer avec des mots simples ?' },
      { id: 'erreur', label: '🔍 Explique mon erreur', prompt: 'Quelque chose bloque ou ne fonctionne pas dans mon travail actuel. Peux-tu m\'aider à repérer mon erreur sans me donner la réponse ?' },
      { id: 'piste', label: '💡 Une piste pour démarrer', prompt: 'Je ne sais pas par où commencer cet exercice. Peux-tu me donner une première petite piste pour démarrer ?' }
    ],

    getTutorHeaderTitle() {
      const course = this.currentCourse;
      if (!course || course.id === 'fmttn-1re') return 'Tuteur FMTTN 1re';
      if (course.id === 'bureautique-3e') return 'Tuteur Bureautique 3e';
      if (course.id === 'dactylo-3e') return 'Coach Dactylo 3e';
      return `Tuteur — ${(course.title || 'Cours').slice(0, 26)}`;
    },

    getTutorHeaderSubtitle() {
      const course = this.currentCourse;
      if (!course || course.id === 'fmttn-1re') return 'Assistant @lt_X (Tomes 1a & 1b)';
      return `Spécialiste : ${course.title || course.id}`;
    },

    syncTutorForCourse(course) {
      const targetCourse = course || this.currentCourse || { id: 'fmttn-1re', title: 'Numérique FMTTN 1re (@lt_X)' };
      const nextId = targetCourse.id || 'fmttn-1re';

      // Sauvegarder l'historique du cours précédent
      if (this.tutorActiveCourseId && Array.isArray(this.tutorHistory) && this.tutorHistory.length > 0) {
        this.tutorHistoriesByCourse[this.tutorActiveCourseId] = [...this.tutorHistory];
      }

      this.tutorActiveCourseId = nextId;
      this.tutorErrorMsg = '';
      const welcome = buildCourseWelcomeMessage(targetCourse);
      this.tutorMessage = welcome;

      if (Array.isArray(this.tutorHistoriesByCourse[nextId]) && this.tutorHistoriesByCourse[nextId].length > 0) {
        this.tutorHistory = [...this.tutorHistoriesByCourse[nextId]];
      } else {
        this.tutorHistory = [{ sender: 'bot', role: 'model', text: welcome }];
        this.tutorHistoriesByCourse[nextId] = [...this.tutorHistory];
      }
    },

    resetCurrentTutorChat() {
      const targetCourse = this.currentCourse || { id: this.tutorActiveCourseId || 'fmttn-1re' };
      const cid = targetCourse.id || 'fmttn-1re';
      const welcome = buildCourseWelcomeMessage(targetCourse);
      this.tutorErrorMsg = '';
      this.tutorMessage = welcome;
      this.tutorHistory = [{ sender: 'bot', role: 'model', text: welcome }];
      this.tutorHistoriesByCourse[cid] = [...this.tutorHistory];
    },

    getStudentWorkContextForTutor() {
      const courseId = this.currentCourse?.id || 'fmttn-1re';
      const ws = this.currentCourse?.workspaceType || 'fmttn';

      if (courseId === 'dactylo-3e') {
        const t = this.typingState || {};
        return [
          `Cours : Dactylographie & Clavier Pro (3e) — Module : ${this.currentChapter?.title || ''}`,
          `Exercice : ${this.currentExercise?.titre || ''}`,
          `Consigne : ${this.currentExercise?.consigne || ''}`,
          t.targetText ? `Texte de frappe en cours : "${String(t.targetText).slice(0, 200)}" | Vitesse : ${t.wpm || 0} MPM | Précision : ${t.accuracy || 100}% | Erreurs : ${t.errors || 0}` : ''
        ].filter(Boolean).join('\n').slice(0, 2200);
      }

      if (ws === 'coding') {
        const parts = [`Cours : ${this.currentCourse?.title || courseId}`];
        if (this.currentExercise?.titre) parts.push(`Exercice : ${this.currentExercise.titre}`);
        if (this.codingFiles?.html) parts.push(`HTML :\n${this.codingFiles.html}`);
        if (this.codingFiles?.css) parts.push(`CSS :\n${this.codingFiles.css}`);
        if (this.codingFiles?.js) parts.push(`JS :\n${this.codingFiles.js}`);
        if (this.codingConsoleLogs?.length) {
          const lastLogs = this.codingConsoleLogs.slice(-3).map(l => `[${l.type}] ${l.text}`).join('\n');
          parts.push(`Derniers messages console :\n${lastLogs}`);
        }
        return parts.join('\n\n').slice(0, 3000);
      }
      if (ws === 'office') {
        return `Cours : ${this.currentCourse?.title || 'Bureautique 3e'} — Module : ${this.currentChapter?.title || ''}\nExercice Bureautique : ${this.currentExercise?.titre || ''}\nConsigne : ${this.currentExercise?.consigne || ''}\nLien / Notes de l'élève : ${this.officeDocUrl || ''} ${this.officeNotes || ''}`.trim().slice(0, 2200);
      }
      if (ws === 'creative') {
        return `Cours : ${this.currentCourse?.title || courseId}\nMission Créative : ${this.currentExercise?.titre || ''}\nConsigne : ${this.currentExercise?.consigne || ''}\nProjet / Démarche de l'élève : ${this.creativeProjectUrl || ''} ${this.creativeNotes || ''}`.trim().slice(0, 2000);
      }
      if (ws === 'redaction') {
        return `Rédaction & Argumentation : ${this.currentExercise?.titre || ''}\nThèse : ${this.redactionState?.these || ''}\nTexte de l'élève :\n${this.redactionState?.texteComplet || ''}`.trim().slice(0, 2500);
      }
      if (ws === 'langues') {
        const lastTurns = (this.languesState?.messages || []).slice(-4).map(m => `${m.role}: ${m.text}`).join('\n');
        return `Jeu de rôle CECRL ${this.languesState?.cefrLevel || 'A2'} (${this.languesState?.targetLang || 'en-GB'})\nScénario : ${this.languesState?.scenario || ''}\nDialogue :\n${lastTurns}`.trim().slice(0, 2000);
      }
      if (ws === 'sciences') {
        return `Sciences & Maths : ${this.currentExercise?.titre || ''}\nDonnées : ${this.sciencesState?.donneesConnues || ''}\nFormule : ${this.sciencesState?.formuleLatex || ''}\nCalcul : ${this.sciencesState?.developpementCalcul || ''}\nRésultat : ${this.sciencesState?.resultatFinal || ''} ${this.sciencesState?.uniteSI || ''}`.trim().slice(0, 2000);
      }

      // Contexte FMTTN 1re (@lt_X Tomes 1a & 1b)
      if (this.selectedModuleId === 'escape-game') {
        return `Escape Game FMTTN — Dossier actif n°${this.egState?.activeDossier || 1}`;
      }
      if (this.selectedModuleId === 'module-0') {
        const sit = typeof this.getCurrentCharteSituation === 'function' ? this.getCurrentCharteSituation() : null;
        return `Module 0 Introduction @lt_X (p. 9-17) — Onglet : ${this.activeTab}\nSituation Charte active : ${sit?.scenario || ''}\n[Corrigé Enseignant de référence (NE PAS donner la réponse brute)] : ${sit?.explication || ''} | Ordre de déconnexion : 1. Enregistrer -> 2. Se déconnecter du compte -> 3. Fermer le navigateur -> 4. Fermer la session PC.`.slice(0, 2500);
      }
      if (this.selectedModuleId === 'ch1-communication') {
        if (this.activeTab === 'pratique' && this.activeFmttnMissionId === 'ch1-atelier-email') {
          return `Simulateur de courriel (@lt_X p. 50-64) :\nDestinataire : ${this.emailSim?.destinataire || ''}\nCci : ${this.emailSim?.cci || ''}\nObjet : ${this.emailSim?.objet || ''}\nCorps :\n${this.emailSim?.corps || ''}`.slice(0, 2200);
        }
        if (this.activeTab === 'pratique' && this.activeFmttnMissionId === 'ch1-projet-app') {
          return `Projet Chapitre 1 (@lt_X p. 85 — Application éthique) :\nNom : ${this.missionApp?.nom || ''}\nCible : ${this.missionApp?.cible || ''}\nFonction clé : ${this.missionApp?.fonctionUnique || ''}\nRègles : ${this.missionApp?.reglesUsage || ''}`.slice(0, 2200);
        }
        if (typeof this.getCurrentBankQuestion === 'function') {
          const qObj = this.getCurrentBankQuestion();
          return `Chapitre 1 Communication (@lt_X) — Sous-thème : ${this.activeSubthemeKey}\nQuestion active : ${qObj?.q || ''}\nChoix élève : ${this.bankUserSelection || 'aucun'}`.slice(0, 2000);
        }
      }
      if (this.selectedModuleId === 'ch2-securite') {
        if (this.activeTab === 'pratique' && this.activeFmttnMissionId === 'ch2-atelier-http') {
          return `Chapitre 2 Sécurité — Atelier HTTP vs HTTPS (Scénario actif : ${this.httpSim?.scenarioActif || ''})`;
        }
        if (this.activeTab === 'pratique' && this.activeFmttnMissionId === 'ch2-atelier-tri') {
          const itemsSummary = (this.triDonnees?.items || []).map(i => `${i.label} -> ${i.choixEleve || 'non classé'}`).join(' | ');
          return `Chapitre 2 Sécurité — Tri Données Actives vs Passives : ${itemsSummary}`.slice(0, 2000);
        }
        if (typeof this.getCurrentBankQuestionSecu === 'function') {
          const qObj = this.getCurrentBankQuestionSecu();
          return `Chapitre 2 Sécurité (@lt_X) — Sous-thème : ${this.activeSubthemeKeySecu}\nQuestion active : ${qObj?.q || ''}\nChoix élève : ${this.bankUserSelectionSecu || 'aucun'}`.slice(0, 2000);
        }
      }
      if (this.selectedModuleId === 'ch3-ia') {
        const q = typeof this.getCurrentTome1bQuestion === 'function' ? this.getCurrentTome1bQuestion('ch3') : null;
        return `Chapitre 3 Tome 1b : Intelligence Artificielle* (@lt_X p. 9-72) — Mission : ${this.activeFmttnMissionId || 'leçon'}\n${q ? 'Question active : ' + q.question : 'Notions : IA vs IA générative, 4 étapes du Machine Learning, hallucinations, biais, écologie, Charte L\'IA et moi, Prompt en 5 étapes.'}`.slice(0, 2000);
      }
      if (this.selectedModuleId === 'ch4-donnees') {
        const q = typeof this.getCurrentTome1bQuestion === 'function' ? this.getCurrentTome1bQuestion('ch4') : null;
        return `Chapitre 4 Tome 1b : Informations et Données (@lt_X p. 73-126) — Mission : ${this.activeFmttnMissionId || 'leçon'}\n${q ? 'Question active : ' + q.question : 'Notions : Hardware/Software, RAM/ROM, extensions et logiciels, réseau (routeur, IP, Wi-Fi/Ethernet), tailles o/Ko/Mo/Go/To, Enregistrer vs Exporter PDF, arborescence.'}`.slice(0, 2000);
      }
      if (this.selectedModuleId === 'ch5-creation') {
        const q = typeof this.getCurrentTome1bQuestion === 'function' ? this.getCurrentTome1bQuestion('ch5') : null;
        return `Chapitre 5 Tome 1b : Création de Contenus (@lt_X p. 127-172) — Mission : ${this.activeFmttnMissionId || 'leçon'}\n${q ? 'Question active : ' + q.question : 'Notions : traitement de texte, variables vs constantes, écologie numérique, Fake News (mésinformation vs désinformation), algorithme, logigramme, Scratch.'}`.slice(0, 2000);
      }
      return `Module FMTTN : ${this.selectedModuleId} (${this.activeTab})`;
    },

    async envoyerActionRapideTuteur(action) {
      if (!action || this.tutorLoading) return;
      if (action.id === 'piste' || action.id === 'erreur') {
        this.studentHintsUsedCount = (this.studentHintsUsedCount || 0) + 1;
      }
      const context = this.getStudentWorkContextForTutor();
      await this.envoyerQuestionTuteur(action.prompt, context);
    },

    getLocalFallbackResponse(q) {
      const courseId = this.currentCourse?.id || 'fmttn-1re';
      const lower = q.toLowerCase();

      if (courseId === 'dactylo-3e') {
        return "Mode hors ligne (Dactylo 3e) : garde tes index sur les repères F et J, regarde l'écran plutôt que tes doigts, et privilégie la précision (≥ 90%) avant la vitesse !";
      }
      if (courseId === 'bureautique-3e') {
        if (lower.includes('sommaire') || lower.includes('table des matières')) {
          return "Pour générer une table des matières automatique, applique d'abord les styles 'Titre 1' et 'Titre 2' puis clique sur Insertion > Table des matières.";
        }
        if (lower.includes('insécable') || lower.includes('espace')) {
          return "L'espace insécable (Ctrl+Maj+Espace) empêche un signe double (: ; ? !) de se retrouver seul en début de ligne.";
        }
        return "Mode hors ligne (Bureautique 3e) : vérifie la mise en page (A4, marges 2,5 cm), l'alignement justifié (Ctrl+Maj+J) et le partage Drive en mode Commentateur/Lecteur.";
      }

      let reponse = "Mode hors ligne actif : vérifie bien les consignes et les indices de l'activité !";
      if (lower.includes('cci') || lower.includes('cc')) {
        reponse = "Astuce (@lt_X p. 39) : 'Cci' = Copie carbone Invisible ! Utile pour protéger les adresses e-mail d'un groupe (RGPD).";
      } else if (lower.includes('https') || lower.includes('http') || lower.includes('cadenas')) {
        reponse = "Astuce (@lt_X p. 106) : le 'S' de HTTPS chiffre la connexion 🔒, mais ne prouve jamais que le propriétaire du site est honnête !";
      } else if (lower.includes('prompt') || lower.includes('ia')) {
        reponse = "Méthode @lt_X Tome 1b : structure ton prompt en 5 étapes (1. Rôle, 2. Tâche, 3. Contexte, 4. Format, 5. Ajustement) et ne partage jamais de données personnelles !";
      } else if (lower.includes('logigramme') || lower.includes('losange') || lower.includes('scratch')) {
        reponse = "Rappel Ch. 5 : Ovale = Début/Fin, Rectangle arrondi = Action, Losange = Condition (Oui/Non). Pour un triangle équilatéral dans Scratch : 360° ÷ 3 = 120° !";
      } else if (lower.includes('ko') || lower.includes('mo') || lower.includes('go') || lower.includes('octet')) {
        reponse = "Rappel Ch. 4 : l'ordre croissant est o < Ko < Mo < Go < To (chaque palier vaut 1 024 fois le précédent).";
      }
      return reponse;
    },

    async envoyerQuestionTuteur(presetQuestion = null, explicitContext = null) {
      const q = (typeof presetQuestion === 'string' ? presetQuestion : this.studentQuestion).trim();
      if (!q || this.tutorLoading) return;

      // S'assurer que l'historique correspond bien au cours actif
      const activeCourseId = this.currentCourse?.id || 'fmttn-1re';
      if (this.tutorActiveCourseId !== activeCourseId) {
        this.syncTutorForCourse(this.currentCourse);
      }

      this.tutorErrorMsg = '';

      const historySnapshot = this.tutorHistory.slice(-10).map(m => ({
        role: (m.role === 'model' || m.sender === 'bot') ? 'model' : 'user',
        text: m.text
      }));

      this.tutorHistory.push({ sender: 'student', role: 'user', text: q });
      if (typeof presetQuestion !== 'string') {
        this.studentQuestion = '';
      }
      this.tutorMood = 'thinking';
      this.tutorLoading = true;

      this.studentTutorCallsCount = (this.studentTutorCallsCount || 0) + 1;
      if (typeof this.syncCurrentStudentProgress === 'function') {
        this.syncCurrentStudentProgress();
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const localReply = this.getLocalFallbackResponse(q);
        this.tutorHistory.push({ sender: 'bot', role: 'model', text: localReply });
        this.tutorHistoriesByCourse[activeCourseId] = [...this.tutorHistory];
        this.tutorMood = 'happy';
        this.tutorLoading = false;
        return;
      }

      try {
        const contextToSend = explicitContext !== null ? explicitContext : this.getStudentWorkContextForTutor();
        const response = await interrogerTuteurIA({
          question: q,
          historique: historySnapshot,
          idExercice: this.currentExercise?.id || this.activeFmttnMissionId || this.selectedModuleId,
          courseId: activeCourseId,
          contexteEleve: contextToSend
        });

        if (response) {
          this.tutorHistory.push({ sender: 'bot', role: 'model', text: response });
          this.tutorHistoriesByCourse[activeCourseId] = [...this.tutorHistory];
          this.tutorMood = 'happy';
          this.tutorLoading = false;
          return;
        }
        throw new Error("Réponse vide du tuteur.");
      } catch (err) {
        console.warn("[TuteurIA] Erreur Cloud Function :", err);
        this.tutorLoading = false;
        this.tutorMood = 'thinking';

        const code = String(err?.code || '');
        let errMsg = "Le tuteur est très sollicité, réessaie dans 10 s.";
        if (code.includes('resource-exhausted') && err?.message?.includes('heure')) {
          errMsg = err.message;
        } else if (code.includes('permission-denied') && err?.message) {
          errMsg = err.message;
        } else if (code.includes('unauthenticated')) {
          errMsg = "Connexion Google requise pour discuter avec le tuteur IA.";
        } else if (code.includes('invalid-argument') && err?.message) {
          errMsg = err.message;
        }

        this.tutorErrorMsg = errMsg;
        this.tutorHistory.push({
          sender: 'bot',
          role: 'model',
          isError: true,
          text: `⏳ ${errMsg}`
        });
      }
    }
  };
}
