#!/usr/bin/env node

// Lancement de ce script : ts-node src/tools/conseillers/relanceFinContrat.ts [--simulation]

import { Application } from '@feathersjs/express';
import * as Sentry from '@sentry/node';
import { program } from 'commander';
import { ObjectId } from 'mongodb';
import execute from '../utils';
import service from '../../helpers/services';
import type loggerDuProjet from '../../logger';
import { relanceFinContratJ0, relanceFinContratJ30 } from '../../emails';
import { Mailer } from '../../emails/conseillers/relanceFinContrat';
import { IRelanceFinContrat } from '../../ts/interfaces/db.interfaces';
import {
  IContratPourRelance,
  IRelanceAEnvoyer,
  JOURS_APRES_FIN,
  JOURS_AVANT_FIN,
  selectionnerRelancesFinContrat,
} from './selectionnerRelancesFinContrat';

program.option(
  '-s, --simulation',
  'Affiche les relances à envoyer sans rien envoyer ni enregistrer',
);
program.parse(process.argv);

const DELAI_ENTRE_ENVOIS_MS = 2000;

interface IComposantsDuJob {
  app: Application;
  mailer: Mailer;
  logger: typeof loggerDuProjet;
  exit: (error?: Error | null) => void;
  delay: (millisecondes: number) => Promise<void>;
}

interface IMiseEnRelationLue {
  _id: ObjectId;
  conseiller: { oid: ObjectId };
  conseillerObj?: { email?: string | null; emailPro?: string | null };
  statut: string;
  dateFinDeContrat?: Date | null;
  demandesDeProlongation?: Array<{ statut: string }>;
  relanceFinContrat?: IRelanceFinContrat;
}

// Exemple : "J-30 : 2 (pro : 1, perso : 1), J0 : 1 (pro : 1, perso : 0)"
const resumer = (relances: IRelanceAEnvoyer[]): string =>
  (
    [
      ['j30', 'J-30'],
      ['j0', 'J0'],
    ] as const
  )
    .map(([type, libelle]) => {
      const duType = relances.filter((relance) => relance.type === type);
      const pro = duType.filter((relance) => relance.canal === 'pro').length;
      const perso = duType.filter(
        (relance) => relance.canal === 'perso',
      ).length;
      return `${libelle} : ${duType.length} (pro : ${pro}, perso : ${perso})`;
    })
    .join(', ');

execute(
  __filename,
  async ({ app, mailer, logger, exit, delay }: IComposantsDuJob) => {
    const { simulation } = program.opts();
    const prefixe = `Relance fin de contrat${simulation ? ' (simulation)' : ''}`;
    const aujourdhui = new Date();

    // Contrats qui se terminent entre il y a 3 jours et dans 31 jours : 1 jour de marge de chaque côté
    // pour le décalage UTC / heure de Paris, le tri exact au jour près est fait par la sélection
    const debutFenetre = new Date(aujourdhui);
    debutFenetre.setDate(debutFenetre.getDate() - (JOURS_APRES_FIN + 1));
    debutFenetre.setHours(0, 0, 0, 0);
    const finFenetre = new Date(aujourdhui);
    finFenetre.setDate(finFenetre.getDate() + (JOURS_AVANT_FIN + 1));
    finFenetre.setHours(23, 59, 59, 999);

    const contratsFinalises: IMiseEnRelationLue[] = await app
      .service(service.misesEnRelation)
      .Model.find(
        {
          statut: 'finalisee',
          dateFinDeContrat: { $gte: debutFenetre, $lte: finFenetre },
        },
        {
          conseiller: 1,
          'conseillerObj.email': 1,
          'conseillerObj.emailPro': 1,
          statut: 1,
          dateFinDeContrat: 1,
          demandesDeProlongation: 1,
          relanceFinContrat: 1,
        },
      )
      .lean();

    const contrats: IContratPourRelance[] = contratsFinalises.map(
      (contrat) => ({
        miseEnRelationId: contrat._id.toString(),
        conseillerId: contrat.conseiller.oid.toString(),
        statut: contrat.statut,
        dateFinDeContrat: contrat.dateFinDeContrat,
        demandesDeProlongation: contrat.demandesDeProlongation,
        relanceFinContrat: contrat.relanceFinContrat,
        emailPerso: contrat.conseillerObj?.email,
        emailPro: contrat.conseillerObj?.emailPro,
      }),
    );

    const relances = selectionnerRelancesFinContrat(contrats, aujourdhui);

    if (relances.length === 0) {
      logger.info(`${prefixe} : aucune relance à envoyer`);
      exit();
      return;
    }

    logger.info(
      `${prefixe} : ${relances.length} relance(s) à envoyer — ${resumer(relances)}`,
    );

    if (simulation) {
      exit();
      return;
    }

    const emails = {
      j30: relanceFinContratJ30(app, mailer),
      j0: relanceFinContratJ0(app, mailer),
    };

    const envoyees: IRelanceAEnvoyer[] = [];
    let erreurs = 0;
    for (const relance of relances) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await emails[relance.type].send(relance);
        envoyees.push(relance);
      } catch (error) {
        erreurs += 1;
        // Pas d'adresse e-mail dans les logs : seulement l'identifiant de la mise en relation
        logger.error(
          `${prefixe} : échec ${relance.type} (${relance.canal}) pour la mise en relation ${relance.miseEnRelationId} : ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
      // eslint-disable-next-line no-await-in-loop
      await delay(DELAI_ENTRE_ENVOIS_MS);
    }

    logger.info(
      `${prefixe} : ${envoyees.length} relance(s) envoyée(s) — ${resumer(
        envoyees,
      )} ; ${erreurs} en erreur`,
    );

    if (erreurs > 0) {
      Sentry.captureMessage(`${prefixe} : ${erreurs} envoi(s) en erreur`);
      exit(new Error(`${prefixe} : ${erreurs} envoi(s) en erreur`));
      return;
    }
    exit();
  },
);
