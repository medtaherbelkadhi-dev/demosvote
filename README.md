# DemosVote — Audit et sécurisation d'un système de vote électronique

Projet du module Sécurité Blockchain et Contrats Intelligents (énoncé « projet 4 », publié le 08/12/2026).

## Contenu du dossier

```
demosvote/
├── src/
│   ├── DemosVote_vulnerable.sol   code fourni par l'énoncé (à auditer, ne jamais déployer)
│   ├── DemosVote_Attaquant.sol    étape 2 : une fonction d'attaque par faille
│   └── DemosVote_Securise.sol     étape 3 : version corrigée, corrections marquées [F1]…[F13]
├── test/
│   ├── DemosVote_Vulnerable.t.sol étape 2 : 21 tests qui prouvent que chaque attaque RÉUSSIT
│   └── DemosVote_Securise.t.sol   étape 4 : 33 tests qui prouvent que chaque attaque ÉCHOUE
├── docs/
│   ├── audit.md                   étape 1 : fiches des 13 failles + réponses aux questions
│   ├── etapes_2_3_4.md            scénarios d'attaque, tableau de correspondance, avant/après
│   ├── remix.md                   pas à pas Remix pour faire les captures d'écran
│   └── oral.md                    plan des diapositives et fiche de rattrapage du binôme
├── lib/forge-std/                 bibliothèque de tests Foundry (déjà incluse)
└── foundry.toml                   configuration (solc 0.8.20)
```

## Lancer les tests sur un PC Windows (avec WSL)

À faire une seule fois :

1. Ouvre **PowerShell en administrateur** et tape `wsl --install`. Redémarre le PC, puis ouvre **Ubuntu** depuis le menu Démarrer et choisis un nom d'utilisateur et un mot de passe Linux.
2. Dans Ubuntu, installe les outils de base : `sudo apt update && sudo apt install -y curl git unzip`
3. Installe Foundry : `curl -L https://foundry.paradigm.xyz | bash`, ferme et rouvre Ubuntu, puis tape `foundryup`. Vérifie avec `forge --version`.

Pour le projet :

4. Copie `demosvote.zip` dans ton dossier Windows `Téléchargements`.
5. Dans Ubuntu (remplace `TonNom` par ton nom d'utilisateur Windows) :
   ```
   cd ~
   cp /mnt/c/Users/TonNom/Downloads/demosvote.zip .
   unzip demosvote.zip
   cd demosvote
   forge build
   forge test
   ```
   Le premier `forge build` télécharge le compilateur solc 0.8.20 (connexion internet nécessaire une fois).
6. Résultat attendu : `54 tests passed, 0 failed`.

Commandes utiles :

- `forge test -vvv --match-test test_F4` : détail d'un seul test (ici F4), avec les traces en cas d'échec.
- `forge test -vvvv --match-test test_F4_doubleVoteParReinscription` : trace complète de chaque appel (bien pour comprendre une attaque).
- `forge test --match-contract Vulnerable` : seulement les attaques sur le contrat d'origine.
- `forge test --match-contract Securise` : seulement les tests de résistance.
- `forge coverage --ir-minimum` : taux de couverture.

Pour ouvrir le projet dans VS Code : installe VS Code sous Windows avec l'extension **WSL** et l'extension **Solidity** (Nomic Foundation), puis tape `code .` dans le dossier `demosvote` d'Ubuntu.

## Dépôt Git

L'énoncé demande un dépôt Git complet. Dans le dossier `demosvote` :

```
git init
git add .
git commit -m "DemosVote : audit, attaques, version sécurisée et tests"
```

Puis crée un dépôt **privé** sur GitHub ou GitLab et pousse-le en suivant les instructions du site.

## Résumé des failles

| N° | Faille | Sévérité |
|---|---|---|
| F1 | Inscription des électeurs par n'importe qui (électeurs fantômes, Sybil) | Critique |
| F2 | Prolongation du vote par n'importe qui, sans borne, même après la fin | Critique |
| F3 | Désinscription par n'importe qui, même après le vote | Critique |
| F4 | La réinscription remet `aVote` à faux : double vote | Critique |
| F5 | Création ou écrasement du scrutin par n'importe qui | Critique |
| F6 | Réinitialisation incomplète entre deux scrutins | Élevée |
| F7 | Clôture anticipée, par n'importe qui, répétable | Élevée |
| F8 | Annulation par n'importe qui | Élevée |
| F9 | Prise de l'administration (et adresse nulle) | Critique |
| F10 | Paramètres non validés (0 option : clôture impossible) | Moyenne |
| F11 | Gagnant faux en cas d'égalité ou sans vote | Moyenne |
| F12 | Secret du vote non garanti | Moyenne |
| F13 | Actions sensibles sans événement | Mineure |
