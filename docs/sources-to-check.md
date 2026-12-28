# What to check from outside sources

What Claude remembers is not enough to build on. It may be old, one-sided or simply wrong, and the first version of this engine lacked basics because nobody had looked at how others do it. So before something is decided, it is looked up, and the source is written beside the decision.

**When**: before a step of [roadmap.md](roadmap.md) begins, and again in every new game for the lines marked *each game*. **How**: from the maker of the thing or the text of the rule itself, and from two sources if it is an opinion. A summary by a search engine is a hint and not a source. What was found, when, and what followed from it goes into the last column.

## Before the engine is built further

| What | Why | Where from | State |
|---|---|---|---|
| What other engines can do | We had built only what two games happened to need | Their manuals | Done 28 December 2026: [features.md](features.md) |
| What is basic in the genre and what is a choice | No game needs everything | Definitions, designers' rules, and what is really in well-known games | Done 28 December 2026: the first chapter of [features.md](features.md). Open: PCGamingWiki refuses machines, so volumes, saves and gamepads of the sixteen games are mostly unknown |
| What makes a good interface for it | It decides how every game feels | Designers about their own games, research, general rules for interfaces, complaints in reviews | Done 28 December 2026: [interface.md](interface.md) |
| What browsers allow: storage and when they erase it, sound before a click, full screen, gamepads, fingers, memory on phones | A save that vanishes is the worst mistake there is | MDN, WebKit, Chrome | Done 28 December 2026: the chapter below |
| How fast people read, how long a line may be, how translated texts grow, plurals, letters of other alphabets | Text goes on by itself, and boxes have a size | Subtitle rules of broadcasters, W3C, localisation guides | Done 28 December 2026: the chapter below. Open: scripts written from right to left |
| Access: what the law and the guidelines ask for today | The rules change, and some of them are binding | WCAG, the Xbox and the game accessibility guidelines, the European directive | Done 28 December 2026: the chapter below. Before anything is sold, the law is checked again by somebody who knows it |
| What kinds of puzzles the best games have, old and new, and what is said about them | A game made of keys and doors only is dull | Lists of the best, reviews, makers, research | Done 28 December 2026: [puzzles.md](puzzles.md), and rules P15 to P18 |
| What the interfaces of the best new games add | The guidelines are older than the games | The same, and tests by players with disabilities | Done 28 December 2026: a chapter in [interface.md](interface.md) |
| How talks are written and shown | Half of a game is talk | Writers about their own work | Done 28 December 2026: rules T1 to T6 |
| How a game teaches itself | Whoever does not understand the first five minutes goes away | Measurements with many players | Done 28 December 2026: rules L1 to L3 |
| How loud: levels between speech, music and effects | Nobody should reach for the volume | Loudness recommendations for games, EBU R 128 | Done 28 December 2026: the chapter below |
| How large pages, pictures and sounds may be, and in which formats | A game in a browser is left if it does not start | web.dev, the documentation of Phaser | Done 28 December 2026: the chapter below |

## What was found, and what follows from it

Read on 28 December 2026, some pages through a tool that shortens them. Check the page before quoting it.

**Saves.** A page may store 5 MiB in `localStorage`, and all games under the same address share it ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). Safari erases everything that a page has stored after seven days of use without a visit to it, also what is in IndexedDB ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). Other browsers erase the pages that were used longest ago when space runs out. What was saved inside a page of itch.io is not seen anywhere else ([Chrome](https://developer.chrome.com/docs/privacy-security/storage-partitioning)). So: a save can be taken out as a file, a write that fails is told to the player, `persist()` is asked for but not trusted, and pictures of saves are kept apart from the saves.

**Sound.** No sound before a click ([Chrome](https://developer.chrome.com/blog/autoplay)). On an iPhone the silent switch silences the page, unless the page says that it is playing something ([WebKit](https://bugs.webkit.org/show_bug.cgi?id=237322)). Opus plays in Safari only from 18.4 on, so there has to be MP3 or AAC beside it ([WebKit](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)). Loudness: -23 LUFS over the whole game, two more or less, and peaks of -1 dBTP at most ([EBU R 128](https://tech.ebu.ch/files/live/sites/tech/files/shared/r/r128v5_0.pdf)). For games in a browser no number was found.

**Fingers, full screen, gamepads.** No full screen on an iPhone, and no `contextmenu` either, so a long press is counted by the engine ([compatibility data](https://github.com/mdn/browser-compat-data)). Some phones say that they can hover and can not, so the last `pointerType` decides. A gamepad is not there before one of its buttons has been pressed ([W3C](https://w3c.github.io/gamepad/)).

**Pictures.** Textures of 4096 pixels at most, 64 MiB of memory each ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)). WebP everywhere, AVIF only from Safari 16.4 on. When the browser takes the graphics away, pictures drawn by code have to be drawn again. itch.io takes 1,000 files and 500 MB in all, 200 MB for one file; that is from a summary, because their page refuses machines.

**Reading.** Grown-ups read English at 175 to 300 words a minute, and 61 to 139 in a foreign language they know less well ([Brysbaert 2019](https://www.gwern.net/doc/psychology/linguistics/2019-brysbaert.pdf)). Our time for a line is enough for the first and about half of what the second need. So: slower steps, besides waiting for a click.

**Other languages.** A word of ten letters may need three times the room, a sentence of seventy a third more ([W3C](https://www.w3.org/International/articles/article-text-size)). Languages have up to six forms for numbers, and the browser knows them, `Intl.PluralRules` ([CLDR](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)). A sentence must not be glued together from pieces ([W3C](https://www.w3.org/International/articles/composite-messages/)), and "Use {item} on: {on}" is one. So: a translation can give a thing other forms of its name, or the label is only "{item} → {on}". Translators work best with PO files ([Godot](https://docs.godotengine.org/en/stable/tutorials/i18n/localization_using_gettext.html)). And a pretended language, stretched by that table, shows where text does not fit.

**Law.** The European directive on accessibility names shops on the web and not games. A very small company is exempt from what it asks of services ([article 2](https://www.legislation.gov.uk/eudr/2019/882/article/2), [article 4](https://www.legislation.gov.uk/eudr/2019/882/article/4)). National laws and sales inside a game were not looked at. So access is quality here, and not something the law makes us do, until it is checked again.

## Before the way from a book to a game is written

| What | Why | Where from | State |
|---|---|---|---|
| Rights to a book: when they have run out and where, translations, illustrations, a title that belongs to somebody | One mistake here and the game can not be published. *Each game* | The laws and the offices themselves, not lists on the web. For a doubtful case a lawyer, and Vili decides | Before step 4 |
| Pictures and voices made with AI: licences of the models, who owns what comes out, what shops want to be told | Our pictures are made so. *Each game* | The licence texts, the copyright offices, the rules of Steam and itch.io | Before step 4 |
| How books have been made into adventures, and what went wrong | We do this again and again | Makers about their own games | Done 28 December 2026: the chapter below |
| How puzzles are planned and tried out on people, how many testers find how much | Claude can find dead ends but not boredom | Designers, research on usability tests | Done 28 December 2026: the chapter below |
| What music and sounds do in the best games | The horror game lives on them, and the other one has none | Makers, research | Partly: the chapter below. Open: how silence and rooms are made to sound |
| What makes a comic figure and a comic reply | One of our games is a comedy | Research, writers | Partly: the chapter below. Open: writers of comic games about their own jokes |
| How figures are drawn and move: walks, turns, faces, shapes that are told apart small | Figures were our weakest part | Books and lessons of animators | Before step 4 |
| How the same person stays the same in many pictures | The same | Papers and guides about the model in use | Before step 4 |
| How long games of the genre are, and what they cost to finish | A plan has to have a size | Lists of playing times, reports of makers | Before step 4 |
| How instructions for a long task are written for Claude | The guide is read by a new session that remembers nothing | The documentation of Claude Code | Before step 4 |

### What was found for it, 28 December 2026

**A book becomes a game.** The makers of 80 Days and Sorcery! ask of every scene of a book which action of the player it turns on. If there is none, it is told in passing or left out. The game must be understood by somebody who has not read the book, and must not hang beside the story like a thing apart ([inkle on adapting](https://www.inklestudios.com/2011/12/15/learning-to-adapt.html)). They began close to the book and went further from it as they learned what the game was ([on Sorcery!](https://gamedeveloper.com/business/postmortem-i-steve-jackson-s-sorcery-i-series-by-inkle)). In 80 Days the player is the servant and not the hero of the book, because the servant is the one who has something to do. Three months became nine. What they would do again: build the riskiest part first, remember few things but use each of them often, and a button that sends a remark together with the saved game ([80 Days](https://gamedeveloper.com/business/postmortem-inkle-s-i-80-days-i-), [its design](https://gamedeveloper.com/design/threats-luggage-and-mild-peril-designing-i-80-days-i-)). With little money, make answers that change the words and come together again, not branches ([small budgets](https://www.gamedeveloper.com/design/how-to-build-branching-narrative-when-you-don-t-have-a-big-budget-)).

**Trying it out on people.** One player finds about a third of the faults of an interface, five find 85 of a hundred, and three rounds of five are better than one of fifteen ([Nielsen](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)). That was measured with ordinary programs and not with adventures. Whoever watches says nothing, asks the player to think aloud, asks no leading questions, and helps only after half an hour in the same place ([Thimbleweed Park](https://blog.thimbleweedpark.com/playtest.html), [another maker](https://dev.to/mortoray/what-i-look-for-while-play-testing-1h89), [how to ask](https://www.gamedeveloper.com/design/playtesting-105-how-to-measure-qualitatively)). Golden Idol was mended by trying it often. So the guide gets three rounds of players, and the engine a record of what was tried, which stays on the player's own computer until they send it.

**Music.** In the old games of LucasArts the music did not change at once but waited for a place in the tune where it could, went round until something happened, and played the same tune on other instruments in another room ([iMUSE](https://en.wikipedia.org/wiki/IMUSE)). Ours fades, and with `bar` it waits for the end of a bar first. With `along` the same tune goes on on other instruments. People who heard the sounds of their own figure, such as steps and clothes, felt more in the game and had more fun; 32 people ([study](https://mdpi.com/2076-3417/14/2/583)).

**Comedy.** Research tells apart kinds of comic figures and what makes each of them funny: the one who does not fit where they are, the small helper who knows better, the one whose own body does not obey ([Dormann and Boutet](https://dl.digra.org/index.php/dl/article/download/689/689), read in part). They quote Ron Gilbert: in a film we laugh at the one who is made a fool of, but in a game that one is we. It stays funny only as long as it does not keep us from getting on. The old comic games never punish a silly try ([Maher](https://www.filfre.net/?p=3960)).

## In every game

| What | Where from |
|---|---|
| The time and the place of the story: clothes, houses, tools, words, manners | Museums, archives, pictures of the time |
| Words in the mouths of real groups of people, and pictures of them | People of those groups, and today's use, not that of an old book |
| Every joke, name and title: is it already somebody else's? | A search, and the registers of trade marks for the title |
| The style: what makes it what it is, and which works are free to learn from | Museums, books about it, the licence of every picture |
| Age ratings and warnings | The questionnaire of IARC and the rules of the shop |
| The rules of the place of publishing | The place itself |
