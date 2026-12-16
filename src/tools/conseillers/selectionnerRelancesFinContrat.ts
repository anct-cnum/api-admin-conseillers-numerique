import {
  CanalRelanceFinContrat,
  IRelanceFinContrat,
  TypeRelanceFinContrat,
} from '../../ts/interfaces/db.interfaces';

// Fenêtre d'envoi de la relance J-30 : de 30 jours à 1 jour avant la fin du contrat
export const JOURS_AVANT_FIN = 30;
// Fenêtre de rattrapage de la relance J0 : le jour de fin et les 2 jours suivants
export const JOURS_APRES_FIN = 2;

const FUSEAU_HORAIRE = 'Europe/Paris';
const MILLISECONDES_PAR_JOUR = 24 * 60 * 60 * 1000;

export interface IContratPourRelance {
  miseEnRelationId: string;
  conseillerId: string;
  statut: string;
  dateFinDeContrat?: Date | null;
  demandesDeProlongation?: Array<{ statut: string }>;
  relanceFinContrat?: IRelanceFinContrat;
  emailPerso?: string | null;
  emailPro?: string | null;
}

export interface IRelanceAEnvoyer {
  miseEnRelationId: string;
  conseillerId: string;
  type: TypeRelanceFinContrat;
  canal: CanalRelanceFinContrat;
  adresse: string;
  dateFinDeContrat: Date;
}

// Jour calendaire en heure de Paris, au format AAAA-MM-JJ
const jourCalendaire = (date: Date): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSEAU_HORAIRE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

const enJoursDepuisEpoch = (jour: string): number => {
  const [annee, mois, jourDuMois] = jour.split('-').map(Number);
  return Date.UTC(annee, mois - 1, jourDuMois) / MILLISECONDES_PAR_JOUR;
};

const ecartEnJours = (depuis: Date, jusqua: Date): number =>
  enJoursDepuisEpoch(jourCalendaire(jusqua)) -
  enJoursDepuisEpoch(jourCalendaire(depuis));

const typeDeRelance = (joursRestants: number): TypeRelanceFinContrat | null => {
  if (joursRestants >= 1 && joursRestants <= JOURS_AVANT_FIN) {
    return 'j30';
  }
  if (joursRestants <= 0 && joursRestants >= -JOURS_APRES_FIN) {
    return 'j0';
  }
  return null;
};

// Contrat finalisé dont la date de fin est connue : seul cas qui peut donner lieu à une relance
type ContratFinaliseAvecDateDeFin = IContratPourRelance & {
  dateFinDeContrat: Date;
};

const estFinaliseAvecDateDeFin = (
  contrat: IContratPourRelance,
): contrat is ContratFinaliseAvecDateDeFin =>
  contrat.statut === 'finalisee' && contrat.dateFinDeContrat instanceof Date;

const aUneProlongationEnCours = (
  contrat: ContratFinaliseAvecDateDeFin,
): boolean =>
  (contrat.demandesDeProlongation ?? []).some(
    (demande) => demande.statut === 'initiee',
  );

const dernierContratParConseiller = (
  contrats: IContratPourRelance[],
): ContratFinaliseAvecDateDeFin[] => {
  const parConseiller = new Map<string, ContratFinaliseAvecDateDeFin>();
  contrats.filter(estFinaliseAvecDateDeFin).forEach((contrat) => {
    const dernier = parConseiller.get(contrat.conseillerId);
    if (
      !dernier ||
      contrat.dateFinDeContrat.getTime() > dernier.dateFinDeContrat.getTime()
    ) {
      parConseiller.set(contrat.conseillerId, contrat);
    }
  });
  return [...parConseiller.values()];
};

// Adresses auxquelles envoyer la relance, avec leur canal (pro et/ou perso)
const destinatairesDeLaRelance = (
  contrat: ContratFinaliseAvecDateDeFin,
): Array<{ canal: CanalRelanceFinContrat; adresse: string }> => {
  const emailPro = contrat.emailPro?.trim();
  const emailPerso = contrat.emailPerso?.trim();
  const destinataires: Array<{
    canal: CanalRelanceFinContrat;
    adresse: string;
  }> = [];
  if (emailPro) {
    destinataires.push({ canal: 'pro', adresse: emailPro });
  }
  // Même adresse en pro et en perso : un seul envoi
  if (emailPerso && emailPerso.toLowerCase() !== emailPro?.toLowerCase()) {
    destinataires.push({ canal: 'perso', adresse: emailPerso });
  }
  return destinataires;
};

const dejaEnvoyee = (
  contrat: ContratFinaliseAvecDateDeFin,
  type: TypeRelanceFinContrat,
  canal: CanalRelanceFinContrat,
): boolean => {
  const envoi = contrat.relanceFinContrat?.[type]?.[canal];
  if (!envoi?.dateFinDeContrat) {
    return false;
  }
  // Une prolongation validée change la date de fin : la relance repart pour la nouvelle date
  return (
    jourCalendaire(new Date(envoi.dateFinDeContrat)) ===
    jourCalendaire(contrat.dateFinDeContrat)
  );
};

export const selectionnerRelancesFinContrat = (
  contrats: IContratPourRelance[],
  aujourdhui: Date,
): IRelanceAEnvoyer[] =>
  dernierContratParConseiller(contrats)
    .filter((contrat) => !aUneProlongationEnCours(contrat))
    .flatMap((contrat) => {
      const type = typeDeRelance(
        ecartEnJours(aujourdhui, contrat.dateFinDeContrat),
      );
      if (type === null) {
        return [];
      }
      return destinatairesDeLaRelance(contrat)
        .filter(({ canal }) => !dejaEnvoyee(contrat, type, canal))
        .map(({ canal, adresse }) => ({
          miseEnRelationId: contrat.miseEnRelationId,
          conseillerId: contrat.conseillerId,
          type,
          canal,
          adresse,
          dateFinDeContrat: contrat.dateFinDeContrat,
        }));
    });
