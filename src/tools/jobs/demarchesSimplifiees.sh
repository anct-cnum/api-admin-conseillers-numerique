#!/bin/bash -l

cd "${APP_HOME:-/app}"

echo "Récupération des dossiers démarche simplifiée: START\n"
node dist/tools/demarchesSimplifiees/reconventionnement.js
node dist/tools/demarchesSimplifiees/conventionnement.js
node dist/tools/demarchesSimplifiees/demandesCoordinateur.js
echo "Récupération des dossiers démarche simplifiée: END\n"
