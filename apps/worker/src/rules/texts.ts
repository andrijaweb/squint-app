// Report text of the rule findings, in Serbian (Latin script). All of it lives in this one
// module so that an English version can be added later (CLAUDE.md, working rule 9).

import type { LighthouseCategory } from "@squint/shared";

export interface FindingText {
  title: string;
  description: string;
  recommendation: string;
}

const px = (values: number[]) => values.join(", ");

const LIGHTHOUSE: Record<LighthouseCategory, { name: string; recommendation: string }> = {
  performance: {
    name: "Performanse",
    recommendation:
      "Smanjite količinu i veličinu resursa koji se učitavaju na početku (slike, skripte, fontove) i ispravite stavke koje Lighthouse navodi.",
  },
  accessibility: {
    name: "Pristupačnost",
    recommendation:
      "Ispravite pojedinačne probleme pristupačnosti iz ostalih nalaza; Lighthouse ocenu računa na osnovu istih provera.",
  },
  "best-practices": {
    name: "Dobre prakse",
    recommendation:
      "Ispravite stavke koje Lighthouse navodi, na primer greške u konzoli, zastarele API-je ili nesigurne zahteve.",
  },
  seo: {
    name: "SEO",
    recommendation:
      "Dodajte meta opis, opisne tekstove linkova i proverite da pretraživači mogu da indeksiraju stranicu.",
  },
};

export const ruleTexts = {
  lighthouse: (category: LighthouseCategory, score: number, audits: string[]): FindingText => ({
    title: `Lighthouse: ${LIGHTHOUSE[category].name} ${score}/100`,
    description: `Lighthouse (mobilni prikaz) ocenjuje kategoriju „${LIGHTHOUSE[category].name}” sa ${score}/100; prolazna ocena je 90.${
      audits.length > 0 ? ` Ocenu najviše obaraju: ${audits.join("; ")}.` : ""
    }`,
    recommendation: LIGHTHOUSE[category].recommendation,
  }),

  touchTarget: (label: string, width: number, height: number, minimum: number): FindingText => ({
    title: "Premala površina za dodir",
    description: `Element${label ? ` „${label}”` : ""} je ${Math.round(width)}×${Math.round(height)} px na ekranu širine 390 px; preporučeno je najmanje ${minimum}×${minimum} px.`,
    recommendation: `Povećajte element ili njegovu površinu za dodir (na primer paddingom) na najmanje ${minimum}×${minimum} px i ostavite razmak do susednih elemenata.`,
  }),

  multipleH1: (count: number): FindingText => ({
    title: "Više naslova prvog nivoa (h1)",
    description: `Stranica ima ${count} naslova h1. Jedan h1 jasno označava glavnu temu stranice, i korisnicima i čitačima ekrana.`,
    recommendation: "Ostavite jedan h1 za glavni naslov, a ostale pretvorite u h2 ili niže nivoe.",
  }),

  skippedHeadingLevel: (previous: number, level: number): FindingText => ({
    title: "Preskočen nivo naslova",
    description: `Posle naslova h${previous} dolazi h${level}, pa je nivo h${previous + 1} preskočen.`,
    recommendation: `Koristite nivoe redom (h${previous} pa h${previous + 1}) da bi struktura stranice bila jasna, posebno korisnicima čitača ekrana.`,
  }),

  typeScale: (sizes: number[], maximum: number): FindingText => ({
    title: "Previše različitih veličina fonta",
    description: `Tekst na stranici koristi ${sizes.length} različitih veličina fonta (${px(sizes)} px); dosledna tipografska skala obično ima najviše ${maximum}.`,
    recommendation:
      "Svedite veličine na manji skup koraka (na primer 14, 16, 20, 24, 32 px) i koristite ih dosledno.",
  }),

  spacingScale: (values: number[], maximum: number): FindingText => ({
    title: "Neujednačeni razmaci",
    description: `Elementi koriste ${values.length} različitih vrednosti razmaka (${px(values)} px); dosledna skala razmaka obično ima oko ${maximum} koraka.`,
    recommendation:
      "Uvedite skalu razmaka (na primer 4, 8, 12, 16, 24, 32, 48, 64 px) i koristite samo njene vrednosti.",
  }),
};

/**
 * Serbian text for the axe-core rules that come up most often. Other rules fall back to
 * axe's own English text (see axeText below).
 */
const AXE_TEXTS: Record<string, (data: Record<string, unknown>) => FindingText> = {
  "color-contrast": (data) => ({
    title: "Nedovoljan kontrast teksta",
    description:
      typeof data.contrastRatio === "number"
        ? `Kontrast teksta je ${data.contrastRatio}:1 (${String(data.fgColor)} na ${String(data.bgColor)}); za ovu veličinu teksta potrebno je najmanje ${String(data.expectedContrastRatio)}.`
        : "Kontrast između teksta i pozadine je manji od zahtevanog.",
    recommendation:
      "Potamnite tekst ili posvetlite pozadinu (ili obrnuto) dok kontrast ne dostigne zahtevanu vrednost.",
  }),
  "image-alt": () => ({
    title: "Slika bez alternativnog teksta",
    description: "Slika nema alt tekst, pa korisnici čitača ekrana ne znaju šta prikazuje.",
    recommendation: 'Dodajte alt sa kratkim opisom slike, ili alt="" ako je slika samo ukras.',
  }),
  "button-name": () => ({
    title: "Dugme bez naziva",
    description: "Dugme nema tekst ni oznaku, pa čitač ekrana ne može da kaže čemu služi.",
    recommendation: "Dodajte vidljiv tekst ili aria-label koji opisuje akciju dugmeta.",
  }),
  "link-name": () => ({
    title: "Link bez naziva",
    description: "Link nema tekst ni oznaku, pa nije jasno kuda vodi.",
    recommendation: "Dodajte tekst linka ili aria-label koji opisuje odredište.",
  }),
  label: () => ({
    title: "Polje forme bez oznake",
    description: "Polje nema povezanu oznaku, pa nije jasno šta u njega treba uneti.",
    recommendation: "Povežite <label for> sa poljem ili mu dodajte aria-label.",
  }),
  "select-name": () => ({
    title: "Padajući meni bez oznake",
    description: "Padajući meni nema povezanu oznaku, pa nije jasno šta se bira.",
    recommendation: "Povežite <label for> sa menijem ili mu dodajte aria-label.",
  }),
  "html-has-lang": () => ({
    title: "Jezik stranice nije naveden",
    description: "Element <html> nema lang atribut, pa čitač ekrana ne zna kojim jezikom da čita.",
    recommendation: 'Dodajte lang atribut na <html>, na primer lang="sr".',
  }),
  "document-title": () => ({
    title: "Stranica nema naslov",
    description:
      "Stranica nema <title>, pa je teško prepoznati u karticama i rezultatima pretrage.",
    recommendation: "Dodajte <title> koji kratko opisuje sadržaj stranice.",
  }),
  "meta-viewport": () => ({
    title: "Zumiranje je onemogućeno",
    description: "Meta viewport sprečava uvećavanje stranice na telefonu.",
    recommendation: "Uklonite user-scalable=no i maximum-scale iz meta viewport oznake.",
  }),
  "link-in-text-block": () => ({
    title: "Link se od teksta razlikuje samo bojom",
    description:
      "Link unutar teksta nije podvučen niti drugačije istaknut, pa ga osobe koje slabije razlikuju boje teško uočavaju.",
    recommendation:
      "Podvucite linkove u tekstu ili ih istaknite na način koji ne zavisi samo od boje.",
  }),
  "frame-title": () => ({
    title: "Okvir (iframe) bez naslova",
    description: "Okvir nema title, pa nije jasno šta sadrži.",
    recommendation: "Dodajte title atribut koji opisuje sadržaj okvira.",
  }),
};

export function axeText(
  ruleId: string,
  data: Record<string, unknown>,
  fallback: { help: string; description: string; helpUrl: string },
): FindingText {
  const text = AXE_TEXTS[ruleId];
  if (text) return text(data);
  return {
    title: fallback.help,
    description: fallback.description,
    recommendation: `Objašnjenje i način ispravke: ${fallback.helpUrl}`,
  };
}
