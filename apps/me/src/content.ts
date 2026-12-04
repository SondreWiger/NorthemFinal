// Everything Meg shows that isn't Sondre's own data: the rules, the default habits,
// the two goals with their admission standards, and the training plan.
// Admission facts checked 4 Dec 2026 against the sources listed in GOALS.

export const OWNER_EMAIL = (process.env.ME_OWNER_EMAIL ?? 'sondre@northem.no').toLowerCase();

/* ------------------------------------------------------------------ rules */

export const RULES: { n: number; title: string; tag: string; stats: [string, string][]; rules: string[] }[] = [
  { n: 1, stats: [['23:15', 'Senest i seng'], ['07:15', 'Senest opp'], ['21:15', 'Shutdown']], title: 'Søvn og kveld', tag: 'Ikke til forhandling', rules: [
    'Leggetid senest 23:15 hver dag (også helg de første 8 ukene).',
    'Oppstandelsestid senest 07:15 hver dag (også helg).',
    'Etter kl. 21:15 er det totalforbud mot dyp fokus, planlegging, research, kreative prosjekter og «bare litt til».',
    'Hvis flyt treffer etter 21:00: Stopp med en gang → skriv stikkord på 1–2 minutter → reis deg opp → kaldt vann i ansiktet → shutdown.',
    'Ingen skjerm i sengen. Telefonen lades utenfor soverommet.'] },
  { n: 2, stats: [['2 t', 'Fokus hver hverdag'], ['0', 'Telefon']], title: 'Skole', tag: 'Først skole, så trening', rules: [
    'Skolearbeid skal gjøres før trening på hverdager.',
    'Minimum 2 timer fokusert skolearbeid hver hverdag (uten telefon).',
    'Det som ligger etter skal tas igjen systematisk, ikke «når jeg får tid».'] },
  { n: 3, stats: [['5', 'Dager i uken'], ['3', 'Løpeøkter'], ['2', 'Styrkeøkter']], title: 'Trening', tag: 'Uten treningssenter', rules: [
    'Minimum 5 treningsdager i uken.',
    'Hver uke skal inneholde: minst 3 løpeøkter, minst 2 styrkeøkter (kroppsvekt + det du har), og svømming når mulig.',
    'Klatring er lov, men skal ikke erstatte løping eller pull-ups/push-ups.',
    'Ingen null-dager to dager på rad.'] },
  { n: 4, stats: [['2', 'Faste tidslommer i uken']], title: 'Forholdet', tag: 'Planlagt, ikke tilfeldig', rules: [
    'Kjæresten skal ha minimum to faste, planlagte tidslommer hver uke.',
    'Forholdet skal ikke få lov til å ødelegge søvn, skole eller trening.',
    'Hvis forholdet skaper gjentatt drama eller apati: Ta det opp direkte, ikke la det ligge og råtne.'] },
  { n: 5, stats: [['48 t', 'Til du handler']], title: 'Motivasjon og apati', tag: 'Handling teller', rules: [
    'Motivasjon er irrelevant. Handling er det som teller.',
    'Når apatien kommer: Du har 48 timer på å handle (trening + skole + kontakt med oppfølgingsperson). Etter 48 timer er det ikke lenger lov å «bare vente til det går over».',
    'Du skal ikke stole på viljestyrke alene. Du skal ha ytre rapportering.'] },
  { n: 6, stats: [['1', 'Ting om gangen']], title: 'Generelle regler', tag: 'Én ting om gangen', rules: [
    'Én ting om gangen. Ikke prøv å fikse alt samtidig.',
    'Hvis du faller av planen: Start igjen samme dag eller neste morgen. Ingen dramatikk, ingen «nå er alt ødelagt».',
    'Du skal være ærlig med deg selv. Ingen pynting av hvor mye du faktisk har gjort.',
    'Du skal ikke diskutere disse reglene med deg selv når du er sliten eller umotivert. Da skal du bare følge dem.'] },
  { n: 7, stats: [['SØN', 'Kort status']], title: 'Rapportering', tag: 'Hver søndag', rules: [
    'Hver søndag: Kort status på søvn, trening, skole, hvordan det går med kjæresten, og motivasjonsnivå 1–10.',
    'Enten til en person i virkeligheten, eller her.'] },
];

/* ----------------------------------------------------------------- habits */

export const DEFAULT_HABITS = [
  { slug: 'nofap', name: 'Nofap', color: '#8b6cff', weekly_target: null, sort: 1 },
  { slug: 'dusj', name: 'Dusj', color: '#22b8e6', weekly_target: null, sort: 2 },
  { slug: 'styrke', name: 'Styrke', color: '#ff5a1f', weekly_target: 2, sort: 3 },
  { slug: 'kondis', name: 'Kondis', color: '#ff3366', weekly_target: 3, sort: 4 },
  { slug: 'klatring', name: 'Klatring', color: '#2fbf71', weekly_target: null, sort: 5 },
  { slug: 'tannpuss', name: 'Tannpuss', color: '#ffc21a', weekly_target: null, sort: 6 },
  { slug: 'rydde', name: 'Rydde rommet', color: '#c6f432', weekly_target: null, sort: 7 },
] as const;

/** Which habit a logged session ticks off. */
export const SESSION_HABIT: Record<string, string> = { lop: 'kondis', svom: 'kondis', styrke: 'styrke', klatring: 'klatring' };
export const SESSION_KINDS = [
  { key: 'lop', label: 'Løp' }, { key: 'styrke', label: 'Styrke' }, { key: 'svom', label: 'Svøm' },
  { key: 'klatring', label: 'Klatring' }, { key: 'annet', label: 'Annet' },
] as const;

/** The paper sheets start here; the web grid uses the same 27 rows of 14 days. */
export const GRID_START = '2026-11-30';
export const GRID_ROWS = 27;

/* ------------------------------------------------------------------ goals */

export type GoalKey = 'delta' | '330';
export type Metric = { key: string; label: string; unit: string; lower?: boolean; fmt?: 'time' };

export const METRICS: Metric[] = [
  { key: 'run3000', label: '3000 m løp', unit: 'mm:ss', lower: true, fmt: 'time' },
  { key: 'pullups', label: 'Pull-ups (overtak, strak)', unit: 'reps' },
  { key: 'pushups', label: 'Armhevinger', unit: 'reps' },
  { key: 'situps', label: 'Sit-ups', unit: 'reps' },
  { key: 'backext', label: 'Ryggheving', unit: 'reps' },
  { key: 'swim100', label: '100 m svøm', unit: 'mm:ss', lower: true, fmt: 'time' },
  { key: 'swim200', label: '200 m svøm', unit: 'mm:ss', lower: true, fmt: 'time' },
  { key: 'underwater', label: 'Undervannssvømming', unit: 'm' },
  { key: 'dive', label: 'Dykk (dybde)', unit: 'm' },
  { key: 'bench60', label: 'Benk 60 kg', unit: 'reps' },
  { key: 'deadlift3', label: 'Markløft trap bar ×3', unit: 'kg' },
  { key: 'vestpush', label: 'Armhevinger m/ 35 kg vest', unit: 'reps' },
  { key: 'vesthang', label: 'Hang-ups m/ 15 kg vest', unit: 'reps' },
  { key: 'run6min', label: 'Kondisjonsløp 6 min (PHS)', unit: 'm' },
];
export const metric = (k: string) => METRICS.find((m) => m.key === k);

export type Standard = { metric: string; target: number; text: string };

export const GOALS: Record<GoalKey, {
  key: GoalKey; name: string; long: string; color: string; unit: string; why: string;
  steps: { t: string; d: string; gate?: boolean }[];
  tests: { title: string; items: Standard[] }[];
  notes: string[]; sources: { label: string; url: string }[];
}> = {
  delta: {
    key: 'delta', name: 'DELTA', long: 'Beredskapstroppen · Politiet', color: '#ff2d2d', unit: 'Politiets nasjonale beredskapstropp',
    why: 'Politiets skarpeste enhet. Krever politiutdanning, minst 25 år og at du består en av de tøffeste testene i Norge.',
    steps: [
      { t: 'VGS med gode karakterer', d: 'Plass på fysiske tester ved Politihøgskolen rangeres på poeng per 1. mars.' },
      { t: 'Førstegangstjeneste', d: 'Ikke et formelt krav, men gir erfaring, form og et sterkere grunnlag.' },
      { t: 'Opptak til Politihøgskolen', d: 'Seks fysiske tester i Oslo, midt i mai til tidlig juni. Stryk på én = ute.', gate: true },
      { t: 'Bachelor i politiutdanning', d: '3 år.' },
      { t: 'Operativ tjeneste i politiet', d: 'Bli god på patrulje og innsats mens du venter på alderen.' },
      { t: 'Søk GUBT Del 1 (minst 25 år)', d: 'Frist 1. februar via Digipost til PHS. Opptak er ofte annethvert år. Krever HEMMELIG-klarering og helseattest.', gate: true },
      { t: 'Beredskapstroppen', d: 'Halve tiden trening, halve tiden politiarbeid.' },
    ],
    tests: [
      { title: 'Steg 1 · Politihøgskolen (menn)', items: [
        { metric: 'pullups', target: 4, text: '4 kroppshev, høy stang' },
        { metric: 'bench60', target: 4, text: 'Benk 60 kg × 4' },
        { metric: 'run6min', target: 802, text: '802 m på 6 min (hekkeløype)' },
        { metric: 'swim100', target: 150, text: '100 m svøm under 2:30' },
        { metric: 'underwater', target: 10, text: 'Undervann ~10 m, hente to ringer' },
        { metric: 'dive', target: 2.5, text: 'Dykk 2,5 m, hente ring' },
      ] },
      { title: 'Steg 2 · Beredskapstroppen (fra opptak 2027)', items: [
        { metric: 'run3000', target: 750, text: '3000 m tredemølle (1 %) under 12:30' },
        { metric: 'deadlift3', target: 120, text: 'Markløft trap bar 120 kg × 3' },
        { metric: 'vestpush', target: 8, text: 'Armhevinger m/ 35 kg vest × 8' },
        { metric: 'vesthang', target: 4, text: 'Hang-ups m/ 15 kg vest × 4' },
        { metric: 'swim200', target: 300, text: '200 m svøm under 5:00' },
        { metric: 'underwater', target: 12, text: 'Undervann minst 12 m' },
        { metric: 'dive', target: 5, text: 'Dykk til 5 m' },
      ] },
    ],
    notes: ['Trappeløp m/ 15 kg vest, snitt 27 s eller bedre.', 'Fobitester, personlighetstester, intervju og arbeidstester kommer i tillegg.'],
    sources: [
      { label: 'PHS: fysiske tester', url: 'https://www.politihogskolen.no/studier/politiutdanning/soknad-og-opptak/opptakskrav/fysiske-tester/' },
      { label: 'PHS: Beredskapstroppen Del 1', url: 'https://www.politihogskolen.no/studier/master-etter-og-videreutdanninger/innsatspersonell-til-politiets-beredskapstropp-del/' },
    ],
  },
  '330': {
    key: '330', name: '330', long: 'Redningsmann · 330 skvadron', color: '#ff8a00', unit: 'Luftforsvarets redningshelikopter (AW101 SAR Queen)',
    why: 'Den som går ned i vaieren. Krever helsefaglig utdanning, førstegangstjeneste og en seleksjon på Rygge.',
    steps: [
      { t: 'VGS', d: 'Realfag hjelper, og helsefag åpner døren videre.' },
      { t: 'Førstegangstjeneste + sesjon', d: 'Krav før kursstart. Evnetest fra sesjon: minst karakter 5.', gate: true },
      { t: 'Helsefaglig utdanning med autorisasjon', d: 'Bachelor i sykepleie, bachelor i paramedisin, eller ambulansefagarbeider med autorisasjon.', gate: true },
      { t: 'Prehospital erfaring', d: 'Minst to års relevant erfaring er ønsket (ambulanse, akutt).' },
      { t: 'Søk redningsmann (maks 35 år)', d: 'Grovsortering, så 5 faser på Rygge: tester, fysisk, feltøvelse, intervju, FMI.', gate: true },
      { t: 'Utdanning 9–12 mnd', d: 'AW101-kurs, operativ utsjekk, SERE, FMI.' },
      { t: '330 skvadron', d: 'Redningsmann på redningshelikopteret.' },
    ],
    tests: [
      { title: 'Nasjonal standard for redningsmenn', items: [
        { metric: 'run3000', target: 720, text: '3000 m under 12:00' },
        { metric: 'pullups', target: 9, text: '9 pull-ups, overtak, strak heng' },
        { metric: 'pushups', target: 30, text: '30 armhevinger' },
        { metric: 'situps', target: 40, text: '40 sit-ups' },
        { metric: 'backext', target: 15, text: '15 ryggheving' },
        { metric: 'swim200', target: 300, text: '200 m svøm (rangert, sett 5:00 som gulv)' },
      ] },
    ],
    notes: ['1000 m svøm med drakt, finner, maske og snorkel: rangert.', 'Medisinballstøt og stille lengde: karakter 6.', 'Syn: 1,0 med/uten briller, minst 0,5 uten per øye. Helseklasse A3R. Klarering HEMMELIG.'],
    sources: [{ label: 'Forsvaret: Redningsmann', url: 'https://www.forsvaret.no/utdanning/utdanninger/redningsmann' }],
  },
};

/** The numbers that matter for both paths: train for these and both doors stay open. */
export const SHARED: Standard[] = [
  { metric: 'run3000', target: 720, text: '3000 m under 12:00' },
  { metric: 'pullups', target: 9, text: '9 pull-ups' },
  { metric: 'pushups', target: 30, text: '30 armhevinger' },
  { metric: 'situps', target: 40, text: '40 sit-ups' },
  { metric: 'swim200', target: 300, text: '200 m svøm under 5:00' },
  { metric: 'underwater', target: 12, text: '12 m undervann' },
];

/* ------------------------------------------------------------------- plan */

export type PlanDay = { kind: 'lop' | 'styrke' | 'svom' | 'klatring' | 'hvile'; title: string; detail: string };
export type Phase = { key: string; name: string; weeks: [number, number]; focus: string; days: PlanDay[] };

// Monday first. A 20 week cycle that repeats with higher targets. Every week has
// 3 runs, 2 strength sessions, a swim and one real rest day (rule 3).
export const PLAN: Phase[] = [
  { key: 'grunn', name: 'Grunnmur', weeks: [1, 6], focus: 'Vane, teknikk og rolig volum. Ingen helter.', days: [
    { kind: 'styrke', title: 'Styrke A', detail: 'Pull-ups 5 × (maks − 1), negativer hvis under 5 · Armhevinger 5 × 12 · Knebøy 4 × 20 · Planke 3 × 45 s · Ryggheving 3 × 15' },
    { kind: 'lop', title: 'Intervall', detail: '10 min rolig · 6 × 2 min hardt / 1 min gå · 10 min rolig' },
    { kind: 'svom', title: 'Svøm teknikk', detail: '600–800 m: crawl og bryst, 4 × 25 m rygg. Undervann bare med makker på kanten.' },
    { kind: 'styrke', title: 'Styrke B', detail: 'Hang-ups 4 × maks · Smale armhevinger 4 × 10 · Utfall 3 × 12 · Sit-ups 4 × 20 · Ryggheving 3 × 15' },
    { kind: 'lop', title: 'Rolig', detail: '30–35 min i prat-tempo' },
    { kind: 'lop', title: 'Langtur', detail: '45–60 min rolig. Klatring etterpå er lov.' },
    { kind: 'hvile', title: 'Hvile + rapport', detail: 'Mobilitet 15 min. Søndagsrapport. Plan uka.' },
  ] },
  { key: 'bygg', name: 'Bygg', weeks: [7, 12], focus: 'Mer intensitet. Sekk på ryggen i styrke.', days: [
    { kind: 'styrke', title: 'Styrke A + sekk', detail: 'Pull-ups stige 1-2-3-4-5 × 3 · Armhevinger m/ 10 kg sekk 5 × 10 · Bulgarske utfall 4 × 10 · Hollow hold 4 × 30 s' },
    { kind: 'lop', title: '4 × 4 min', detail: '15 min oppvarming · 4 × 4 min hardt / 2 min jogg · 10 min ned' },
    { kind: 'svom', title: 'Svøm volum', detail: '1000 m: 4 × 200 m jevnt + 4 × 25 m undervann-progresjon (alltid med makker)' },
    { kind: 'styrke', title: 'Styrke B + sekk', detail: 'Hang-ups m/ sekk 5 × 4 · Dips 4 × 10 · Step-ups m/ sekk 4 × 12 · Sit-ups 5 × 20 · Ryggheving 4 × 15' },
    { kind: 'lop', title: 'Terskel', detail: '10 min rolig · 20 min jevnt hardt · 10 min rolig' },
    { kind: 'lop', title: 'Langtur', detail: '60–75 min rolig, eller klatring + 40 min løp' },
    { kind: 'hvile', title: 'Hvile + rapport', detail: 'Mobilitet. Søndagsrapport.' },
  ] },
  { key: 'spes', name: 'Spesifikk', weeks: [13, 18], focus: 'Trener testene direkte: 4:00 per km, 9 pull-ups, 200 m.', days: [
    { kind: 'styrke', title: 'Test-styrke', detail: 'Pull-ups EMOM 10 min × 3–5 · Armhevinger 3 × 30 · Sit-ups 3 × 40 · Markløft/sekk-løft 5 × 5' },
    { kind: 'lop', title: '6 × 500 m', detail: '6 × 500 m i 3:50/km / 90 s pause. Mål: 3000 m-fart sitter.' },
    { kind: 'svom', title: '200 m-fart', detail: '6 × 50 m hardt · 200 m tidsforsøk · undervann 3 × 12 m (med makker)' },
    { kind: 'styrke', title: 'Vest/sekk', detail: 'Hang-ups m/ 15 kg × maks × 4 · Armhevinger m/ vekt × maks × 4 · Trappeløp m/ sekk 6 ×' },
    { kind: 'lop', title: '3 × 1000 m', detail: '3 × 1000 m i 3:55/km / 2 min pause' },
    { kind: 'lop', title: 'Langtur', detail: '60 min rolig' },
    { kind: 'hvile', title: 'Hvile + rapport', detail: 'Mobilitet. Søndagsrapport.' },
  ] },
  { key: 'test', name: 'Test og lett', weeks: [19, 20], focus: 'Uke 19: ta alle testene og logg dem. Uke 20: lett, så ny runde.', days: [
    { kind: 'styrke', title: 'TEST: styrke', detail: 'Pull-ups, armhevinger, sit-ups, ryggheving. Full hvile mellom. Logg alt.' },
    { kind: 'lop', title: 'Rolig', detail: '30 min rolig + 4 stigningsløp' },
    { kind: 'svom', title: 'TEST: svøm', detail: '100 m og 200 m på tid · undervann maks (med makker!)' },
    { kind: 'hvile', title: 'Hvile', detail: 'Gå tur. Sov.' },
    { kind: 'lop', title: 'Aktivering', detail: '20 min rolig + 3 × 200 m raskt' },
    { kind: 'lop', title: 'TEST: 3000 m', detail: 'Bane eller flat strekning. 15 min oppvarming. Logg tiden.' },
    { kind: 'hvile', title: 'Hvile + rapport', detail: 'Se på tallene. Hva er svakest? Det blir fokus neste runde.' },
  ] },
];
export const CYCLE_WEEKS = 20;
