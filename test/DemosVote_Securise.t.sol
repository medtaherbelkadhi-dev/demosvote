// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import {Test} from "forge-std/Test.sol";
import {DemosVoteSecurise} from "../src/DemosVote_Securise.sol";
import {DemosVote_Attaquant} from "../src/DemosVote_Attaquant.sol";

/// @notice ÉTAPE 4 — Tests de résistance : les MÊMES attaques que dans
///         DemosVote_Vulnerable.t.sol, lancées contre la version sécurisée,
///         doivent toutes échouer. Puis on vérifie que les fonctionnalités
///         légitimes marchent toujours.
contract DemosVoteSecuriseTest is Test {
    DemosVoteSecurise vote;
    DemosVote_Attaquant attaquant;

    address admin = makeAddr("admin");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    address pirate = makeAddr("pirate");

    string constant NON_ADMIN = "Reserve a l'administrateur";

    event ElecteurDesinscrit(address compte);
    event VoteProlonge(uint ancienneDateFin, uint nouvelleDateFin);
    event ScrutinAnnule(uint numeroScrutin);
    event AdministrateurPropose(address actuel, address propose);
    event ResultatFinal(string gagnant, uint nombreVotes, bool egalite);

    function _options3() internal pure returns (string[] memory o) {
        o = new string[](3);
        o[0] = "Alice";
        o[1] = "Bob";
        o[2] = "Carla";
    }

    function setUp() public {
        vm.prank(admin);
        vote = new DemosVoteSecurise();

        vm.startPrank(admin);
        vote.creerScrutin("Qui sera delegue ?", _options3(), 24);
        vote.inscrireElecteur(alice);
        vote.inscrireElecteur(bob);
        vote.inscrireElecteur(carol);
        vm.stopPrank();

        vm.prank(pirate);
        attaquant = new DemosVote_Attaquant(address(vote));
    }

    function _dateFin() internal view returns (uint fin) {
        (,, fin,,) = vote.scrutin();
    }

    function _estActif() internal view returns (bool actif) {
        (,,, actif,) = vote.scrutin();
    }

    // =================================================================
    //  1) CHAQUE ATTAQUE EST REJETÉE
    // =================================================================

    function test_F1_inscriptionRefusee() public {
        address[] memory fantomes = new address[](1);
        fantomes[0] = makeAddr("fantome");
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF1_inscriptionFrauduleuse(fantomes);
    }

    function test_F2_prolongationRefuseeAuxNonAdmins() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF2_prolonger(1000);
    }

    function test_F2_impossibleDeRouvrirUnVoteTermine() public {
        vm.warp(_dateFin() + 1);
        vm.prank(admin); // même l'administrateur
        vm.expectRevert(bytes("Le vote n'est pas en cours"));
        vote.prolongerVote(10);
    }

    function test_F2_impossibleDeRaccourcirOuProlongerSansFin() public {
        vm.startPrank(admin);
        vm.expectRevert(bytes("Duree nulle"));
        vote.prolongerVote(0);
        vote.prolongerVote(24 * 29); // jusqu'à 30 jours au total : accepté
        vm.expectRevert(bytes("Duree trop longue"));
        vote.prolongerVote(1); // au-delà : refusé
        vm.stopPrank();
    }

    function test_F3_desinscriptionRefuseeAuxNonAdmins() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF3_desinscrireVictime(alice);
        assertTrue(_inscrit(alice));
    }

    function test_F3_desinscriptionApresVoteRefuseeMemeAdmin() public {
        vm.prank(alice);
        vote.voter(0);
        vm.prank(admin);
        vm.expectRevert(bytes("A deja vote dans ce scrutin"));
        vote.desinscrireElecteur(alice);
        assertTrue(vote.aVote(alice));
    }

    function test_F3_voterEffacerRevoterRejete() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF3_voterEffacerRevoter(1, 3);
    }

    function test_F4_doubleVoteRejete() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF4_doubleVote(2, 10);
    }

    function test_F4_meme_avecLeConcoursDeLAdmin_pasDeDoubleVote() public {
        // L'attaquant est un électeur légitime, inscrit par l'admin.
        vm.prank(admin);
        vote.inscrireElecteur(address(attaquant));
        vm.prank(address(attaquant));
        vote.voter(2);

        vm.startPrank(admin);
        vm.expectRevert(bytes("Deja inscrit")); // réinscription : refusée
        vote.inscrireElecteur(address(attaquant));
        vm.expectRevert(bytes("A deja vote dans ce scrutin")); // désinscription : refusée
        vote.desinscrireElecteur(address(attaquant));
        vm.stopPrank();

        vm.prank(address(attaquant));
        vm.expectRevert(bytes("A deja vote"));
        vote.voter(2);
        assertEq(vote.obtenirResultat(2), 1);
    }

    function test_F5_ecrasementRefuse() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF5_ecraserScrutin("Question du pirate", _options3(), 1000);

        vm.prank(admin); // même l'admin ne peut pas écraser un vote en cours
        vm.expectRevert(bytes("Un scrutin est deja en cours"));
        vote.creerScrutin("Autre question", _options3(), 24);
        assertEq(vote.obtenirQuestion(), "Qui sera delegue ?");
    }

    function test_F6_nouveauScrutinRepartDeZeroSansRienEffacer() public {
        vm.prank(alice);
        vote.voter(2);
        vm.prank(bob);
        vote.voter(2);
        vm.warp(_dateFin() + 1);
        vote.cloturerScrutin();

        string[] memory deux = new string[](2);
        deux[0] = "Oui";
        deux[1] = "Non";
        vm.prank(admin);
        vote.creerScrutin("Nouvelle question", deux, 24);

        assertEq(vote.numeroScrutin(), 2);
        assertEq(vote.totalVotes(), 0, "total remis a zero");
        assertEq(vote.obtenirResultat(2), 0, "pas de compteur fantome");
        assertEq(vote.obtenirResultatScrutin(1, 2), 2, "ancien resultat conserve");
        assertFalse(vote.aVote(alice), "Alice peut voter au nouveau scrutin");
        vm.prank(alice);
        vote.voter(0);
        assertEq(vote.totalVotes(), 1);
    }

    function test_F7_clotureAnticipeeRefusee() public {
        vm.prank(pirate);
        vm.expectRevert(bytes("Le vote n'est pas termine"));
        attaquant.attaqueF7_cloturerMaintenant();

        vm.prank(admin); // même l'administrateur
        vm.expectRevert(bytes("Le vote n'est pas termine"));
        vote.cloturerScrutin();
    }

    function test_F7_doubleClotureRefusee() public {
        vm.warp(_dateFin() + 1);
        vote.cloturerScrutin();
        vm.expectRevert(bytes("Le scrutin n'est pas actif"));
        vote.cloturerScrutin();
    }

    function test_F8_annulationRefusee() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF8_annuler();
        assertTrue(_estActif());
    }

    function test_F8_annulerApresLaFinPourCacherLeResultatRefuse() public {
        vm.warp(_dateFin() + 1);
        vm.prank(admin);
        vm.expectRevert(bytes("Vote termine : cloturer"));
        vote.annulerScrutin();
    }

    function test_F9_priseDAdminRefusee() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF9_prendreAdmin();
        assertEq(vote.administrateur(), admin);
    }

    function test_F9_adresseNulleRefusee() public {
        vm.prank(admin);
        vm.expectRevert(bytes("Adresse nulle"));
        vote.modifierAdministrateur(address(0));
    }

    function test_F10_scrutinVideRefuse() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueF10_scrutinVide();
    }

    function test_F10_parametresInvalidesRefusesMemeAdmin() public {
        vm.prank(admin);
        vote.annulerScrutin();

        string[] memory une = new string[](1);
        une[0] = "Seule";
        string[] memory doublon = new string[](2);
        doublon[0] = "Oui";
        doublon[1] = "Oui";
        string[] memory vide = new string[](2);
        vide[0] = "Oui";
        vide[1] = "";
        string[] memory trop = new string[](21);
        for (uint i = 0; i < 21; i++) {
            trop[i] = vm.toString(i);
        }

        vm.startPrank(admin);
        vm.expectRevert(bytes("Question vide"));
        vote.creerScrutin("", _options3(), 24);
        vm.expectRevert(bytes("Au moins 2 options"));
        vote.creerScrutin("Q", une, 24);
        vm.expectRevert(bytes("Option en double"));
        vote.creerScrutin("Q", doublon, 24);
        vm.expectRevert(bytes("Option vide"));
        vote.creerScrutin("Q", vide, 24);
        vm.expectRevert(bytes("Trop d'options"));
        vote.creerScrutin("Q", trop, 24);
        vm.expectRevert(bytes("Duree nulle"));
        vote.creerScrutin("Q", _options3(), 0);
        vm.expectRevert(bytes("Duree trop longue"));
        vote.creerScrutin("Q", _options3(), 24 * 31);
        vm.stopPrank();
    }

    function test_F11_aucunVoteEtEgaliteSignales() public {
        // Aucun vote
        vm.warp(_dateFin() + 1);
        vm.expectEmit(false, false, false, true);
        emit ResultatFinal("Aucun vote", 0, true);
        vote.cloturerScrutin();
        (bool clos, bool egalite,, uint nb) = vote.resultatsFinaux(1);
        assertTrue(clos);
        assertTrue(egalite);
        assertEq(nb, 0);
    }

    function test_F11_egalite() public {
        vm.prank(alice);
        vote.voter(1);
        vm.prank(bob);
        vote.voter(2);
        vm.warp(_dateFin() + 1);
        vm.expectEmit(false, false, false, true);
        emit ResultatFinal("Egalite", 1, true);
        vote.cloturerScrutin();
    }

    function test_F12_choixNonStockeParAdresse() public {
        vm.prank(alice);
        vote.voter(2);
        // Le getter public ne renvoie plus que (estInscrit, scrutinVote) :
        (bool inscrit, uint scrutinVote) = vote.electeurs(alice);
        assertTrue(inscrit);
        assertEq(scrutinVote, 1); // on sait qu'elle a voté, pas pour qui (dans l'état)
    }

    function test_F13_actionsSensiblesTracees() public {
        vm.startPrank(admin);
        vm.expectEmit(false, false, false, true);
        emit ElecteurDesinscrit(carol);
        vote.desinscrireElecteur(carol);

        uint fin = _dateFin();
        vm.expectEmit(false, false, false, true);
        emit VoteProlonge(fin, fin + 2 hours);
        vote.prolongerVote(2);

        vm.expectEmit(false, false, false, true);
        emit AdministrateurPropose(admin, bob);
        vote.modifierAdministrateur(bob);

        vm.expectEmit(false, false, false, true);
        emit ScrutinAnnule(1);
        vote.annulerScrutin();
        vm.stopPrank();
    }

    function test_attaqueCombineeRejetee() public {
        vm.prank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        attaquant.attaqueCombinee(2);
    }

    // =================================================================
    //  2) LES 4 PREUVES DEMANDÉES PAR L'ÉNONCÉ (étape 4, point 3)
    // =================================================================

    /// Un électeur ne peut voter qu'une seule fois.
    function test_unElecteurNeVoteQuUneFois() public {
        vm.startPrank(alice);
        vote.voter(0);
        vm.expectRevert(bytes("A deja vote"));
        vote.voter(0);
        vm.expectRevert(bytes("A deja vote"));
        vote.voter(1);
        vm.stopPrank();
        assertEq(vote.totalVotes(), 1);
    }

    /// Le scrutin se ferme bien à la date prévue.
    function test_scrutinFermeALaDatePrevue() public {
        uint fin = _dateFin();
        assertEq(fin, block.timestamp + 24 hours);

        vm.warp(fin); // dernière seconde : encore ouvert
        vm.prank(alice);
        vote.voter(0);

        vm.warp(fin + 1); // une seconde après : fermé
        vm.prank(bob);
        vm.expectRevert(bytes("Vote ferme"));
        vote.voter(0);

        vote.cloturerScrutin(); // et la clôture est maintenant possible
        assertFalse(_estActif());
    }

    /// Les résultats sont fiables et ne peuvent pas être altérés.
    function test_resultatsInalterables() public {
        vm.prank(alice);
        vote.voter(0);
        vm.prank(bob);
        vote.voter(0);
        vm.prank(carol);
        vote.voter(1);

        // Toutes les manières d'y toucher échouent
        vm.startPrank(pirate);
        vm.expectRevert(bytes(NON_ADMIN));
        vote.creerScrutin("Q", _options3(), 1);
        vm.expectRevert(bytes(NON_ADMIN));
        vote.desinscrireElecteur(alice);
        vm.expectRevert(bytes(NON_ADMIN));
        vote.inscrireElecteur(alice);
        vm.expectRevert(bytes("Non inscrit"));
        vote.voter(1);
        vm.stopPrank();

        vm.warp(_dateFin() + 1);
        vote.cloturerScrutin();
        (bool clos, bool egalite, uint gagnant, uint nb) = vote.resultatsFinaux(1);
        assertTrue(clos);
        assertFalse(egalite);
        assertEq(gagnant, 0);
        assertEq(nb, 2);

        // Après clôture, un nouveau scrutin ne modifie pas les chiffres du premier
        vm.prank(admin);
        vote.creerScrutin("Suite", _options3(), 1);
        assertEq(vote.obtenirResultatScrutin(1, 0), 2);
        assertEq(vote.obtenirResultatScrutin(1, 1), 1);
    }

    // =================================================================
    //  3) LES FONCTIONNALITÉS LÉGITIMES MARCHENT TOUJOURS
    // =================================================================

    function test_parcoursNormalComplet() public {
        assertEq(vote.obtenirQuestion(), "Qui sera delegue ?");
        assertEq(vote.obtenirOptions().length, 3);

        vm.prank(alice);
        vote.voter(1);
        vm.prank(bob);
        vote.voter(1);
        vm.prank(carol);
        vote.voter(2);
        assertEq(vote.obtenirResultat(1), 2); // visible pendant le scrutin
        assertEq(vote.totalVotes(), 3);

        vm.warp(_dateFin() + 1);
        vm.expectEmit(false, false, false, true);
        emit ResultatFinal("Bob", 2, false);
        vote.cloturerScrutin();
        assertEq(vote.obtenirResultat(1), 2); // visible après le scrutin
    }

    function test_prolongationLegitime() public {
        uint fin = _dateFin();
        vm.prank(admin);
        vote.prolongerVote(12);
        assertEq(_dateFin(), fin + 12 hours);
        vm.warp(fin + 1);
        vm.prank(alice);
        vote.voter(0); // toujours ouvert grâce à la prolongation
    }

    function test_desinscriptionLegitimeAvantVote() public {
        vm.prank(admin);
        vote.desinscrireElecteur(carol);
        vm.prank(carol);
        vm.expectRevert(bytes("Non inscrit"));
        vote.voter(0);
    }

    function test_transfertAdministrationEnDeuxEtapes() public {
        vm.prank(admin);
        vote.modifierAdministrateur(bob);
        assertEq(vote.administrateur(), admin, "pas encore change");

        vm.prank(pirate);
        vm.expectRevert(bytes("Pas l'administrateur propose"));
        vote.accepterAdministration();

        vm.prank(bob);
        vote.accepterAdministration();
        assertEq(vote.administrateur(), bob);
        assertEq(vote.administrateurPropose(), address(0));
    }

    function test_annulationLegitimePuisNouveauScrutin() public {
        vm.prank(alice);
        vote.voter(0);
        vm.prank(admin);
        vote.annulerScrutin();
        assertTrue(vote.estAnnule());
        vm.prank(bob);
        vm.expectRevert(bytes("Le scrutin n'est pas actif"));
        vote.voter(0);

        vm.prank(admin);
        vote.creerScrutin("On recommence", _options3(), 24);
        assertFalse(vote.estAnnule());
        vm.prank(alice);
        vote.voter(1); // Alice peut voter au nouveau scrutin
        assertEq(vote.totalVotes(), 1);
    }

    // =================================================================
    //  4) TEST ALÉATOIRE (fuzz) : la somme des résultats = total des voix
    // =================================================================

    function testFuzz_totalEgalSommeDesResultats(uint8 nbElecteurs, uint256 graine) public {
        uint n = bound(nbElecteurs, 1, 40);
        for (uint i = 0; i < n; i++) {
            address e = address(uint160(0x1000 + i));
            vm.prank(admin);
            vote.inscrireElecteur(e);
            uint choix = uint(keccak256(abi.encode(graine, i))) % 3;
            vm.prank(e);
            vote.voter(choix);
            // Un deuxième essai doit toujours échouer
            vm.prank(e);
            vm.expectRevert(bytes("A deja vote"));
            vote.voter(choix);
        }
        uint somme = vote.obtenirResultat(0) + vote.obtenirResultat(1) + vote.obtenirResultat(2);
        assertEq(somme, n);
        assertEq(vote.totalVotes(), n);
    }

    function _inscrit(address a) internal view returns (bool inscrit) {
        (inscrit,) = vote.electeurs(a);
    }
}
