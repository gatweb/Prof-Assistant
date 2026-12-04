/**
 * Configuration Multi-Marque (White-Label) : ProfAssistant vs FormAssist
 * Une seule base de code Git alimente deux instances Firebase totalement isolées.
 *
 * Sélection de la marque via la variable d'environnement Vite :
 *   VITE_BRAND=profassistant (par défaut) -> build dans ../public
 *   VITE_BRAND=formassist                 -> build dans ../public-formassist
 */

const PROFASSISTANT_DEFAULT_FIREBASE = {
  apiKey: "AIzaSyCccJvi75RxyaiW4meP9yVz_--k4UUFaps",
  authDomain: "profassistant-61fde.firebaseapp.com",
  projectId: "profassistant-61fde",
  storageBucket: "profassistant-61fde.firebasestorage.app",
  messagingSenderId: "429919803539",
  appId: "1:429919803539:web:6719e34300ce0ffadc5566"
};

function resolveFirebaseConfig(brandId) {
  const env = import.meta.env || {};
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || `${env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
      appId: env.VITE_FIREBASE_APP_ID || ""
    };
  }

  if (brandId === "profassistant") {
    return PROFASSISTANT_DEFAULT_FIREBASE;
  }

  // Sécurité : FormAssist ne doit JAMAIS se connecter par défaut à la base scolaire profassistant-61fde
  console.warn(
    "[FormAssist] Variables VITE_FIREBASE_* manquantes. Créez v2/.env.formassist à partir de v2/.env.formassist.example."
  );
  return {
    apiKey: "MISSING_FORMASSIST_API_KEY",
    authDomain: "formassist-unconfigured.firebaseapp.com",
    projectId: "formassist-unconfigured",
    storageBucket: "formassist-unconfigured.firebasestorage.app",
    messagingSenderId: "",
    appId: ""
  };
}

const BRAND_PROFILES = {
  profassistant: {
    id: "profassistant",
    appName: "ProfAssistant",
    pageTitle: "ProfAssistant FMTTN - 1re Secondaire",
    logoLetter: "@",
    logoGradient: "from-blue-600 to-indigo-500",
    tagline: "Plateforme pédagogique interactive",
    features: {
      /** Active les cours scolaires FMTTN (@lt_X) et le catalogue statique public/cours/manifest.json */
      fmttn: true,
      /** Active les cours pilotes multi-matières scolaires */
      schoolPilotCourses: true,
      /** Active l'import Google Classroom */
      classroom: true,
      /** Active la mascotte évolutive orientée élèves */
      mascot: true,
      /** Active le sélecteur de classe scolaire (1A, 3TB...) */
      schoolClasses: true,
      /** Active la connexion Email / Mot de passe (réservé aux adultes sur FormAssist) */
      emailPasswordAuth: false,
      /** Active la monétisation / accès payant (Phase 2 FormAssist) */
      payments: false
    },
    labels: {
      student: "Élève",
      students: "Élèves",
      teacher: "Professeur",
      teacherSpace: "Espace Prof",
      teacherSpaceTitle: "Espace Professeur",
      teacherBadge: "Enseignant validé",
      classLabel: "Classe",
      classesLabel: "Classes",
      allClassesLabel: "Toutes mes classes",
      addStudentLabel: "Ajouter un élève",
      courseLabel: "Cours",
      coursesLabel: "Mes cours",
      courseCodeLabel: "Code cours",
      bulletinLabel: "Bulletin",
      hubBadgePrefix: "Hub d'Apprentissage",
      hubTitle: "Mes Cours & Parcours",
      hubSubtitle: "Choisis un cours pour explorer ses modules numérotés, consulter la théorie et réaliser tes missions interactives.",
      tab1Title: "1. Copies à corriger",
      tab1Sub: "Corriger & valider les devoirs",
      tab2Title: "2. Suivi & Notes",
      tab2Sub: "Activité en direct & Bulletin",
      tab3Title: "3. Classes & Classroom",
      tab3Sub: "Élèves, import & devoirs",
      tab4Title: "4. Cours & Outils IA",
      tab4Sub: "Studio, Quiz Forms & Équipe"
    }
  },
  formassist: {
    id: "formassist",
    appName: "FormAssist",
    pageTitle: "FormAssist — Plateforme de Formation Professionnelle",
    logoLetter: "F",
    logoGradient: "from-emerald-600 to-teal-600",
    tagline: "Formations professionnelles interactives & suivi certifiant",
    features: {
      /** STRICTEMENT DÉSACTIVÉ : aucun cours scolaire sous droits d'auteur (@lt_X / manifest.json) */
      fmttn: false,
      /** STRICTEMENT DÉSACTIVÉ : aucun cours scolaire embarqué */
      schoolPilotCourses: false,
      /** Désactivé sur FormAssist (non pertinent en formation pro) */
      classroom: false,
      /** Désactivé par défaut (interface sobre orientée adultes) */
      mascot: false,
      /** Remplacé par des groupes / cohortes de formation */
      schoolClasses: false,
      /** Connexion Email / Mot de passe activée pour les apprenants adultes & entreprises */
      emailPasswordAuth: true,
      /** Préparé pour Stripe / codes d'accès entreprise */
      payments: true
    },
    labels: {
      student: "Apprenant",
      students: "Apprenants",
      teacher: "Formateur",
      teacherSpace: "Espace Formateur",
      teacherSpaceTitle: "Espace Formateur",
      teacherBadge: "Formateur certifié",
      classLabel: "Cohorte",
      classesLabel: "Cohortes",
      allClassesLabel: "Toutes les cohortes",
      addStudentLabel: "Ajouter un apprenant",
      courseLabel: "Formation",
      coursesLabel: "Mes formations",
      courseCodeLabel: "Code d'accès",
      bulletinLabel: "Attestation & Suivi",
      hubBadgePrefix: "Espace Formation Pro",
      hubTitle: "Mes Formations",
      hubSubtitle: "Sélectionnez une formation pour accéder aux modules, supports pratiques et ateliers interactifs.",
      tab1Title: "1. Travaux à évaluer",
      tab1Sub: "Relire & valider les ateliers",
      tab2Title: "2. Suivi & Progression",
      tab2Sub: "Activité en direct & Attestations",
      tab3Title: "3. Apprenants & Cohortes",
      tab3Sub: "Participants, groupes & suivi",
      tab4Title: "4. Formations & Studio IA",
      tab4Sub: "Studio de cours, Quiz & Équipe"
    }
  }
};

const rawBrand = String(import.meta.env?.VITE_BRAND || "profassistant").trim().toLowerCase();
const activeBrandId = BRAND_PROFILES[rawBrand] ? rawBrand : "profassistant";

export const BRAND = Object.freeze({
  ...BRAND_PROFILES[activeBrandId],
  firebaseConfig: resolveFirebaseConfig(activeBrandId)
});

export const IS_FORMASSIST = BRAND.id === "formassist";
export const IS_PROFASSISTANT = BRAND.id === "profassistant";
