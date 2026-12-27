# My Wardrobe

A personal wardrobe and outfit planner. It runs in the browser on phones and computers, and can be added to the home screen.

**Working now:** add clothes with a photo, cut out the background, add details and your own clothing types, search and filter. Build outfits in layers, see them laid out flat, name, save and edit them, and make other versions. Keep a to-buy list, and move what you bought to the wardrobe. Plan fits for days in a calendar, and try future fits with pieces you don't own yet. A profile keeps a picture, favorites and body measurements. Invited friends can sign in with Google, post fits, follow each other, like and save posts, and get notifications in the app.


## How it fits together

- `src/wardrobe.ts`: clothing types, details, search and filters, with no screen or network code.
- `src/outfit.ts`: what goes into an outfit, and where each piece lies in the preview.
- `src/tobuy.ts`: the to-buy list.
- `src/scan.ts`: where the details of a tapped piece pop up.
- `src/calendar.ts`: which fit is planned for which day.
- `src/events.ts`: birthdays and events in the calendar.
- `src/catalog.ts`: every built-in type, how common it is and what it is like.
- `src/help.ts`: the guides of all pages and the answers on the help page.
- `src/ui/`: the screens, in React.
- `src/sizes.ts`: size charts by region, what sizes each kind of clothing has, and body measurements.
- `src/photo.ts`, `src/cutout.ts`, `src/cutout.worker.ts`: shrink photos, cut out the background and erase leftovers, all on the device.
- `src/data/`: where things are saved. Supabase when it is set up, otherwise this browser only.
- `supabase/migrations/`: the database. Row level security keeps each person's clothes and photos private.

No clothes, photos or secret keys belong in this repository. The Supabase address and publishable key in `.env.production` are meant to be public.

## Working on it

```sh
npm install
npm run dev     # local mode: saves in this browser, no login
npm test        # logic, and the privacy rules against a real Postgres
npm run e2e     # taps through the app in a browser
```

Every push to `main` is tested and then put online with GitHub Pages.

## License

AGPL-3.0. The background remover, `src/assets/u2netp.onnx`, is the small version of [U²-Net](https://github.com/xuebinqin/U-2-Net) (Apache-2.0).
