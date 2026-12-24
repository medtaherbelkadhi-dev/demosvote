# Étape 1 — Audit manuel de DemosVote_vulnerable.sol

Les numéros de ligne renvoient à `src/DemosVote_vulnerable.sol` de ce dépôt (code de l'énoncé recopié à l'identique, seule l'indentation a été remise d'aplomb).
Références OWASP : **Smart Contract Top 10 (2025)** — SC01 Contrôle d'accès, SC02 Manipulation d'oracle de prix, SC03 Erreurs de logique, SC04 Absence de validation des entrées, SC05 Ré-entrance, SC06 Appels externes non vérifiés, SC07 Prêts flash, SC08 Dépassement d'entier, SC09 Aléa non sûr, SC10 Déni de service. À vérifier avec la version vue en cours.

## Tableau de synthèse

| N° | Emplacement | Catégorie | Sévérité | OWASP | Test qui le prouve |
|---|---|---|---|---|---|
| F1 | `inscrireElecteur`, l. 90-94 | Contrôle d'accès | Critique | SC01 | `test_F1_inscriptionParNimporteQui` |
| F2 | `prolongerVote`, l. 82-84 | Contrôle d'accès + logique métier | Critique | SC01, SC03 | `test_F2_*` (3 tests) |
| F3 | `desinscrireElecteur`, l. 96-98 | Contrôle d'accès + intégrité des données | Critique | SC01, SC03 | `test_F3_*` (3 tests) |
| F4 | `inscrireElecteur`, l. 92 | Logique métier | Critique | SC03 | `test_F4_*` (2 tests) |
| F5 | `creerScrutin`, l. 48-66 | Contrôle d'accès | Critique | SC01 | `test_F5_ecraserLeScrutinEnCours` |
| F6 | `creerScrutin`, l. 60-63 | Initialisation | Élevée | SC03 | `test_F6_reinitialisationIncomplete` |
| F7 | `cloturerScrutin`, l. 68-80 | Contrôle d'accès + logique métier | Élevée | SC01, SC03 | `test_F7_clotureAnticipeeEtRepetee` |
| F8 | `annulerScrutin`, l. 148-150 | Contrôle d'accès | Élevée | SC01, SC10 | `test_F8_annulationParNimporteQui` |
| F9 | `modifierAdministrateur`, l. 144-146 (+ l. 28) | Contrôle d'accès | Critique | SC01 | `test_F9_*` (2 tests) |
| F10 | `creerScrutin` l. 48-56, `cloturerScrutin` l. 79 | Validation des entrées | Moyenne | SC04, SC10 | `test_F10_scrutinSansOption_clotureImpossible` |
| F11 | `cloturerScrutin`, l. 71-79 | Erreur de calcul / logique métier | Moyenne | SC03 | `test_F11_*` (2 tests) |
| F12 | `electeurs` public l. 30, l. 115, l. 121 | Autre : confidentialité du vote | Moyenne | — (hors Top 10) | `test_F12_choixLisibleParTous` |
| F13 | `desinscrireElecteur`, `prolongerVote`, `annulerScrutin`, `modifierAdministrateur` | Autre : traçabilité | Mineure | — (hors Top 10) | `test_F13_actionsSensiblesSansEvenement` |

Cause commune de F1, F2, F3, F5, F7, F8, F9 : la variable `administrateur` (l. 28) est écrite dans le constructeur mais **n'est vérifiée dans aucune fonction**. Il n'existe aucun modificateur `onlyAdmin`.

---

## F1 — Inscription des électeurs sans contrôle d'accès

- **Emplacement :** `inscrireElecteur(address)`, lignes 90-94.
- **Catégorie :** Contrôle d'accès. **Sévérité :** Critique. **OWASP :** SC01.
- **Description :** la fonction est `public` sans aucune vérification de `msg.sender`. N'importe quel compte peut inscrire n'importe quelle adresse, y compris la sienne.
- **Impact :** électeurs fantômes et attaque Sybil : une même personne crée autant d'adresses qu'elle veut, les inscrit et vote avec chacune. Le résultat ne reflète plus le corps électoral autorisé. C'est aussi la porte d'entrée de F4.

## F2 — Prolongation du scrutin sans contrôle

- **Emplacement :** `prolongerVote(uint)`, lignes 82-84.
- **Catégorie :** Contrôle d'accès + logique métier. **Sévérité :** Critique. **OWASP :** SC01, SC03.
- **Description :** aucune vérification de l'appelant, de l'état du scrutin, ni de la nouvelle date. `dateFin` est remplacée par `maintenant + nouvellesHeures`, sans borne.
- **Impact :** n'importe qui peut (a) **rouvrir un vote terminé** (la condition l. 108 redevient vraie), (b) le **prolonger indéfiniment** en rappelant la fonction avant chaque échéance, (c) le **fermer tout de suite** avec `nouvellesHeures = 0`. Les dates du scrutin ne sont plus fiables et la « clôture automatique » de la spécification ne tient plus.

## F3 — Désinscription par n'importe qui, même après le vote

- **Emplacement :** `desinscrireElecteur(address)`, lignes 96-98.
- **Catégorie :** Contrôle d'accès + intégrité des données. **Sévérité :** Critique. **OWASP :** SC01, SC03.
- **Description :** pas de contrôle d'accès, et `delete electeurs[compte]` efface **tout** le dossier, y compris `aVote` et `voteChoisi`, même si l'électeur a déjà voté.
- **Impact :** (a) **censure** : un attaquant désinscrit des électeurs honnêtes avant qu'ils votent ; (b) **incohérence** : après désinscription, le vote reste compté dans `resultats` et `totalVotes` alors que plus rien n'indique que ce compte a voté ; (c) **double vote** : le compte effacé peut être réinscrit (F1) et revoter.

## F4 — La réinscription remet `aVote` à faux (double vote)

- **Emplacement :** `inscrireElecteur(address)`, ligne 92 (`electeurs[compte].aVote = false;`).
- **Catégorie :** Logique métier. **Sévérité :** Critique. **OWASP :** SC03.
- **Description :** l'inscription d'un électeur déjà inscrit ne vérifie rien et remet son marqueur de vote à zéro.
- **Impact :** une seule adresse vote autant de fois qu'elle le veut (`inscrire → voter → inscrire → voter…`), en une seule transaction depuis un contrat. Même un administrateur honnête qui réinscrit quelqu'un par erreur lui redonne le droit de voter. Le principe « un électeur = une voix » est cassé.

## F5 — Création ou écrasement du scrutin par n'importe qui

- **Emplacement :** `creerScrutin(string,string[],uint)`, lignes 48-66.
- **Catégorie :** Contrôle d'accès. **Sévérité :** Critique. **OWASP :** SC01.
- **Description :** n'importe qui peut appeler la fonction, à tout moment, même pendant un vote en cours. Elle remplace la question, les options, les dates et le `createur`.
- **Impact :** un attaquant remplace la question d'un vote en cours, devient `createur`, efface les compteurs des options et choisit la durée. Les votes déjà exprimés disparaissent des résultats.

## F6 — Réinitialisation incomplète entre deux scrutins

- **Emplacement :** `creerScrutin`, lignes 60-63.
- **Catégorie :** Initialisation. **Sévérité :** Élevée. **OWASP :** SC03.
- **Description :** la boucle ne remet à zéro que les compteurs `0 … options.length-1`. `totalVotes`, les compteurs d'indice supérieur et les dossiers `electeurs` (`aVote`) ne sont pas remis à zéro.
- **Impact :** après recréation avec moins d'options, d'anciens compteurs « fantômes » restent ; `totalVotes` ne correspond plus à la somme des résultats ; les anciens votants restent marqués `aVote = true` et ne peuvent pas voter au nouveau scrutin, tandis que d'autres sont réinscrits librement. Les résultats ne sont plus vérifiables.

## F7 — Clôture anticipée, par n'importe qui, et répétable

- **Emplacement :** `cloturerScrutin()`, lignes 68-80.
- **Catégorie :** Contrôle d'accès + logique métier. **Sévérité :** Élevée. **OWASP :** SC01, SC03.
- **Description :** pas de contrôle d'accès, aucune vérification que `dateFin` est passée ni que le scrutin est encore actif.
- **Impact :** un attaquant arrête le vote au moment où son option est en tête et fait émettre un `ResultatFinal` officiel. La fonction peut être rappelée et émettre plusieurs « résultats finaux » contradictoires.

## F8 — Annulation par n'importe qui

- **Emplacement :** `annulerScrutin()`, lignes 148-150.
- **Catégorie :** Contrôle d'accès (déni de service). **Sévérité :** Élevée. **OWASP :** SC01, SC10.
- **Description :** n'importe qui passe `estActif` à faux.
- **Impact :** blocage du vote à tout moment ; aucun électeur ne peut plus voter. Aucun événement n'indique ce qui s'est passé (voir F13).

## F9 — Prise de l'administration

- **Emplacement :** `modifierAdministrateur(address)`, lignes 144-146 (et l. 28, variable jamais vérifiée).
- **Catégorie :** Contrôle d'accès. **Sévérité :** Critique. **OWASP :** SC01.
- **Description :** n'importe qui remplace `administrateur`, y compris par `address(0)`.
- **Impact :** prise de contrôle totale dès qu'on ajoute les contrôles `onlyAdmin` ailleurs ; ici, le rôle n'a déjà aucune valeur. Envoyer le rôle sur `address(0)` bloque définitivement l'administration.

## F10 — Paramètres non validés

- **Emplacement :** `creerScrutin` (l. 48-56), conséquence dans `cloturerScrutin` (l. 79).
- **Catégorie :** Validation des entrées. **Sévérité :** Moyenne. **OWASP :** SC04, SC10.
- **Description :** aucune vérification de la question (vide), du nombre d'options (0, 1, des milliers), des options vides ou en double, ni de la durée (0).
- **Impact :** un scrutin sans option rend `cloturerScrutin()` impossible pour toujours (lecture de `options[0]` hors limites, erreur Panic 0x32) ; une durée nulle crée un vote déjà fermé ; une liste énorme d'options rend la boucle de clôture trop coûteuse en gas (déni de service).

## F11 — Calcul du gagnant : égalité et absence de vote

- **Emplacement :** `cloturerScrutin`, lignes 71-79.
- **Catégorie :** Erreur de calcul / logique métier. **Sévérité :** Moyenne. **OWASP :** SC03.
- **Description :** la comparaison stricte `>` garde la première option en cas d'égalité, et `indexGagnant` vaut 0 par défaut.
- **Impact :** sans aucun vote, l'option 0 est proclamée gagnante avec 0 voix ; en cas d'égalité, la première option est déclarée seule gagnante. Le `ResultatFinal` émis est trompeur.

## F12 — Le secret du vote n'est pas garanti

- **Emplacement :** mapping `electeurs` public (l. 30), stockage de `voteChoisi` (l. 115), événement `VoteExprime` (l. 121).
- **Catégorie :** Autre : confidentialité. **Sévérité :** Moyenne. **OWASP :** hors Top 10.
- **Description :** n'importe qui lit `electeurs(adresse).voteChoisi` ou l'événement, et sait qui a voté quoi.
- **Impact :** pression sur les électeurs et achat de voix vérifiable. **Limite :** sur une blockchain publique, l'argument de `voter()` reste visible dans la transaction. Un vrai vote secret demande un schéma « engagement puis révélation » (commit-reveal) ou des preuves à divulgation nulle, ce qui entre en conflit avec l'exigence de l'énoncé « pendant le scrutin, les chiffres sont visibles publiquement ». La version sécurisée réduit l'exposition (le choix n'est plus stocké par adresse) et documente la limite.

## F13 — Actions sensibles sans événement

- **Emplacement :** `desinscrireElecteur`, `prolongerVote`, `annulerScrutin`, `modifierAdministrateur`.
- **Catégorie :** Autre : traçabilité. **Sévérité :** Mineure. **OWASP :** hors Top 10.
- **Description :** ces fonctions modifient l'état sans émettre d'événement.
- **Impact :** l'exigence « l'historique doit être vérifiable » n'est pas tenue : un observateur ne peut pas reconstituer qui a désinscrit, prolongé, annulé ou changé l'administrateur.

---

## Réponses aux questions d'audit de l'énoncé

1. **Qui peut créer un scrutin ?** N'importe qui, à tout moment, même pendant un vote (F5).
2. **Qui peut inscrire ou désinscrire ?** N'importe qui (F1, F3). On peut se désinscrire soi-même et supprimer quelqu'un qui a déjà voté (F3).
3. **Prolonger indéfiniment après la clôture ? Par qui ?** Oui, par n'importe qui, et même rouvrir un vote terminé ou le raccourcir (F2).
4. **Voter hors des dates ?** `voter()` vérifie bien les dates (l. 107-108), mais ces dates sont modifiables par tous (F2), le scrutin peut être remplacé (F5) et la clôture anticipée (F7). Les conditions ne sont donc pas tenues « partout ».
5. **Voter plusieurs fois avec des adresses différentes ?** Oui (F1, Sybil). Et même avec **une seule** adresse (F4, F3). L'unicité réelle d'une personne ne peut pas être prouvée par le contrat seul : elle repose sur la vérification d'identité faite hors chaîne par l'autorité qui inscrit.
6. **Résultats modifiables sans voter ?** Oui, effacés par `creerScrutin` (F5, F6) ; aucune fonction ne les augmente directement, mais F3/F4 permettent de les gonfler.
7. **Électeur désinscrit après avoir voté ?** Son vote reste compté, son dossier disparaît, et il peut revoter après réinscription (F3).
8. **L'administrateur est-il protégé ?** Non : aucune fonction ne vérifie `administrateur` et n'importe qui peut le remplacer (F9).

## Correspondance avec le Plan de travail

Le Plan de travail numérotait les failles autrement. L'audit suit la numérotation imposée par l'énoncé (F1 inscription, F2 prolongation, F3 désinscription après vote).

| Plan de travail | Audit final |
|---|---|
| F1 création/écrasement | F5 |
| F2 réinitialisation | F6 |
| F3 clôture (+ égalité) | F7 (+ F11) |
| F4 prolongation | F2 |
| F5 administrateur | F9 |
| F6 annulation | F8 |
| F7 inscription | F1 |
| F8 réinscription / double vote | F4 |
| F9 désinscription | F3 |
| F10 vote non secret | F12 |
| F11 validation | F10 |
| F12 adresses multiples | intégrée à F1 (Sybil) |
| — | F13 traçabilité (nouvelle) |
