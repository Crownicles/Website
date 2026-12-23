/*
 * Everything the retrospective says. A text with a figure is a function of it.
 * Titles name no gender: the game never asks for it.
 */
const RULES = {
	fr: new Intl.PluralRules("fr"), en: new Intl.PluralRules("en")
};
const NUMBERS = {
	fr: new Intl.NumberFormat("fr-FR"), en: new Intl.NumberFormat("en-GB")
};

/** The form of a word that goes with a number, from [singular, plural]. */
export function formOf(lang, n, [one, many]) {
	return RULES[lang].select(n) === "one" ? one : many;
}

/** A number and its word: "1 fois", "1 200 points". */
function counted(lang, n, ...forms) {
	return `${NUMBERS[lang].format(n)} ${formOf(lang, n, forms)}`;
}

export const TEXTS = {
	fr: {
		locale: "fr-FR",
		months: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
		errors: {
			login: "La connexion à Discord n'a pas abouti. Réessayez.",
			network: "Les archives du royaume ne répondent pas. Réessayez dans quelques minutes."
		},
		empty: {
			title: name => `${name}, votre légende reste à écrire`,
			text: "Aucune aventure en 2026 avec ce compte Discord. Le royaume vous attend : Crownicles est un jeu d'aventure médiéval gratuit, où vous faites les choix.",
			otherAccount: "Vous avez joué avec un autre compte ? Déconnectez-vous, puis changez de compte sur Discord."
		},
		logout: "Me déconnecter",
		demoName: "Aventurier d'exemple",
		top: percent => `Top ${percent} % des joueurs actifs`,
		intro: {
			title: name => `${name}, voici votre année 2026`,
			text: "Le héraut du roi a tout noté. Même ce que vous auriez préféré oublier."
		},
		days: {
			before: "Vous avez pris la route pendant",
			after: n => n > 1 ? "jours cette année" : "jour cette année",
			streak: n => n > 1 ? `Votre plus longue série : ${n} jours d'affilée.` : "",
			hour: h => `Votre heure préférée : ${h} h, heure de Paris.`
		},
		events: {
			before: "Le destin vous a donné rendez-vous",
			after: "fois",
			detail: (events, encounters) => `${counted("fr", events, "grand événement", "grands événements")} et ${counted("fr", encounters, "petite rencontre", "petites rencontres")}.`,
			witch: ["visite à la sorcière", "visites à la sorcière"],
			doNothing: ["fois où il ne s'est rien passé", "fois où il ne s'est rien passé"],
			interactOtherPlayers: ["aventurier croisé en chemin", "aventuriers croisés en chemin"]
		},
		travels: {
			before: "Vos bottes ont tenu",
			after: n => n > 1 ? "trajets" : "trajet",
			place: (place, n) => `Votre destination favorite : ${place}, ${counted("fr", n, "fois", "fois")}.`,
			places: n => `Lieux différents visités : ${n}.`
		},
		fights: {
			before: "Dans l'arène, vous avez remporté",
			after: (won, total) => `${formOf("fr", won, ["victoire", "victoires"])} en ${counted("fr", total, "combat classé", "combats classés")}`,
			attack: (attack, n) => `Votre signature : ${attack}, lancée ${counted("fr", n, "fois", "fois")}.`
		},
		monsters: {
			before: "Sur les îles, vous avez vaincu",
			after: n => n > 1 ? "monstres" : "monstre",
			favourite: (monster, n) => `Votre victime préférée : ${monster}, ${counted("fr", n, "fois", "fois")}.`
		},
		riches: {
			before: "Vous avez gagné",
			after: "points",
			money: n => `Et ${n} pièces d'or sont passées entre vos mains.`,
			bestDay: (date, n) => `Votre plus belle journée : le ${date}, ${n} points.`
		},
		life: {
			title: "Et entre deux aventures",
			missions: ["mission accomplie", "missions accomplies"],
			expeditions: ["expédition réussie avec votre familier", "expéditions réussies avec votre familier"],
			cooked: ["recette réussie", "recettes réussies"],
			pets: ["nouveau familier", "nouveaux familiers"],
			deaths: ["mort, sans gravité", "morts, sans gravité"],
			pet: (pet, name) => name ? `À vos côtés aujourd'hui : ${name} (${pet}).` : `À vos côtés aujourd'hui : ${pet}.`
		},
		exploits: {
			title: "Ce que peu de joueurs peuvent raconter",
			glory: n => n === 1 ? "N° 1 du classement de gloire" : `${n}e du classement de gloire`,
			week: n => n === 1 ? "N° 1 du classement de la semaine" : `${n}e du classement de la semaine`,
			league: name => `${name} atteinte`,
			guard: n => `Garde du roi de niveau ${n} vaincu`,
			winStreak: n => `${n} attaques gagnées d'affilée`,
			cooking: name => `Grade de cuisine : ${name}`,
			campaign: n => `${n} missions de campagne`,
			levels: n => `${n} niveaux gagnés`,
			home: n => `Maison de niveau ${n}`,
			streak: n => `${n} jours d'aventure d'affilée`,
			places: n => `${n} lieux explorés`,
			expeditions: n => `${n} expéditions réussies`,
			boss: name => `Boss vaincu : ${name}`,
			item: name => `Trésor trouvé : ${name}`,
			alone: "Personne n'a fait mieux en 2026",
			few: n => `Seulement ${n} joueurs en 2026`,
			share: percent => `${percent} % des joueurs en 2026`
		},
		title: {
			before: "Mon titre de l'année",
			names: {
				cooked: "Toque d'or",
				pets: "Cœur de ménagerie",
				expeditions: "Boussole du royaume",
				monsters: "Terreur des monstres",
				fights: "Lame de l'arène",
				missions: "Bras droit du roi",
				travels: "Semelles de vent",
				days: "Pilier du royaume",
				newcomer: "Graine de légende"
			}
		},
		explorer: {
			title: name => `${name}, votre année 2026`,
			share: "Partager",
			replay: "Revoir la story",
			login: "Voir la mienne avec Discord",
			leave: "Explorer les graphiques",
			evolution: "Au fil de l'année",
			hint: "Choisissez un mois pour voir ses jours.",
			wholeYear: "Toute l'année",
			total: "Total",
			metrics: { adventures: "Aventures", points: "Points", money: "Argent", travels: "Trajets", fights: "Victoires" },
			calendar: "Jour après jour",
			calendarHint: "Plus la couleur est vive, plus vous avez vécu d'aventures.",
			adventures: (n, text) => n > 1 ? `${text} aventures` : `${text} aventure`,
			hours: "Vos heures d'aventure",
			hoursHint: "Grands événements vécus selon l'heure de Paris.",
			eventsAt: (n, text) => n > 1 ? `${text} événements` : `${text} événement`,
			favourites: "Vos favoris",
			lists: { places: "Lieux", monsters: "Boss vaincus", attacks: "Attaques" },
			exploits: "Vos exploits",
			figures: "Et aussi"
		},
		share: {
			heading: "Rétrospective 2026",
			level: (level, name) => `${name} · niveau ${level}`,
			story: "Instagram",
			wide: "Discord",
			share: "Partager",
			download: "Télécharger",
			saved: "Image enregistrée.",
			copyImage: "Copier l'image",
			imageCopied: "Image copiée : collez-la dans un salon Discord.",
			copyMessage: "Copier le message",
			messageCopied: "Message copié, avec le lien vers le jeu.",
			copyLink: "Copier le lien",
			linkCopied: "Lien copié : ajoutez-le à votre story avec l'autocollant Lien.",
			notCopied: "La copie n'a pas fonctionné.",
			link: "https://crownicles.com",
			play: "Jouez gratuitement",
			failed: "L'image n'a pas pu être créée. Réessayez.",
			asOf: date => `Chiffres arrêtés au ${date}.`,
			message: "Mon année 2026 dans le royaume de Crownicles 👑\nDécouvrir le jeu : https://crownicles.com\nVoir votre rétrospective : https://crownicles.com/retro/",
			address: "crownicles.com",
			stats: {
				days: ["jour de jeu", "jours de jeu"],
				points: ["point gagné", "points gagnés"],
				travels: ["trajet", "trajets"],
				events: ["événement", "événements"],
				fights: ["victoire en arène", "victoires en arène"],
				monsters: ["monstre vaincu", "monstres vaincus"],
				missions: ["mission", "missions"],
				expeditions: ["expédition", "expéditions"]
			}
		}
	},
	en: {
		locale: "en-GB",
		months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
		errors: {
			login: "Signing in with Discord did not work. Try again.",
			network: "The archives of the kingdom are not answering. Try again in a few minutes."
		},
		empty: {
			title: name => `${name}, your legend is yet to be written`,
			text: "No adventure in 2026 with this Discord account. The kingdom awaits: Crownicles is a free medieval adventure game where you make the choices.",
			otherAccount: "Did you play with another account? Sign out, then switch accounts on Discord."
		},
		logout: "Sign out",
		demoName: "Example adventurer",
		top: percent => `Top ${percent}% of active players`,
		intro: {
			title: name => `${name}, here is your 2026`,
			text: "The king's herald wrote everything down. Even what you would rather forget."
		},
		days: {
			before: "You took to the road on",
			after: n => n > 1 ? "days this year" : "day this year",
			streak: n => n > 1 ? `Your longest streak: ${n} days in a row.` : "",
			hour: h => `Your favourite hour: ${h}:00, Paris time.`
		},
		events: {
			before: "Fate came looking for you",
			after: "times",
			detail: (events, encounters) => `${counted("en", events, "big event", "big events")} and ${counted("en", encounters, "small encounter", "small encounters")}.`,
			witch: ["visit to the witch", "visits to the witch"],
			doNothing: ["time nothing happened at all", "times nothing happened at all"],
			interactOtherPlayers: ["adventurer met on the way", "adventurers met on the way"]
		},
		travels: {
			before: "Your boots survived",
			after: n => n > 1 ? "journeys" : "journey",
			place: (place, n) => `Your favourite destination: ${place}, ${counted("en", n, "time", "times")}.`,
			places: n => `Different places visited: ${n}.`
		},
		fights: {
			before: "In the arena, you claimed",
			after: (won, total) => `${formOf("en", won, ["victory", "victories"])} in ${counted("en", total, "ranked fight", "ranked fights")}`,
			attack: (attack, n) => `Your signature move: ${attack}, used ${counted("en", n, "time", "times")}.`
		},
		monsters: {
			before: "On the islands, you defeated",
			after: n => n > 1 ? "monsters" : "monster",
			favourite: (monster, n) => `Your favourite victim: ${monster}, ${counted("en", n, "time", "times")}.`
		},
		riches: {
			before: "You earned",
			after: "points",
			money: n => `And ${n} gold coins went through your hands.`,
			bestDay: (date, n) => `Your finest day: ${date}, ${n} points.`
		},
		life: {
			title: "And between two adventures",
			missions: ["mission completed", "missions completed"],
			expeditions: ["successful expedition with your pet", "successful expeditions with your pet"],
			cooked: ["recipe that worked out", "recipes that worked out"],
			pets: ["new pet", "new pets"],
			deaths: ["death, nothing serious", "deaths, nothing serious"],
			pet: (pet, name) => name ? `By your side today: ${name} (${pet}).` : `By your side today: ${pet}.`
		},
		exploits: {
			title: "What few players can tell",
			glory: n => `No. ${n} in the glory ranking`,
			week: n => `No. ${n} in the weekly ranking`,
			league: name => `Reached: ${name}`,
			guard: n => `Beat a level ${n} king's guard`,
			winStreak: n => `${n} attacks won in a row`,
			cooking: name => `Cooking rank: ${name}`,
			campaign: n => `${n} campaign missions`,
			levels: n => `${n} levels gained`,
			home: n => `Level ${n} home`,
			streak: n => `${n} days of adventure in a row`,
			places: n => `${n} places explored`,
			expeditions: n => `${n} successful expeditions`,
			boss: name => `Boss defeated: ${name}`,
			item: name => `Treasure found: ${name}`,
			alone: "Nobody did better in 2026",
			few: n => `Only ${n} players in 2026`,
			share: percent => `${percent}% of players in 2026`
		},
		title: {
			before: "My title of the year",
			names: {
				cooked: "Golden Ladle",
				pets: "Heart of the Menagerie",
				expeditions: "Compass of the Realm",
				monsters: "Bane of Monsters",
				fights: "Blade of the Arena",
				missions: "The King's Right Hand",
				travels: "Windborne Boots",
				days: "Pillar of the Realm",
				newcomer: "Legend in the Making"
			}
		},
		explorer: {
			title: name => `${name}, your 2026`,
			share: "Share",
			replay: "Watch the story again",
			login: "See mine with Discord",
			leave: "Explore the graphs",
			evolution: "Through the year",
			hint: "Pick a month to see its days.",
			wholeYear: "Whole year",
			total: "Total",
			metrics: { adventures: "Adventures", points: "Points", money: "Money", travels: "Journeys", fights: "Victories" },
			calendar: "Day after day",
			calendarHint: "The stronger the colour, the more adventures you had.",
			adventures: (n, text) => n === 1 ? `${text} adventure` : `${text} adventures`,
			hours: "Your hours of adventure",
			hoursHint: "Big events by hour, Paris time.",
			eventsAt: (n, text) => n === 1 ? `${text} event` : `${text} events`,
			favourites: "Your favourites",
			lists: { places: "Places", monsters: "Bosses defeated", attacks: "Attacks" },
			exploits: "Your feats",
			figures: "And also"
		},
		share: {
			heading: "2026 in review",
			level: (level, name) => `${name} · level ${level}`,
			story: "Instagram",
			wide: "Discord",
			share: "Share",
			download: "Download",
			saved: "Picture saved.",
			copyImage: "Copy picture",
			imageCopied: "Picture copied: paste it in a Discord channel.",
			copyMessage: "Copy message",
			messageCopied: "Message copied, with the link to the game.",
			copyLink: "Copy link",
			linkCopied: "Link copied: add it to your story with the Link sticker.",
			notCopied: "Copying did not work.",
			link: "https://crownicles.com/en/",
			play: "Play for free",
			failed: "The picture could not be made. Try again.",
			asOf: date => `Figures as of ${date}.`,
			message: "My 2026 in the kingdom of Crownicles 👑\nDiscover the game: https://crownicles.com/en/\nSee your own retrospective: https://crownicles.com/en/retro/",
			address: "crownicles.com",
			stats: {
				days: ["day played", "days played"],
				points: ["point earned", "points earned"],
				travels: ["journey", "journeys"],
				events: ["event", "events"],
				fights: ["arena victory", "arena victories"],
				monsters: ["monster defeated", "monsters defeated"],
				missions: ["mission", "missions"],
				expeditions: ["expedition", "expeditions"]
			}
		}
	}
};
