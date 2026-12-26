import eslint from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier'
import tseslint from 'typescript-eslint'

export default tseslint.config(
    { ignores: ['dist/**', 'eslint.config.mjs', 'src/banking-api/external/banking-api.zod.ts'] },
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
    eslintConfigPrettier,
    {
        files: ['src/**/*.ts', 'test/**/*.ts'],
        languageOptions: { parserOptions: { emitDecoratorMetadata: true, experimentalDecorators: true } },
        rules: {
            curly: ['error', 'all'],
            'id-length': ['error', { min: 2, properties: 'never' }],
            'no-restricted-imports': [
                'error',
                { patterns: [{ regex: '^\\.\\./', message: "Use the 'src/...' alias." }] }
            ],
            'padding-line-between-statements': [
                'error',
                { blankLine: 'always', prev: '*', next: ['block-like', 'return'] },
                { blankLine: 'always', prev: ['block-like', 'const', 'let'], next: '*' },
                {
                    blankLine: 'any',
                    prev: ['singleline-const', 'singleline-let'],
                    next: ['singleline-const', 'singleline-let']
                },
                { blankLine: 'always', prev: ['multiline-expression', 'multiline-const', 'multiline-let'], next: '*' }
            ],
            '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
            '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
            '@typescript-eslint/explicit-function-return-type': 'error',
            '@typescript-eslint/no-require-imports': 'off',
            '@typescript-eslint/typedef': [
                'error',
                { variableDeclaration: true, parameter: true, arrowParameter: true, propertyDeclaration: true }
            ]
        }
    },
    {
        files: ['src/**/*.schema.ts'],
        rules: { '@typescript-eslint/typedef': ['error', { parameter: true, arrowParameter: true }] }
    }
)
