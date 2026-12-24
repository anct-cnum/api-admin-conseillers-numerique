import { getDatabaseName } from './index';

describe('getDatabaseName', () => {
  it('retourne le nom de la base pour une URI sans paramètres', () => {
    expect(getDatabaseName('mongodb://user:mdp@localhost:27017/ma_base')).toBe(
      'ma_base',
    );
  });

  it('retourne le nom de la base sans les paramètres de connexion', () => {
    expect(
      getDatabaseName(
        'mongodb+srv://user:mdp@host.example.net/ma_base?replicaSet=replicaset&tls=true&authSource=admin',
      ),
    ).toBe('ma_base');
  });
});
