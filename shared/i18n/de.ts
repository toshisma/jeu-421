import { jpDe } from './zones/jackpot.de'; // jackpot du 421
import { fbDe } from './zones/feedback.de'; // boîte à idées
import { enligneDe } from './zones/enligne.de';
import { mpmodDe } from './zones/mpmod.de';
import { serieDe } from './zones/serie.de';
import { vieDe } from './zones/vie.de';
import { pokerDe } from './zones/poker.de';
import { rejeuDe } from './zones/rejeu.de';
import { courtisan2De } from './zones/courtisan2.de';
import { clubsDe } from './zones/clubs.de';
import { repuDe } from './zones/repu.de';
import { accueilDe } from './zones/accueil.de';
import { communDe } from './zones/commun.de';
import { cartesDe } from './zones/cartes.de';
import type { MessageKey } from './fr';
import { g421De } from './zones/jeu421.de';
import { fetesDe } from './zones/fetes.de';
import { calendarDe } from './zones/calendar.de';
import { tdcDe } from './zones/comptoirs.de';
import { chmDe } from './zones/camphome.de';
import { cdmDe } from './zones/campdm.de'; // campagne du Courtisan
import { cpmDe } from './zones/camppm.de'; // campagne du Poker menteur
import { ccfDe } from './zones/campcf.de';
import { thmDe } from './zones/theme.de'; // thème de la semaine, arrivage du mois

/** Textes allemands (« du », ton direct). Une clé absente s'affiche en français. */
export const de: Partial<Record<MessageKey, string>> = {
  ...mpmodDe,
  ...serieDe,
  ...vieDe,
  ...enligneDe,
  ...communDe,
  ...clubsDe,
  ...repuDe,
  ...accueilDe,
  ...(cartesDe as Partial<Record<MessageKey, string>>),
  ...(courtisan2De as Partial<Record<MessageKey, string>>),
  ...(pokerDe as Partial<Record<MessageKey, string>>),
  'common.back': 'Zurück', 'common.close': 'Schließen', 'common.cancel': 'Abbrechen', 'common.confirm': 'Bestätigen', 'common.backHome': 'Zurück zum Hauptmenü', 'common.menu': 'Menü',
  'lang.title': 'Sprache', 'lang.switch': 'Sprache', 'lang.note': "Gilt für das ganze Spiel.",
  'lang.frenchOnly': 'Bisher ist nur Der Höfling übersetzt. Die 421, Coups Fourrés, die Sammlung und der Shop sind auf Französisch.',
  'lang.homeBanner': 'Der Höfling (Farkle) auf Deutsch spielen', 'lang.homeSub': 'Der Rest der Seite ist auf Französisch', 'lang.homeGo': 'Spielen',
  'title.courtier': 'Der Höfling: Farkle online mit Freunden',
  'nav.home': 'Start', 'nav.friends': 'Freunde', 'nav.collection': 'Sammlung', 'nav.shop': 'Shop', 'nav.more': 'Mehr', 'nav.label': 'Navigation',
  'plus.sound': 'Ton', 'plus.settings': 'Einstellungen', 'plus.install': 'Installieren', 'plus.search': 'Suchen: Regeln, Einstellungen, Club…', 'plus.searchLabel': 'Im Menü suchen', 'plus.seen': 'neu',
  'plus.news': 'Neuigkeiten (v{v})', 'plus.newVersion': 'neue Version', 'plus.report': 'Problem melden', 'plus.follow': 'Folge uns', 'plus.privacy': 'Datenschutz',
  'plus.g.mine': 'Mein Spiel', 'plus.g.players': 'Spieler', 'plus.g.settings': 'Einstellungen und Konto', 'plus.g.games': 'Die Spiele',
  'plus.profile': 'Profil und Erfolge', 'plus.pass': 'Monatspass', 'plus.quests': 'Tagesaufgaben', 'plus.recap': 'Monatsrückblick', 'plus.referral': 'Freund einladen', 'plus.sandbox': 'Übungsbrett',
  'plus.messages': 'Nachrichten', 'plus.club': 'Club', 'plus.duels': 'Freunde herausfordern', 'plus.discord': 'Discord des Spiels', 'plus.stats': 'Statistiken', 'plus.myAccount': 'Mein Konto', 'plus.account': 'Konto',
  'plus.classic': '421 klassisch (Französisch)', 'plus.cf': 'Coups Fourrés (Französisch)', 'plus.courtier': 'Der Höfling (Farkle)',
  'gi.lead.421': 'Schönes Spiel!', 'gi.lead.cf': 'Schöne Kartenrunde!', 'gi.lead.courtisan': 'Schöne Runde Farkle!', 'gi.title': 'Ein Geschenk wartet auf dich',
  'gi.offer1': 'Erstelle ein kostenloses Konto: ', 'gi.offer2': '3 Würfelbeutel + 3 Kartenbooster', 'gi.offer3': ' geschenkt',
  'gi.perk1': 'Erweitere deine Würfel- und Kartensammlung', 'gi.perk2': 'Fortschritt auf all deinen Geräten gespeichert', 'gi.perk3': 'Online- und Ranglistenspiele, Turniere', 'gi.perk4': 'Freunde, Nachrichten und Groschen im Höfling',
  'gi.create': 'Konto erstellen', 'gi.fine': 'Kostenlos, ohne E-Mail-Adresse, in einer Minute.', 'gi.later': 'Später', 'gi.welcome': 'Willkommen, {user}!',
  'gi.both': '3 Würfelbeutel und 3 Booster warten auf dich', 'gi.bags': 'Deine Würfelbeutel warten auf dich', 'gi.packs': 'Deine 3 Booster warten auf dich',
  'gi.openAny': 'Öffne sie, wann du willst: Der Inhalt wird beim Öffnen zufällig gezogen.', 'gi.openBags': 'Meine Würfelbeutel öffnen', 'gi.openPacks': 'Meine 3 Booster öffnen', 'gi.keep': 'Deine Beutel bleiben in der Sammlung, deine Booster bei Coups Fourrés.',
  'ac.recoveryTitle': 'Wiederherstellungscode', 'ac.noted': 'Notiert', 'ac.recoveryWarn1': 'Schreib dir diesen Code auf und bewahre ihn sicher auf: Er ist ', 'ac.recoveryWarn2': 'die einzige Möglichkeit', 'ac.recoveryWarn3': ', dein Konto zurückzubekommen, wenn du dein Passwort vergisst (es gibt keine E-Mail-Adresse).',
  'ac.copy': 'Code kopieren', 'ac.copied': 'Code kopiert', 'ac.register': 'Konto erstellen', 'ac.login': 'Anmelden', 'ac.forgot': 'Passwort vergessen', 'ac.free': 'Kostenlos, ohne E-Mail-Adresse', 'ac.wait': 'Einen Moment…', 'ac.registerBtn': 'Mein Konto erstellen', 'ac.changePw': 'Passwort ändern', 'ac.tabs': 'Konto', 'ac.new': 'Neues Konto', 'ac.have': 'Ich habe ein Konto',
  'ac.perk1': 'Fortschritt auf all deinen Geräten gespeichert', 'ac.perk2': 'Ranglisten, Ligen, Clubs und Freunde', 'ac.perk3': 'Tische mit Einsatz und tägliche Turniere', 'ac.recoverHint': 'Gib deinen Benutzernamen, den Wiederherstellungscode von der Anmeldung und ein neues Passwort ein.',
  'ac.username': 'Benutzername', 'ac.usernamePh': '3 bis 20 Zeichen', 'ac.newPw': 'Neues Passwort', 'ac.pw': 'Passwort', 'ac.pwPh': 'Mindestens 8 Zeichen', 'ac.refCode': 'Empfehlungscode', 'ac.refHint': 'Optional: der Benutzername des Freundes, der dich eingeladen hat.', 'ac.refPh': 'Benutzername des Freundes',
  'ac.import': 'Fortschritt dieses Geräts übernehmen', 'ac.importHint': 'Level {level}, {coins} Münzen', 'ac.forgotQ': 'Passwort vergessen?', 'ac.backLogin': 'Zurück zur Anmeldung', 'ac.legal1': 'Mit dem Erstellen eines Kontos akzeptierst du die ', 'ac.legal2': 'Datenschutzerklärung', 'ac.legal3': '. Keine E-Mail-Adresse nötig. Du kannst auch ohne Konto spielen.',
  'chat.aria': 'Chat', 'chat.unread': 'Chat, {n} neue Nachrichten', 'chat.spectator': ' (Zuschauer)', 'chat.tableAria': 'Tisch-Chat', 'chat.muted': '🔇 Chat aus', 'chat.mute': '🔔 Chat ausschalten', 'chat.mutedInfo': 'Der Chat ist aus: Du siehst keine Nachrichten. Tippe auf „Chat aus“, um ihn wieder einzuschalten.', 'chat.empty': 'Noch keine Nachrichten. Sag Hallo zum Tisch!', 'chat.phSpec': 'Nachricht (als Zuschauer)…', 'chat.ph': 'Deine Nachricht…', 'chat.send': 'Senden',
  'inv.from': ' lädt dich an den Tisch ein', 'inv.courtier': ' des Höflings', 'alert.turn': '🎲 Du bist dran!', 'alert.body': 'Du bist mit Würfeln dran.',
  'dm.name': 'Der Höfling', 'dm.you': 'Du', 'dm.player': 'Spieler', 'dm.spectator': 'Zuschauer', 'dm.free': 'Gratis', 'dm.free.game': 'Kostenloses Spiel', 'dm.back': 'Zurück', 'dm.leave': 'Verlassen', 'dm.replay': 'Nochmal spielen', 'dm.rematch': 'Revanche', 'dm.join': 'Beitreten', 'dm.code': 'Tischcode', 'dm.codePh': 'CODE', 'dm.rulesTitle': 'Regeln des Höflings', 'dm.valuesTitle': 'Punktewertung', 'dm.values': 'Punkte',
  'dm.valuesNote': 'Vier Gleiche: das Doppelte von drei (vier 2er = 400). Fünf: nochmal das Doppelte (800), sechs: nochmal das Doppelte (1.600).',
  'dm.gift.aria': 'Tagesgeschenk: {n} Groschen', 'dm.gift.sub': 'Tagesgeschenk des Höflings', 'dm.stake.note': 'Einsätze in Groschen brauchen ein kostenloses Konto. Du spielst gratis.', 'dm.stake.empty': 'Kein Guthaben', 'dm.stake.ph': 'Eigener Einsatz (1 bis {max})', 'dm.stake.aria': 'Einsatz in Groschen', 'dm.stake.bal': 'Guthaben: {n}', 'dm.stake.have': 'Du hast {n} Groschen.', 'dm.stake.int': 'Eine ganze Zahl, mindestens 1.',
  'dm.hint.playing': '{name} spielt…', 'dm.hint.left': '{name} ist weg: Der Server spielt für ihn.', 'dm.hint.away': '{name} ist nicht verbunden…', 'dm.hint.think': '{name} überlegt…', 'dm.hint.youThink': 'Einen Moment…', 'dm.hint.first': 'Du fängst an: Wirf alle 6 Würfel.', 'dm.hint.turn': 'Du bist dran: Wirf alle 6 Würfel (oder wische über das Brett).', 'dm.hint.deadSel': 'Ein ausgewählter Würfel bringt keine Punkte.', 'dm.hint.tap': 'Tippe die Würfel an, die punkten, um sie beiseitezulegen.', 'dm.hint.winBank': 'Sichere die Punkte und gewinne das Spiel!',
  'dm.setAside': '{name} legt {n} {dice} beiseite', 'dm.die': 'Würfel', 'dm.dice': 'Würfel', 'dm.stopWatch': 'Nicht mehr zuschauen', 'dm.leaveGame': 'Spiel verlassen', 'dm.goal': 'Zielpunktzahl', 'dm.goalAria': 'Ziel: {n} Punkte', 'dm.pot': 'Pott des Spiels: Der Gewinner bekommt alles', 'dm.watching': 'Du schaust diesem Spiel zu', 'dm.lost': 'Verbindung verloren, verbinde neu…', 'dm.lead': 'in Führung', 'dm.off.left': 'weg', 'dm.off.away': 'abwesend',
  'dm.farkle': 'Farkle!', 'dm.farkle.youLose': 'Du verlierst {n} Punkte', 'dm.farkle.loses': '{name} verliert {n} Punkte', 'dm.farkle.noneYou': 'Kein Würfel bringt Punkte', 'dm.farkle.none': '{name}: kein Würfel bringt Punkte', 'dm.hot': 'Hot Dice!', 'dm.hotSub': 'Alle 6 Würfel gehen wieder los', 'dm.yourTurn': 'Du bist dran', 'dm.asideAria': 'In dieser Runde beiseitegelegte Würfel', 'dm.nothingAside': 'Nichts beiseitegelegt', 'dm.secs': '{n} Sekunden', 'dm.turn': 'Runde', 'dm.pickAll': 'Alle punktenden Würfel', 'dm.hotRoll': 'Hot Dice: alle 6 werfen', 'dm.reroll': 'Nochmal werfen', 'dm.rerollN': 'Nochmal werfen ({n} {dice})', 'dm.bank': 'Sichern', 'dm.rollAll': 'Alle 6 Würfel werfen', 'dm.emotes': 'Schnelle Reaktionen',
  'dm.end': 'Spielende', 'dm.won': 'Gewonnen!', 'dm.wins': '{name} gewinnt', 'dm.rankLine': 'beste Runde {best} · {n} Farkle{left}', 'dm.rankLeft': ' · weg', 'dm.potWon': 'Du gewinnst den Pott: ', 'dm.potLost': 'Einsatz verloren: ', 'dm.coins': '+{n} Münze{s}', 'dm.noReward': 'Keine Münzen oder XP für dieses Spiel (zu kurz, Tageslimit, Gast oder Spiel verlassen).', 'dm.bagsFound': '{n} Würfelbeutel gefunden!', 'dm.bagFound': 'Würfelbeutel gefunden!', 'dm.bag.acc': 'Ein zufälliger Würfel oder Effekt, für alle Spiele.', 'dm.bag.guest': 'Für dich aufbewahrt: Mit einem kostenlosen Konto kannst du ihn öffnen.', 'dm.open': 'Öffnen', 'dm.see': 'Ansehen', 'dm.quest': 'Tagesaufgabe erfüllt: {q}',
  'dm.quitAsk': 'Dieses Spiel verlassen?', 'dm.quitStake': 'Spiel verlassen? Der Server spielt für dich und du verlierst deinen Einsatz ({n} Groschen). Du kannst nichts mehr gewinnen, auch wenn du zurückkommst.', 'dm.quitFree': 'Spiel verlassen? Der Server spielt für dich. Du kannst vom Startbildschirm zurückkommen, solange es läuft.', 'dm.hostRematch': 'Der Gastgeber kann eine Revanche vorschlagen: Bleib am Tisch.', 'dm.sending': 'Senden…',
  'dm.share': 'Spiel Farkle mit mir im Höfling! Code: {code}', 'dm.copyPrompt': 'Kopieren:', 'dm.cantDo': 'Das geht nicht', 'dm.players': '{name} · {n}/{max} Spieler', 'dm.waitPlayers': 'Warte auf Spieler…', 'dm.waitReady': 'Warte, bis alle bereit sind…', 'dm.start': 'Spiel starten', 'dm.stakeEach': 'Einsatz {n} Groschen pro Person · Pott {pot}', 'dm.notReadyAny': 'Ich bin nicht bereit', 'dm.ready': 'Ich bin bereit', 'dm.stakeLine': 'Einsatz: {n} Groschen', 'dm.public': 'Öffentlicher Tisch', 'dm.invite': 'Nur auf Einladung', 'dm.codeWord': ' · Code ', 'dm.copied': 'Kopiert', 'dm.codeBtn': 'Code', 'dm.inviteBtn': 'Einladen', 'dm.linkBtn': 'Link', 'dm.me': ' (du)', 'dm.host': 'Gastgeber', 'dm.fillerBot': 'Computer · macht Platz', 'dm.botLevel': 'Computer · {level}', 'dm.offline': 'offline', 'dm.isReady': 'bereit', 'dm.notReady': 'nicht bereit', 'dm.remove': 'Entfernen', 'dm.kick': 'Rauswerfen', 'dm.freeSeats': '{n} freie Plätze: einladen', 'dm.bots': 'Computer', 'dm.addBot': 'Computer hinzufügen', 'dm.fill': 'Auffüllen', 'dm.settings': 'Einstellungen',
  't.quick': 'Schnell', 't.normal': 'Normal', 't.real': 'Klassisch', 'vis.invite': 'Nur auf Einladung', 'vis.inviteHint': 'Code oder Link', 'vis.public': 'Alle', 'vis.publicHint': 'Schnelles Spiel',
  'dm.stakePerPlayer': 'Einsatz pro Spieler', 'dm.needAccount': 'Einsätze brauchen ein Konto: Dein Tisch ist kostenlos.', 'dm.needAccount2': 'Einsätze brauchen ein Konto: Dein Tisch wird kostenlos sein.', 'dm.target': 'Zielpunktzahl: {n}', 'dm.stakeRule1': 'Einsatz: ', 'dm.stakeRule2': ' pro Spieler, der Gewinner bekommt alles', 'dm.yourBal': 'Dein Guthaben: {n} Groschen', 'dm.reconnect': 'Verbindung verloren, verbinde neu…',
  'dm.startIn': 'Start in {n} s', 'dm.startInSub': 'Wer bis dahin kommt, übernimmt den Platz eines Computers.', 'dm.seeking': 'Suche nach Spielern…', 'dm.seekingSub': 'Wenn niemand kommt, füllen Computer den Tisch in {n} s auf.', 'dm.quick': 'Schnelles Spiel', 'dm.quickWait': 'Warte auf Spieler.', 'dm.inviteFriends': 'Freunde einladen', 'dm.inviteSent': 'Einladung gesendet', 'dm.findTable': 'Tisch wird gesucht…', 'dm.reconnectTable': 'Verbinde neu mit dem Tisch…', 'dm.connecting': 'Verbindung…', 'dm.notStarted': 'Das Spiel hat noch nicht begonnen.',
  'dm.subTitle': 'Farkle · 2 bis 6 Spieler', 'dm.stakePlay': '{n} setzen und spielen', 'dm.sit': 'Platz nehmen', 'dm.opp': '{n} Gegner', 'dm.pointsW': '{n} Punkte', 'dm.potW': ' · Pott {n}', 'dm.freeW': ' · gratis', 'dm.quickSub': 'Einem offenen Gratis-Tisch beitreten oder einen eröffnen', 'dm.intro': 'Lege die punktenden Würfel beiseite, wirf die anderen nochmal… oder sichere, bevor du alles verlierst. ', 'dm.readRules': 'Regeln lesen', 'dm.groschenCta': 'Groschen, die Währung des Höflings', 'dm.groschenCtaS': 'Mit kostenlosem Konto: +{n} täglich und Einsätze', 'dm.groschenCta2': 'Mit kostenlosem Konto: +{n} täglich und Einsätze', 'dm.vsCpu': 'Gegen den Computer', 'dm.online26': 'Online (2 bis 6)', 'dm.opponents': 'Gegner', 'dm.change': 'Ändern', 'dm.oppCount': 'Anzahl der Gegner', 'dm.level': 'Stufe', 'dm.targetTitle': 'Zielpunktzahl', 'dm.stakeTitle': 'Einsatz', 'dm.soloStake1': 'Jeder Computer setzt ebenfalls {n}: Gewinne und du bekommst ', 'dm.soloStake2': '{n} Groschen', 'dm.soloStake3': '. Gewinnt ein Computer, verlierst du deinen Einsatz. Vom Server gespielt.', 'dm.resume': 'Spiel fortsetzen', 'dm.tableN': 'Tisch {code}', 'dm.joinCode': 'Mit Code beitreten', 'dm.openTable': 'Tisch eröffnen', 'dm.open2': 'Tisch eröffnen', 'dm.openSub': '2 bis 6 Spieler. Du kannst Freunde einladen und Computer hinzufügen.',
  'dm.history': 'Verlauf', 'dm.grHistory': '{n} Groschen: Verlauf', 'dm.bagsN': '{n} Würfelbeutel', 'dm.bag1': 'Ein Würfelbeutel', 'dm.toOpen': ' zum Öffnen', 'dm.kept': ' aufbewahrt', 'dm.bagsWon': 'Beim Spielen gewonnen. Öffne sie!', 'dm.bagsAcc': 'Erstelle ein Konto, um sie zu öffnen', 'dm.hero': 'Farkle mit 6 Würfeln: Behalte die 1er, die 5er und die Kombinationen… und sichere vor dem Farkle.', 'dm.purse': '{n} Groschen', 'dm.giftGot': 'Tagesgeschenk erhalten: +{n}. Das nächste morgen.', 'dm.giftNext': 'Tagesgeschenk: +{n} bei jedem täglichen Besuch.', 'dm.vsSub': '1 bis 3 Gegner · gratis oder mit Einsatz', 'dm.quickSub2': 'Ein offener Tisch, online', 'dm.tableSub': 'Mit Freunden, 2 bis 6', 'dm.stats': 'Statistiken', 'dm.gamesN': '{n} Spiel{s}', 'dm.yourGames': 'Deine Spiele', 'dm.rules': 'Regeln', 'dm.andValues': 'Und Punkte', 'dm.bagsTile': 'Würfelbeutel', 'dm.bagsSub': 'Beim Spielen zu gewinnen', 'dm.helpAria': 'Hilfeseiten', 'dm.help': 'Hilfeseiten', 'dm.help1': 'Farkle online spielen', 'dm.help2': 'Farkle-Regeln', 'dm.help3': 'KCD2-Würfelspiel',
  'dm.statsTitle': 'Deine Statistiken im Höfling', 'dm.st.games': 'Beendete Spiele', 'dm.st.wins': 'Siege', 'dm.st.best': 'Beste Runde', 'dm.st.pot': 'Größter Pott (Groschen)', 'dm.st.note1': 'Spiele gegen den Computer und online', 'dm.st.note2': ' (auf diesem Gerät; mit Konto folgen sie dir überallhin)', 'dm.st.note3': '. Jedes Spiel bringt auch Münzen (die Shop-Währung) und manchmal einen Würfelbeutel, wie bei 421 und Coups Fourrés.', 'dm.moves': 'Groschen-Verlauf', 'dm.noMoves': 'Noch keine Bewegungen.', 'dm.moveBal': 'Guthaben {n}', 'dm.moves20': 'Die letzten 20 Einträge. Spielwährung, kein echtes Geld.',
  'gr.cadeau': 'Tagesgeschenk', 'gr.mise': 'Einsatz', 'gr.gain': 'Pott gewonnen', 'gr.remboursement': 'Einsatz zurück', 'gr.admin': 'Anpassung',
  'dm.lv.debutant': 'Anfänger', 'dm.lv.habitue': 'Stammgast', 'dm.lv.fouine': 'Fuchs', 'dm.lh.debutant': 'Riskiert zu viel', 'dm.lh.habitue': 'Spielt vernünftig', 'dm.lh.fouine': 'Berechnet die Chancen',
  ...g421De,
  ...fetesDe,
  ...calendarDe,
  ...rejeuDe,
  ...tdcDe,
  ...chmDe,
  ...cdmDe,
  ...cpmDe,
  ...ccfDe,
  ...thmDe,
  ...fbDe,
  ...jpDe,
};
