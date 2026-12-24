# Words for the translators: the shop's screens (from `claude/languages-fits-shop`, Dec 24)

Sizes in px as drawn: on the small phone (360 px wide), then the smallest anywhere if that's another screen. Measured with these words in place.
**Not measured** = no size of its own: the text either doesn't shrink or its screen isn't one the guard opens.
Pixel-font labels (the shop's titles and buttons) are fine from 8 px, everything else from about 11 px.

## 0. Marked by the director (Dec 24): too small to read, so a shorter word or none

A readable short word beats a full word nobody can read. Every label that would be drawn under 9 px, or under its English size where English is itself
under 9. Each keeps the short word it has or gets a shorter one. Where neither exists, tell the director. The pixel font's floor is 8 px, so crates.pickNone (fr 8.7, es 8.4) isn't marked.

| Where | Word | Drawn at / English |
|---|---|---|
| Quest reward's name (quests.key, quests.keyMany, quests.forge and the crate's name) | de Schlüssel, de Schmiede | 5.0 / 8.3 |
| | fr Caisse | 6.6 / 8.3 |
| | pt Chave, pt Caixa | 7.1, 7.9 / 8.3 |
| | ru Ключ | 7.9 / 8.3 |
| Quest card's reward tag | de Belohnung | 7.5 / 10 |
| shop.key, on a tablet across | de Kistenschlüssel | 8.7 / 14 |
| locker.notTradeable, on a tile | de Nicht tauschbar | 8.9 / 10 |

**Accepted under 9 px (the director, Dec 24):** Красный, Vermelho and Перламутр keep the everyday word. With the follow-up (`claude/languages-fits-shop`
, #1791) they're drawn at 8.6, 8.4 and 8.3 px on a crate's color chips, and at 8 px or more on a trade's card. Шалфей is 9.8 px there now.

**Also to fix in the languages' files**
- **pt, ru** once trades.ready is Pronto / Готово, the lines that name that button must say the same word: trades.how still says "Certo" and «ОК».
- **fr** locker.twoColors: `{a}/{b}` needs a zero-width space after the slash, as the Spanish has, so "Émeraude/Cobalt" can go on two lines. Without it
  the longest pairs don't fit a trade's card on a phone.
- **de** the bundle's question: a capital, "Das Paket aus Kisten …".
- **quests.streakDays** needs both forms: de `{n} {n|Tag|Tage} in Serie`, es `Racha de {n} {n|día|días}`.
- **fr** the Forge's example lines ("19 types, ex. …") are now too short: a wording that takes two lines, as English does (part 4).

## 1. Put these back: they fit

| Key | Wanted word | Size |
|---|---|---|
| crates.backGo | de ‹ Zurück, fr ‹ Retour, ru ‹ Назад | full size |
| scoresheets.use | de Benutzen 12.2, fr Utiliser 13 | of 13 |
| trades.ready, trades.notReady | pt Pronto / Não pronto, ru Готово / Не готово | full size |
| profile.edit | de Name & Icon ändern, fr Modifier nom et icône, pt Editar nome e ícone | 13.1 / 12.4 / 13.5 of 14; smallest 12.4 / 11.8 / 12.8 (phone) |
| profile.openLocker | de Spind öffnen, fr Ouvrir le casier, pt Abrir armário | 14 / 13.5 / 14 of 14; fr smallest 12.5 (phone) |
| profile.friends | de Freunde | 12.6 of 14 |
| profile.chatChooseLines, chatChooseEmoji | ru Выбери фразы, Выбери эмодзи | 12.3, 12.4 of 15 |
| quests.title | pt Missões diárias, ru Задания дня | 18.3, 20 of 20 |
| quests.streakDays | de `{n} {n\|Tag\|Tage} in Serie`, es `Racha de {n} {n\|día\|días}` (both need the two forms) | 13.1, 12.0 of 14 |
| quests.resetsIn | ru Обновятся через {time} | 12 of 12 |
| crates.rideLine | de Reittier · HunChess Gold/Schwarz, pt Montaria · Ouro e preto HunChess | 11.6, 11.7 of 12 (phone) |
| crates.purityBand | fr Pureté …, pt Pureza … | 11.6, 12 of 12 |
| crates.pickNone | fr Caisse de boss au choix (pixel font) | 8.7 of 11 |
| locker.slot.*, locker.tab.boards | de Gesicht, Reittier, Waffen, Bretter; fr Visage, Monture, Plateaux; pt Rosto, Cabeça, Montaria, Tabuleiros; ru Голова, Маунт | 13 of 13 on phones; see part 2 for wide screens |
| locker.tier.* in the odds | de Gewöhnlich, Ungewöhnlich, Selten, Episch; fr Peu commun; pt Transcendente | about 11 of 11; two long neighbors on a 360 px phone get a little smaller |
| locker.color.* in the odds | de Smaragd, Salbei, Ozeanblau, Mitternacht; pt Meia-noite; ru Инферно | about 11 of 11 |

Not measured, please look once they're in: de crates.off, locker.tier.legendary, locker.tier.mythic, quests.weekly, scoresheets.replaceForge;
fr crates.oddsEtchings, crates.oddsPair, crates.signInGet, quests.weekly, shop.after, shop.coinsNow, trades.givesHead, trades.youGiveHead;
pt crates.coinBoost, quests.weekly, shop.yourCoins; ru champions.odds, champions.random, crates.signInGet,
profile.stat.best, profile.stat.brilliant, quests.weekly, scoresheets.questDone.

## 2. Between 9 and 11 px somewhere: the director's call (I'd take them)

| Key | Word | Size |
|---|---|---|
| shop.specialOffer | de SONDERANGEBOT, pt and es OFERTA ESPECIAL, fr OFFRE SPÉCIALE | 10.2, 10.0, 10.9 of 12 |
| scoresheets.yourCoins | ru Твои монеты, pt Suas moedas, es Tus monedas | 10.2 of 12 |
| crates.levelMeter, common.level | fr Niveau | 10.1 of 12 |
| shop.key | fr Clé de caisse, es Llave de caja | 17 on phones, 10.8 and 10.9 of 14 on a tablet across |
| locker.slot.*, tab.boards, on a tablet or a small window only | pt Montaria 9.1, Tabuleiros 9.7, Cabeça 10.5; fr Monture 9.7; es Montura 9.7, Cabeza 10.8; de Gesicht 10.3; ru Голова 10.8 | of 13 |
| scoresheets.moves, scoresheets.checks | es jugadas 9.9; de Schach 10.6, pt xeques 10.7 | of 11 |

## 3. Too small: the short word stays

- **de:** quests.key and quests.keyMany (Schlüssel 5.0), shop.key (Kistenschlüssel 8.7 on a tablet across), locker.notTradeable (Nicht tauschbar 8.9 on a tile), profile.loss.
- **ru:** profile.openLocker (Открыть гардероб 9.6), shop.key (Ключ от кейса 9.6 on a tablet across), locker.notTradeable (9.4 on a tile), shop.specialOffer,
  crates.levelMeter, crates.insideTap, quests.newIn, profile.stat.cuts, locker.color.royal (Королевский).
- **fr:** locker.notTradeable, trades.held. **es:** trades.held ("Libre el {day}" stays).

## 4. Words in the files now that need a shorter one

- **de** quests.forge (Schmiede 5.0), and Belohnung on a quest card (7.5 of 10).
- **The boss pick page's paragraph** ("Every 20th level gives you a Boss Crate…") takes one line more than English in de, fr, pt and ru, so the page is 9 to 14 px longer.
- **fr** the Forge's examples ("19 types, ex. Cavaliers pris avec un fou") are now shorter than they need to be: English takes two lines, French one,
  so the window is 26 px shorter. A longer wording, like "19 gravures, par exemple : …", uses the second line again.
- **de** the bundle's question starts with a small letter ("das Paket aus Kisten…").
- **pt** "Peões capturados" on a card with four etchings ends in dots, as long English names do.

## 5. Every label drawn under the floor (11 px; 8 px in the pixel font), with the words above in place

`Fit` stops at 60% of the English size, so a label that is small in English can go under the floor. English's own size is after the slash.
Where nothing shorter is found, the small size stays as it is today.

- **Quest rewards' names and the reward tag** (English is under 11 px itself): de Schlüssel 5.0, Schmiede 5.0, fr Caisse 6.6, pt Chave 7.1, Caixa 7.9, ru Ключ 7.9 / 8.3; de Belohnung 7.5 / 10.
- **"Not tradeable" on a tile:** de 8.9, ru 9.4 / 10. (These two keep their short word: part 3.)
- **Color chips on a crate's page** / 12, with the follow-up: ru Перламутр 8.3, Красный 8.6, Шалфей 9.8; pt Vermelho 8.4; es Medianoche 10.2; fr Rouge 10.5; de Mitternacht and
  Ozeanblau 10.8. The rest are 10.9 or more.
- **A trade card's two colors** / 11, with the follow-up: ru pairs with Перламутр 8.0 to 8.25 on phones and in a small window; pt Vermelho e Esmeralda 8.5 (all accepted, the director, Dec 24); fr Rouge/Émeraude, es Medianoche's
  pairs and Salvia/Medianoche 8.75. The rest are 9 or more.
- **Odds names, only on a 360 px phone** / 11: the Boss Crate's six: de Gewöhnlich and Ungewöhnlich 9.5, Selten 10.0, Episch 10.2; pt Cavaleiro and Transcendente 9.4; fr Monture and Transcendant 10.4;
  ru Необычный and Редкий 10.2, Эпик 10.5. A champion's twelve colors: ru Инферно and Перламутр 9.1, Царский 9.9, Витраж 10.9; es Cobalto and Medianoche 10.5.
- **Scoresheet counts** / 11: es jugadas 9.9, de Schach 10.6, pt xeques 10.7, fr échecs 10.8.
- **The rest is in part 2:** the special offer's tag, the Forge's coins, the level meter, the key's name on a wide screen, the Locker's tabs on a wide screen.
- In the pixel font the smallest are fr and es crates.pickNone (8.7 and 8.4 / 11), over the floor of 8.
