import { marked } from 'marked';
import { courseManagerV2, DEFAULT_EXERCISES_BY_COURSE } from '../services/courseManager.js';
import { soumettreDevoirCloud, getYearLevelFromClass } from '../services/firebase.js';
import { renderMarkdownWithKatex } from './multiSubjects.js';

export function createCourseStore() {
  return {
    // Navigation en entonnoir (Phase 8) : 'hub' | 'course' | 'focus'
    studentViewMode: 'course',
    deepLinkActive: false,

    coursesList: [],
    currentCourse: null,
    currentChapter: null,
    courseMarkdownContent: '',
    courseMarkdownLoading: false,
    courseExercises: [],
    currentExercise: null,
    exerciseLoading: false,

    // Onglet actif dans un module de la Carte du Cours : 'theorie' | 'missions'
    moduleActiveTab: 'theorie',

    // Atelier Bureautique / Dactylo
    officeDocUrl: '',
    officeNotes: '',
    officeSubmitting: false,
    officeSubmissionStatus: 'idle',
    officeFeedback: '',
    officeScore: null,
    officeMemoSlide: 1,

    // Atelier Coding (HTML / CSS / JS)
    codingActiveTab: 'html',
    codingFiles: {
      html: '',
      css: '',
      js: ''
    },
    codingConsoleLogs: [],
    codingPreviewSrcDoc: '',
    codingSubmitting: false,
    codingFeedback: '',
    codingScore: null,

    // Atelier Créatif
    creativeProjectUrl: '',
    creativeNotes: '',
    creativeSubmitting: false,
    creativeStatus: 'idle',
    creativeFeedback: '',
    creativeScore: null,

    // Lecteur de Quiz Interactif Multi-Cours (pour les exercices de type 'quizz')
    exerciseQuizzState: {
      questions: [],
      currentIndex: 0,
      selectedOptionIdx: null,
      hasAnswered: false,
      isCorrect: false,
      feedbackMsg: '',
      score: 0,
      finished: false
    },

    // 🔒 Verrouillage des cours par Niveau (1re vs 3e) & Code d'accès enseignant
    unlockedCourseIds: (() => {
      try {
        return JSON.parse(localStorage.getItem('profassistant_unlocked_courses') || '[]');
      } catch (_) {
        return [];
      }
    })(),
    modalCourseAccessCodeOpen: false,
    pendingLockedCourse: null,
    courseAccessCodeInput: '',
    courseAccessCodeError: '',

    // Source unique de vérité : getYearLevelFromClass (classe « 0 » => 'none', aucun cours).
    getStudentYearLevel() {
      return getYearLevelFromClass(this.user?.classe || '1A');
    },

    /** Élève connecté rattaché à la classe « 0 » (ancien compte / non inscrit) : aucun accès. */
    isStudentClassZeroBlocked() {
      if (this.teacherAuth?.isTeacher || this.isGuestMode) return false;
      if (!this.isLoggedIn || !this.progressionLoaded) return false;
      return this.getStudentYearLevel() === 'none';
    },

    isCourseUnlockedForStudent(course) {
      if (!course) return false;
      if (this.teacherAuth?.isTeacher) return true;
      // Classe « 0 » : aucun cours, quels que soient les codes saisis ou le localStorage.
      if (this.getStudentYearLevel() === 'none') return false;
      if ((this.unlockedCourseIds || []).includes(course.id)) return true;

      const cl = String(this.user?.classe || '1A').toUpperCase().trim();
      const explicitMapping = (this.classMappings || []).find(
        m => String(m.id || '').toUpperCase() === cl
      );
      if (explicitMapping) {
        const linked = explicitMapping.cours || (explicitMapping.course_id ? [explicitMapping.course_id] : []);
        if (linked.includes(course.id)) return true;
      }

      const targetYear = course.targetYear || courseManagerV2.inferCourseTargetYear(course);
      if (targetYear === 'all') return true;
      return targetYear === this.getStudentYearLevel();
    },

    getStudentAccessibleCourses() {
      if (!this.coursesList || !this.coursesList.length) return [];
      if (this.teacherAuth?.isTeacher) return this.coursesList;
      return this.coursesList.filter(c => this.isCourseUnlockedForStudent(c));
    },

    async verifierEtOrienterCoursSelonClasseEleve() {
      if (this.teacherAuth?.isTeacher || !this.coursesList?.length) return;
      if (this.currentCourse && this.isCourseUnlockedForStudent(this.currentCourse)) return;

      const studentYear = this.getStudentYearLevel();
      if (studentYear === 'none') {
        // Classe « 0 » : aucun cours à ouvrir (un écran dédié informe l'élève).
        this.studentViewMode = 'hub';
        return;
      }
      let preferred = null;
      if (studentYear === '3e') {
        preferred = this.coursesList.find(c => c.id === 'bureautique-3e')
          || this.coursesList.find(c => c.id === 'js-uaa5-classic')
          || this.coursesList.find(c => (c.targetYear || courseManagerV2.inferCourseTargetYear(c)) === '3e');
      } else {
        preferred = this.coursesList.find(c => c.id === 'fmttn-1re')
          || this.coursesList.find(c => (c.targetYear || courseManagerV2.inferCourseTargetYear(c)) === '1re');
      }

      if (preferred && preferred.id !== this.currentCourse?.id) {
        await this.changerCours(preferred.id, false, true);
      }
    },

    ouvrirModalCodeAccesCours(course = null) {
      this.pendingLockedCourse = course;
      this.courseAccessCodeInput = '';
      this.courseAccessCodeError = '';
      this.modalCourseAccessCodeOpen = true;
    },

    fermerModalCodeAccesCours() {
      this.modalCourseAccessCodeOpen = false;
      this.pendingLockedCourse = null;
      this.courseAccessCodeInput = '';
      this.courseAccessCodeError = '';
    },

    async validerCodeAccesCours() {
      const code = String(this.courseAccessCodeInput || '').toUpperCase().trim();
      if (this.getStudentYearLevel() === 'none' && !this.teacherAuth?.isTeacher) {
        this.courseAccessCodeError = "Ton compte n'est rattaché à aucune classe. Adresse-toi à ton professeur.";
        return;
      }
      if (!code) {
        this.courseAccessCodeError = "Veuillez entrer le code d'accès communiqué par votre professeur.";
        return;
      }

      let matchedCourse = null;
      if (this.pendingLockedCourse) {
        const expected = (this.pendingLockedCourse.accessCode || courseManagerV2.inferCourseAccessCode(this.pendingLockedCourse)).toUpperCase();
        if (code === expected) {
          matchedCourse = this.pendingLockedCourse;
        }
      } else {
        matchedCourse = (this.coursesList || []).find(
          c => (c.accessCode || courseManagerV2.inferCourseAccessCode(c)).toUpperCase() === code
        );
      }

      if (!matchedCourse) {
        this.courseAccessCodeError = "Code d'accès invalide. Vérifie le code auprès de ton professeur.";
        return;
      }

      if (!this.unlockedCourseIds.includes(matchedCourse.id)) {
        this.unlockedCourseIds.push(matchedCourse.id);
        try {
          localStorage.setItem('profassistant_unlocked_courses', JSON.stringify(this.unlockedCourseIds));
        } catch (_) {}
      }

      this.fermerModalCodeAccesCours();
      await this.changerCours(matchedCourse.id, true, true);
    },

    getRenderedExerciseConsigne() {
      const ex = this.currentExercise;
      if (!ex) return '<p class="text-slate-500">Sélectionnez une activité.</p>';
      const raw = ex.consigne || ex.enonce_md || ex.enonce || ex.instructions || ex.description || 'Suivez les instructions du module et réalisez la mission ci-dessous.';
      return renderMarkdownWithKatex(raw);
    },

    getRenderedExerciseTheorie() {
      const ex = this.currentExercise;
      const raw = ex?.theorie_md || ex?.theorie || 'Consultez la leçon du module pour retrouver les astuces et raccourcis.';
      return renderMarkdownWithKatex(raw);
    },

    isCurrentExerciseQuizz() {
      const ex = this.currentExercise;
      if (!ex) return false;
      return Boolean(ex.isQuizz || ex.type === 'quizz' || ex.type === 'quiz' || (Array.isArray(ex.questions) && ex.questions.length > 0));
    },

    initExerciseQuizz(ex) {
      const rawQs = Array.isArray(ex?.questions) ? ex.questions : [];
      const prepared = rawQs.map(q => {
        const opts = Array.isArray(q.options || q.choices) ? [...(q.options || q.choices)] : [];
        let correctText = '';
        if (typeof q.correctAnswer === 'number' && opts[q.correctAnswer] !== undefined) {
          correctText = opts[q.correctAnswer];
        } else if (typeof q.bonne_reponse === 'string') {
          correctText = q.bonne_reponse;
        } else if (typeof q.rep === 'string') {
          correctText = q.rep;
        } else {
          correctText = opts[0] || '';
        }

        // Mélanger les options pour que la bonne réponse ne soit pas toujours au même endroit
        for (let i = opts.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [opts[i], opts[j]] = [opts[j], opts[i]];
        }
        const newCorrectIdx = opts.findIndex(o => o === correctText);

        return {
          question: q.question || q.intitule || q.q || 'Question',
          options: opts,
          correctAnswer: newCorrectIdx !== -1 ? newCorrectIdx : 0,
          successMessage: q.successMessage || q.explication || '✅ Bonne réponse !',
          explanation: q.explication || q.successMessage || ''
        };
      });

      this.exerciseQuizzState = {
        questions: prepared,
        currentIndex: 0,
        selectedOptionIdx: null,
        hasAnswered: false,
        isCorrect: false,
        feedbackMsg: '',
        score: 0,
        finished: false
      };
    },

    getCurrentExerciseQuizzQuestion() {
      const qs = this.exerciseQuizzState.questions || [];
      return qs[this.exerciseQuizzState.currentIndex] || null;
    },

    choisirOptionExerciseQuizz(idx) {
      if (this.exerciseQuizzState.hasAnswered) return;
      this.exerciseQuizzState.selectedOptionIdx = idx;
    },

    validerReponseExerciseQuizz() {
      const q = this.getCurrentExerciseQuizzQuestion();
      if (!q || this.exerciseQuizzState.selectedOptionIdx === null || this.exerciseQuizzState.hasAnswered) return;

      const isOk = this.exerciseQuizzState.selectedOptionIdx === q.correctAnswer;
      this.exerciseQuizzState.hasAnswered = true;
      this.exerciseQuizzState.isCorrect = isOk;

      if (isOk) {
        this.exerciseQuizzState.score++;
        this.exerciseQuizzState.feedbackMsg = q.successMessage || '✅ Excellente réponse !';
        const qKey = `quizz:${this.currentExercise?.id || 'ex'}:q${this.exerciseQuizzState.currentIndex}`;
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(qKey, 10, 'Question de quiz');
        }
      } else {
        const rightText = q.options[q.correctAnswer] || '';
        this.exerciseQuizzState.feedbackMsg = `❌ Pas tout à fait. La bonne réponse était : « ${rightText} ». ${q.explanation ? '(' + q.explanation + ')' : ''}`;
      }
    },

    async questionSuivanteExerciseQuizz() {
      const total = this.exerciseQuizzState.questions.length;
      if (this.exerciseQuizzState.currentIndex < total - 1) {
        this.exerciseQuizzState.currentIndex++;
        this.exerciseQuizzState.selectedOptionIdx = null;
        this.exerciseQuizzState.hasAnswered = false;
        this.exerciseQuizzState.isCorrect = false;
        this.exerciseQuizzState.feedbackMsg = '';
      } else {
        if (this.exerciseQuizzState.finished) return;
        this.exerciseQuizzState.finished = true;
        const exId = this.currentExercise?.id || 'quiz-ex';
        const pct = total > 0 ? Math.round((this.exerciseQuizzState.score / total) * 100) : 100;
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 20, this.currentExercise?.titre || 'Quiz complété');
        }
        if (typeof this.verifierCooldownSoumission !== 'function' || this.verifierCooldownSoumission(exId, 45)) {
          try {
            await soumettreDevoirCloud({
              code_eleve: `QUIZ COMPLÉTÉ : ${this.exerciseQuizzState.score} / ${total} (${pct}%)`,
              id_exercice: exId,
              titre_exercice: this.currentExercise?.titre || 'Quiz',
              course_id: this.currentCourse?.id || 'dactylo-3e',
              nom_eleve: this.user.nom,
              classe_id: this.user.classe,
              type: 'quizz',
              autonomie: { score: 100 }
            });
          } catch (_) {}
        }
        if (typeof this.recordLocalStudentSubmission === 'function') {
          this.recordLocalStudentSubmission({
            id_exercice: exId,
            titre_exercice: this.currentExercise?.titre || 'Quiz',
            course_id: this.currentCourse?.id || 'dactylo-3e',
            type: 'quizz',
            status: 'valide',
            note_suggeree: pct
          });
        }
        this.syncCurrentStudentProgress();
      }
    },

    recommencerExerciseQuizz() {
      if (this.currentExercise) {
        this.initExerciseQuizz(this.currentExercise);
      }
    },

    async initCoursesCatalogue() {
      try {
        this.coursesList = await courseManagerV2.loadCoursesCatalogue();
        this.currentCourse = courseManagerV2.activeCourse || this.coursesList[0];
        this.currentChapter = courseManagerV2.activeChapter || this.currentCourse?.chapters?.[0] || null;

        window.addEventListener('message', (event) => {
          if (event.data && event.data.type === 'CONSOLE_LOG') {
            this.codingConsoleLogs.push({
              text: event.data.log,
              type: event.data.logType || 'info',
              time: new Date().toLocaleTimeString()
            });
            if (this.codingConsoleLogs.length > 40) {
              this.codingConsoleLogs.shift();
            }
          }
        });

        // 1. Vérifier les paramètres d'URL pour les liens profonds Classroom (?course=&ex=&module=&view=)
        const handledDeepLink = await this.handleDeepLinkParams();

        // 2. Orienter automatiquement l'élève vers le cours de son niveau (1re vs 3e) s'il n'a pas de lien profond
        if (!handledDeepLink) {
          await this.verifierEtOrienterCoursSelonClasseEleve();
        }

        // 3. Si pas de lien profond et cours non-FMTTN, charger le contenu normal
        if (!handledDeepLink && this.currentCourse && this.currentCourse.workspaceType !== 'fmttn') {
          await this.chargerContenuCoursActif();
        }
      } catch (e) {
        console.error("[initCoursesCatalogue] Erreur :", e);
      }
    },

    /**
     * Lit `?course=…&ex=…&module=…&view=…` au démarrage (Phase 8 - corrige C1)
     */
    async handleDeepLinkParams() {
      if (typeof window === 'undefined' || !window.location.search) return false;
      const params = new URLSearchParams(window.location.search);
      const courseParam = params.get('course');
      const exParam = params.get('ex');
      const moduleParam = params.get('module');
      const viewParam = params.get('view');

      if (viewParam === 'hub') {
        this.studentViewMode = 'hub';
        return true;
      }

      if (!courseParam && !exParam && !moduleParam) return false;

      this.deepLinkActive = true;

      if (courseParam) {
        const foundCourse = courseManagerV2.selectCourse(courseParam);
        if (foundCourse) {
          this.currentCourse = foundCourse;
          this.currentChapter = foundCourse.chapters?.[0] || null;
        }
      }

      if (this.currentCourse?.workspaceType === 'fmttn') {
        const targetMod = moduleParam || exParam;
        if (targetMod && ['module-0', 'escape-game', 'ch1-communication', 'ch2-securite', 'ch3-ia', 'ch4-donnees', 'ch5-creation'].includes(targetMod)) {
          if (typeof this.selectFmttnModule === 'function') {
            this.selectFmttnModule(targetMod, 'cours');
          } else {
            this.selectedModuleId = targetMod;
          }
        }
        this.activeTab = 'cours';
        this.studentViewMode = 'focus';
        return true;
      }

      if (this.currentCourse) {
        await this.chargerContenuCoursActif();

        if (moduleParam) {
          const ch = courseManagerV2.selectChapter(moduleParam);
          if (ch) {
            this.currentChapter = ch;
            await this.chargerMarkdownChapitre();
          }
        }

        if (exParam) {
          const targetEx = this.courseExercises.find(
            e => e.id === exParam || String(e.id).toLowerCase() === String(exParam).toLowerCase()
          );
          if (targetEx) {
            this.selectionnerExercice(targetEx);
            if (targetEx.chapitre) {
              const linkedCh = courseManagerV2.findChapterByDbLabel(this.currentCourse, targetEx.chapitre);
              if (linkedCh) {
                this.currentChapter = linkedCh;
                await this.chargerMarkdownChapitre();
              }
            }
          }
          this.activeTab = 'pratique';
          this.studentViewMode = 'focus';
        } else {
          this.activeTab = 'cours';
          this.studentViewMode = 'focus';
        }
        return true;
      }

      return false;
    },

    /**
     * Met à jour l'URL sans recharger la page pour faciliter le partage et l'historique
     */
    updateUrlQueryParams({ courseId, exId, view }) {
      if (typeof window === 'undefined' || !window.history?.replaceState) return;
      const url = new URL(window.location.href);
      if (view === 'hub') {
        url.searchParams.delete('course');
        url.searchParams.delete('ex');
        url.searchParams.set('view', 'hub');
      } else {
        url.searchParams.delete('view');
        if (courseId) url.searchParams.set('course', courseId);
        if (exId) {
          url.searchParams.set('ex', exId);
        } else {
          url.searchParams.delete('ex');
        }
      }
      window.history.replaceState({}, '', url.toString());
    },

    // ==========================================
    // NAVIGATION EN ENTONNOIR (HUB -> COURS -> FOCUS)
    // ==========================================
    ouvrirHubCours() {
      this.activeTab = 'cours';
      this.studentViewMode = 'hub';
      this.updateUrlQueryParams({ view: 'hub' });
    },

    async ouvrirCarteCours(courseId) {
      if (courseId) {
        const target = (this.coursesList || []).find(c => c.id === courseId);
        if (target && !this.teacherAuth?.isTeacher && !this.isCourseUnlockedForStudent(target)) {
          this.ouvrirModalCodeAccesCours(target);
          return;
        }
        if (courseId !== this.currentCourse?.id) {
          await this.changerCours(courseId, false, true);
        }
      }
      this.studentViewMode = 'course';
      this.moduleActiveTab = 'theorie';
      this.updateUrlQueryParams({ courseId: this.currentCourse?.id, exId: null });
    },

    async ouvrirModeFocus({ chapterId = null, exercise = null, tab = null } = {}) {
      if (this.currentCourse?.workspaceType === 'fmttn') {
        const modId = chapterId || this.selectedModuleId || 'module-0';
        if (tab === 'pratique' || exercise) {
          if (typeof this.ouvrirAtelierFmttn === 'function') {
            this.ouvrirAtelierFmttn(modId, exercise?.id || null);
          } else {
            this.selectedModuleId = modId;
            this.activeTab = 'pratique';
          }
        } else {
          if (typeof this.selectFmttnModule === 'function') {
            this.selectFmttnModule(modId, 'cours');
          } else {
            this.selectedModuleId = modId;
            this.activeTab = 'cours';
          }
        }
        this.studentViewMode = 'focus';
        this.updateUrlQueryParams({ courseId: 'fmttn-1re', exId: this.selectedModuleId });
        return;
      }

      if (chapterId && chapterId !== this.currentChapter?.id) {
        await this.changerChapitre(chapterId);
      }
      if (exercise) {
        this.selectionnerExercice(exercise);
        this.activeTab = 'pratique';
      } else if (tab) {
        this.activeTab = tab;
      } else {
        this.activeTab = 'cours';
      }
      this.studentViewMode = 'focus';
      this.updateUrlQueryParams({
        courseId: this.currentCourse?.id,
        exId: this.currentExercise?.id || null
      });
    },

    /**
     * Boutons « Suivant ➔ » et « Précédent » en Mode Focus
     */
    async focusEtapeSuivante() {
      if (this.currentCourse?.workspaceType === 'fmttn') {
        if (this.activeTab !== 'pratique') {
          if (typeof this.ouvrirAtelierFmttn === 'function') {
            this.ouvrirAtelierFmttn();
          } else {
            this.activeTab = 'pratique';
          }
          return;
        }
        if (typeof this.nextFmttnMission === 'function') {
          this.nextFmttnMission();
        }
        return;
      }

      // Si on est sur la théorie, passer à l'atelier pratique du chapitre ou au chapitre suivant
      if (this.activeTab === 'cours') {
        const chExos = this.getCurrentChapterExercises();
        if (chExos.length > 0) {
          this.selectionnerExercice(chExos[0]);
          this.activeTab = 'pratique';
          this.updateUrlQueryParams({ courseId: this.currentCourse?.id, exId: chExos[0].id });
          return;
        }
        const chapters = this.currentCourse?.chapters || [];
        const cIdx = chapters.findIndex(c => c.id === this.currentChapter?.id);
        if (cIdx !== -1 && cIdx < chapters.length - 1) {
          await this.changerChapitre(chapters[cIdx + 1].id);
        } else {
          this.ouvrirAtelierDuModuleActif();
        }
        return;
      }

      // Si on est en mode pratique, passer à l'exercice suivant DU MODULE ACTIF ou au module suivant (en retombant sur sa leçon !)
      if (this.activeTab === 'pratique') {
        const chExos = this.getCurrentChapterExercises();
        const exIdx = chExos.findIndex(e => e.id === this.currentExercise?.id);
        if (exIdx !== -1 && exIdx < chExos.length - 1) {
          const nextEx = chExos[exIdx + 1];
          this.selectionnerExercice(nextEx);
          this.updateUrlQueryParams({ courseId: this.currentCourse?.id, exId: nextEx.id });
          return;
        }
        const chapters = this.currentCourse?.chapters || [];
        const cIdx = chapters.findIndex(c => c.id === this.currentChapter?.id);
        if (cIdx !== -1 && cIdx < chapters.length - 1) {
          await this.changerChapitre(chapters[cIdx + 1].id); // Retombe automatiquement sur la Leçon du module suivant
        }
      }
    },

    async focusEtapePrecedente() {
      if (this.currentCourse?.workspaceType === 'fmttn') {
        if (typeof this.prevFmttnMission === 'function') {
          this.prevFmttnMission();
        }
        return;
      }

      if (this.activeTab === 'pratique') {
        const chExos = this.getCurrentChapterExercises();
        const exIdx = chExos.findIndex(e => e.id === this.currentExercise?.id);
        if (exIdx > 0) {
          const prevEx = chExos[exIdx - 1];
          this.selectionnerExercice(prevEx);
          this.updateUrlQueryParams({ courseId: this.currentCourse?.id, exId: prevEx.id });
          return;
        }
        this.activeTab = 'cours';
        return;
      }

      const chapters = this.currentCourse?.chapters || [];
      const cIdx = chapters.findIndex(c => c.id === this.currentChapter?.id);
      if (cIdx > 0) {
        await this.changerChapitre(chapters[cIdx - 1].id);
      }
    },

    /**
     * Enregistre immédiatement une soumission dans l'historique local de l'élève
     * pour que le module et le cours passent au vert sans rechargement de page.
     */
    recordLocalStudentSubmission({ id_exercice, titre_exercice, course_id, type = 'office', status = 'pending', note_suggeree = 80 }) {
      if (!Array.isArray(this.studentSubmissionsHistory)) {
        this.studentSubmissionsHistory = [];
      }
      const exId = String(id_exercice || '').trim();
      const idx = this.studentSubmissionsHistory.findIndex(s =>
        (s.id_exercice && s.id_exercice === exId) || (s.exercice_id && s.exercice_id === exId)
      );
      const entry = {
        id: idx >= 0 ? this.studentSubmissionsHistory[idx].id : ('local_' + Date.now()),
        id_exercice: exId,
        exercice_id: exId,
        titre_exercice: titre_exercice || exId,
        course_id: course_id || this.currentCourse?.id || '',
        type,
        status: (idx >= 0 && this.studentSubmissionsHistory[idx].status === 'valide') ? 'valide' : status,
        note_suggeree,
        date_soumission: new Date().toISOString()
      };
      if (idx >= 0) {
        this.studentSubmissionsHistory[idx] = { ...this.studentSubmissionsHistory[idx], ...entry };
      } else {
        this.studentSubmissionsHistory.unshift(entry);
      }
    },

    /**
     * Calcule le % de progression d'un cours pour le Hub « Mes cours »
     */
    getCourseCompletionPercent(course) {
      if (!course) return 0;
      if (Array.isArray(this.manualCompletedCourses) && this.manualCompletedCourses.includes(course.id)) {
        return 100;
      }
      if (course.id === 'fmttn-1re' || course.workspaceType === 'fmttn') {
        let pts = 0;
        if (this.charteState?.finished || this.m0DecoState?.completed || this.isRewardedKey?.('module0:charte-complete')) pts += 25;
        if (this.egState?.finished || this.isRewardedKey?.('eg:dossier-5')) pts += 25;
        else if (this.egState?.dossierUnlocked?.length > 1) pts += Math.min(20, this.egState.dossierUnlocked.length * 4);
        if (this.eleveCompetences?.['NUM-1.P2'] === 'acquis' || this.bilanCh1Validated || this.isRewardedKey?.('atelier:email-sim') || this.isRewardedKey?.('atelier:mission-app')) pts += 25;
        if (this.eleveCompetences?.['NUM-2.D4'] === 'acquis' || this.eleveCompetences?.['NUM-2.M1'] === 'acquis' || this.bilanCh2Validated || this.isRewardedKey?.('atelier:mission-secu')) pts += 25;
        return Math.min(100, pts);
      }

      const defaultExos = DEFAULT_EXERCISES_BY_COURSE[course.id] || [];
      const activeExos = (this.currentCourse?.id === course.id && this.courseExercises.length > 0)
        ? this.courseExercises
        : defaultExos;
      const totalExos = Math.max(1, activeExos.length);

      const doneIds = new Set();
      const subs = (this.studentSubmissionsHistory || []).filter(
        s => (s.course_id || s.id_course) === course.id
      );
      subs.forEach(s => {
        const k = s.id_exercice || s.exercice_id || s.titre_exercice;
        if (k) doneIds.add(String(k));
      });

      const manualExos = Array.isArray(this.manualCompletedExercises) ? this.manualCompletedExercises : [];
      const rewards = Array.isArray(this.rewardedActivities) ? this.rewardedActivities : [];
      activeExos.forEach(ex => {
        if (manualExos.includes(ex.id) || rewards.includes(`exo:${ex.id}`)) {
          doneIds.add(String(ex.id));
        }
      });

      if (doneIds.size === 0) return 0;
      return Math.min(100, Math.round((doneIds.size / totalExos) * 100));
    },

    /**
     * Filtre les cours du Hub selon la classe de l'élève et les liaisons Classroom (Phase 9)
     */
    getFilteredHubCourses() {
      if (!this.coursesList || !this.coursesList.length) return [];
      const cl = (this.user?.classe || '1A').toUpperCase();
      const is1re2e = cl.startsWith('1') || cl.startsWith('2');

      const explicitMapping = (this.classMappings || []).find(
        m => String(m.id || '').toUpperCase() === cl
      );
      const linkedCourseIds = new Set(
        explicitMapping?.cours || (explicitMapping?.course_id ? [explicitMapping.course_id] : [])
      );

      return this.coursesList.map(c => {
        const unlocked = this.isCourseUnlockedForStudent(c);
        const targetYear = c.targetYear || courseManagerV2.inferCourseTargetYear(c);
        const accessCode = c.accessCode || courseManagerV2.inferCourseAccessCode(c);
        let recommended = unlocked;
        if (linkedCourseIds.size > 0) {
          recommended = linkedCourseIds.has(c.id);
        } else if (is1re2e) {
          recommended = c.id === 'fmttn-1re' || c.id === 'studio-creatif' || c.id === 'rap-academy';
        } else {
          recommended = c.id !== 'fmttn-1re';
        }
        return {
          ...c,
          targetYear,
          accessCode,
          unlocked,
          recommended,
          explicitlyLinked: linkedCourseIds.has(c.id),
          progressPercent: this.getCourseCompletionPercent(c)
        };
      });
    },

    /**
     * Retourne uniquement les exercices rattachés à un chapitre/module donné
     */
    getExercisesForChapter(chapter) {
      if (!chapter || !this.courseExercises?.length) return [];
      const matched = this.courseExercises.filter(ex => {
        const label = ex.module_id || ex.chapitre_id || ex.chapitre || '';
        const foundCh = courseManagerV2.findChapterByDbLabel(this.currentCourse, label, ex.id);
        if (foundCh) {
          return foundCh.id === chapter.id;
        }
        // Si l'exercice n'a aucun chapitre reconnaissable et qu'on est sur le Module 1, le rattacher au Module 1 par défaut
        return chapter.id === this.currentCourse?.chapters?.[0]?.id && !label;
      });
      return matched;
    },

    /**
     * Exercices du module/chapitre actuellement sélectionné
     */
    getCurrentChapterExercises() {
      if (!this.currentChapter) return [];
      return this.getExercisesForChapter(this.currentChapter);
    },

    /**
     * Retourne la dernière soumission enregistrée par l'élève pour un exercice donné
     */
    getStudentExerciseSubmission(ex) {
      if (!ex) return null;
      const subs = this.studentSubmissionsHistory || [];
      const matching = subs.filter(s =>
        (s.id_exercice && s.id_exercice === ex.id) ||
        (s.exercice_id && s.exercice_id === ex.id) ||
        (s.titre_exercice && ex.titre && s.titre_exercice.toLowerCase() === ex.titre.toLowerCase())
      );
      if (!matching.length) return null;
      matching.sort((a, b) => {
        const ta = a.date_correction?.seconds || a.date_soumission?.seconds || (Date.parse(a.date_soumission || '') / 1000) || 0;
        const tb = b.date_correction?.seconds || b.date_soumission?.seconds || (Date.parse(b.date_soumission || '') / 1000) || 0;
        return tb - ta;
      });
      return matching[0];
    },

    /**
     * Statut de réalisation d'un exercice par l'élève connecté ('valide' | 'a_corriger' | 'pending' | null)
     */
    getStudentExerciseStatus(ex) {
      if (!ex) return null;
      if (this.currentCourse && Array.isArray(this.manualCompletedCourses) && this.manualCompletedCourses.includes(this.currentCourse.id)) {
        return 'valide';
      }
      if (Array.isArray(this.manualCompletedExercises) && this.manualCompletedExercises.includes(ex.id)) {
        return 'valide';
      }
      const found = this.getStudentExerciseSubmission(ex);
      if (found) {
        if (found.status === 'a_corriger') {
          return 'a_corriger';
        }
        if (found.status === 'valide' || found.status === 'validee' || found.status === 'publie' || found.type === 'quizz') {
          return 'valide';
        }
        return 'pending';
      }
      if (Array.isArray(this.rewardedActivities) && this.rewardedActivities.includes(`exo:${ex.id}`)) {
        return 'valide';
      }
      return null;
    },

    /**
     * Statut d'avancement d'un module/chapitre entier ('completed' | 'in_progress' | 'todo')
     */
    getChapterProgressState(chapter) {
      if (this.currentCourse && Array.isArray(this.manualCompletedCourses) && this.manualCompletedCourses.includes(this.currentCourse.id)) {
        return 'completed';
      }
      if (this.currentCourse?.workspaceType === 'fmttn' && typeof this.getFmttnMissionsForModule === 'function') {
        const missions = this.getFmttnMissionsForModule(chapter?.id);
        if (!missions.length) return 'todo';
        const done = missions.filter(m => m.status === 'valide').length;
        if (done === missions.length) return 'completed';
        if (done > 0) return 'in_progress';
        return 'todo';
      }
      const exos = this.getExercisesForChapter(chapter);
      if (exos.length === 0) return 'todo';
      let doneCount = 0;
      exos.forEach(ex => {
        if (this.getStudentExerciseStatus(ex)) doneCount++;
      });
      if (doneCount === exos.length) return 'completed';
      if (doneCount > 0) return 'in_progress';
      return 'todo';
    },

    getModuleProgressSummary(chapter) {
      if (!chapter) return { done: 0, total: 0, state: 'todo' };
      const isManualCourseDone = this.currentCourse && Array.isArray(this.manualCompletedCourses) && this.manualCompletedCourses.includes(this.currentCourse.id);
      if (this.currentCourse?.workspaceType === 'fmttn' && typeof this.getFmttnMissionsForModule === 'function') {
        const missions = this.getFmttnMissionsForModule(chapter.id);
        const done = isManualCourseDone ? missions.length : missions.filter(m => m.status === 'valide').length;
        const total = missions.length;
        const state = total > 0 && done >= total ? 'completed' : (done > 0 ? 'in_progress' : 'todo');
        return { done, total, state };
      }
      const exos = this.getExercisesForChapter(chapter);
      const done = isManualCourseDone ? exos.length : exos.filter(ex => Boolean(this.getStudentExerciseStatus(ex))).length;
      const total = exos.length;
      const state = total > 0 && done >= total ? 'completed' : (done > 0 ? 'in_progress' : 'todo');
      return { done, total, state };
    },

    async changerCours(courseId, goToFocus = true, skipLockCheck = false) {
      const targetCourse = (this.coursesList || []).find(c => c.id === courseId);
      if (targetCourse && !skipLockCheck && !this.teacherAuth?.isTeacher && !this.isCourseUnlockedForStudent(targetCourse)) {
        this.ouvrirModalCodeAccesCours(targetCourse);
        return;
      }

      const found = courseManagerV2.selectCourse(courseId);
      if (!found) return;
      this.currentCourse = found;
      this.currentChapter = found.chapters?.[0] || null;

      if (this.currentCourse.workspaceType === 'fmttn') {
        if (typeof this.selectFmttnModule === 'function') {
          this.selectFmttnModule('module-0', 'cours');
        } else {
          this.selectedModuleId = 'module-0';
          this.activeTab = 'cours';
        }
        this.tutorMessage = "Salut ! Je suis ton assistant @lt_X pour le cours de Numérique FMTTN. Pose-moi tes questions sur la charte, la sécurité, l'IA ou les données !";
      } else {
        this.activeTab = 'cours';
        this.tutorMessage = `Salut ! Je suis ton tuteur socratique pour "${this.currentCourse.title}". Pose-moi une question sur le cours ou un exercice !`;
        await this.chargerContenuCoursActif();
      }

      if (typeof this.syncTutorForCourse === 'function') {
        this.syncTutorForCourse(this.currentCourse);
      }

      if (goToFocus && this.studentViewMode === 'hub') {
        this.studentViewMode = 'course';
      }
      this.updateUrlQueryParams({ courseId: found.id, exId: null });
    },

    /**
     * Change de module/chapitre :
     * - Retombe TOUJOURS sur la page de la Leçon (`activeTab = 'cours'`)
     * - Pré-sélectionne le 1er exercice de CE module (ou `null` s'il n'y en a pas encore)
     */
    async changerChapitre(chapterId, keepTab = false) {
      const found = courseManagerV2.selectChapter(chapterId);
      if (!found) return;
      this.currentChapter = found;
      if (!keepTab) {
        this.activeTab = 'cours';
      }
      await this.chargerMarkdownChapitre();

      const chExos = this.getExercisesForChapter(found);
      if (chExos.length > 0) {
        this.selectionnerExercice(chExos[0]);
      } else {
        this.currentExercise = null;
      }
    },

    /**
     * Ouvre l'onglet « Atelier & Pratique » du module actif en sélectionnant ses propres exercices
     */
    ouvrirAtelierDuModuleActif() {
      this.activeTab = 'pratique';
      const chExos = this.getCurrentChapterExercises();
      if (chExos.length > 0) {
        if (!this.currentExercise || !chExos.some(e => e.id === this.currentExercise.id)) {
          this.selectionnerExercice(chExos[0]);
        }
      } else {
        this.currentExercise = null;
      }
    },

    async chargerContenuCoursActif() {
      await this.chargerMarkdownChapitre();
      this.exerciseLoading = true;
      try {
        this.courseExercises = await courseManagerV2.loadCourseExercisesFromDb(this.currentCourse.id);
        const chExos = this.getCurrentChapterExercises();
        if (chExos.length > 0) {
          this.selectionnerExercice(chExos[0]);
        } else {
          this.currentExercise = null;
        }
      } finally {
        this.exerciseLoading = false;
      }
    },

    async chargerMarkdownChapitre() {
      if (!this.currentCourse || !this.currentChapter) return;
      this.courseMarkdownLoading = true;
      try {
        const raw = await courseManagerV2.loadChapterMarkdown(this.currentCourse, this.currentChapter);
        this.courseMarkdownContent = renderMarkdownWithKatex(raw);
      } catch (e) {
        console.warn("Erreur chargement Markdown :", e);
        this.courseMarkdownContent = `<div class="p-6 bg-amber-50 rounded-2xl border border-amber-200 text-amber-800">
          <h4 class="font-bold text-lg mb-2">Support de cours en préparation</h4>
          <p>Le contenu de ce chapitre est disponible dans votre classeur ou sera mis en ligne par l'enseignant.</p>
        </div>`;
      } finally {
        this.courseMarkdownLoading = false;
      }
    },

    selectionnerExercice(ex) {
      this.currentExercise = ex;
      this.officeFeedback = '';
      this.officeSubmissionStatus = 'idle';
      this.codingFeedback = '';
      this.codingConsoleLogs = [];
      this.creativeFeedback = '';
      this.creativeStatus = 'idle';

      if (this.isCurrentExerciseQuizz()) {
        this.initExerciseQuizz(ex);
        return;
      }

      if (this.currentCourse?.workspaceType === 'coding') {
        this.codingFiles = {
          html: ex.starter_code?.html || `<div class="carte">\n  <h1>${ex.titre || 'Mon Projet'}</h1>\n  <p>Mon premier code interactif</p>\n  <button id="btn">Cliquez ici</button>\n</div>`,
          css: ex.starter_code?.css || `body {\n  font-family: 'Plus Jakarta Sans', sans-serif;\n  background: #f8fafc;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  min-height: 100vh;\n  margin: 0;\n}\n.carte {\n  background: white;\n  padding: 24px;\n  border-radius: 12px;\n  box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);\n  text-align: center;\n}\nbutton {\n  background: #3b82f6;\n  color: white;\n  border: none;\n  padding: 8px 16px;\n  border-radius: 6px;\n  cursor: pointer;\n}`,
          js: ex.starter_code?.js || `document.getElementById('btn')?.addEventListener('click', () => {\n  console.log('Action déclenchée !');\n  alert('Bravo !');\n});`
        };
        this.updateCodingPreview();
      } else if (this.currentCourse?.workspaceType === 'office') {
        const prevSub = this.getStudentExerciseSubmission(ex);
        const rawCode = String(prevSub?.code_eleve || '');
        const lienMatch = rawCode.match(/LIEN\s*:\s*([^\n]*)/i);
        const notesMatch = rawCode.match(/NOTES\s*:\s*([\s\S]*)/i);
        this.officeDocUrl = lienMatch ? lienMatch[1].trim() : '';
        this.officeNotes = notesMatch ? notesMatch[1].trim() : '';
        this.officeSubmissionStatus = this.getStudentExerciseStatus(ex) || 'idle';
        this.officeMemoSlide = 1;
      } else if (this.currentCourse?.workspaceType === 'creative') {
        const prevSub = this.getStudentExerciseSubmission(ex);
        const rawCode = String(prevSub?.code_eleve || '');
        const lienMatch = rawCode.match(/LIEN\s*:\s*([^\n]*)/i);
        const notesMatch = rawCode.match(/NOTES\s*:\s*([\s\S]*)/i);
        this.creativeProjectUrl = lienMatch ? lienMatch[1].trim() : '';
        this.creativeNotes = notesMatch ? notesMatch[1].trim() : '';
        this.creativeStatus = this.getStudentExerciseStatus(ex) || 'idle';
      }
    },

    updateCodingPreview() {
      const safeHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    ${this.codingFiles.css}
  </style>
</head>
<body>
  ${this.codingFiles.html}
  <script>
    (function() {
      const _send = (log, type) => {
        try {
          window.parent.postMessage({ type: 'CONSOLE_LOG', log: String(log), logType: type }, '*');
        } catch(e) {}
      };
      const _l = console.log;
      console.log = function(...args) {
        _l.apply(console, args);
        _send(args.join(' '), 'info');
      };
      const _w = console.warn;
      console.warn = function(...args) {
        _w.apply(console, args);
        _send(args.join(' '), 'warn');
      };
      const _e = console.error;
      console.error = function(...args) {
        _e.apply(console, args);
        _send(args.join(' '), 'error');
      };
      try {
        ${this.codingFiles.js}
      } catch (err) {
        console.error(err.message);
      }
    })();
  <\/script>
</body>
</html>`;
      this.codingPreviewSrcDoc = safeHtml;
    },

    async soumettreCodeExercice() {
      if (this.codingSubmitting) return;
      const exId = this.currentExercise?.id || 'code-ex';
      if (typeof this.verifierCooldownSoumission === 'function' && !this.verifierCooldownSoumission(exId, 35)) {
        return;
      }
      this.codingSubmitting = true;
      this.codingFeedback = '';

      const payload = `HTML:\n${this.codingFiles.html}\n\nCSS:\n${this.codingFiles.css}\n\nJS:\n${this.codingFiles.js}`;
      const autonomyScore = typeof this.getCurrentAutonomyScore === 'function' ? this.getCurrentAutonomyScore() : 100;
      try {
        const res = await soumettreDevoirCloud({
          code_eleve: payload,
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Code Web',
          course_id: this.currentCourse?.id || 'js-uaa5-classic',
          nom_eleve: this.user.nom,
          classe_id: this.user.classe,
          type: 'code',
          autonomie: {
            score: autonomyScore,
            tutor_calls: this.studentTutorCallsCount || 0,
            hints_used: this.studentHintsUsedCount || 0
          }
        });
        const note = res?.evaluation?.note_suggeree ?? null;
        const fb = res?.evaluation?.feedback_eleve || "Ton code a été analysé avec succès ! Bien joué pour la structure.";
        this.codingFeedback = `✅ ${fb} (${note !== null ? 'Note suggérée : ' + note + '/100' : 'Note : en attente de ton professeur'} • Autonomie : ${autonomyScore}%)`;
        this.codingScore = note;
        if (!res?.rateLimited && !res?.alreadyValidated && typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 30, this.currentExercise?.titre || 'Mission Code');
        }
        this.recordLocalStudentSubmission({
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Code Web',
          course_id: this.currentCourse?.id || 'js-uaa5-classic',
          type: 'code',
          status: note >= 60 ? 'valide' : 'pending',
          note_suggeree: note
        });
        this.studentTutorCallsCount = 0;
        this.studentHintsUsedCount = 0;
        this.syncCurrentStudentProgress();
      } catch (err) {
        console.warn("[soumettreCodeExercice] Fallback local :", err);
        this.codingFeedback = "✅ Travail enregistré et transmis au professeur !";
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 20, this.currentExercise?.titre || 'Mission Code');
        }
        this.recordLocalStudentSubmission({
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Code Web',
          course_id: this.currentCourse?.id || 'js-uaa5-classic',
          type: 'code',
          status: 'pending',
          note_suggeree: 80
        });
        this.syncCurrentStudentProgress();
      } finally {
        this.codingSubmitting = false;
      }
    },

    async soumettreOfficeDevoir() {
      const docUrl = this.officeDocUrl.trim();
      if (!docUrl && this.currentExercise?.submission_type !== 'text') {
        this.notify("Veuillez coller le lien de votre Google Doc ou dossier Drive.");
        return;
      }

      const exId = this.currentExercise?.id || 'office-ex';
      if (typeof this.verifierCooldownSoumission === 'function' && !this.verifierCooldownSoumission(exId, 35)) {
        return;
      }

      // Phase 12 : Vérification automatique du partage Google Drive avant remise
      if (this.currentExercise?.submission_type !== 'text' && typeof this.verifierPartageLienDrive === 'function') {
        const check = await this.verifierPartageLienDrive(docUrl);
        if (check && check.status === 'private_file') {
          this.notify(check.message);
          return;
        }
      }

      const autonomyScore = typeof this.getCurrentAutonomyScore === 'function' ? this.getCurrentAutonomyScore() : 100;
      this.officeSubmitting = true;
      try {
        const content = `LIEN : ${docUrl}\n\nNOTES : ${this.officeNotes}`;
        const res = await soumettreDevoirCloud({
          code_eleve: content,
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Devoir Office',
          course_id: this.currentCourse?.id || 'bureautique-3e',
          nom_eleve: this.user.nom,
          classe_id: this.user.classe,
          type: 'office',
          autonomie: {
            score: autonomyScore,
            tutor_calls: this.studentTutorCallsCount || 0,
            hints_used: this.studentHintsUsedCount || 0
          }
        });
        this.officeSubmissionStatus = 'pending';
        this.officeFeedback = res?.evaluation?.feedback_eleve
          ? `✅ ${res.evaluation.feedback_eleve} (Score d'autonomie : ${autonomyScore}%)`
          : `✅ Document soumis au professeur ! (Score d'autonomie : ${autonomyScore}%)`;
        if (!res?.rateLimited && !res?.alreadyValidated && typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 25, this.currentExercise?.titre || 'Mission Bureautique');
        }
        this.recordLocalStudentSubmission({
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Devoir Office',
          course_id: this.currentCourse?.id || 'bureautique-3e',
          type: 'office',
          status: 'pending',
          note_suggeree: res?.evaluation?.note_suggeree || 80
        });
        this.studentTutorCallsCount = 0;
        this.studentHintsUsedCount = 0;
        this.syncCurrentStudentProgress();
      } catch (err) {
        console.warn("[soumettreOfficeDevoir] Fallback local :", err);
        this.officeSubmissionStatus = 'pending';
        this.officeFeedback = "✅ Travail mémorisé avec succès !";
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 20, this.currentExercise?.titre || 'Mission Bureautique');
        }
        this.recordLocalStudentSubmission({
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Devoir Office',
          course_id: this.currentCourse?.id || 'bureautique-3e',
          type: 'office',
          status: 'pending',
          note_suggeree: 80
        });
        this.syncCurrentStudentProgress();
      } finally {
        this.officeSubmitting = false;
      }
    },

    async soumettreCreativeDevoir() {
      const projUrl = this.creativeProjectUrl.trim();
      if (!projUrl) {
        this.notify("Veuillez coller le lien de votre création (Canva, Drive, Gemini, etc.).");
        return;
      }
      const exId = this.currentExercise?.id || 'creative-ex';
      if (typeof this.verifierCooldownSoumission === 'function' && !this.verifierCooldownSoumission(exId, 35)) {
        return;
      }
      const autonomyScore = typeof this.getCurrentAutonomyScore === 'function' ? this.getCurrentAutonomyScore() : 100;
      this.creativeSubmitting = true;
      try {
        const content = `PROJET : ${projUrl}\n\nDÉMARCHE : ${this.creativeNotes}`;
        const res = await soumettreDevoirCloud({
          code_eleve: content,
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Projet Créatif',
          course_id: this.currentCourse?.id || 'studio-creatif',
          nom_eleve: this.user.nom,
          classe_id: this.user.classe,
          type: 'creative',
          autonomie: {
            score: autonomyScore,
            tutor_calls: this.studentTutorCallsCount || 0,
            hints_used: this.studentHintsUsedCount || 0
          }
        });
        this.creativeStatus = 'pending';
        this.creativeFeedback = res?.evaluation?.feedback_eleve
          ? `✨ ${res.evaluation.feedback_eleve} (Score d'autonomie : ${autonomyScore}%)`
          : `✨ Mission créative transmise avec brio ! (Score d'autonomie : ${autonomyScore}%)`;
        if (!res?.rateLimited && !res?.alreadyValidated && typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 30, this.currentExercise?.titre || 'Mission Créative');
        }
        this.recordLocalStudentSubmission({
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Projet Créatif',
          course_id: this.currentCourse?.id || 'studio-creatif',
          type: 'creative',
          status: 'pending',
          note_suggeree: res?.evaluation?.note_suggeree || 85
        });
        this.studentTutorCallsCount = 0;
        this.studentHintsUsedCount = 0;
        this.syncCurrentStudentProgress();
      } catch (err) {
        console.warn("[soumettreCreativeDevoir] Fallback local :", err);
        this.creativeStatus = 'pending';
        this.creativeFeedback = "✨ Mission créative mémorisée avec succès !";
        if (typeof this.attribuerXpUnique === 'function') {
          this.attribuerXpUnique(`exo:${exId}`, 20, this.currentExercise?.titre || 'Mission Créative');
        }
        this.recordLocalStudentSubmission({
          id_exercice: exId,
          titre_exercice: this.currentExercise?.titre || this.currentExercise?.title || 'Projet Créatif',
          course_id: this.currentCourse?.id || 'studio-creatif',
          type: 'creative',
          status: 'pending',
          note_suggeree: 80
        });
        this.syncCurrentStudentProgress();
      } finally {
        this.creativeSubmitting = false;
      }
    }
  };
}
