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
    email: "E-pošta",
    emailPlaceholder: "ime@primer.rs",
    password: "Lozinka",
    passwordHint: "Najmanje 8 znakova.",
    showPassword: "Prikaži lozinku",
    hidePassword: "Sakrij lozinku",
    noAccount: "Nemate nalog?",
    goToRegister: "Registrujte se",
    hasAccount: "Već imate nalog?",
    goToLogin: "Prijavite se",
    logout: "Odjavi se",
    // Better Auth error codes, plus NAME_REQUIRED and PASSWORD_REQUIRED from our own checks
    // before the request (lib/auth-validation.ts).
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Pogrešna e-pošta ili lozinka.",
      USER_ALREADY_EXISTS: "Nalog sa ovom e-poštom već postoji.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Nalog sa ovom e-poštom već postoji.",
      PASSWORD_TOO_SHORT: "Lozinka mora imati najmanje 8 znakova.",
      PASSWORD_TOO_LONG: "Lozinka je predugačka.",
      INVALID_EMAIL: "E-pošta nije ispravna.",
      NAME_REQUIRED: "Unesite ime.",
      PASSWORD_REQUIRED: "Unesite lozinku.",
      unknown: "Nešto nije u redu. Pokušajte ponovo.",
    },
  },
  // The brand panel next to the login and register forms.
  authPanel: {
    headline: "Pronađite probleme upotrebljivosti pre vaših korisnika.",
    captureFact: "Snimak stranice na",
    // "1440, 768 i 390 px"
    captureWidths: (widths: number[]) =>
      widths.length > 1
        ? `${widths.slice(0, -1).join(", ")} i ${widths.at(-1)} px`
        : `${widths.join("")} px`,
    checksFact: "axe-core (WCAG 2.1 AA), Lighthouse i provere tipografije",
    aiFact: "AI evaluacija po Nilsenovim heuristikama",
    illustration:
      "Primer stranice sa označenim problemima: kontrast 2,9:1, dugme 32 × 32 px, razmak 13 px",
    illustrationUrl: "primer.rs",
    contrastTag: "Kontrast 2,9:1",
    targetTag: "32 × 32 px",
    spacingTag: "Razmak 13 px",
  },
  dashboard: {
    title: "Pregled",
    newAuditTitle: "Nova analiza",
    recentTitle: "Poslednje analize",
    noAudits: "Još nema analiza.",
  },
  audit: {
    urlLabel: "Adresa stranice",
    urlPlaceholder: "https://primer.rs",
    submit: "Pokreni analizu",
    invalidUrl: "Unesite ispravnu adresu stranice (http ili https).",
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
      "queue-unavailable":
        "Analiza trenutno ne može da se pokrene. Pokušajte ponovo za nekoliko minuta.",
      interrupted: "Obrada je prekinuta pre kraja. Pokrenite analizu ponovo.",
      internal: "Došlo je do greške u našem sistemu. Pokušajte ponovo kasnije.",
    } satisfies Record<AuditErrorCode, string>,
    pollError: "Ne mogu da osvežim status. Pokušavam ponovo…",
    backToDashboard: "Nazad na pregled",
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
    title: "Lighthouse ocene (mobilni prikaz)",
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
    devices: { desktop: "Desktop", tablet: "Tablet", mobile: "Mobilni" },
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
    },
  },
} as const;

/** Maps a Better Auth error code to a Serbian message. */
export function authErrorMessage(code: string | undefined): string {
  const errors: Record<string, string> = messages.auth.errors;
  return (code && errors[code]) || messages.auth.errors.unknown;
}
