const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const { applyTheme } = require("/mnt/skills/public/pptx/scripts/apply_theme.js");
const SIZES = require("./sizes.json");

const THEME = {
  name: "DemosVote",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "14213D", lt1: "FFFFFF", dk2: "334155", lt2: "EEF1F6",
    accent1: "FCA311", accent2: "D62828", accent3: "2A9D8F", accent4: "3A506B",
    accent5: "8D99AE", accent6: "E9C46A", hlink: "1D4ED8", folHlink: "6D28D9",
  },
};
const HEX = THEME.colors;
const OUT = process.argv[2] || "DemosVote_presentation.pptx";

async function icon(Comp, color) {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Comp, { color: "#" + color, size: 256 }));
  const buf = await sharp(Buffer.from(svg)).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
  pres.title = "DemosVote : audit et sécurisation d'un vote électronique";
  pres.author = "Mohamed Taher Belkadhi, Iheb Bani Hamad";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;
  const W = 13.333;

  // ---------- Layouts ----------
  pres.defineSlideMaster({
    title: "DARK",
    background: { color: C.text1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.0, w: 11.7, h: 1.4, fontFace: THEME.headFontFace, fontSize: 48, bold: true, color: C.background1, align: "left", valign: "bottom" }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.5, w: 11.7, h: 1.0, fontSize: 22, color: C.accent1, align: "left", valign: "top" }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "CONTENT",
    background: { color: C.background1 },
    margin: [0.5, 0.6, 0.6, 0.6],
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontFace: THEME.headFontFace, fontSize: 32, bold: true, color: C.text1, align: "left", valign: "middle" }, text: "" } },
      { text: { text: "DemosVote · audit et sécurisation", options: { x: 0.6, y: 7.0, w: 6, h: 0.3, fontSize: 10, color: C.accent5, isTextBox: true, margin: 0 } } },
    ],
    slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
  });

  const ic = {
    users: await icon(fa.FaUserCheck, HEX.dk1),
    one: await icon(fa.FaVoteYea, HEX.dk1),
    clock: await icon(fa.FaClock, HEX.dk1),
    eye: await icon(fa.FaEye, HEX.dk1),
    search: await icon(fa.FaSearch, HEX.lt1),
    bug: await icon(fa.FaBug, HEX.lt1),
    lock: await icon(fa.FaLock, HEX.lt1),
    flask: await icon(fa.FaFlask, HEX.lt1),
    shield: await icon(fa.FaUserShield, HEX.lt1),
    sybil: await icon(fa.FaUsers, HEX.lt1),
    secret: await icon(fa.FaUserSecret, HEX.lt1),
  };

  // fit an image in a box, centred, with a thin frame
  function cap(slide, file, x, y, w, h, caption) {
    const [pw, ph] = SIZES[file];
    const r = pw / ph;
    let iw = w, ih = w / r;
    if (ih > h) { ih = h; iw = h * r; }
    const ix = x + (w - iw) / 2, iy = y;
    slide.addImage({ path: "img/" + file, x: ix, y: iy, w: iw, h: ih, objectName: "Capture " + file, altText: caption || file,
      shadow: { type: "outer", angle: 90, blur: 6, offset: 2, color: "000000", opacity: 0.25 } });
    if (caption) slide.addText(caption, { x: x, y: iy + ih + 0.08, w: w, h: 0.32, fontSize: 11, italic: true, color: C.text2, align: "center", isTextBox: true, margin: 0, objectName: "Légende " + file });
  }
  function card(slide, x, y, w, h, fill) {
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill || C.background2 }, line: { type: "none" }, objectName: "Carte" });
  }
  function badge(slide, x, y, d, label, fill, img, tcol) {
    slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: "none" }, objectName: "Pastille " + label });
    if (img) slide.addImage({ data: img, x: x + d * 0.25, y: y + d * 0.25, w: d * 0.5, h: d * 0.5, objectName: "Icône " + label });
    else slide.addText(label, { x, y, w: d, h: d, align: "center", valign: "middle", fontSize: 18, bold: true, color: tcol || C.text1, isTextBox: true, margin: 0 });
  }
  const body = (t, o = {}) => Object.assign({ fontSize: 16, color: C.text2, isTextBox: true, valign: "top" }, o);

  // ===== Section : Présentation =====
  pres.addSection({ title: "Présentation" });

  // 1. Titre
  let s = pres.addSlide({ masterName: "DARK", sectionTitle: "Présentation" });
  s.addText("DemosVote", { placeholder: "title" });
  s.addText("Audit et sécurisation d'un contrat de vote électronique", { placeholder: "body" });
  s.addText("Projet blockchain · Solidity 0.8.20 · Remix et Foundry", { x: 0.8, y: 4.5, w: 11.7, h: 0.5, fontSize: 18, color: C.background1, isTextBox: true, margin: 0 });
  s.addText("Mohamed Taher BELKADHI  ·  Iheb BANI HAMAD", { x: 0.8, y: 6.2, w: 11.7, h: 0.5, fontSize: 16, color: C.accent5, isTextBox: true, margin: 0, objectName: "Noms du groupe" });
  s.addNotes("Personne A (30 s). Bonjour, nous présentons DemosVote, un contrat de vote électronique écrit en Solidity. Notre travail a consisté à l'auditer, à exploiter ses failles avec un contrat d'attaque, à écrire une version sécurisée, puis à prouver avec Foundry que chaque attaque échoue sur cette version. [Remplacer les crochets par vos noms et la date.]");

  // 2. Contexte
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Présentation" });
  s.addText("Ce que DemosVote doit garantir", { placeholder: "title" });
  const goals = [
    [ic.users, "Électeurs autorisés", "Seuls les électeurs inscrits par l'administrateur peuvent voter."],
    [ic.one, "Une voix par électeur", "Chaque adresse inscrite vote une seule fois par scrutin."],
    [ic.clock, "Clôture à la date prévue", "Le vote s'ouvre et se ferme aux dates fixées à la création."],
    [ic.eye, "Résultats publics", "Les chiffres sont lisibles par tous et ne peuvent pas être modifiés."],
  ];
  goals.forEach((g, i) => {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.7, 2.85, 4.4);
    badge(s, x + 0.95, 2.05, 0.95, g[1], C.accent1, g[0]);
    s.addText(g[1], body("", { x: x + 0.2, y: 3.25, w: 2.45, h: 0.8, fontSize: 19, bold: true, color: C.text1, align: "center", valign: "middle" }));
    s.addText(g[2], body("", { x: x + 0.25, y: 4.1, w: 2.35, h: 1.7, fontSize: 15, align: "center" }));
  });
  s.addText("Le contrat de l'énoncé promet ces quatre garanties. L'audit montre qu'aucune n'est réellement tenue.", body("", { x: 0.6, y: 6.3, w: 12.1, h: 0.5, fontSize: 15, italic: true }));
  s.addNotes("Personne A (1 min). Un vote électronique n'a de valeur que s'il respecte ces quatre règles : seuls les inscrits votent, une voix par personne, les dates sont respectées, et les résultats sont publics et intouchables. Sur une blockchain, le code est la seule garantie : s'il laisse passer une action interdite, personne ne peut l'arrêter. C'est pour ça qu'on a audité chaque fonction.");

  // 3. Méthode
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Présentation" });
  s.addText("Notre démarche en quatre étapes", { placeholder: "title" });
  const steps = [
    [ic.search, "1. Audit", "Lecture ligne par ligne du contrat : 13 failles classées par sévérité (OWASP SC Top 10)."],
    [ic.bug, "2. Attaque", "DemosVote_Attaquant.sol : une fonction par faille, qui l'exploite réellement."],
    [ic.lock, "3. Correction", "DemosVote_Securise.sol : mêmes fonctions, chaque faille corrigée et commentée [Fx]."],
    [ic.flask, "4. Preuve", "54 tests Foundry : l'attaque réussit sur l'original et échoue sur la version sécurisée."],
  ];
  steps.forEach((st, i) => {
    const x = 0.6 + i * 3.1;
    badge(s, x + 0.9, 1.7, 1.05, st[1], C.text1, st[0]);
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.35, y: 2.02, w: 0.65, h: 0.42, fill: { color: C.accent1 }, line: { type: "none" }, objectName: "Flèche" });
    s.addText(st[1], body("", { x: x, y: 2.95, w: 2.85, h: 0.55, fontSize: 20, bold: true, color: C.text1, align: "center" }));
    s.addText(st[2], body("", { x: x + 0.1, y: 3.55, w: 2.65, h: 1.8, fontSize: 15, align: "center" }));
  });
  card(s, 0.6, 5.6, 12.1, 1.0, C.background2);
  s.addText([{ text: "Remix ", options: { bold: true, color: C.text1 } }, { text: "pour observer une attaque pas à pas   ·   " }, { text: "Foundry ", options: { bold: true, color: C.text1 } }, { text: "pour la prouver de façon automatique et reproductible" }],
    body("", { x: 0.9, y: 5.6, w: 11.5, h: 1.0, valign: "middle", align: "center" }));
  s.addNotes("Personne A (1 min 30). On a suivi les quatre étapes de l'énoncé. D'abord l'audit manuel, fonction par fonction. Ensuite un contrat d'attaque qui exploite chaque faille. Puis une version sécurisée qui garde les mêmes noms de fonctions, pour que le même attaquant puisse viser les deux versions. Enfin des tests Foundry qui jouent chaque attaque contre les deux contrats.");

  // 4. Problème central
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Présentation" });
  s.addText("Le problème central : l'admin n'est jamais vérifié", { placeholder: "title" });
  s.addText("7", { x: 0.6, y: 1.7, w: 3.6, h: 1.8, fontSize: 120, bold: true, color: C.accent2, align: "center", valign: "middle", isTextBox: true, margin: 0, fontFace: THEME.headFontFace });
  s.addText("failles sur 13 viennent de ce seul oubli", body("", { x: 0.6, y: 3.5, w: 3.6, h: 0.9, fontSize: 20, bold: true, color: C.text1, align: "center" }));
  s.addText("F1, F2, F3, F5, F7, F8, F9", body("", { x: 0.6, y: 4.4, w: 3.6, h: 0.5, fontSize: 16, align: "center", color: C.accent2 }));
  const code = [
    "address public administrateur;            // l. 28",
    "",
    "constructor() {",
    "    administrateur = msg.sender;          // écrit ici...",
    "}",
    "",
    "function modifierAdministrateur(address nouveauAdmin) public {",
    "    administrateur = nouveauAdmin;         // ...jamais vérifié",
    "}",
    "",
    "function inscrireElecteur(address compte) public { ... }",
    "function prolongerVote(uint nouvellesHeures) public { ... }",
  ].join("\n");
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.6, y: 1.6, w: 8.1, h: 4.4, rectRadius: 0.12, fill: { color: C.text1 }, line: { type: "none" }, objectName: "Bloc de code" });
  s.addText(code, { x: 4.85, y: 1.8, w: 7.7, h: 4.0, fontFace: "Courier New", fontSize: 14, color: C.background1, isTextBox: true, valign: "top", margin: 0 });
  s.addText("Aucune fonction ne teste msg.sender == administrateur : il manque un modificateur onlyAdmin.", body("", { x: 4.6, y: 6.15, w: 8.1, h: 0.6, fontSize: 15, italic: true }));
  s.addNotes("Personne A (1 min 30). La variable administrateur existe, elle est remplie dans le constructeur, mais aucune fonction ne vérifie qui l'appelle. Résultat : n'importe quelle adresse peut inscrire des électeurs, changer la date de fin, effacer un électeur, recréer le scrutin, le clôturer, l'annuler, ou même devenir administrateur. Ce seul oubli explique 7 failles sur 13.");

  // 5. Les 13 failles
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Présentation" });
  s.addText("Les 13 failles de l'audit", { placeholder: "title" });
  const sev = [["6", "critiques", C.accent2], ["3", "élevées", C.accent1], ["3", "moyennes", C.accent6], ["1", "mineure", C.accent5]];
  sev.forEach((v, i) => {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.45, 2.85, 1.0);
    s.addText(v[0], { x: x + 0.2, y: 1.45, w: 0.9, h: 1.0, fontSize: 40, bold: true, color: v[2], valign: "middle", isTextBox: true, margin: 0, fontFace: THEME.headFontFace });
    s.addText(v[1], body("", { x: x + 1.1, y: 1.45, w: 1.6, h: 1.0, fontSize: 18, valign: "middle", color: C.text1 }));
  });
  const fl = [
    ["F1", "Inscription par n'importe qui", "Critique"], ["F2", "Date de fin modifiable par tous", "Critique"],
    ["F3", "Désinscription même après le vote", "Critique"], ["F4", "Double vote par réinscription", "Critique"],
    ["F5", "Scrutin en cours écrasé", "Critique"], ["F6", "Remise à zéro incomplète", "Élevée"],
    ["F7", "Clôture anticipée et répétée", "Élevée"], ["F8", "Annulation par n'importe qui", "Élevée"],
    ["F9", "Prise de l'administration", "Critique"], ["F10", "Scrutin sans option, clôture impossible", "Moyenne"],
    ["F11", "Gagnant faux (égalité, aucun vote)", "Moyenne"], ["F12", "Choix de chaque électeur visible", "Moyenne"],
    ["F13", "Aucune trace des actions sensibles", "Mineure"],
  ];
  const sevColor = { "Critique": C.accent2, "Élevée": C.accent1, "Moyenne": C.accent4, "Mineure": C.accent5 };
  const row = (r) => [
    { text: r[0], options: { bold: true, color: C.text1 } },
    { text: r[1], options: { color: C.text2 } },
    { text: r[2], options: { bold: true, color: sevColor[r[2]] } },
  ];
  const hdr = ["N°", "Faille", "Sévérité"].map((t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 } } }));
  const tOpt = (x) => ({ x, y: 2.75, w: 5.95, colW: [0.65, 3.9, 1.4], fontSize: 13, rowH: 0.48, border: { type: "solid", pt: 0.5, color: "D5DAE3" }, valign: "middle", margin: [0, 0.08, 0, 0.08] });
  s.addTable([hdr, ...fl.slice(0, 7).map(row)], tOpt(0.6));
  s.addTable([hdr, ...fl.slice(7).map(row)], tOpt(6.75));
  s.addNotes("Personne B (1 min). Voici les 13 failles trouvées, numérotées comme dans l'énoncé. Six sont critiques parce qu'elles permettent de fausser le résultat : électeurs fantômes, double vote, scrutin remplacé, prise de l'administration. Les élevées bloquent ou faussent la clôture. Les moyennes et la mineure touchent la validation, le calcul du gagnant, la confidentialité et la traçabilité.");

  // ===== Section : Démonstrations =====
  pres.addSection({ title: "Démonstrations" });

  // 6. F4
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Démonstrations" });
  s.addText("Démo 1 · Le double vote (F4)", { placeholder: "title" });
  const f4 = [
    ["1", "inscrireElecteur(lui-même) remet aVote à false"],
    ["2", "voter(2) : la voix est comptée"],
    ["3", "Le contrat d'attaque recommence dix fois"],
  ];
  f4.forEach((t, i) => {
    badge(s, 0.6, 1.65 + i * 1.05, 0.65, t[0], C.accent1);
    s.addText(t[1], body("", { x: 1.45, y: 1.65 + i * 1.05, w: 3.4, h: 0.85, fontSize: 16, valign: "middle", color: C.text1 }));
  });
  card(s, 0.6, 4.95, 4.25, 1.55, C.text1);
  s.addText([{ text: "10 voix", options: { fontSize: 36, bold: true, color: C.accent1, breakLine: true } }, { text: "avec une seule adresse : obtenirResultat(2) = 10", options: { fontSize: 14, color: C.background1 } }],
    { x: 0.85, y: 5.0, w: 3.8, h: 1.45, isTextBox: true, valign: "middle", margin: 0 });
  cap(s, "T3_trace_F4_vulnerable.png", 5.15, 1.45, 7.55, 5.0, "Trace Foundry de l'attaque sur le contrat d'origine (extrait)");
  s.addNotes("Personne B (2 min). C'est la faille la plus parlante. inscrireElecteur remet aVote à false. Le contrat d'attaque s'inscrit, vote, se réinscrit, revote, dix fois de suite. À droite, la trace Foundry montre la séquence inscription, vote, inscription, vote, et à la fin obtenirResultat(2) renvoie 10. Démo en direct possible : forge test --match-test test_F4 -vv. Correction : on retient le numéro du scrutin où l'électeur a voté (scrutinVote), et l'inscription ne touche jamais ce champ.");

  // 7. F5
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Démonstrations" });
  s.addText("Démo 2 · Réécrire l'élection en cours (F5)", { placeholder: "title" });
  const f5 = [
    ["1", "Alice vote pour l'option 0"],
    ["2", "Le pirate appelle creerScrutin(\"Question du pirate\", [\"Oui\", \"Non\"])"],
    ["3", "La question est remplacée, la voix d'Alice passe à 0, mais totalVotes vaut toujours 1"],
    ["4", "Alice ne peut plus revoter : « A deja vote »"],
  ];
  f5.forEach((t, i) => {
    badge(s, 0.6, 1.6 + i * 1.12, 0.6, t[0], C.accent1);
    s.addText(t[1], body("", { x: 1.35, y: 1.5 + i * 1.12, w: 3.5, h: 0.95, fontSize: 15, valign: "middle", color: C.text1 }));
  });
  s.addText("Avec F7, il clôture ensuite le vote au moment qui l'arrange.", body("", { x: 0.6, y: 6.05, w: 4.25, h: 0.7, fontSize: 14, italic: true }));
  cap(s, "T13_F5_vulnerable.png", 5.15, 1.45, 7.55, 5.0, "Trace Foundry : le scrutin en cours est remplacé par le pirate");
  s.addNotes("Personne B (1 min 30). Ici le pirate ne triche pas sur les voix, il change la question. creerScrutin n'a aucun contrôle : il écrase la question et les options d'un vote en cours. Les compteurs repartent à zéro mais pas totalVotes, et Alice est bloquée car son aVote reste vrai. Combiné avec F7, il peut aussi clôturer le vote dès que son option est en tête.");

  // 8. Autres failles critiques
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Démonstrations" });
  s.addText("Les autres failles critiques, prouvées par les tests", { placeholder: "title" });
  const oth = [
    ["F1", "Électeurs fantômes", "Le pirate inscrit trois adresses à lui, qui votent toutes : obtenirResultat(1) = 3."],
    ["F2", "Vote rouvert", "Après la date de fin, prolongerVote(1000) rouvre le vote et Alice peut voter."],
    ["F3", "Électeur effacé", "desinscrireElecteur efface le dossier d'un électeur qui a voté ; sa voix reste comptée."],
    ["F9", "Administration volée", "modifierAdministrateur(pirate) réussit : administrateur() renvoie le contrat d'attaque."],
  ];
  oth.forEach((o, i) => {
    const x = 0.6 + (i % 2) * 6.15, y = 1.55 + Math.floor(i / 2) * 2.5;
    card(s, x, y, 5.95, 2.25);
    badge(s, x + 0.3, y + 0.35, 0.95, o[0], C.accent2, null, C.background1);
    s.addText(o[1], body("", { x: x + 1.5, y: y + 0.3, w: 4.2, h: 0.55, fontSize: 19, bold: true, color: C.text1 }));
    s.addText(o[2], body("", { x: x + 1.5, y: y + 0.85, w: 4.2, h: 1.25, fontSize: 15 }));
  });
  s.addText("Captures des traces : annexes A1 à A4.", body("", { x: 0.6, y: 6.55, w: 8, h: 0.4, fontSize: 12, italic: true, color: C.accent5 }));
  s.addNotes("Personne B (1 min 30). Les quatre autres failles critiques. F1 : le pirate s'inscrit et inscrit des complices, attaque Sybil. F2 : il change la date de fin, même après la clôture. F3 : il efface un électeur après son vote, le vote reste compté mais le dossier disparaît. F9 : il devient administrateur. Chaque cas a son test et sa capture en annexe si le jury demande à voir.");

  // ===== Section : Corrections =====
  pres.addSection({ title: "Corrections" });

  // 9. Corrections clés
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Corrections" });
  s.addText("Les corrections clés de DemosVote_Securise.sol", { placeholder: "title" });
  const fixes = [
    ["onlyAdmin sur toutes les fonctions d'administration", "F1, F2, F3, F5, F8, F9"],
    ["scrutinVote (numéro du scrutin) au lieu du booléen aVote", "F3, F4"],
    ["Numéro de scrutin : résultats rangés par scrutin, rien n'est écrasé", "F5, F6"],
    ["Clôture seulement après dateFin, une seule fois", "F7, F11"],
    ["Validation des paramètres (question, 2 à 20 options, durée)", "F10"],
    ["Transfert d'administration en deux étapes, adresse nulle refusée", "F9"],
    ["Un événement pour chaque action sensible", "F13"],
  ];
  const fh = ["Correction", "Failles corrigées"].map((t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 } } }));
  s.addTable([fh, ...fixes.map((f) => [{ text: f[0], options: { color: C.text1 } }, { text: f[1], options: { bold: true, color: C.accent3 } }])],
    { x: 0.6, y: 1.5, w: 7.8, colW: [5.7, 2.1], fontSize: 15, rowH: 0.6, border: { type: "solid", pt: 0.5, color: "D5DAE3" }, valign: "middle", margin: [0, 0.1, 0, 0.1] });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.7, y: 1.5, w: 4.0, h: 4.8, rectRadius: 0.12, fill: { color: C.text1 }, line: { type: "none" }, objectName: "Bloc de code" });
  s.addText("modifier onlyAdmin() {\n  require(\n    msg.sender == administrateur,\n    \"Reserve a l'administrateur\"\n  );\n  _;\n}", { x: 8.9, y: 1.7, w: 3.7, h: 3.0, fontFace: "Courier New", fontSize: 12, color: C.background1, isTextBox: true, margin: 0, valign: "top" });
  s.addText("Une ligne suffit pour fermer six failles d'un coup.", { x: 8.9, y: 3.7, w: 3.6, h: 1.2, fontSize: 15, italic: true, color: C.accent1, isTextBox: true, margin: 0, valign: "top" });
  s.addNotes("Personne A (1 min 30). La correction principale est le modificateur onlyAdmin : il vérifie que l'appelant est l'administrateur avant d'exécuter la fonction, ce qui ferme F1, F2, F3, F5, F8 et F9. Pour le double vote, on ne garde plus un booléen que l'inscription peut remettre à zéro, mais le numéro du scrutin où l'électeur a voté. La clôture reste ouverte à tous, mais seulement après la date de fin : peu importe qui la déclenche, le résultat est calculé à partir des votes. Dans le code, chaque correction est marquée [F1], [F2], etc.");

  // 10. Avant / après
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Corrections" });
  s.addText("Avant / après : les attaques critiques", { placeholder: "title" });
  const ba = [
    ["F1", "Inscrire des électeurs fantômes", "« Reserve a l'administrateur »"],
    ["F2", "Rouvrir un vote terminé", "« Le vote n'est pas en cours »"],
    ["F3", "Effacer un électeur qui a voté", "« A deja vote dans ce scrutin »"],
    ["F4", "Voter dix fois avec une adresse", "« Reserve a l'administrateur »"],
    ["F5", "Remplacer la question en cours", "« Reserve a l'administrateur »"],
    ["F9", "Prendre l'administration", "« Reserve a l'administrateur »"],
  ];
  const bh = ["", "Attaque", "Contrat d'origine", "Version sécurisée (revert)"].map((t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 } } }));
  s.addTable([bh, ...ba.map((r) => [
    { text: r[0], options: { bold: true, color: C.text1 } },
    { text: r[1], options: { color: C.text1 } },
    { text: "Réussie", options: { bold: true, color: C.accent2 } },
    { text: r[2], options: { bold: true, color: C.accent3 } },
  ])], { x: 0.6, y: 1.5, w: 12.1, colW: [0.8, 4.4, 2.4, 4.5], fontSize: 16, rowH: 0.62, border: { type: "solid", pt: 0.5, color: "D5DAE3" }, valign: "middle", margin: [0, 0.12, 0, 0.12] });
  s.addText("Même contrat d'attaque, mêmes appels : seule la cible change. Les 13 failles ont leur test de rejet (33 tests côté sécurisé).", body("", { x: 0.6, y: 6.05, w: 12.1, h: 0.6, fontSize: 15, italic: true }));
  s.addNotes("Personne A (1 min). Le même contrat d'attaque, avec les mêmes appels, vise les deux versions. Sur l'original, chaque attaque réussit. Sur la version sécurisée, chaque transaction est annulée avec un message précis. Pour F4, l'attaque échoue dès la première étape, car le pirate ne peut plus s'inscrire lui-même.");

  // 11. Captures sécurisé
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Corrections" });
  s.addText("La même attaque, rejetée par la version sécurisée", { placeholder: "title" });
  cap(s, "T4_trace_F4_securise.png", 0.6, 1.5, 5.9, 4.6, "F4 : le double vote échoue dès l'inscription");
  cap(s, "T14_F5_securise.png", 6.8, 1.5, 5.9, 4.6, "F5 : impossible de remplacer le scrutin, même pour l'admin");
  s.addNotes("Personne A (1 min). Deux traces côté sécurisé. À gauche, l'attaque F4 : le premier appel inscrireElecteur est annulé avec « Reserve a l'administrateur », donc aucun vote n'a lieu. À droite, F5 : le pirate est refusé, et même l'administrateur ne peut pas créer un nouveau scrutin tant que le précédent est en cours ; la question reste « Qui sera delegue ? ».");

  // ===== Section : Preuves =====
  pres.addSection({ title: "Preuves" });

  // 12. Preuves Foundry
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Preuves" });
  s.addText("Les preuves Foundry : 54 tests verts", { placeholder: "title" });
  const st = [["54", "tests verts"], ["21", "attaques réussies sur l'original"], ["33", "rejets et garanties sur la version sécurisée"], ["100 %", "des lignes couvertes"]];
  st.forEach((v, i) => {
    const x = 0.6 + i * 3.08;
    card(s, x, 1.45, 2.85, 1.35);
    s.addText(v[0], { x: x + 0.15, y: 1.5, w: 2.55, h: 0.7, fontSize: 34, bold: true, color: i === 1 ? C.accent2 : C.accent3, align: "center", isTextBox: true, margin: 0, fontFace: THEME.headFontFace });
    s.addText(v[1], body("", { x: x + 0.15, y: 2.2, w: 2.55, h: 0.55, fontSize: 13, align: "center" }));
  });
  cap(s, "T2_tests_securise.png", 0.6, 3.05, 5.2, 3.35, "forge test sur la version sécurisée : 33 tests verts");
  cap(s, "T6_couverture.png", 6.1, 3.05, 6.6, 2.4, "forge coverage : 100 % des lignes et des fonctions");
  s.addText("Un test de fuzzing vérifie aussi, sur 256 essais aléatoires, que la somme des résultats égale le total des voix.", body("", { x: 6.1, y: 5.75, w: 6.6, h: 0.7, fontSize: 14, italic: true }));
  s.addNotes("Personne B (1 min 30). Foundry rend tout ça reproductible : 54 tests, tous verts. Attention à la lecture : sur le contrat vulnérable, un test vert veut dire que l'attaque a réussi ; sur le contrat sécurisé, il veut dire que la transaction a bien été annulée avec le bon message. Toutes les lignes des contrats sont exécutées par les tests. Le test de fuzzing tire des scénarios au hasard et vérifie que la somme des résultats est toujours égale au total des voix. Les branches ne sont pas couvertes à 100 % : si on vous le demande, les chiffres de couverture des branches sont plus bas, c'est normal pour les nombreux require.");

  // 13. Remix
  s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Preuves" });
  s.addText("Dans Remix : les trois contrats compilent en 0.8.20", { placeholder: "title" });
  cap(s, "R00_compilation.png", 0.6, 1.45, 7.6, 4.9, "Remix IDE : compilateur 0.8.20, EVM Shanghai, compilation réussie");
  card(s, 8.5, 1.45, 4.2, 4.9);
  s.addText("Pour la démo en direct", body("", { x: 8.75, y: 1.65, w: 3.8, h: 0.5, fontSize: 19, bold: true, color: C.text1 }));
  s.addText([
    { text: "Account 1 déploie DemosVote, crée le scrutin et inscrit un électeur", options: { bullet: true, breakLine: true } },
    { text: "Account 2 déploie DemosVote_Attaquant avec l'adresse du contrat", options: { bullet: true, breakLine: true } },
    { text: "attaqueF4_doubleVote(2, 5), puis obtenirResultat(2) = 5", options: { bullet: true, breakLine: true } },
    { text: "Même scénario sur DemosVoteSecurise : transaction rouge, « Reserve a l'administrateur »", options: { bullet: true } },
  ], body("", { x: 8.75, y: 2.25, w: 3.8, h: 3.9, fontSize: 14, paraSpaceAfter: 8 }));
  s.addNotes("Personne B (1 min). Remix sert à montrer une attaque en direct, transaction par transaction. Les trois fichiers compilent avec solc 0.8.20. Le pas à pas complet est dans docs/remix.md : Account 1 joue l'administrateur, Account 2 le pirate. Si vous faites la démo en direct, préparez l'onglet à l'avance. [Vous pouvez remplacer cette capture par vos propres captures Remix des attaques.]");

  // 14. Limites et conclusion
  s = pres.addSlide({ masterName: "DARK", sectionTitle: "Preuves" });
  s.addText("Limites et conclusion", { x: 0.8, y: 0.5, w: 11.7, h: 0.9, fontSize: 36, bold: true, color: C.background1, isTextBox: true, margin: 0, fontFace: THEME.headFontFace });
  const lim = [
    [ic.shield, "Confiance dans l'admin", "Il choisit les inscrits et peut prolonger ou annuler. Pistes : multisignature, délai (timelock)."],
    [ic.sybil, "Une voix par adresse", "Pas par personne : l'unicité dépend de la vérification d'identité de l'autorité."],
    [ic.secret, "Secret du vote", "Le choix est visible dans la transaction. Piste : engagement puis révélation (commit-reveal)."],
  ];
  lim.forEach((l, i) => {
    const x = 0.8 + i * 3.95;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.6, w: 3.65, h: 3.2, rectRadius: 0.12, fill: { color: C.accent4 }, line: { type: "none" }, objectName: "Carte limite" });
    badge(s, x + 0.25, 1.85, 0.75, l[1], C.accent1, l[0]);
    s.addText(l[1], { x: x + 1.15, y: 1.85, w: 2.35, h: 0.75, fontSize: 18, bold: true, color: C.background1, valign: "middle", isTextBox: true, margin: 0 });
    s.addText(l[2], { x: x + 0.25, y: 2.8, w: 3.15, h: 1.85, fontSize: 15, color: C.background1, isTextBox: true, margin: 0, valign: "top" });
  });
  s.addText([
    { text: "Ce que nous retenons", options: { bold: true, color: C.accent1, fontSize: 20, breakLine: true } },
    { text: "Un seul contrôle d'accès oublié suffit à fausser une élection entière. Écrire l'attaque avant la correction, puis la rejouer dans un test, transforme un audit en preuve.", options: { color: C.background1, fontSize: 16 } },
  ], { x: 0.8, y: 5.1, w: 11.7, h: 1.6, isTextBox: true, margin: 0, valign: "top" });
  s.addNotes("Personne A et B (1 min 30). Trois limites restent, même dans la version sécurisée. L'administrateur garde du pouvoir : une multisignature ou un délai limiteraient l'abus. Le contrat garantit une voix par adresse, pas par personne. Et le vote n'est pas secret, car l'argument de voter() est public ; il faudrait un schéma engagement puis révélation, ce qui contredit l'exigence de chiffres visibles pendant le scrutin. [Adaptez « Ce que nous retenons » avec vos propres mots.]");

  // 15. Questions
  s = pres.addSlide({ masterName: "DARK", sectionTitle: "Preuves" });
  s.addText("Merci, place aux questions", { placeholder: "title" });
  s.addText("Code, tests et rapport : dépôt Git du projet DemosVote", { placeholder: "body" });
  s.addNotes("Questions probables : Pourquoi pas OpenZeppelin Ownable ? On garde les noms de l'énoncé, avec un transfert en deux étapes équivalent à Ownable2Step. Ré-entrance ? Non, voter() ne fait aucun appel externe. Dépassement d'entier ? Non, Solidity 0.8 vérifie les calculs et la durée est bornée à 30 jours. Plusieurs adresses par personne ? Le contrat garantit une voix par adresse ; l'unicité des personnes dépend de l'autorité.");

  // ===== Annexes =====
  pres.addSection({ title: "Annexes" });
  const ann = [
    ["A1 · F1 Électeurs fantômes", "T7_F1_vulnerable.png", "Original : trois fantômes inscrits votent", "T8_F1_securise.png", "Sécurisé : « Reserve a l'administrateur »"],
    ["A2 · F2 Vote rouvert après la fin", "T9_F2_vulnerable.png", "Original : prolongerVote rouvre le vote", "T10_F2_securise.png", "Sécurisé : « Le vote n'est pas en cours »"],
    ["A3 · F3 Électeur effacé après son vote", "T11_F3_vulnerable.png", "Original : dossier effacé, voix gardée", "T12_F3_securise.png", "Sécurisé : refusé même pour l'admin"],
    ["A4 · F9 Prise de l'administration", "T15_F9_vulnerable.png", "Original : le pirate devient administrateur", "T5_trace_F9_securise.png", "Sécurisé : refusé, adresse nulle refusée"],
  ];
  ann.forEach((a) => {
    const sl = pres.addSlide({ masterName: "CONTENT", sectionTitle: "Annexes" });
    sl.addText(a[0], { placeholder: "title" });
    cap(sl, a[1], 0.6, 1.45, 5.95, 4.95, a[2]);
    cap(sl, a[3], 6.75, 1.45, 5.95, 4.95, a[4]);
    sl.addNotes("Annexe à montrer seulement si le jury demande une preuve. À gauche la trace du test sur le contrat d'origine (l'attaque réussit), à droite la même attaque sur la version sécurisée (revert avec le message affiché).");
  });

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("written", OUT);
})();
