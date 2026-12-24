# Pas à pas Remix pour les captures d'écran

L'énoncé conseille de montrer les attaques dans Remix avec des captures. Voici un scénario par faille. Compte de **l'administrateur** = premier compte de Remix (Account 1) ; **pirate** = Account 2 ; électeurs = Accounts 3 à 5.

## Préparation

1. Ouvre https://remix.ethereum.org dans le navigateur.
2. Crée trois fichiers et colle le contenu de `src/DemosVote_vulnerable.sol`, `src/DemosVote_Attaquant.sol` et `src/DemosVote_Securise.sol`.
3. Onglet **Solidity Compiler** : version **0.8.20**, compile les trois fichiers.
4. Onglet **Deploy & Run** : environnement **Remix VM (Shanghai)** ou plus récent.
5. Avec **Account 1** : déploie `DemosVote`. Appelle `creerScrutin("Qui sera delegue ?", ["Alice","Bob","Carla"], 24)`, puis `inscrireElecteur` pour Accounts 3, 4 et 5.
6. Avec **Account 2** : déploie `DemosVote_Attaquant` en donnant l'adresse du contrat `DemosVote` déployé.

Pour chaque attaque, capture : la transaction dans la console (vert = réussie, rouge = échouée avec son message), l'onglet des événements (« logs ») et les valeurs lues après (`obtenirResultat`, `totalVotes`, `scrutin`, `electeurs`, `administrateur`).

## Une capture par faille (contrat vulnérable)

| Faille | Action (Account 2 sur le contrat attaquant, sauf mention) | Ce qu'il faut capturer |
|---|---|---|
| F1 | `attaqueF1_inscriptionFrauduleuse(["<adresse Account 6>"])` | `electeurs(<adresse de l'attaquant>)` → `estInscrit = true` |
| F4 | `attaqueF4_doubleVote(2, 5)` | `obtenirResultat(2)` = 5, `totalVotes` = 5 |
| F3 | Account 3 vote, puis `attaqueF3_desinscrireVictime(<Account 3>)` | voix toujours comptée mais `electeurs(Account 3)` vide |
| F2 | `attaqueF2_prolonger(1000)` | `scrutin` → `dateFin` changée, aucun événement |
| F5 | `attaqueF5_ecraserScrutin("Question du pirate", ["Oui","Non"], 1000)` | `obtenirQuestion()` et `scrutin().createur` |
| F7 | `attaqueF7_cloturerMaintenant()` deux fois | deux événements `ResultatFinal` |
| F8 | `attaqueF8_annuler()`, puis Account 3 essaie `voter(0)` | erreur « Le scrutin n'est pas actif » |
| F9 | `attaqueF9_prendreAdmin()` | `administrateur()` = adresse du contrat attaquant |
| F10 | `attaqueF10_scrutinVide()`, puis `cloturerScrutin()` | erreur Panic (index hors limites) |
| F12 | Account 3 vote 2, puis `electeurs(Account 3)` | `voteChoisi = 2` |

Redéploie le contrat vulnérable entre deux attaques si l'une gêne la suivante (F5, F8, F9 et F10 cassent le scrutin).

## Les mêmes attaques sur la version sécurisée

1. Avec Account 1, déploie `DemosVoteSecurise`, crée le scrutin et inscris les électeurs comme ci-dessus.
2. Avec Account 2, déploie un nouveau `DemosVote_Attaquant` avec l'adresse de `DemosVoteSecurise`.
3. Relance chaque attaque et capture le message d'erreur rouge (par exemple « Reserve a l'administrateur »).
4. Montre aussi un vote normal réussi (Account 3 `voter(1)`), puis un 2e vote refusé (« A deja vote »).

Range les captures dans un dossier `captures/` du dépôt, nommées `F1_vulnerable.png`, `F1_securise.png`, etc.

## Démo rapide sans taper d'adresse (contrat de scénario)

1. Ouvrir `remix/DemosVote_ScenarioRemix_complet.sol` dans Remix (tout est dans un seul fichier).
2. Compiler avec solc 0.8.20.
3. Déployer `ScenarioVulnerable` (Remix VM) : il crée DemosVote, le scrutin « Qui sera delegue ? » et l'attaquant.
4. Cliquer `lancerAttaqueF4_doubleVote` puis `voixCarla` : 10 voix, transaction acceptée.
5. Cliquer `lancerAttaqueF5_ecraserScrutin` puis `questionEnCours` : « Question du pirate ».
6. Déployer `ScenarioSecurise` et refaire les deux clics : revert « Reserve a l'administrateur », rien ne change.

Captures : `docs/captures/R01` à `R04` (diapositives 14 et 15 de la présentation Canva).
