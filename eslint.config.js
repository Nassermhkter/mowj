import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: ["dist/**/*", "node_modules/**/*", "client/**/*", "server/**/*", "shared/**/*"],
  },
  {
    ...firebaseRulesPlugin.configs["flat/recommended"],
    files: ["**/*.rules"],
  },
];
