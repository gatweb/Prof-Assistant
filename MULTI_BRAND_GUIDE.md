# Architecture Multi-Marque : ProfAssistant & FormAssist

Une **seule base de code Git** alimente deux plateformes **totalement isolées** :

| Marque | Public | Dossier build | Config Firebase | Contenu inclus |
| :--- | :--- | :--- | :--- | :--- |
| **ProfAssistant** | École (élèves & profs) | `public/` | `firebase.json` -> `profassistant-61fde` | FMTTN (`@lt_X`), Bureautique 3e, Dactylo 3e, Google Classroom, Mascotte XP |
| **FormAssist** | Formation pro (adultes) | `public-formassist/` | `firebase.formassist.json` -> projet pro séparé | **Uniquement** vos formations créées dans Firestore (`cours/`). **Zéro** fichier scolaire ou sous droits d'auteur (`@lt_X`, `public/cours/*`). |

---

## 1. Comment les données et les droits d'auteur sont protégés

1. **Isolation physique du build** :
   - `npm run build:prof` génère l'application dans `public/` (qui conserve les cours scolaires statiques).
   - `npm run build:form` génère l'application dans `public-formassist/` avec `emptyOutDir: true`. **Aucun** fichier de `public/cours/` ou `public/img/tome1b/` n'est jamais copié dans `FormAssist`.
2. **Isolation logicielle** (`v2/src/config/brand.js` & `courseManager.js`) :
   - Quand `VITE_BRAND=formassist`, `BRAND.features.fmttn` vaut `false`.
   - Le catalogue ignore totalement `FMTTN_COURSE_DEF`, les cours pilotes scolaires et `/cours/manifest.json`.
   - Si `v2/.env.formassist` n'est pas configuré, `FormAssist` refuse de retomber sur `profassistant-61fde` (sécurité anti-fuite).

---

## 2. Mise en place initiale de FormAssist (à faire une seule fois)

1. Créez un **nouveau projet Firebase** sur votre compte Google professionnel (ex. `formassist-pro`), activez :
   - **Authentication** (Google + Email/Mot de passe)
   - **Firestore Database** (région `europe-west1`)
   - **Hosting**
   - **Cloud Functions** (plan Blaze, avec secret `GEMINI_API_KEY` dédié)
2. Copiez le modèle d'environnement :
   ```bash
   cp v2/.env.formassist.example v2/.env.formassist
   ```
   Puis remplissez `v2/.env.formassist` avec les clés Web de votre nouveau projet Firebase (`v2/.env.formassist` est ignoré par Git).
3. Ajoutez l'alias Firebase `form` dans `.firebaserc` (ou utilisez `--project <ID_PROJET_FORMASSIST>` lors du déploiement).

---

## 3. Commandes quotidiennes (1 mise à jour -> 2 sites)

### Développement local
```bash
# Tester ProfAssistant en local
cd v2 && npm run dev:prof

# Tester FormAssist en local (sans aucun cours scolaire)
cd v2 && npm run dev:form
```

### Déployer ProfAssistant (inchangé)
```bash
rm -f public/assets/*.js public/assets/*.css
cd v2 && npm run build:prof
cd .. && npx -y firebase-tools deploy --only hosting --project profassistant-61fde
```

### Déployer FormAssist (compte / projet pro séparé)
```bash
cd v2 && npm run build:form
cd .. && npx -y firebase-tools deploy --config firebase.formassist.json --project <ID_PROJET_FORMASSIST>
```
