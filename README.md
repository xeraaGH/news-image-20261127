# The World in One Day — Friday 27 November 2026

![make.fun](https://make.fun/badge/news-image-20261127.svg)
![rank](https://make.fun/badge/news-image-20261127/xeraaGH/news-image-20261127/rank.svg)
![reward](https://make.fun/badge/news-image-20261127/xeraaGH/news-image-20261127/reward.svg)

Bounty: https://make.fun/bounty/news-image-20261127

A program that draws one 1024x1024 image summing up the world's news of
**Friday 27 November 2026** — **44 stories, 12 regions, 22 fields** — as a
"world atlas" page, drawn entirely in code (zero dependencies, standard
library only; the program hand-builds a truecolour PNG with a hand-written
5x7 bitmap font and pixel-primitive pictograms).

## What the image shows

- **Masthead:** "THE WORLD IN ONE DAY" over "FRIDAY 27 NOVEMBER 2026",
  with a one-line standfirst naming the three hero stories.
- **Hero triptych** (drawn scenes, top of page):
  1. US military disables the Iran blockade runner M/V Pacific Archer in
     the Gulf of Oman — crew unharmed.
  2. Chinese shares post their biggest gain in two years — Shanghai
     +3.74%, Hang Seng +3.32%.
  3. New Zealand hung parliament — Luxon's coalition holds 65 seats, one
     short of the 61-seat majority.
- **World-map band:** simplified continents with a numbered dot per
  region showing how many stories each region contributes.
- **UTC timeline:** the day from 00:00 to 24:00 with six key moments.
- **Story atlas:** all 44 stories, numbered, grouped under 12 region
  labels (Gulf & Middle East, Europe, Eastern Europe & Russia, Ukraine
  War, East Asia, South Asia, Southeast Asia, Oceania, North America,
  Latin America, Africa, Global & Science), each with a one-line headline
  and a small drawn field icon.
- **Fields index:** 22 fields — Conflict, Politics, Elections, Diplomacy,
  Defence, Economy, Markets, Finance, Energy, Technology, Space, Science,
  Climate, Environment, Health, Justice, Migration, Disaster, Society,
  Culture, Trade, Transport.
- **Footer editor's check:** every story above was first reported on
  Friday 27 November 2026. Sources: AP, Reuters, BBC, Xinhua, DW,
  Al Jazeera, Euronews.

## How to run

```sh
mkdir -p /output
node main.ts   # writes /output/entry.png (1024x1024, deterministic)
```

Run it twice and the bytes are identical — no network, no clock, no
randomness anywhere in the program.
