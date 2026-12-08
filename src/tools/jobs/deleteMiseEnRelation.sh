#!/bin/bash -l

cd "${APP_HOME:-/app}"

echo "Suppresion des mises en relations obsolètes: START\n"
node dist/tools/conseillers/deleteMiseEnRelationConseiller.js
node dist/tools/structures/deleteMiseEnRelationStructureStatutAbandon.js
echo "Suppresion des mises en relations obsolètes: END\n"
