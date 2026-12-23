# Shift Tracker

A shift and tip tracker for part-time workers in Canada. It shows what you really make per hour once tips are counted, and helps you check your pay stub.

## Features

- Several jobs, each with its own wage, tips and pay schedule
- Clock in and out, or add shifts by hand (shifts past midnight work)
- Tips and tip-out, with a reminder for shifts missing tips
- Real hourly rate by week, job and day of the week
- Planned shifts and an optional weekly hours limit across all jobs
- Pay estimate with CPP, EI, federal and Ontario tax
- Pay stub check for missing hours or pay
- Works offline, with backup, restore and CSV export

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. Run `npm test` for the pay and date tests.

## How it's built

Next.js, TypeScript and Tailwind CSS. Data stays in the browser (localStorage), so there is no account or server.

- `lib/calc.ts`: hours, tips and hourly rate
- `lib/payroll.ts`: CPP, EI and tax rates for 2026 and 2027. Update it every January from the CRA payroll tables (T4032).
- `lib/store.ts`: saving and loading

## Not included yet

- Overtime and holiday pay
- Provincial tax outside Ontario, and Quebec payroll (QPP and QPIP)
- Yearly CPP and EI maximums
