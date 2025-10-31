
export default {
    env: {
        node: true,
        es2021: true,
        jest: true,
    },
    extends: [
        'airbnb-base',
        'plugin:node/recommended',
        'plugin:security/recommended',
        'plugin:jest/recommended',
        'prettier',
    ],
    parserOptions: {
        ecmaVersion: 12,
        sourceType: 'module',
    },
    rules: {
        'no-console': ['error', { allow: ['warn', 'error'] }],
        'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        'node/no-unsupported-features/es-syntax': 'off',
        'security/detect-object-injection': 'warn',
        'security/detect-non-literal-regexp': 'warn',
        'jest/no-disabled-tests': 'warn',
        'jest/no-focused-tests': 'error',
        'import/prefer-default-export': 'off',
        'max-len': ['error', { code: 100, ignoreUrls: true }],
        'complexity': ['warn', 10],
        'no-process-exit': 'off',
    },
    overrides: [
        {
            files: ['tests/**/*.js'],
            rules: {
                'no-console': 'off',
            },
        },
    ],
};