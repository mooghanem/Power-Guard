# Power Guard — حارس الكهرباء

Flags unusual electricity loss between a transformer and its meters, and ranks meters to inspect.

**All built-in data is simulated.** It is not from any electricity company.

## Run
Open `index.html` through any static server (`python3 -m http.server`) or GitHub Pages.
With `js/config.js` empty it runs in demo mode: no login, data stays in your browser.

## Real database
1. Create a project at supabase.com.
2. Run `supabase/schema.sql` in the SQL Editor.
3. Put the Project URL and anon/publishable key in `js/config.js`.
4. Sign up on the site, run the admin line at the end of `schema.sql`, reload, then press "Fill cloud database".
5. Link a resident to a meter: `update meters set owner_id='<user uuid>' where id=203;`

Visitors who are not signed in always see the simulated demo. Their reports and emails are saved to the database.

## Method
Daily loss = (supply − sum of meters) / supply. The first 30 days set the usual loss. An alert is raised when the last
14 days are clearly above it. Meters are compared with their own past and with neighbours.

## Test results (`node tests/evaluate.js`, 500 simulated cases each)
| Case | Result |
|---|---|
| Clean transformer wrongly alerted | 0% |
| Tampered meters (hiding 40–80%) found | 100% |
| Illegal line hook-up (25 kWh/day) found | 100% |
| Small theft (20% hidden) found | **0%** |
| Honest travelling family flagged during another theft | **99.8%** |

These are simulation results, not field accuracy.

## Limits
Theft that began before the data looks normal (only very high loss is flagged). Missing days are dropped.
The sign-up form and public report form have no spam protection.

## Tools and credits
HTML, CSS, JavaScript; Supabase (PostgreSQL + Auth); Leaflet (BSD-2); OpenStreetMap tiles (ODbL data);
Google Fonts Anton, Inter, Cairo (OFL). Illustrations are original SVGs.

**AI disclosure:** the first version of the code was generated with Claude (Anthropic).
Team contribution: _write here exactly what each member did._
