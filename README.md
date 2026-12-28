# Shift Tracker

A shift and tip tracker for part-time workers in Canada. It shows how much you've earned so far, counting up while you work, and helps you check your pay stub.

## Features

- Several jobs, each with its own wage, tips and pay schedule
- Clock in and out, or add shifts by hand (shifts past midnight work)
- Tips and tip-out, with a reminder for shifts missing tips
- Earnings by week, month or year, before and after tax
- Hourly rate with tips, by job and day of the week
- Planned shifts and an optional weekly hours limit across all jobs
- Ontario minimum wage shown next to your own wage
- Ontario overtime (after 44 hours a week) and public holiday pay
- Pay estimate with CPP, EI, federal and Ontario tax
- Pay stub check for missing hours or pay
- Optional account that syncs shifts between devices
- Works offline, with backup, restore and CSV export

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Run `npm test` for the pay and date tests.

## How it's built

Next.js, TypeScript and Tailwind CSS. Data is saved in the browser first (localStorage), so the app works offline and without an account. If you sign in, it syncs to Supabase.

- `lib/calc.ts`: hours, tips and hourly rate
- `lib/earnings.ts`: totals for the home screen
- `lib/ontario.ts`: overtime, public holiday rules and the minimum wage. Update the minimum wage every October 1 from ontario.ca/minimumwage.
- `lib/payroll.ts`: CPP, EI and tax rates for 2026 and 2027. Update it every January from the CRA payroll tables (T4032).
- `lib/store.ts`: saving and loading
- `lib/merge.ts` and `lib/sync.ts`: merging changes from two devices
- `supabase/schema.sql`: the database table and its access rules

## Accounts

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.

Without these the app still runs, just without sign-in.

## Not included yet

- Overtime and holiday pay outside Ontario
- Holiday pay for a day off taken later
- Provincial tax outside Ontario, and Quebec payroll (QPP and QPIP)
- Yearly CPP and EI maximums
