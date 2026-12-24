# Étapes 2, 3 et 4

Mise en place commune à tous les tests : l'administrateur déploie le contrat, crée le scrutin « Qui sera délégué ? » (options Alice, Bob, Carla, 24 h) et inscrit trois électeurs (alice, bob, carol). Le compte `pirate`, jamais inscrit, déploie `DemosVote_Attaquant` en lui donnant l'adresse du contrat visé.

## Étape 2 — Contrat d'attaque et comportement du contrat vulnérable

Fichier : `src/DemosVote_Attaquant.sol` (une fonction par faille). Preuves reproductibles : `test/DemosVote_Vulnerable.t.sol` (21 tests, tous verts = toutes les attaques réussissent).

| Faille | Objectif de l'attaquant | Conditions préalables | Étapes | Ce qu'on observe sur le contrat vulnérable |
|---|---|---|---|---|
| F1 | Inscrire des électeurs fantômes | Aucune (tout compte) | `attaqueF1_inscriptionFrauduleuse([f1,f2,f3])`, puis chaque fantôme vote Bob | Transaction réussie, 4 événements `ElecteurInscrit`. Bob passe de 0 à 3 voix. Le corps électoral n'est plus celui de l'autorité. |
| F2 | Rouvrir / prolonger sans fin / fermer le vote | Aucune | Après `dateFin`, `attaqueF2_prolonger(1000)` ; ou rappel avant chaque échéance ; ou `attaqueF2_prolonger(0)` | Réussie, **aucun événement**. `dateFin` devient `maintenant + 1000 h` : le vote fermé (« Vote ferme ») rouvre. Avec 0, le vote se ferme une seconde plus tard. Prolongeable indéfiniment. |
| F3 | Censurer un électeur / effacer son dossier / revoter | Aucune | `attaqueF3_desinscrireVictime(alice)` ; ou `attaqueF3_voterEffacerRevoter(1, 3)` | Réussie, aucun événement. Alice reçoit « Non inscrit ». Si elle avait voté : sa voix reste comptée mais `electeurs(alice)` est vide. L'attaquant obtient 3 voix avec une adresse. |
| F4 | Voter N fois avec une adresse | Aucune | `attaqueF4_doubleVote(2, 10)` | Réussie, 10 `ElecteurInscrit` + 10 `VoteExprime`. Carla : 10 voix, `totalVotes` = 10. |
| F5 | Remplacer la question d'un vote en cours | Aucune | Alice vote, puis `attaqueF5_ecraserScrutin("Question du pirate", ["Oui","Non"], 1000)` | Réussie, événement `ScrutinCree`. Question et `createur` changés ; la voix d'Alice disparaît des résultats mais `totalVotes` = 1 ; Alice ne peut plus voter (« A deja vote »). |
| F6 | Effacer des résultats / rendre les chiffres incohérents | Aucune | 3 votes Carla, puis recréation avec 2 options | Réussie. `resultats[2]` reste à 3 (compteur fantôme), somme des options = 0, `totalVotes` = 3. Anciens votants bloqués. |
| F7 | Arrêter le vote quand son option mène | Aucune | Bob vote, puis `attaqueF7_cloturerMaintenant()` (23 h avant la fin), puis une 2e fois | Réussie. `ResultatFinal("Bob", 1)` émis, puis émis **une deuxième fois**. Les votes suivants : « Le scrutin n'est pas actif ». |
| F8 | Bloquer le vote | Aucune | `attaqueF8_annuler()` | Réussie, aucun événement. Plus aucun vote possible. |
| F9 | Devenir administrateur | Aucune | `attaqueF9_prendreAdmin()` ; ou `modifierAdministrateur(0x0)` | Réussie, aucun événement. `administrateur` = contrat attaquant, ou `address(0)`. |
| F10 | Rendre la clôture impossible | Aucune | `attaqueF10_scrutinVide()` (0 option, durée 0) | Création réussie. `cloturerScrutin()` échoue ensuite avec **Panic 0x32** (index hors limites), pour toujours. |
| F11 | (logique) Résultat trompeur | Clôture sans vote ou à égalité | Clôture sans vote ; ou 1 voix Bob, 1 voix Carla | `ResultatFinal("Alice", 0)` sans aucun vote ; `ResultatFinal("Bob", 1)` alors qu'il y a égalité. |
| F12 | Savoir qui a voté quoi | Aucune | Lire `electeurs(alice)` | `voteChoisi = 2` lisible par tous. |
| F13 | Agir sans laisser de trace | Aucune | désinscrire, prolonger, annuler, changer l'admin | 4 transactions réussies, **0 événement**. |
| Démo | Tout à la fois | Aucune | `attaqueCombinee(2)` | L'attaquant devient admin, vote 5 fois, prolonge puis clôture : Carla gagne avec 5 voix. |

**Le système reste-t-il cohérent ?** Non : après F3, F5 ou F6, `totalVotes` ne correspond plus à la somme des résultats, des voix existent sans électeur, et les dates comme le résultat final peuvent être changés par n'importe qui. Les résultats ne sont pas fiables.

## Étape 3 — Version sécurisée et tableau de correspondance

Fichier : `src/DemosVote_Securise.sol` (contrat `DemosVoteSecurise`). Chaque correction est marquée `[Fx]` dans le code. Les fonctions d'origine sont toutes gardées, avec les mêmes noms et paramètres. On ajoute `accepterAdministration()`, `aVote(adresse)` et `obtenirResultatScrutin(numero, option)`. `totalVotes` devient une fonction de lecture.

| Faille | Catégorie | Problème identifié | Correction apportée | Pourquoi cette solution élimine la faille |
|---|---|---|---|---|
| F1 | Contrôle d'accès — inscription électeurs | Tout le monde inscrit n'importe qui | `onlyAdmin`, refus de l'adresse nulle et des doublons (« Deja inscrit ») | Seule l'autorité peut ajouter un électeur ; un compte ne peut pas s'auto-inscrire. |
| F2 | Prolongation du scrutin | Prolongation libre, sans borne, possible après la fin | `onlyAdmin` ; seulement pendant le vote ; durée > 0 ajoutée à `dateFin` ; durée totale ≤ 30 jours ; événement `VoteProlonge` | On ne peut plus rouvrir un vote fermé, ni le raccourcir, ni le repousser sans fin. |
| F3 | Désinscription après vote | Tout le monde efface tout, même un votant | `onlyAdmin` ; refus si l'électeur a voté dans le scrutin en cours ; plus de `delete` : seul `estInscrit` passe à faux | Le dossier d'un votant ne disparaît plus ; sa voix et la trace de son vote restent cohérentes. |
| F4 | Réinscription / double vote | `aVote` remis à faux par l'inscription | `aVote` remplacé par `scrutinVote` (numéro du scrutin où l'électeur a voté) que ni l'inscription ni la désinscription ne touchent | Le « a déjà voté » ne peut plus être effacé : une adresse = une voix par scrutin. |
| F5 | Création / écrasement du scrutin | Tout le monde crée ou écrase un vote en cours | `onlyAdmin` ; refus si un scrutin est actif (« Un scrutin est deja en cours ») | Un vote en cours ne peut plus être remplacé, même par l'administrateur. |
| F6 | Initialisation | Remise à zéro partielle | Numéro de scrutin ; résultats, total et votes rangés par numéro | Un nouveau scrutin part de zéro sans boucle et sans effacer les chiffres de l'ancien, toujours lisibles. |
| F7 | Clôture | Clôture anticipée et répétable | Clôture seulement après `dateFin`, une seule fois | Le résultat dépend uniquement des votes exprimés pendant la période prévue. Ouverte à tous une fois la date passée : c'est la clôture automatique. |
| F8 | Annulation | Tout le monde bloque le vote | `onlyAdmin` ; seulement avant `dateFin` ; état `estAnnule` ; événement `ScrutinAnnule` | Plus de déni de service par un tiers ; l'admin ne peut pas annuler après coup pour cacher un résultat. |
| F9 | Administrateur | Tout le monde prend le rôle, même `0x0` | `onlyAdmin` ; refus de `0x0` ; transfert en deux étapes (`modifierAdministrateur` puis `accepterAdministration`) ; événements | Le rôle ne peut changer que par l'admin, vers une adresse qui confirme la contrôler. |
| F10 | Validation des entrées | Question/options/durée libres | Question non vide ; 2 à 20 options non vides et distinctes ; durée de 1 h à 30 jours | Plus de scrutin impossible à clôturer ni de boucle trop coûteuse. |
| F11 | Calcul du gagnant | Égalité et zéro vote mal traités | Détection de l'égalité ; « Aucun vote » / « Egalite » ; résultat figé dans `resultatsFinaux` | Le résultat publié dit la vérité, y compris quand il n'y a pas de gagnant unique. |
| F12 | Confidentialité | `voteChoisi` lisible par adresse | Choix non stocké par adresse ; limite documentée | Réduit l'exposition. Le secret complet demande commit-reveal ou ZK, en conflit avec « chiffres visibles pendant le scrutin ». |
| F13 | Traçabilité | Actions sans événement | Événements pour désinscription, prolongation, annulation, admin proposé et modifié | Tout l'historique est vérifiable par lecture des événements. |

## Étape 4 — Tests de résistance

Fichier : `test/DemosVote_Securise.t.sol` (33 tests, dont un test aléatoire « fuzz » de 256 essais). Les **mêmes fonctions** du même contrat d'attaque sont lancées contre la version sécurisée.

### Avant / après

| Faille | Contrat vulnérable | Contrat sécurisé (message d'erreur) |
|---|---|---|
| F1 | Réussie : 3 fantômes votent | Rejetée : « Reserve a l'administrateur » |
| F2 | Réussie : vote rouvert, sans fin, ou fermé | Rejetée : « Reserve a l'administrateur » ; même l'admin : « Le vote n'est pas en cours », « Duree nulle », « Duree trop longue » |
| F3 | Réussie : censure, dossier effacé, revote | Rejetée : « Reserve a l'administrateur » ; même l'admin : « A deja vote dans ce scrutin » |
| F4 | Réussie : 10 voix avec une adresse | Rejetée : « Reserve a l'administrateur » ; même avec l'aide de l'admin : « Deja inscrit », « A deja vote » |
| F5 | Réussie : question remplacée | Rejetée : « Reserve a l'administrateur » ; même l'admin : « Un scrutin est deja en cours » |
| F6 | Réussie : chiffres incohérents | Nouveau scrutin propre ; ancien résultat conservé |
| F7 | Réussie : clôture 23 h avant, deux fois | Rejetée : « Le vote n'est pas termine », puis « Le scrutin n'est pas actif » |
| F8 | Réussie : vote bloqué | Rejetée : « Reserve a l'administrateur » ; après la fin : « Vote termine : cloturer » |
| F9 | Réussie : admin volé ou mis à 0x0 | Rejetée : « Reserve a l'administrateur », « Adresse nulle » |
| F10 | Réussie : clôture impossible (Panic 0x32) | Rejetée : « Question vide », « Au moins 2 options », « Option en double », « Option vide », « Trop d'options », « Duree nulle », « Duree trop longue » |
| F11 | « Alice » gagne avec 0 voix ; égalité cachée | « Aucun vote » / « Egalite » signalés |
| F12 | `voteChoisi` lisible | Non stocké par adresse (limite documentée) |
| F13 | 0 événement | Un événement par action |
| Combinée | Réussie | Rejetée dès la 1re étape |

### Les quatre preuves demandées

- **Chaque attaque est rejetée :** tests `test_F1_…` à `test_F13_…` et `test_attaqueCombineeRejetee`.
- **Un électeur ne vote qu'une fois :** `test_unElecteurNeVoteQuUneFois`, `test_F4_meme_avecLeConcoursDeLAdmin_pasDeDoubleVote`, et le fuzz `testFuzz_totalEgalSommeDesResultats` (jusqu'à 40 électeurs, chacun tente un 2e vote qui échoue toujours).
- **Le scrutin se ferme à la date prévue :** `test_scrutinFermeALaDatePrevue` (vote accepté à `dateFin`, refusé à `dateFin + 1` avec « Vote ferme », clôture possible ensuite).
- **Les résultats ne peuvent pas être altérés :** `test_resultatsInalterables` (toutes les tentatives échouent, le résultat final est figé et survit à un nouveau scrutin) et le fuzz (somme des résultats = total des voix).

### Les fonctionnalités légitimes marchent toujours

`test_parcoursNormalComplet` (création, votes, résultats visibles pendant et après, clôture avec « Bob » gagnant), `test_prolongationLegitime`, `test_desinscriptionLegitimeAvantVote`, `test_transfertAdministrationEnDeuxEtapes`, `test_annulationLegitimePuisNouveauScrutin`, `test_F6_nouveauScrutinRepartDeZeroSansRienEffacer`.

### Résultat obtenu

```
Ran 21 tests for test/DemosVote_Vulnerable.t.sol:DemosVoteVulnerableTest
Suite result: ok. 21 passed; 0 failed; 0 skipped
Ran 33 tests for test/DemosVote_Securise.t.sol:DemosVoteSecuriseTest
Suite result: ok. 33 passed; 0 failed; 0 skipped
Ran 2 test suites: 54 tests passed, 0 failed, 0 skipped (54 total tests)
```

Couverture (`forge coverage --ir-minimum`) : 100 % des lignes et des fonctions des trois contrats.

Vérification complémentaire : en retirant volontairement `onlyAdmin` de `inscrireElecteur`, ou le contrôle « A deja vote », les tests correspondants passent au rouge. Les tests détectent donc bien la disparition d'une correction.

## Risques résiduels (à dire à l'oral)

- **Confiance dans l'administrateur :** il choisit qui est inscrit et peut prolonger (dans la limite de 30 jours) ou annuler un vote en cours. Pistes : multisignature, délai (timelock), prolongation unique annoncée à l'avance.
- **Sybil :** le contrat garantit « une adresse = une voix », pas « une personne = une voix ». L'unicité des personnes dépend de la vérification d'identité de l'autorité hors chaîne.
- **Secret du vote :** voir F12.
- **Horodatage :** `block.timestamp` peut varier de quelques secondes selon le validateur ; sans effet sur un scrutin de plusieurs heures.
