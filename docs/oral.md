# Support d'oral et fiche de rattrapage

## Plan des diapositives (environ 12, pour 15 minutes)

1. **Titre** — DemosVote : audit et sécurisation d'un vote électronique. Noms du binôme.
2. **Le contexte** — Ce que DemosVote doit garantir : électeurs autorisés, une voix par électeur, clôture à la date prévue, résultats publics et non modifiables.
3. **La méthode** — Audit ligne par ligne → contrat d'attaque → version sécurisée → tests de résistance (Remix pour observer, Foundry pour prouver).
4. **Le problème central** — La variable `administrateur` existe mais n'est vérifiée nulle part : 7 failles sur 13 viennent de là.
5. **Les 13 failles en un tableau** — N°, fonction, sévérité (6 critiques, 3 élevées, 3 moyennes, 1 mineure).
6. **Démo 1 : le double vote (F4)** — `inscrire → voter → inscrire → voter` : 10 voix avec une seule adresse. Montrer le test vert sur le contrat vulnérable.
7. **Démo 2 : réécrire l'élection (F5 + F7)** — Le pirate remplace la question du vote en cours, puis clôture quand ça l'arrange.
8. **Les autres failles marquantes** — F2 (vote rouvert après la fin), F3 (électeur effacé après son vote), F9 (vol de l'administration), F10 (clôture impossible).
9. **Les corrections clés** — `onlyAdmin` ; `scrutinVote` au lieu de `aVote` ; numéro de scrutin ; clôture seulement après la date ; validation des paramètres ; transfert d'admin en deux étapes ; événements partout.
10. **Avant / après** — Le tableau des 13 attaques : réussies sur l'original, rejetées sur la version sécurisée, avec les messages d'erreur.
11. **Les preuves Foundry** — 54 tests verts, dont le fuzz « somme des résultats = total des voix » ; 100 % des lignes couvertes. Capture de `forge test`.
12. **Limites et conclusion** — Confiance dans l'admin, Sybil, secret du vote (commit-reveal comme piste). Ce que vous avez appris.

Pour la démo en direct, lance dans le terminal :

```
forge test --match-test test_F4 -vv
forge test --match-test test_F4 -vv --match-contract Securise
```

## Fiche de rattrapage du binôme (à lire dans cet ordre)

1. **README.md** — la structure du dossier ; lance `forge test` une fois toi-même (54 tests verts).
2. **L'énoncé et `src/DemosVote_vulnerable.sol`** — ce que le contrat doit faire.
3. **`docs/audit.md`** — les 13 failles, une fiche chacune, et les réponses aux 8 questions de l'énoncé.
4. **`src/DemosVote_Attaquant.sol` puis `test/DemosVote_Vulnerable.t.sol`** — chaque faille exploitée. Lance `forge test -vvvv --match-test test_F4_doubleVoteParReinscription` pour voir l'attaque appel par appel.
5. **`src/DemosVote_Securise.sol`** — cherche `[F1]`, `[F2]`… dans le code : chaque correction est commentée.
6. **`docs/etapes_2_3_4.md` et `test/DemosVote_Securise.t.sol`** — le tableau de correspondance et l'avant/après.
7. **Le rapport puis les diapositives.**

### À savoir dire sans notes

- **Chaque faille en une phrase** (ce qui ne va pas, ce que gagne l'attaquant) :
  - F1 : tout le monde inscrit n'importe qui, donc on crée des électeurs fantômes.
  - F2 : tout le monde change la date de fin, donc on rouvre, prolonge ou ferme le vote.
  - F3 : tout le monde efface un électeur, même après son vote, donc censure et votes « orphelins ».
  - F4 : réinscrire remet « a voté » à faux, donc une adresse vote autant qu'elle veut.
  - F5 : tout le monde recrée le scrutin, donc on remplace la question d'un vote en cours.
  - F6 : la remise à zéro est partielle, donc les chiffres deviennent incohérents.
  - F7 : tout le monde clôture quand il veut, donc on arrête le vote quand son option mène.
  - F8 : tout le monde annule, donc on bloque le vote.
  - F9 : tout le monde devient administrateur, ou met l'adresse nulle.
  - F10 : pas de validation, donc un scrutin sans option ne peut plus jamais être clôturé.
  - F11 : sans vote ou à égalité, le résultat annoncé est faux.
  - F12 : tout le monde voit qui a voté quoi.
  - F13 : les actions sensibles ne laissent aucune trace.
- **Le double vote pas à pas (F4)** : l'attaquant appelle `inscrireElecteur(lui-même)`, ce qui met `aVote = false` ; il vote ; il recommence. Correction : on retient le numéro du scrutin où il a voté (`scrutinVote`), que l'inscription ne touche jamais.
- **Pourquoi `onlyAdmin` corrige d'un coup F1, F2, F3, F5, F8, F9** : toutes ces fonctions étaient ouvertes à tous ; le modificateur vérifie `msg.sender == administrateur` avant d'exécuter.
- **Pourquoi la clôture reste ouverte à tous** : seulement après `dateFin`, et le résultat est entièrement calculé à partir des votes, donc peu importe qui la déclenche (c'est la clôture automatique).
- **Pourquoi le vote reste visible** : sur une blockchain publique, l'argument de `voter()` est dans la transaction. Le secret demande un engagement puis une révélation (commit-reveal) ou des preuves à divulgation nulle. Cela contredit l'exigence « chiffres visibles pendant le scrutin ».
- **Lire un résultat de test** : `[PASS]` = le test a obtenu ce qu'il attendait. Sur le contrat vulnérable, il attend que l'attaque réussisse ; sur le contrat sécurisé, il attend un `revert` avec un message précis.

### Questions probables du jury

- *Pourquoi pas OpenZeppelin `Ownable` ?* On aurait pu ; on a écrit `onlyAdmin` pour garder les noms de l'énoncé et un transfert en deux étapes équivalent à `Ownable2Step`.
- *Y a-t-il de la ré-entrance ?* Non : `voter()` ne fait aucun appel externe et met l'état à jour avant d'émettre l'événement.
- *Un dépassement d'entier ?* Non, Solidity 0.8 vérifie les calculs ; une durée énorme fait échouer la transaction (et la version sécurisée borne la durée à 30 jours).
- *L'admin peut-il encore tricher ?* Il choisit les inscrits et peut prolonger ou annuler pendant le vote. Pistes : multisignature, délai (timelock).
- *Une personne avec plusieurs adresses ?* Le contrat garantit une voix par adresse ; l'unicité des personnes dépend de la vérification d'identité de l'autorité.
