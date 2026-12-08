#!/bin/bash -l

cd "${APP_HOME:-/app}"

echo "Création des boîtes email et envoi des emails d'onboarding aux conseillers: START\n"
node dist/tools/conseillers/onboardingConseiller.js
echo "Création des boîtes email et envoi des emails d'onboarding aux conseillers: END\n"
