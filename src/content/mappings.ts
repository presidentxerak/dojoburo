import type { Bi } from '@/lib/i18n'

/** OWASP Top 10 for LLM Applications (2025) and for Agentic Applications (2026). */
export const OWASP: Record<string, string> = {
  'LLM01:2025': 'Prompt Injection', 'LLM02:2025': 'Sensitive Information Disclosure', 'LLM03:2025': 'Supply Chain', 'LLM05:2025': 'Improper Output Handling',
  'LLM06:2025': 'Excessive Agency', 'LLM07:2025': 'System Prompt Leakage', 'LLM10:2025': 'Unbounded Consumption',
  ASI01: 'Agent Goal Hijack', ASI02: 'Tool Misuse and Exploitation', ASI03: 'Identity and Privilege Abuse', ASI04: 'Agentic Supply Chain Vulnerabilities',
  ASI05: 'Unexpected Code Execution', ASI06: 'Memory and Context Poisoning',
}
/** Regulation (EU) 2024/1689. */
export const AI_ACT: Record<string, Bi> = {
  'Art. 9': { en: 'Risk management system', fr: 'Système de gestion des risques' },
  'Art. 10': { en: 'Data and data governance', fr: 'Données et gouvernance des données' },
  'Art. 12': { en: 'Record-keeping', fr: 'Enregistrement' },
  'Art. 14': { en: 'Human oversight', fr: 'Contrôle humain' },
  'Art. 15': { en: 'Accuracy, robustness and cybersecurity', fr: 'Exactitude, robustesse et cybersécurité' },
}
