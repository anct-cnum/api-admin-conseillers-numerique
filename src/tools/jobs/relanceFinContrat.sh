#!/bin/bash -l

cd "${APP_HOME:-/app}"

echo "Relance des conseillers dont le contrat arrive à terme: START\n"
node dist/tools/conseillers/relanceFinContrat.js
echo "Relance des conseillers dont le contrat arrive à terme: END\n"
