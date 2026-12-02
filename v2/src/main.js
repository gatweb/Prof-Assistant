import './style.css';
import Alpine from 'alpinejs';
import { createAuthStore } from './stores/auth.js';
import { createCourseStore } from './stores/course.js';
import { createFmttnStore } from './stores/fmttn.js';
import { createTutorStore } from './stores/tutor.js';
import { createTeacherStore } from './stores/teacher.js';
import { createClassroomStore } from './stores/classroom.js';
import { createFormsStore } from './stores/forms.js';
import { createStudioStore } from './stores/studio.js';
import { createStudentExperienceStore } from './stores/studentExperience.js';
import { createMultiSubjectsStore } from './stores/multiSubjects.js';
import { createUiStore } from './stores/ui.js';
import { createTypingStore } from './stores/typing.js';
import { BRAND } from './config/brand.js';

window.Alpine = Alpine;

Alpine.data('profAssistantApp', () => ({
  brand: BRAND,
  ...createAuthStore(),
  ...createCourseStore(),
  ...createFmttnStore(),
  ...createTutorStore(),
  ...createTeacherStore(),
  ...createClassroomStore(),
  ...createFormsStore(),
  ...createStudioStore(),
  ...createStudentExperienceStore(),
  ...createMultiSubjectsStore(),
  ...createUiStore(),
  ...createTypingStore(),

  async init() {
    document.title = BRAND.pageTitle;
    console.log(`${BRAND.appName} V3 initialisé — Architecture modulaire (marque: ${BRAND.id}).`);

    // 0. Initialisation du confort élève (Mode Dyslexie, Mascotte)
    this.initStudentExperience();

    // 1. Initialisation du catalogue multi-cours et lecture des liens profonds (?course=&ex=)
    await this.initCoursesCatalogue();

    // 2. Écoute réactive de l'état d'authentification Firebase (Prof ou Élève)
    this.initAuthListener();
  }
}));

Alpine.start();
