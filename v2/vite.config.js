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

export default defineConfig(({ mode }) => {
  const isFormAssist = process.env.VITE_BRAND === 'formassist' || mode === 'formassist';

  return {
    base: '/',
    plugins: [
      tailwindcss(),
      ...(isFormAssist ? [stripSchoolDataForFormAssist()] : []),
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
