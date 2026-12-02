import { jpNl } from './zones/jackpot.nl'; // jackpot du 421
import { fbNl } from './zones/feedback.nl'; // boîte à idées
import { enligneNl } from './zones/enligne.nl';
import { mpmodNl } from './zones/mpmod.nl';
import { serieNl } from './zones/serie.nl';
import { vieNl } from './zones/vie.nl';
import { pokerNl } from './zones/poker.nl';
import { rejeuNl } from './zones/rejeu.nl';
import { courtisan2Nl } from './zones/courtisan2.nl';
import { clubsNl } from './zones/clubs.nl';
import { repuNl } from './zones/repu.nl';
import { accueilNl } from './zones/accueil.nl';
import { communNl } from './zones/commun.nl';
import { cartesNl } from './zones/cartes.nl';
import type { MessageKey } from './fr';
import { g421Nl } from './zones/jeu421.nl';
import { fetesNl } from './zones/fetes.nl';
import { calendarNl } from './zones/calendar.nl';
import { tdcNl } from './zones/comptoirs.nl';
import { chmNl } from './zones/camphome.nl';
import { cdmNl } from './zones/campdm.nl'; // campagne du Courtisan
import { cpmNl } from './zones/camppm.nl'; // campagne du Poker menteur
import { ccfNl } from './zones/campcf.nl';
import { thmNl } from './zones/theme.nl'; // thème de la semaine, arrivage du mois

/** Textes néerlandais (« je », ton direct). Une clé absente s'affiche en français. */
export const nl: Partial<Record<MessageKey, string>> = {
  ...mpmodNl,
  ...serieNl,
  ...vieNl,
  ...enligneNl,
  ...communNl,
  ...clubsNl,
  ...repuNl,
  ...accueilNl,
  ...(cartesNl as Partial<Record<MessageKey, string>>),
  ...(courtisan2Nl as Partial<Record<MessageKey, string>>),
  ...(pokerNl as Partial<Record<MessageKey, string>>),
  'common.back': 'Terug', 'common.close': 'Sluiten', 'common.cancel': 'Annuleren', 'common.confirm': 'Bevestigen', 'common.backHome': 'Terug naar het hoofdmenu', 'common.menu': 'Menu',
  'lang.title': 'Taal', 'lang.switch': 'Taal', 'lang.note': "Geldt voor het hele spel.",
  'lang.frenchOnly': 'Voorlopig is alleen De Hoveling vertaald. De 421, Coups Fourrés, de collectie en de winkel zijn in het Frans.',
  'lang.homeBanner': 'Speel De Hoveling (Farkle) in het Nederlands', 'lang.homeSub': 'De rest van de site is in het Frans', 'lang.homeGo': 'Spelen',
  'title.courtier': 'De Hoveling: Farkle online met vrienden',
  'nav.home': 'Home', 'nav.friends': 'Vrienden', 'nav.collection': 'Collectie', 'nav.shop': 'Winkel', 'nav.more': 'Meer', 'nav.label': 'Navigatie',
  'plus.sound': 'Geluid', 'plus.settings': 'Instellingen', 'plus.install': 'Installeren', 'plus.search': 'Zoeken: regels, instellingen, club…', 'plus.searchLabel': 'Zoeken in het menu', 'plus.seen': 'nieuw',
  'plus.news': 'Nieuw (v{v})', 'plus.newVersion': 'nieuwe versie', 'plus.report': 'Probleem melden', 'plus.follow': 'Volg ons', 'plus.privacy': 'Privacy',
  'plus.g.mine': 'Mijn spel', 'plus.g.players': 'Spelers', 'plus.g.settings': 'Instellingen en account', 'plus.g.games': 'De spellen',
  'plus.profile': 'Profiel en prestaties', 'plus.pass': 'Maandpas', 'plus.quests': 'Dagopdrachten', 'plus.recap': 'Maandoverzicht', 'plus.referral': 'Vriend uitnodigen', 'plus.sandbox': 'Oefenbak',
  'plus.messages': 'Berichten', 'plus.club': 'Club', 'plus.duels': 'Vrienden uitdagen', 'plus.discord': 'Discord van het spel', 'plus.stats': 'Statistieken', 'plus.myAccount': 'Mijn account', 'plus.account': 'Account',
  'plus.classic': '421 klassiek (Frans)', 'plus.cf': 'Coups Fourrés (Frans)', 'plus.courtier': 'De Hoveling (Farkle)',
  'gi.lead.421': 'Mooi potje!', 'gi.lead.cf': 'Mooi kaartpotje!', 'gi.lead.courtisan': 'Mooi potje Farkle!', 'gi.title': 'Er ligt een cadeau voor je klaar',
  'gi.offer1': 'Maak een gratis account: ', 'gi.offer2': '3 dobbelzakjes + 3 kaartboosters', 'gi.offer3': ' cadeau',
  'gi.perk1': 'Breid je dobbelsteen- en kaartcollectie uit', 'gi.perk2': 'Voortgang bewaard op al je apparaten', 'gi.perk3': 'Online en ranked potjes, toernooien', 'gi.perk4': 'Vrienden, berichten en Groschen in De Hoveling',
  'gi.create': 'Account maken', 'gi.fine': 'Gratis, zonder e-mailadres, in een minuut.', 'gi.later': 'Later', 'gi.welcome': 'Welkom, {user}!',
  'gi.both': '3 dobbelzakjes en 3 boosters liggen klaar', 'gi.bags': 'Je dobbelzakjes liggen klaar', 'gi.packs': 'Je 3 boosters liggen klaar',
  'gi.openAny': 'Open ze wanneer je wilt: de inhoud wordt bij het openen willekeurig bepaald.', 'gi.openBags': 'Mijn dobbelzakjes openen', 'gi.openPacks': 'Mijn 3 boosters openen', 'gi.keep': 'Je zakjes blijven in de Collectie, je boosters bij Coups Fourrés.',
  'ac.recoveryTitle': 'Herstelcode', 'ac.noted': 'Genoteerd', 'ac.recoveryWarn1': 'Noteer deze code en bewaar hem goed: het is ', 'ac.recoveryWarn2': 'de enige manier', 'ac.recoveryWarn3': ' om je account terug te krijgen als je je wachtwoord vergeet (er is geen e-mailadres).',
  'ac.copy': 'Code kopiëren', 'ac.copied': 'Code gekopieerd', 'ac.register': 'Account maken', 'ac.login': 'Inloggen', 'ac.forgot': 'Wachtwoord vergeten', 'ac.free': 'Gratis, zonder e-mailadres', 'ac.wait': 'Even geduld…', 'ac.registerBtn': 'Mijn account maken', 'ac.changePw': 'Wachtwoord wijzigen', 'ac.tabs': 'Account', 'ac.new': 'Nieuw account', 'ac.have': 'Ik heb een account',
  'ac.perk1': 'Voortgang bewaard op al je apparaten', 'ac.perk2': 'Ranglijsten, competities, clubs en vrienden', 'ac.perk3': 'Tafels met inzet en de dagelijkse toernooien', 'ac.recoverHint': 'Vul je gebruikersnaam, de herstelcode van je registratie en een nieuw wachtwoord in.',
  'ac.username': 'Gebruikersnaam', 'ac.usernamePh': '3 tot 20 tekens', 'ac.newPw': 'Nieuw wachtwoord', 'ac.pw': 'Wachtwoord', 'ac.pwPh': 'Minstens 8 tekens', 'ac.refCode': 'Uitnodigingscode', 'ac.refHint': 'Optioneel: de gebruikersnaam van de vriend die je heeft uitgenodigd.', 'ac.refPh': 'Gebruikersnaam van je vriend',
  'ac.import': 'Voortgang van dit apparaat overnemen', 'ac.importHint': 'Niveau {level}, {coins} munten', 'ac.forgotQ': 'Wachtwoord vergeten?', 'ac.backLogin': 'Terug naar inloggen', 'ac.legal1': 'Door een account te maken, ga je akkoord met het ', 'ac.legal2': 'privacybeleid', 'ac.legal3': '. Geen e-mailadres nodig. Je kunt ook zonder account spelen.',
  'chat.aria': 'Chat', 'chat.unread': 'Chat, {n} nieuwe berichten', 'chat.spectator': ' (toeschouwer)', 'chat.tableAria': 'Tafelchat', 'chat.muted': '🔇 Chat uit', 'chat.mute': '🔔 Chat uitzetten', 'chat.mutedInfo': 'De chat staat uit: je ziet geen berichten meer. Tik op “Chat uit” om hem weer aan te zetten.', 'chat.empty': 'Nog geen berichten. Zeg hallo tegen de tafel!', 'chat.phSpec': 'Bericht (als toeschouwer)…', 'chat.ph': 'Je bericht…', 'chat.send': 'Versturen',
  'inv.from': ' nodigt je uit aan tafel', 'inv.courtier': ' van De Hoveling', 'alert.turn': '🎲 Jij bent aan de beurt!', 'alert.body': 'Jij bent aan de beurt om te gooien.',
  'dm.name': 'De Hoveling', 'dm.you': 'Jij', 'dm.player': 'Speler', 'dm.spectator': 'Toeschouwer', 'dm.free': 'Gratis', 'dm.free.game': 'Gratis potje', 'dm.back': 'Terug', 'dm.leave': 'Verlaten', 'dm.replay': 'Opnieuw spelen', 'dm.rematch': 'Revanche', 'dm.join': 'Meedoen', 'dm.code': 'Tafelcode', 'dm.codePh': 'CODE', 'dm.rulesTitle': 'Regels van De Hoveling', 'dm.valuesTitle': 'Puntentelling', 'dm.values': 'Punten',
  'dm.valuesNote': 'Vier dezelfde: het dubbele van drie (vier 2-en = 400). Vijf: weer het dubbele (800), zes: weer het dubbele (1.600).',
  'dm.gift.aria': 'Dagcadeau: {n} Groschen', 'dm.gift.sub': 'Dagcadeau van De Hoveling', 'dm.stake.note': 'Inzetten in Groschen vereisen een gratis account. Je speelt gratis.', 'dm.stake.empty': 'Geen saldo', 'dm.stake.ph': 'Eigen inzet (1 tot {max})', 'dm.stake.aria': 'Inzet in Groschen', 'dm.stake.bal': 'Saldo: {n}', 'dm.stake.have': 'Je hebt {n} Groschen.', 'dm.stake.int': 'Een heel getal, minstens 1.',
  'dm.hint.playing': '{name} speelt…', 'dm.hint.left': '{name} is weg: de server speelt verder.', 'dm.hint.away': '{name} heeft geen verbinding…', 'dm.hint.think': '{name} denkt na…', 'dm.hint.youThink': 'Even geduld…', 'dm.hint.first': 'Jij begint: gooi alle 6 stenen.', 'dm.hint.turn': 'Jij bent aan de beurt: gooi alle 6 stenen (of veeg over de bak).', 'dm.hint.deadSel': 'Een gekozen steen levert niets op.', 'dm.hint.tap': 'Tik op de stenen die punten geven om ze apart te leggen.', 'dm.hint.winBank': 'Zet je punten vast en win het spel!',
  'dm.setAside': '{name} legt {n} {dice} apart', 'dm.die': 'steen', 'dm.dice': 'stenen', 'dm.stopWatch': 'Stoppen met kijken', 'dm.leaveGame': 'Spel verlaten', 'dm.goal': 'Doelscore', 'dm.goalAria': 'Doel: {n} punten', 'dm.pot': 'Pot van het spel: de winnaar krijgt alles', 'dm.watching': 'Je kijkt naar dit spel', 'dm.lost': 'Verbinding verbroken, opnieuw verbinden…', 'dm.lead': 'aan kop', 'dm.off.left': 'weg', 'dm.off.away': 'afwezig',
  'dm.farkle': 'Farkle!', 'dm.farkle.youLose': 'Je verliest {n} punten', 'dm.farkle.loses': '{name} verliest {n} punten', 'dm.farkle.noneYou': 'Geen enkele steen scoort', 'dm.farkle.none': '{name}: geen enkele steen scoort', 'dm.hot': 'Hot dice!', 'dm.hotSub': 'Alle 6 stenen gaan weer rollen', 'dm.yourTurn': 'Jouw beurt', 'dm.asideAria': 'Deze beurt apart gelegde stenen', 'dm.nothingAside': 'Niets apart gelegd', 'dm.secs': '{n} seconden', 'dm.turn': 'Beurt', 'dm.pickAll': 'Alle scorende stenen', 'dm.hotRoll': 'Hot dice: gooi alle 6', 'dm.reroll': 'Opnieuw gooien', 'dm.rerollN': 'Opnieuw gooien ({n} {dice})', 'dm.bank': 'Vastzetten', 'dm.rollAll': 'Gooi alle 6 stenen', 'dm.emotes': 'Snelle reacties',
  'dm.end': 'Einde spel', 'dm.won': 'Gewonnen!', 'dm.wins': '{name} wint', 'dm.rankLine': 'beste beurt {best} · {n} farkle{s}{left}', 'dm.rankLeft': ' · weg', 'dm.potWon': 'Je wint de pot: ', 'dm.potLost': 'Inzet verloren: ', 'dm.coins': '+{n} munt{s}', 'dm.noReward': 'Geen munten of XP voor dit spel (te kort, daglimiet, gast of spel verlaten).', 'dm.bagsFound': '{n} dobbelzakjes gevonden!', 'dm.bagFound': 'Dobbelzakje gevonden!', 'dm.bag.acc': 'Een willekeurige steen of effect, voor alle spellen.', 'dm.bag.guest': 'Voor je bewaard: met een gratis account kun je het openen.', 'dm.open': 'Openen', 'dm.see': 'Bekijken', 'dm.quest': 'Dagopdracht voltooid: {q}',
  'dm.quitAsk': 'Dit spel verlaten?', 'dm.quitStake': 'Spel verlaten? De server speelt voor je en je verliest je inzet ({n} Groschen). Je kunt niets meer winnen, ook niet als je terugkomt.', 'dm.quitFree': 'Spel verlaten? De server speelt voor je. Je kunt via het startscherm terugkomen zolang het spel loopt.', 'dm.hostRematch': 'De gastheer kan een revanche voorstellen: blijf aan tafel.', 'dm.sending': 'Versturen…',
  'dm.share': 'Speel Farkle met me in De Hoveling! Code: {code}', 'dm.copyPrompt': 'Kopiëren:', 'dm.cantDo': 'Dat kan niet', 'dm.players': '{name} · {n}/{max} spelers', 'dm.waitPlayers': 'Wachten op spelers…', 'dm.waitReady': 'Wachten tot iedereen klaar is…', 'dm.start': 'Spel starten', 'dm.stakeEach': 'Inzet {n} Groschen per persoon · pot {pot}', 'dm.notReadyAny': 'Ik ben niet klaar', 'dm.ready': 'Ik ben klaar', 'dm.stakeLine': 'Inzet: {n} Groschen', 'dm.public': 'Openbare tafel', 'dm.invite': 'Alleen op uitnodiging', 'dm.codeWord': ' · code ', 'dm.copied': 'Gekopieerd', 'dm.codeBtn': 'Code', 'dm.inviteBtn': 'Uitnodigen', 'dm.linkBtn': 'Link', 'dm.me': ' (jij)', 'dm.host': 'Gastheer', 'dm.fillerBot': 'Computer · maakt plaats', 'dm.botLevel': 'Computer · {level}', 'dm.offline': 'offline', 'dm.isReady': 'klaar', 'dm.notReady': 'niet klaar', 'dm.remove': 'Verwijderen', 'dm.kick': 'Eruit zetten', 'dm.freeSeats': '{n} vrije plaats(en): uitnodigen', 'dm.bots': 'Computers', 'dm.addBot': 'Computer toevoegen', 'dm.fill': 'Aanvullen', 'dm.settings': 'Instellingen',
  't.quick': 'Snel', 't.normal': 'Normaal', 't.real': 'Klassiek', 'vis.invite': 'Op uitnodiging', 'vis.inviteHint': 'Code of link', 'vis.public': 'Iedereen', 'vis.publicHint': 'Snel potje',
  'dm.stakePerPlayer': 'Inzet per speler', 'dm.needAccount': 'Inzetten vereisen een account: je tafel is gratis.', 'dm.needAccount2': 'Inzetten vereisen een account: je tafel wordt gratis.', 'dm.target': 'Doelscore: {n}', 'dm.stakeRule1': 'Inzet: ', 'dm.stakeRule2': ' per speler, de winnaar krijgt alles', 'dm.yourBal': 'Je saldo: {n} Groschen', 'dm.reconnect': 'Verbinding verbroken, opnieuw verbinden…',
  'dm.startIn': 'Start over {n} s', 'dm.startInSub': 'Wie er voor die tijd bij komt, neemt de plaats van een computer in.', 'dm.seeking': 'Spelers zoeken…', 'dm.seekingSub': 'Als niemand komt, vullen computers de tafel over {n} s aan.', 'dm.quick': 'Snel potje', 'dm.quickWait': 'Wachten op spelers.', 'dm.inviteFriends': 'Vrienden uitnodigen', 'dm.inviteSent': 'Uitnodiging verstuurd', 'dm.findTable': 'Tafel zoeken…', 'dm.reconnectTable': 'Opnieuw verbinden met de tafel…', 'dm.connecting': 'Verbinden…', 'dm.notStarted': 'Het spel is nog niet begonnen.',
  'dm.subTitle': 'Farkle · 2 tot 6 spelers', 'dm.stakePlay': 'Zet {n} in en speel', 'dm.sit': 'Aan tafel gaan', 'dm.opp': '{n} tegenstander{s}', 'dm.pointsW': '{n} punten', 'dm.potW': ' · pot {n}', 'dm.freeW': ' · gratis', 'dm.quickSub': 'Doe mee aan een open gratis tafel of open er een', 'dm.intro': 'Leg de stenen die punten geven apart, gooi de rest opnieuw… of zet vast voor je alles verliest. ', 'dm.readRules': 'Regels lezen', 'dm.groschenCta': 'Groschen, de munt van De Hoveling', 'dm.groschenCtaS': 'Met een gratis account: elke dag +{n} en inzetten', 'dm.groschenCta2': 'Met een gratis account: elke dag +{n} en inzetten', 'dm.vsCpu': 'Tegen de computer', 'dm.online26': 'Online (2 tot 6)', 'dm.opponents': 'Tegenstanders', 'dm.change': 'Wisselen', 'dm.oppCount': 'Aantal tegenstanders', 'dm.level': 'Niveau', 'dm.targetTitle': 'Doelscore', 'dm.stakeTitle': 'Inzet', 'dm.soloStake1': 'Elke computer zet ook {n} in: win en je krijgt ', 'dm.soloStake2': '{n} Groschen', 'dm.soloStake3': '. Wint een computer, dan verlies je je inzet. Gespeeld door de server.', 'dm.resume': 'Spel hervatten', 'dm.tableN': 'Tafel {code}', 'dm.joinCode': 'Meedoen met een code', 'dm.openTable': 'Tafel openen', 'dm.open2': 'Tafel openen', 'dm.openSub': '2 tot 6 spelers. Je kunt vrienden uitnodigen en computers toevoegen.',
  'dm.history': 'Geschiedenis', 'dm.grHistory': '{n} Groschen: geschiedenis', 'dm.bagsN': '{n} dobbelzakjes', 'dm.bag1': 'Eén dobbelzakje', 'dm.toOpen': ' om te openen', 'dm.kept': ' bewaard', 'dm.bagsWon': 'Gewonnen door te spelen. Open ze!', 'dm.bagsAcc': 'Maak een account om ze te openen', 'dm.hero': 'Farkle met 6 stenen: houd de 1-en, de 5-en en de combinaties… en zet vast voor de farkle.', 'dm.purse': '{n} Groschen', 'dm.giftGot': 'Dagcadeau ontvangen: +{n}. Het volgende morgen.', 'dm.giftNext': 'Dagcadeau: +{n} bij elk dagelijks bezoek.', 'dm.vsSub': '1 tot 3 tegenstanders · gratis of met inzet', 'dm.quickSub2': 'Een open tafel, online', 'dm.tableSub': 'Met vrienden, 2 tot 6', 'dm.stats': 'Statistieken', 'dm.gamesN': '{n} potje{s}', 'dm.yourGames': 'Je potjes', 'dm.rules': 'Regels', 'dm.andValues': 'En punten', 'dm.bagsTile': 'Dobbelzakjes', 'dm.bagsSub': 'Te winnen door te spelen', 'dm.helpAria': 'Hulppagina’s', 'dm.help': 'Hulppagina’s', 'dm.help1': 'Farkle online spelen', 'dm.help2': 'Farkle-regels', 'dm.help3': 'KCD2-dobbelspel',
  'dm.statsTitle': 'Je statistieken in De Hoveling', 'dm.st.games': 'Gespeelde potjes', 'dm.st.wins': 'Overwinningen', 'dm.st.best': 'Beste beurt', 'dm.st.pot': 'Grootste pot (Groschen)', 'dm.st.note1': 'Potjes tegen de computer en online', 'dm.st.note2': ' (op dit apparaat; met een account volgen ze je overal)', 'dm.st.note3': '. Elk potje levert ook munten op (de winkelmunt) en soms een dobbelzakje, net als bij 421 en Coups Fourrés.', 'dm.moves': 'Groschen-geschiedenis', 'dm.noMoves': 'Nog geen bewegingen.', 'dm.moveBal': 'saldo {n}', 'dm.moves20': 'De laatste 20 regels. Speelgeld, geen echt geld.',
  'gr.cadeau': 'Dagcadeau', 'gr.mise': 'Inzet', 'gr.gain': 'Pot gewonnen', 'gr.remboursement': 'Inzet terug', 'gr.admin': 'Aanpassing',
  'dm.lv.debutant': 'Beginner', 'dm.lv.habitue': 'Vaste klant', 'dm.lv.fouine': 'Sluwe vos', 'dm.lh.debutant': 'Waagt te veel', 'dm.lh.habitue': 'Speelt verstandig', 'dm.lh.fouine': 'Berekent de kansen',
  ...g421Nl,
  ...fetesNl,
  ...calendarNl,
  ...rejeuNl,
  ...tdcNl,
  ...chmNl,
  ...cdmNl,
  ...cpmNl,
  ...ccfNl,
  ...thmNl,
  ...fbNl,
  ...jpNl,
};
