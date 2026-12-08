#!/bin/bash -l

cd "${APP_HOME:-/app}"

if [ "$ENABLE_EXPORT_TERRITORIAL" != "true" ]; then
  echo "Export (fiches territoriales) désactivé (ENABLE_EXPORT_TERRITORIAL != true)\n"
  exit 0
fi

echo "Exports fichier conseillers (fiches territoriales): START\n"
node dist/tools/populate/conseillers-sit.js
echo "Exports fichiers conseillers (fiches territoriales): END\n"

echo "Exports fichiers structures (fiches territoriales): START\n"
node dist/tools/populate/structures-sit.js
echo "Exports fichiers structures (fiches territoriales): END\n"
