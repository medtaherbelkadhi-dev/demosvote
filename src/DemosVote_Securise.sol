// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/// @title DemosVote — version sécurisée
/// @notice Même fonctionnalités que DemosVote_vulnerable.sol (création d'un scrutin,
///         inscription des électeurs, vote unique, résultats publics, clôture à la date
///         prévue), mais chaque faille F1 à F13 de l'audit est corrigée.
///         Chaque correction est signalée par un commentaire [Fx].
/// @dev Les noms et signatures des fonctions publiques d'origine sont conservés, pour que
///      le même contrat d'attaque (DemosVote_Attaquant.sol) puisse viser les deux versions.
contract DemosVoteSecurise {
    // ==============================================
    //    STRUCTURES
    // ==============================================

    struct Scrutin {
        string question;
        string[] options;
        uint dateDebut;
        uint dateFin;
        bool estActif;
        address createur;
    }

    // [F3][F4] On ne stocke plus "aVote" comme un booléen effaçable :
    //          on retient le numéro du scrutin dans lequel l'électeur a voté.
    //          Ni l'inscription ni la désinscription ne touchent à ce champ,
    //          donc un vote ne peut jamais être "oublié".
    // [F12]    Le choix de l'électeur (voteChoisi) n'est plus gardé dans un état
    //          lisible directement par adresse (voir la limite F12 dans l'audit).
    struct Electeur {
        bool estInscrit;
        uint scrutinVote; // 0 = n'a voté dans aucun scrutin
    }

    // [F11] Résultat final figé au moment de la clôture.
    struct ResultatFinalScrutin {
        bool estClos;
        bool egalite;
        uint indexGagnant;
        uint nombreVotes;
    }

    // ==============================================
    //    CONSTANTES ([F10] bornes des paramètres)
    // ==============================================

    uint public constant MIN_OPTIONS = 2;
    uint public constant MAX_OPTIONS = 20; // évite une boucle trop coûteuse à la clôture (DoS)
    uint public constant DUREE_MAX = 30 days; // durée totale maximale d'un scrutin, prolongations comprises

    // ==============================================
    //    ÉTAT DU CONTRAT
    // ==============================================

    address public administrateur;
    address public administrateurPropose; // [F9] transfert en deux étapes

    uint public numeroScrutin; // [F5][F6] chaque scrutin a son numéro (1, 2, 3...)
    Scrutin public scrutin;
    bool public estAnnule;

    mapping(address => Electeur) public electeurs;

    // [F6] Résultats et total rangés par numéro de scrutin : un nouveau scrutin repart
    //      de zéro sans pouvoir effacer ni récupérer les voix d'un ancien scrutin.
    mapping(uint => mapping(uint => uint)) private votesParOption;
    mapping(uint => uint) private totalParScrutin;
    mapping(uint => ResultatFinalScrutin) public resultatsFinaux;

    // ==============================================
    //    ÉVÉNEMENTS ([F13] toutes les actions sensibles sont tracées)
    // ==============================================

    event ScrutinCree(string question, uint dateDebut, uint dateFin);
    event ElecteurInscrit(address compte);
    event ElecteurDesinscrit(address compte);
    event VoteExprime(address compte, uint indexOption);
    event VoteProlonge(uint ancienneDateFin, uint nouvelleDateFin);
    event ScrutinAnnule(uint numeroScrutin);
    event ResultatFinal(string gagnant, uint nombreVotes, bool egalite);
    event AdministrateurPropose(address actuel, address propose);
    event AdministrateurModifie(address ancien, address nouveau);

    // ==============================================
    //    MODIFICATEURS
    // ==============================================

    // [F1][F2][F3][F5][F8][F9] Le contrôle d'accès manquant dans tout le contrat.
    modifier onlyAdmin() {
        require(msg.sender == administrateur, "Reserve a l'administrateur");
        _;
    }

    // Vrai tant que le scrutin courant accepte des votes.
    function _voteOuvert() internal view returns (bool) {
        return scrutin.estActif && block.timestamp >= scrutin.dateDebut
            && block.timestamp <= scrutin.dateFin;
    }

    constructor() {
        administrateur = msg.sender;
    }

    // ==============================================
    //    CRÉATION ET GESTION DU SCRUTIN
    // ==============================================

    function creerScrutin(string memory question, string[] memory options, uint dureeHeures)
        public
        onlyAdmin // [F5] seule l'autorité administrative crée un scrutin
    {
        // [F5] Interdit d'écraser un scrutin en cours : il faut d'abord le clôturer
        //      (après sa date de fin) ou l'annuler.
        require(!scrutin.estActif, "Un scrutin est deja en cours");

        // [F10] Validation des paramètres
        require(bytes(question).length > 0, "Question vide");
        require(options.length >= MIN_OPTIONS, "Au moins 2 options");
        require(options.length <= MAX_OPTIONS, "Trop d'options");
        require(dureeHeures > 0, "Duree nulle");
        require(dureeHeures * 1 hours <= DUREE_MAX, "Duree trop longue");
        for (uint i = 0; i < options.length; i++) {
            require(bytes(options[i]).length > 0, "Option vide");
            for (uint j = 0; j < i; j++) {
                require(
                    keccak256(bytes(options[i])) != keccak256(bytes(options[j])),
                    "Option en double"
                );
            }
        }

        // [F6] Nouveau numéro de scrutin : compteurs, total et votes des électeurs
        //      repartent à zéro sans boucle de remise à zéro (et sans rien écraser).
        numeroScrutin += 1;
        estAnnule = false;

        scrutin.question = question;
        scrutin.options = options;
        scrutin.dateDebut = block.timestamp;
        scrutin.dateFin = block.timestamp + dureeHeures * 1 hours;
        scrutin.estActif = true;
        scrutin.createur = msg.sender;

        emit ScrutinCree(question, scrutin.dateDebut, scrutin.dateFin);
    }

    /// @notice Dépouillement final. Possible seulement APRÈS la date de fin, une seule fois.
    /// @dev Pas de onlyAdmin : une fois la date passée, n'importe qui peut déclencher la
    ///      clôture, le résultat est entièrement déterminé par les votes (clôture "automatique").
    function cloturerScrutin() public {
        // [F7] Plus de clôture anticipée, plus de double clôture.
        require(scrutin.estActif, "Le scrutin n'est pas actif");
        require(block.timestamp > scrutin.dateFin, "Le vote n'est pas termine");

        scrutin.estActif = false;

        // [F11] Gestion explicite de l'égalité et de l'absence de votes.
        uint n = numeroScrutin;
        uint indexGagnant = 0;
        uint maxVotes = 0;
        bool egalite = false;
        for (uint i = 0; i < scrutin.options.length; i++) {
            uint v = votesParOption[n][i];
            if (v > maxVotes) {
                maxVotes = v;
                indexGagnant = i;
                egalite = false;
            } else if (v == maxVotes) {
                egalite = true; // au moins deux options à égalité (ou aucun vote)
            }
        }

        resultatsFinaux[n] = ResultatFinalScrutin({
            estClos: true,
            egalite: egalite,
            indexGagnant: indexGagnant,
            nombreVotes: maxVotes
        });

        if (maxVotes == 0) {
            emit ResultatFinal("Aucun vote", 0, true);
        } else if (egalite) {
            emit ResultatFinal("Egalite", maxVotes, true);
        } else {
            emit ResultatFinal(scrutin.options[indexGagnant], maxVotes, false);
        }
    }

    /// @notice Ajoute des heures au scrutin en cours.
    function prolongerVote(uint nouvellesHeures) public onlyAdmin /* [F2] */ {
        // [F2] On ne peut prolonger que pendant le vote : impossible de rouvrir un vote
        //      terminé, de raccourcir le vote ou de le prolonger indéfiniment.
        require(_voteOuvert(), "Le vote n'est pas en cours");
        require(nouvellesHeures > 0, "Duree nulle");
        uint ancienneDateFin = scrutin.dateFin;
        uint nouvelleDateFin = ancienneDateFin + nouvellesHeures * 1 hours;
        require(nouvelleDateFin - scrutin.dateDebut <= DUREE_MAX, "Duree trop longue");

        scrutin.dateFin = nouvelleDateFin;
        emit VoteProlonge(ancienneDateFin, nouvelleDateFin);
    }

    // ==============================================
    //    INSCRIPTION DES ÉLECTEURS
    // ==============================================

    function inscrireElecteur(address compte) public onlyAdmin /* [F1] */ {
        require(compte != address(0), "Adresse nulle");
        require(!electeurs[compte].estInscrit, "Deja inscrit");
        // [F4] On ne remet plus aucun état de vote à zéro : scrutinVote est conservé.
        electeurs[compte].estInscrit = true;
        emit ElecteurInscrit(compte);
    }

    function desinscrireElecteur(address compte) public onlyAdmin /* [F3] */ {
        require(electeurs[compte].estInscrit, "Non inscrit");
        // [F3] Un électeur qui a déjà voté dans le scrutin en cours ne peut plus être
        //      désinscrit : son vote reste compté et son dossier reste cohérent.
        require(
            !(scrutin.estActif && electeurs[compte].scrutinVote == numeroScrutin),
            "A deja vote dans ce scrutin"
        );
        // [F3][F4] Plus de "delete" : seul estInscrit passe à faux, l'historique de vote reste.
        electeurs[compte].estInscrit = false;
        emit ElecteurDesinscrit(compte);
    }

    // ==============================================
    //    VOTE
    // ==============================================

    function voter(uint indexOption) public {
        require(scrutin.estActif, "Le scrutin n'est pas actif");
        require(block.timestamp >= scrutin.dateDebut, "Vote pas encore ouvert");
        require(block.timestamp <= scrutin.dateFin, "Vote ferme");
        require(electeurs[msg.sender].estInscrit, "Non inscrit");
        // [F3][F4] Le "a déjà voté" ne dépend plus d'un booléen qu'on peut effacer.
        require(electeurs[msg.sender].scrutinVote != numeroScrutin, "A deja vote");
        require(indexOption < scrutin.options.length, "Option invalide");

        // Effets avant tout (aucun appel externe ici, donc pas de ré-entrance possible)
        electeurs[msg.sender].scrutinVote = numeroScrutin;
        votesParOption[numeroScrutin][indexOption] += 1;
        totalParScrutin[numeroScrutin] += 1;

        // Transparence exigée par l'énoncé : l'historique des votes reste vérifiable.
        emit VoteExprime(msg.sender, indexOption);
    }

    // ==============================================
    //    CONSULTATION DES RÉSULTATS
    // ==============================================

    function obtenirResultat(uint indexOption) public view returns (uint) {
        return votesParOption[numeroScrutin][indexOption];
    }

    /// @notice Résultat d'un scrutin passé : rien n'est perdu quand un nouveau scrutin commence.
    function obtenirResultatScrutin(uint numero, uint indexOption) public view returns (uint) {
        return votesParOption[numero][indexOption];
    }

    /// @notice Total des voix du scrutin courant (remplace la variable publique d'origine).
    function totalVotes() public view returns (uint) {
        return totalParScrutin[numeroScrutin];
    }

    function aVote(address compte) public view returns (bool) {
        return numeroScrutin != 0 && electeurs[compte].scrutinVote == numeroScrutin;
    }

    function obtenirQuestion() public view returns (string memory) {
        return scrutin.question;
    }

    function obtenirOptions() public view returns (string[] memory) {
        return scrutin.options;
    }

    // ==============================================
    //    FONCTIONS ADMINISTRATEUR
    // ==============================================

    /// @notice Étape 1 du transfert : l'administrateur actuel propose un successeur.
    function modifierAdministrateur(address nouveauAdmin) public onlyAdmin /* [F9] */ {
        require(nouveauAdmin != address(0), "Adresse nulle");
        administrateurPropose = nouveauAdmin;
        emit AdministrateurPropose(administrateur, nouveauAdmin);
    }

    /// @notice Étape 2 : le successeur accepte. Évite de perdre l'administration
    ///         sur une adresse mal tapée.
    function accepterAdministration() public {
        require(msg.sender == administrateurPropose, "Pas l'administrateur propose");
        emit AdministrateurModifie(administrateur, msg.sender);
        administrateur = msg.sender;
        administrateurPropose = address(0);
    }

    function annulerScrutin() public onlyAdmin /* [F8] */ {
        require(scrutin.estActif, "Le scrutin n'est pas actif");
        // [F8] On ne peut pas "annuler" un vote déjà terminé pour cacher son résultat :
        //      après la date de fin, seule la clôture est possible.
        require(block.timestamp <= scrutin.dateFin, "Vote termine : cloturer");
        scrutin.estActif = false;
        estAnnule = true;
        emit ScrutinAnnule(numeroScrutin);
    }
}
