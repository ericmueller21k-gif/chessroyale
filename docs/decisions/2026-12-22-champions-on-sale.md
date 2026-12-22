# Champions go on sale

Eric asked on Dec 22 when buying a champion opens. It opens with this change.

- **The Shop sells the seven champions the free capsule gives.** Both read one list, `READY_CHAMPIONS` in settings.ts. Either can be given its
  own list where it's used.
- **500 coins is still a placeholder** until Eric names the price. It's one number, `SHOP.champions.price`.
- **The buy's window and the Handbook now say a champion can't be traded.** Only the locker said so before, after you had paid.
- **Turning it off again:** an empty `SHOP.champions.roll` greys the button and the server refuses the buy. `PAUSE_SHOP` rests the whole Shop
  from the Cloudflare dashboard.
