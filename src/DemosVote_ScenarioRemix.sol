// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "./DemosVote_vulnerable.sol";
import "./DemosVote_Securise.sol";
import "./DemosVote_Attaquant.sol";

/// @notice Lecture de la question en cours (présente dans les deux versions).
interface IQuestion {
    function obtenirQuestion() external view returns (string memory);
}

/// @title Scénario de démonstration pour Remix (aucune adresse à saisir)
/// @notice Au déploiement, le scénario :
///         1. déploie le contrat de vote (il en devient l'administrateur) ;
///         2. crée le scrutin « Qui sera delegue ? » (Alice, Bob, Carla) ;
///         3. s'inscrit comme électeur honnête et vote une fois pour Alice ;
///         4. déploie DemosVote_Attaquant en lui donnant l'adresse du contrat de vote.
///         Il suffit ensuite de cliquer sur les boutons dans Remix.
abstract contract ScenarioBase {
    IDemosVote public cible;
    DemosVote_Attaquant public attaquant;

    function _preparer(address adresseCible) internal {
        cible = IDemosVote(adresseCible);
        string[] memory options = new string[](3);
        options[0] = "Alice";
        options[1] = "Bob";
        options[2] = "Carla";
        cible.creerScrutin("Qui sera delegue ?", options, 24);
        cible.inscrireElecteur(address(this));
        cible.voter(0);
        attaquant = new DemosVote_Attaquant(adresseCible);
    }

    /// @notice F4 : l'attaquant se réinscrit et revote 10 fois pour Carla.
    function lancerAttaqueF4_doubleVote() external {
        attaquant.attaqueF4_doubleVote(2, 10);
    }

    /// @notice F5 : l'attaquant remplace la question et les options du vote en cours.
    function lancerAttaqueF5_ecraserScrutin() external {
        string[] memory options = new string[](2);
        options[0] = "Oui";
        options[1] = "Non";
        attaquant.attaqueF5_ecraserScrutin("Question du pirate", options, 1000);
    }

    function questionEnCours() external view returns (string memory) {
        return IQuestion(address(cible)).obtenirQuestion();
    }

    function voixAlice() external view returns (uint) {
        return cible.obtenirResultat(0);
    }

    function voixCarla() external view returns (uint) {
        return cible.obtenirResultat(2);
    }

    function totalDesVotes() external view returns (uint) {
        return cible.totalVotes();
    }
}

/// @notice Scénario sur le contrat d'origine : les attaques réussissent.
contract ScenarioVulnerable is ScenarioBase {
    constructor() {
        _preparer(address(new DemosVote()));
    }
}

/// @notice Même scénario sur la version sécurisée : les attaques sont rejetées.
contract ScenarioSecurise is ScenarioBase {
    constructor() {
        _preparer(address(new DemosVoteSecurise()));
    }
}
