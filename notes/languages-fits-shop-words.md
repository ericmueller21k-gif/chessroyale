# Words for the translators: the shop's screens (from `claude/languages-fits-shop`, Dec 24)

Sizes in px as drawn: on the small phone (360 px wide), then the smallest anywhere if that's another screen. Measured with these words in place.
**Not measured** = no size of its own: the text either doesn't shrink or its screen isn't one the guard opens.
Pixel-font labels (the shop's titles and buttons) are fine from 8 px, everything else from about 11 px.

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
pt crates.coinBoost, quests.weekly, shop.yourCoins; ru champions.odds, champions.random, crates.signInGet, locker.color.pearl,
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

- **On a crate's page, the color chips** (`crates.colorChance`, "Red 30%"): pt Vermelho 7.5, ru Красный 7.6, ru Перламутр 7.5, ru Шалфей 8.8, fr Rouge 9.3, es Medianoche 9.5 of 12.
  The chip is as wide as the English, so a short word gets the least room.
- **ru** Перламутр in the odds too: Жемчуг is shorter. **de** quests.forge (Schmiede 5.0), and Belohnung on a quest card (7.5 of 10).
- **The boss pick page's paragraph** ("Every 20th level gives you a Boss Crate…") takes one line more than English in de, fr, pt and ru, so the page is 9 to 14 px longer.
- **fr** the Forge's examples ("19 types, ex. Cavaliers pris avec un fou") are now shorter than they need to be: English takes two lines, French one,
  so the window is 26 px shorter. A longer wording, like "19 gravures, par exemple : …", uses the second line again.
- **de** the bundle's question starts with a small letter ("das Paket aus Kisten…").
- **pt** "Peões capturados" on a card with four etchings ends in dots, as long English names do.
