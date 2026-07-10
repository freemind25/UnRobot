/**
 * Commitlint config — Conventional Commits + anti-UUID
 *
 * Règles :
 * - Conventional commits standard (feat:, fix:, chore:, docs:, etc.)
 * - Rejet des messages qui sont uniquement un UUID
 * - Commence en mode WARNING (niveau 1) pour le UUID
 *   → passer à niveau 2 (error) une fois la source identifiée
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Rejet des messages vides
    'subject-empty': [2, 'never'],
    // Pas de point final dans le sujet
    'subject-full-stop': [2, 'never', '.'],
    // Règle custom : pas de UUID nu comme message de commit
    'no-uuid-message': [1, 'always'],
  },
  plugins: [
    {
      rules: {
        'no-uuid-message': ({ subject }) => {
          if (!subject) return [true];
          const uuidV4Regex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
          const uuidLooseRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
          if (uuidV4Regex.test(subject.trim()) || uuidLooseRegex.test(subject.trim())) {
            return [
              false,
              'Commit message must not be a bare UUID. Use a descriptive message (e.g. feat: add X).',
            ];
          }
          return [true];
        },
      },
    },
  ],
};