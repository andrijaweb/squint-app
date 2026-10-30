import type {
  AuditErrorCode,
  FindingSource,
  HeuristicId,
  LighthouseCategory,
  Priority,
} from "@squint/shared";

/** Serbian plural form for a count: 1 element, 2 elementa, 5 elemenata, 21 element. */
function plural(count: number, one: string, few: string, many: string): string {
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  if (lastDigit === 1 && lastTwo !== 11) return one;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

/**
 * All user-facing text, in Serbian (Latin script). Kept in one module so that an English
 * version can be added later without touching components.
 */
export const messages = {
  appName: "Squint",
  auth: {
    loginTitle: "Prijava",
    loginSubtitle: "Prijavite se da biste videli svoje analize.",
    loginSubmit: "Prijavi se",
    loginPending: "Prijavljivanje…",
    registerTitle: "Registracija",
    registerSubtitle: "Napravite nalog da biste pokretali analize.",
    registerSubmit: "Napravi nalog",
    registerPending: "Pravim nalog…",
    name: "Ime",
    email: "Email",
    emailPlaceholder: "ime@primer.rs",
    password: "Lozinka",
    passwordHint: "Najmanje 8 znakova.",
    inviteCode: "Pozivni kod",
    inviteCodeHint: "Registracija je za sada samo uz pozivni kod.",
    showPassword: "Prikaži lozinku",
    hidePassword: "Sakrij lozinku",
    noAccount: "Nemate nalog?",
    goToRegister: "Registrujte se",
    hasAccount: "Već imate nalog?",
    goToLogin: "Prijavite se",
    logout: "Odjavi se",
    // Better Auth error codes, plus NAME_REQUIRED, PASSWORD_REQUIRED and INVITE_CODE_REQUIRED
    // from our own checks before the request (lib/auth-validation.ts).
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Pogrešan email ili lozinka.",
      USER_ALREADY_EXISTS: "Nalog sa ovim emailom već postoji.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Nalog sa ovim emailom već postoji.",
      PASSWORD_TOO_SHORT: "Lozinka mora imati najmanje 8 znakova.",
      PASSWORD_TOO_LONG: "Lozinka je predugačka.",
      INVALID_EMAIL: "Email nije ispravan.",
      // Wrong current password when changing it (settings).
      INVALID_PASSWORD: "Trenutna lozinka nije tačna.",
      NAME_REQUIRED: "Unesite ime.",
      PASSWORD_REQUIRED: "Unesite lozinku.",
      INVITE_CODE_REQUIRED: "Unesite pozivni kod.",
      // From the sign-up hook in lib/auth.ts.
      INVALID_INVITE_CODE: "Pozivni kod nije tačan.",
      unknown: "Nešto nije u redu. Pokušajte ponovo.",
    },
  },
  appHeader: {
    accountMenu: "Meni naloga",
    settings: "Podešavanja naloga",
  },
  // Unknown addresses, and audits that do not exist or belong to someone else.
  notFound: {
    title: "Stranica ne postoji",
    eyebrow: "Greška 404",
    heading: "Ovde nema ničega",
    text: "Link je možda pogrešan, ili stranica više ne postoji. Ako ste otvorili tuđu analizu, ona je vidljiva samo onome ko ju je pokrenuo.",
    back: "Nazad na početnu",
  },
  settings: {
    title: "Podešavanja naloga",
    sections: "Delovi podešavanja",
    profileTitle: "Profil",
    profileDescription: "Ime se prikazuje u meniju naloga.",
    emailNote: "Email ne može da se promeni.",
    save: "Sačuvaj",
    saving: "Čuvam…",
    saved: "Ime je sačuvano.",
    passwordTitle: "Lozinka",
    passwordDescription: "Posle promene lozinke bićete odjavljeni na svim ostalim uređajima.",
    currentPassword: "Trenutna lozinka",
    newPassword: "Nova lozinka",
    changePassword: "Promeni lozinku",
    changing: "Menjam lozinku…",
    changed: "Lozinka je promenjena. Na ostalim uređajima ste odjavljeni.",
  },
  // The brand panel next to the login and register forms. Written for people who analyze the
  // sites of their (future) clients, in plain words: no viewport widths, no WCAG.
  authPanel: {
    headline: "Pokažite klijentima šta na njihovom sajtu treba popraviti.",
    facts: [
      "Pregled sajta na računaru, tabletu i telefonu.",
      "Automatske provere i AI procena na jednom mestu.",
      "Uz svaki problem dobijate predlog kako da ga rešite.",
    ],
    illustration:
      "Primer stranice sa tri označena problema: tekst se slabo vidi, dugme je premalo, neujednačen razmak.",
    illustrationUrl: "primer.rs",
    contrastTag: "Tekst se slabo vidi",
    targetTag: "Dugme je premalo",
    spacingTag: "Neujednačen razmak",
  },
  dashboard: {
    title: "Analize",
    eyebrow: "Nova analiza",
    heading: "Koji sajt da pogledamo?",
    intro:
      "Nalepite link i za par minuta dobijate izveštaj: šta ne valja na desktopu, tabletu i telefonu i kako to da popravite.",
    // Measured on 49 audits with Gemini: 84 to 202 s, median 96 s (docs/decisions.md).
    durationHint:
      "Analiza obično traje 1-3min. Slobodno zatvorite stranicu, izveštaj će vas sačekati.",
    publicHint: "Radi samo sa javnim stranicama. Ono što je iza logina ne možemo da vidimo.",
    devices: { desktop: "Računar", tablet: "Tablet", mobile: "Telefon" },
    stepsTitle: "Šta se dešava posle klika",
    steps: [
      { title: "Snimak stranice", text: "Na sva tri ekrana" },
      { title: "Provere i AI procena", text: "Čitljivost, pristupačnost, upotrebljivost" },
      { title: "Izveštaj", text: "Problemi po važnosti, sa predlozima" },
    ],
    listTitle: "Analize",
    searchLabel: "Pretraži analize po adresi",
    searchPlaceholder: "Pretraži po adresi",
    clearSearch: "Obriši pretragu",
    // Read after the count next to the heading: "14 analiza".
    auditsWord: (count: number) => plural(count, "analiza", "analize", "analiza"),
    filterLabel: "Prikaži analize",
    filters: { all: "Sve", done: "Završene", running: "U toku", failed: "Neuspešne" },
    columns: {
      site: "Sajt",
      status: "Status",
      high: "Visok",
      medium: "Srednji",
      low: "Nizak",
      created: "Pokrenuta",
      actions: "Opcije",
    },
    badges: { queued: "Na čekanju", running: "U toku", done: "Završeno", failed: "Neuspešno" },
    // Short reasons for the list; the audit page shows the full explanation.
    errorsShort: {
      "site-not-found": "Sajt na ovoj adresi ne postoji",
      "connection-failed": "Sajt nije dostupan",
      "certificate-error": "Neispravan sigurnosni sertifikat",
      "page-load-timeout": "Stranica se nije učitala na vreme",
      "http-error": "Sajt je odgovorio greškom",
      "blocked-address": "Adresa vodi na internu mrežu",
      "queue-unavailable": "Analiza nije mogla da počne",
      interrupted: "Obrada je prekinuta",
      internal: "Greška u našem sistemu",
    } satisfies Record<AuditErrorCode, string>,
    today: "Danas",
    yesterday: "Juče",
    shown: (from: number, to: number, total: number) => `Prikazano ${from} do ${to} od ${total}`,
    pageLabel: "Strana",
    pageOfTotal: (pages: number) => `od ${pages}`,
    pageHint: "Upišite broj strane i pritisnite Enter.",
    pagination: "Stranice",
    previous: "Prethodna",
    next: "Sledeća",
    rowMenu: (host: string) => `Još opcija za ${host}`,
    rerun: "Ponovo analiziraj",
    copyUrl: "Kopiraj adresu",
    copied: "Adresa je kopirana.",
    empty: {
      title: "Još nema analiza",
      text: "Upišite adresu sajta svog klijenta iznad. Kada analiza bude gotova, ovde ćete videti koliko je problema pronađeno i koliko su važni.",
    },
    noResults: {
      title: "Nijedna analiza ne odgovara izboru",
      text: "Promenite pretragu ili filter, ili pogledajte sve analize.",
      showAll: "Prikaži sve analize",
    },
  },
  audit: {
    urlLabel: "Link stranice",
    urlPlaceholder: "primer.rs",
    submit: "Pokreni analizu",
    submitPending: "Pokrećem…",
    invalidUrl: "Ovo ne liči na ispravan link. Probajte ovako: primer.rs",
    blockedUrl:
      "Ovaj link vodi na internu mrežu ili na neuobičajen port. Možemo da analiziramo samo javne sajtove.",
    submitFailed: "Analiza nije pokrenuta. Pokušajte ponovo.",
    progressTitle: "Analiza stranice",
    steps: {
      queued: "Čeka u redu",
      capturing: "Snimam stranicu",
      checking: "Pokrećem automatske provere",
      evaluating: "Analiziram dizajn pomoću AI modela",
      merging: "Objedinjujem nalaze",
    },
    statuses: {
      queued: "Na čekanju",
      capturing: "Snimanje",
      checking: "Provere",
      evaluating: "AI analiza",
      merging: "Objedinjavanje",
      done: "Završeno",
      failed: "Neuspešno",
    },
    // Read by screen readers next to each step's icon.
    stepStates: {
      done: "završeno",
      current: "u toku",
      pending: "na čekanju",
      failed: "neuspešno",
    },
    elapsed: "Proteklo vreme",
    done: "Analiza je završena.",
    failedIn: (step: string) => `Analiza nije uspela u koraku „${step}“.`,
    technicalDetails: "Tehnički detalji",
    errors: {
      "site-not-found": "Sajt na ovoj adresi ne postoji. Proverite da li je adresa tačno upisana.",
      "connection-failed":
        "Ne možemo da se povežemo sa sajtom. Možda je trenutno nedostupan; pokušajte ponovo kasnije.",
      "certificate-error":
        "Sajt ima neispravan sigurnosni sertifikat (HTTPS), pa stranica nije učitana.",
      "page-load-timeout":
        "Stranica se nije učitala na vreme. Sajt je možda spor ili preopterećen; pokušajte ponovo.",
      "http-error":
        "Sajt je na ovoj adresi odgovorio greškom (stranica ne postoji ili pristup nije dozvoljen).",
      "blocked-address":
        "Link (ili preusmerenje sa njega) vodi na internu mrežu ili na neuobičajen port. Možemo da analiziramo samo javne sajtove.",
      "queue-unavailable":
        "Analiza trenutno ne može da se pokrene. Pokušajte ponovo za nekoliko minuta.",
      interrupted: "Obrada je prekinuta pre kraja. Pokrenite analizu ponovo.",
      internal: "Došlo je do greške u našem sistemu. Pokušajte ponovo kasnije.",
    } satisfies Record<AuditErrorCode, string>,
    pollError: "Ne mogu da osvežim status. Pokušavam ponovo…",
    backToDashboard: "Sve analize",
  },
  // The audit page: its header, the progress and failure views, and the report.
  auditPage: {
    openSite: "Otvori sajt u novoj kartici",
    analyzed: (date: string, duration: string) => `Analizirano ${date} · trajalo ${duration}`,
    started: (date: string) => `Pokrenuto ${date}`,
    stopped: (date: string, duration: string) => `Pokrenuto ${date} · prekinuto posle ${duration}`,
    rerun: "Ponovo analiziraj",
    retry: "Pokušaj ponovo",
    rerunPending: "Pokrećem…",
    runningTitle: "Analiza je u toku",
    autoRefresh: "Ova strana se sama osvežava.",
    elapsed: "Proteklo vreme",
    canLeave:
      "Možete da zatvorite stranicu. Analiza se nastavlja, a rezultat ćete naći u listi analiza.",
    steps: {
      queued: "Čeka u redu",
      capturing: "Snimanje stranice",
      checking: "Automatske provere",
      evaluating: "AI procena dizajna",
      merging: "Objedinjavanje nalaza",
    },
    stepDone: (duration: string) => `Završeno za ${duration}`,
    stepUnderSecond: "Završeno za manje od sekunde",
    stepPart: (done: number, total: number) => `Deo ${done} od ${total}`,
    stepRunning: "U toku",
    stepNext: "Sledi",
    stepNotRun: "Nije pokrenuto",
    stepFailed: (duration: string) => `Nije uspelo posle ${duration}`,
    stepsLabel: "Koraci analize",
    soFarTitle: "Do sada",
    soFarNote: "Problemi i njihova važnost biće poznati kad se analiza završi.",
    failedTitle: (step: string) => `Analiza nije uspela u koraku „${step}“`,
    priorityCards: {
      1: { label: "Visok prioritet", hint: "Popravite prvo" },
      2: { label: "Srednji prioritet", hint: "Sledeće na redu" },
      3: { label: "Nizak prioritet", hint: "Kad stignete" },
    } satisfies Record<Priority, { label: string; hint: string }>,
    sources: (problems: number, rule: number, ai: number) =>
      `${problems} ${plural(problems, "problem", "problema", "problema")}: ${rule} iz automatskih provera i ${ai} iz AI procene. Problem koji se javlja na više ekrana računa se jednom.`,
    problemsTitle: "Problemi",
    priorityFilter: "Prioritet",
    sourceFilter: "Izvor",
    allPriorities: "Svi",
    priorityShort: { 1: "Visok", 2: "Srednji", 3: "Nizak" } satisfies Record<Priority, string>,
    allSources: "Svi izvori",
    sourceShort: { rule: "Provere", ai: "AI" } satisfies Record<FindingSource, string>,
    sourceLabels: { rule: "Automatska provera", ai: "AI procena" } satisfies Record<
      FindingSource,
      string
    >,
    showMore: (count: number) =>
      `Prikaži još ${count} ${plural(count, "problem", "problema", "problema")}`,
    noProblems: "Analiza nije pronašla probleme.",
    noMatch: "Nijedan problem ne odgovara izboru.",
    wholePage: "cela stranica",
    devicesList: (devices: string[]) =>
      devices.length > 1
        ? `${devices.slice(0, -1).join(", ")} i ${devices.at(-1)}`
        : devices.join(""),
    howToFix: "Kako popraviti",
    elementsTitle: "Elementi na stranici",
    showElements: (count: number) =>
      `Prikaži još ${count} ${plural(count, "element", "elementa", "elemenata")}`,
    technical: "Tehnički detalji",
    ruleId: (category: string) => `Pravilo: ${category}`,
    showOnScreenshot: "Prikaži na snimku",
    hideScreenshot: "Sakrij snimak",
    viewer: {
      device: "Ekran",
      alt: (device: string) => `Snimak stranice na ekranu: ${device}`,
      scrollArea: (device: string) => `Snimak stranice, ${device}`,
      marked: (count: number) =>
        `${count} ${plural(count, "element označen", "elementa označena", "elemenata označeno")}`,
      pick: "Izaberite problem i snimak se pomera do njega.",
      page: "Ovaj problem se odnosi na celu stranicu.",
      hidden: "Element nije vidljiv na ovom snimku.",
      below: "Element je ispod snimljenog dela stranice.",
      notHere: "Ovaj problem nije nađen na ovom ekranu.",
    },
    details: {
      title: "Kako je napravljen ovaj izveštaj",
      model: "AI model",
      effort: "Nivo razmišljanja",
      versions: "Verzija uputstva i rubrike",
      versionsValue: (prompt: string, rubric: string) => `prompt ${prompt} · rubrika ${rubric}`,
      calls: "AI pozivi",
      callsValue: (runs: number, failed: number) =>
        failed === 0 ? `${runs}, svi uspešni` : `${runs}, od toga ${failed} neuspešno`,
      screens: "Snimljeni ekrani",
      notes: "Napomene sa snimanja",
      noNotes: "Nema napomena.",
      noAi: "AI procena nije pokrenuta.",
      // AI_EFFORT is sent to Gemini as its thinking level.
      efforts: { minimal: "minimalni", low: "nizak", medium: "srednji", high: "visok" },
    },
  },
  findings: {
    title: "Nalazi automatskih provera",
    none: "Automatske provere nisu pronašle probleme.",
    severity: { 4: "Kritično", 3: "Ozbiljno", 2: "Umereno", 1: "Manje bitno" } as Record<
      number,
      string
    >,
    recommendation: "Preporuka",
    wholePage: "cela stranica",
    viewports: (widths: number[]) => `${widths.join(", ")} px`,
    elements: (count: number) => `${count} ${plural(count, "element", "elementa", "elemenata")}`,
    showElements: (count: number) => `Prikaži elemente (${count})`,
  },
  report: {
    title: "Izveštaj",
    intro:
      "Nalazi automatskih provera i AI evaluacije, poređani po prioritetu. Problem koji se javlja na više širina ekrana prikazan je jednom, sa svim širinama.",
    priorityHelp:
      "Prioritet zavisi od težine problema. Problem koji je proveren na više širina ekrana i javlja se na svima dobija viši prioritet.",
    summaryCaption: "Broj problema po prioritetu i izvoru",
    priorityColumn: "Prioritet",
    total: "Ukupno",
    priorities: { 1: "Visok", 2: "Srednji", 3: "Nizak" } satisfies Record<Priority, string>,
    priorityTitles: {
      1: "Visok prioritet",
      2: "Srednji prioritet",
      3: "Nizak prioritet",
    } satisfies Record<Priority, string>,
    // Plural for the summary table columns, singular for the label on each problem.
    sourceColumns: {
      rule: "Automatske provere",
      ai: "AI evaluacija",
    } satisfies Record<FindingSource, string>,
    sources: { rule: "Automatska provera", ai: "AI evaluacija" } satisfies Record<
      FindingSource,
      string
    >,
    problems: (count: number) => `${count} ${plural(count, "problem", "problema", "problema")}`,
    merged: (problems: number, findings: number) =>
      `${problems} ${plural(problems, "problem", "problema", "problema")} iz ${findings} nalaza: isti problem nađen na više širina ekrana računa se jednom.`,
  },
  ai: {
    title: "AI heuristička evaluacija",
    intro:
      "AI model je procenio snimke stranice (desktop i mobilni) prema Nilsenovim heuristikama upotrebljivosti.",
    none: "AI evaluacija nije pronašla probleme.",
    demo: "Demo režim: AI evaluacija je pokrenuta bez pravog AI modela (AI_PROVIDER=mock). Nalazi ispod služe samo za proveru prikaza i ne opisuju stvarne probleme stranice.",
    config: (modelId: string, effort: string | null, promptVersion: string) =>
      `Model: ${modelId}${effort ? ` · nivo razmišljanja: ${effort}` : ""} · verzija prompta: ${promptVersion}`,
    someFailed: (failed: number, runs: number) =>
      `${failed} od ${runs} AI poziva nije uspelo; prikazani su nalazi uspešnih poziva.`,
    allFailed:
      "AI evaluacija nije uspela; prikazani su samo nalazi automatskih provera. Analizu možete pokrenuti ponovo.",
    heuristics: {
      H1: "Vidljivost stanja sistema",
      H2: "Usklađenost sa stvarnim svetom",
      H3: "Kontrola i sloboda korisnika",
      H4: "Doslednost i standardi",
      H5: "Sprečavanje grešaka",
      H6: "Prepoznavanje umesto prisećanja",
      H7: "Fleksibilnost i efikasnost upotrebe",
      H8: "Estetski i minimalistički dizajn",
      H9: "Prepoznavanje, razumevanje i ispravljanje grešaka",
      H10: "Pomoć i dokumentacija",
    } satisfies Record<HeuristicId, string>,
  },
  lighthouse: {
    title: "Google Lighthouse ocene, na telefonu",
    categories: {
      performance: "Performanse",
      accessibility: "Pristupačnost",
      "best-practices": "Dobre prakse",
      seo: "SEO",
    } satisfies Record<LighthouseCategory, string>,
    failed: "Lighthouse provera nije uspela; ostale provere su urađene.",
    variability: "Ocene, naročito performanse, mogu malo da se razlikuju između dva pokretanja.",
  },
  screenshots: {
    title: "Snimci stranice",
    devices: { desktop: "Računar", tablet: "Tablet", mobile: "Telefon" },
    alt: (width: number) => `Snimak stranice na širini ${width} px`,
    openFull: "Otvori u punoj veličini",
    warnings: {
      "cookie-banner-detected": "Primećen je baner za kolačiće; može da prekrije deo sadržaja.",
      "page-height-truncated":
        "Stranica je duža od snimljenog dela; analiziran je samo gornji deo.",
      "elements-truncated": "Stranica ima veoma mnogo elemenata; u sažetak je ušao samo deo.",
      "network-not-idle": "Stranica je još učitavala sadržaj kada je snimljena.",
      "page-load-incomplete":
        "Stranica se nije potpuno učitala ni posle 15 s (najčešće zbog reklama ili skripti za praćenje); analizirano je ono što je bilo prikazano.",
      "horizontal-overflow": "Sadržaj je širi od ekrana, pa se stranica pomera i vodoravno.",
      "blocked-requests":
        "Stranica je pokušala da učita nešto sa interne adrese; ti zahtevi su blokirani, pa deo sadržaja možda nedostaje.",
    },
  },
} as const;

/** Maps a Better Auth error code to a Serbian message. */
export function authErrorMessage(code: string | undefined): string {
  const errors: Record<string, string> = messages.auth.errors;
  return (code && errors[code]) || messages.auth.errors.unknown;
}
