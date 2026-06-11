// Conventional Commits enforcement (constitution §7).
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Allow the session-trace footer URL and wrapped prose in bodies.
    'body-max-line-length': [0, 'always'],
    'footer-max-line-length': [0, 'always'],
  },
}
