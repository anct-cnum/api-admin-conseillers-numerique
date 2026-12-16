import { Application } from '@feathersjs/express';
import creerRelanceFinContrat, { Mailer } from './relanceFinContrat';

export default function (app: Application, mailer: Mailer) {
  return creerRelanceFinContrat(app, mailer, {
    type: 'j30',
    templateName: 'relanceFinContratJ30',
    templateDir: __dirname,
    subject: 'Conseiller numérique : votre contrat arrive bientôt à terme.',
  });
}
