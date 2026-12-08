#!/bin/bash -l

cd "${APP_HOME:-/app}"

echo "Envoi des notifications: START\n"
node dist/tools/prefets/notificationsNouvellesDemandesCoordinateurs.js
node dist/tools/prefets/notificationsNouvellesDemandesConseillers.js
echo "Envoi des notifications END\n"
