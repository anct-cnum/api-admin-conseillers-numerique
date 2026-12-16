import { Application } from '@feathersjs/express';
import { ObjectId } from 'mongodb';
import service from '../../helpers/services';
import { TypeRelanceFinContrat } from '../../ts/interfaces/db.interfaces';
import { IRelanceAEnvoyer } from '../../tools/conseillers/selectionnerRelancesFinContrat';
import type createMailer from '../../mailer';

export type Mailer = ReturnType<typeof createMailer>;

interface IConfigurationRelanceFinContrat {
  type: TypeRelanceFinContrat;
  templateName: string;
  templateDir: string;
  subject: string;
}

export default function creerRelanceFinContrat(
  app: Application,
  mailer: Mailer,
  { type, templateName, templateDir, subject }: IConfigurationRelanceFinContrat,
) {
  const render = async () => {
    return mailer.render(templateDir, templateName);
  };

  return {
    render,
    send: async (relance: IRelanceAEnvoyer) => {
      const onSuccess = async () => {
        await app.service(service.misesEnRelation).Model.updateOne(
          { _id: new ObjectId(relance.miseEnRelationId) },
          {
            $set: {
              [`relanceFinContrat.${type}.${relance.canal}`]: {
                envoyeLe: new Date(),
                dateFinDeContrat: relance.dateFinDeContrat,
              },
            },
          },
        );
      };

      return mailer
        .createMailer()
        .sendEmail(relance.adresse, {
          subject,
          body: await render(),
        })
        .then(onSuccess);
    },
  };
}
