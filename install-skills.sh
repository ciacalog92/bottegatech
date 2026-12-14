#!/usr/bin/env bash
# Bottega Tech — installazione skills esterne per Claude Code
#
# Uso: dalla root del repo (funziona anche in un repo statico HTML/JS):
#   chmod +x install-skills.sh
#   ./install-skills.sh
#
# Cosa fa: installa skills in .claude/skills/ tramite `npx skills add`.
# Non tocca il sito, non contiene segreti, non pubblica nulla.
# Prima di installare skills nuove: leggi il loro SKILL.md e controlla l'autore.
set -e

echo "== Bottega Tech: installazione skills per Claude Code =="
echo "Cartella corrente: $(pwd)"
echo "Le skills finiranno in .claude/skills/ di questo repo."
echo

# --- Design e qualità interfaccia ---
echo "[1/4] Design: frontend-design (Anthropic), impeccable, web-design-guidelines (Vercel)"
npx skills add anthropics/skills --skill frontend-design -a claude-code
npx skills add pbakaus/impeccable --skill impeccable
npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code

# --- Backend Supabase e test ---
echo "[2/4] Supabase + test: supabase, supabase-postgres-best-practices, webapp-testing"
npx skills add supabase/agent-skills --skill supabase -a claude-code
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
npx skills add anthropics/skills --skill webapp-testing -a claude-code

# --- Metodo e contenuti ---
echo "[3/4] Metodo/marketing: skill-creator, seo-audit, copywriting, cro"
npx skills add anthropics/skills --skill skill-creator -a claude-code
npx skills add coreyhaines31/marketingskills --skill seo-audit copywriting cro -a claude-code

# --- Solo se un domani si passa a React/Next.js (NON ora: repo statico) ---
# echo "[extra] React/Next.js: shadcn, vercel-react-best-practices"
# npx skills add shadcn/ui -a claude-code
# npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices -a claude-code

echo
echo "[4/4] Plugin da installare DENTRO Claude Code (non da terminale):"
echo "  Superpowers (piano/test/revisione per il gestionale):"
echo "    /plugin install superpowers@claude-plugins-official"
echo "  Stripe (solo se servono pagamenti/abbonamenti online):"
echo "    /plugin install stripe@claude-plugins-official"
echo
echo "Fatto. Controlla .claude/skills/ e leggi i SKILL.md installati prima di usarli."
echo "Ricorda: niente segreti nel repo; service_role Supabase mai nel frontend."
