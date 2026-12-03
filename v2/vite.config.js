import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

function stripSchoolDataForFormAssist() {
  const virtualPrefix = '\0formassist-empty-data:';
  return {
    name: 'strip-school-data-for-formassist',
    enforce: 'pre',
    resolveId(source) {
      if (source.includes('/data/') && source.endsWith('.json')) {
        return virtualPrefix + source.replace(/\.json$/, '.js');
      }
      return null;
    },
    load(id) {
      if (id.startsWith(virtualPrefix)) {
        const emptyDossier = { id: '', titre: '', icone: '', guide: '', morse: [], associations: [], app_options: [] };
        const stub = {
          titre: '',
          introduction: '',
          contexte: '',
          sections: [],
          quiz: [],
          competences: [],
          chapitres: [],
          themes: [],
          missions: [],
          stages: [],
          chapters: [],
          modules: [],
          questions: [],
          comm: {},
          secu: {},
          support_cours: { notebooklm_url: '' },
          parties: [{}, {}, {}, { etapes_deconnexion: [] }],
          dossiers: [emptyDossier, emptyDossier, emptyDossier, emptyDossier, emptyDossier],
          je_decouvre: { parties: [] },
          je_pratique: {
            methode_prompt: { etapes: [] },
            bonnes_pratiques: [],
            algorithme_logigramme: { definition_algo: '', definition_programme: '', symboles_logigramme: [] }
          },
          je_maitrise: {
            types_outils_ia: [],
            creativite_comparatif: { ia_aide: [], humain_essentiel: [] },
            idees_metiers: []
          }
        };
        return `export default ${JSON.stringify(stub)};`;
      }
      return null;
    }
  };
}

function brandHtmlForFormAssist() {
  return {
    name: 'brand-html-for-formassist',
    transformIndexHtml(html) {
      return html
        .replace(
          '<title>ProfAssistant FMTTN - 1re Secondaire</title>',
          '<title>FormAssist — Plateforme de Formation Professionnelle</title>'
        )
        .replace(
          'from-blue-600 to-indigo-500 flex items-center justify-center',
          'from-emerald-600 to-teal-600 flex items-center justify-center'
        )
        .replace('<span x-text="brand.logoLetter">@</span>', '<span x-text="brand.logoLetter">F</span>')
        .replace('>ProfAssistant</h1>', '>FormAssist</h1>')
        .replace('>ProfAssistant</span>', '>FormAssist</span>')
        .replace('>Mes cours</span>', '>Mes formations</span>')
        .replace('>Code cours</span>', '>Code d\'accès</span>')
        .replace('>Élève</span>', '>Apprenant</span>')
        .replace('>Espace Prof</span>', '>Espace Formateur</span>');
    }
  };
}

export default defineConfig(({ mode }) => {
  const isFormAssist = process.env.VITE_BRAND === 'formassist' || mode === 'formassist';

  return {
    base: '/',
    plugins: [
      tailwindcss(),
      ...(isFormAssist ? [stripSchoolDataForFormAssist(), brandHtmlForFormAssist()] : []),
    ],
    build: {
      outDir: isFormAssist ? '../public-formassist' : '../public',
      emptyOutDir: isFormAssist,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-firestore', test: /node_modules[\\/]@?firebase[\\/]firestore/ },
              { name: 'vendor-firebase', test: /node_modules[\\/]@?firebase/ },
              { name: 'vendor-katex', test: /node_modules[\\/]katex/ },
              { name: 'vendor-markdown', test: /node_modules[\\/](marked|dompurify)/ },
              { name: 'vendor-alpine', test: /node_modules[\\/]alpinejs/ },
              { name: 'data-fmttn', test: /src[\\/]data[\\/]/ },
              { name: 'workspace-teacher', test: /src[\\/](stores[\\/](teacher|classroom|studio)|services[\\/]classroomService)/ }
            ]
          }
        }
      }
    },
    server: {
      port: 5173,
      host: true
    }
  };
});
