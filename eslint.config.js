import ts from 'typescript-eslint'
import vue from 'eslint-plugin-vue'
export default [
  ...ts.configs.recommended,
  ...vue.configs['flat/essential'],
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: ts.parser } } },
  { files: ['src/modules/*/domain/**/*.ts'], rules: {
    'no-restricted-imports': ['error', { paths: ['vue','pinia','dexie','vue-router'] }],
    'no-restricted-globals': ['error','window','document','localStorage','indexedDB']
  }}
]
