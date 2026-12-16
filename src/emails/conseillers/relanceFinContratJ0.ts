import { Application } from '@feathersjs/express';
import creerRelanceFinContrat, { Mailer } from './relanceFinContrat';

export default function (app: Application, mailer: Mailer) {
  return creerRelanceFinContrat(app, mailer, {
    type: 'j0',
    templateName: 'relanceFinContratJ0',
    templateDir: __dirname,
    subject: 'Conseiller numérique : votre contrat est arrivé à son terme.',
  });
}
