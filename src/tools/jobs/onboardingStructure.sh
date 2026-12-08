#!/bin/bash -l

cd "${APP_HOME:-/app}"

echo "Onboarding des nouvelles structures sur le TDP: START\n"
node dist/tools/migration/send-mails-invitations.js --role structure --limit 50
node dist/tools/structures/onboardingStructure.js
echo "Onboarding des nouvelles structures sur le TDP: END\n"
