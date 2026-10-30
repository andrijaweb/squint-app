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

/** A text that does not depend on what axe measured. */
const fixed = (title: string, description: string, recommendation: string) => (): FindingText => ({
  title,
  description,
  recommendation,
});

/**
 * Serbian text for every axe-core rule we run (AXE_TAGS); axe has no Serbian locale.
 * texts.test.ts fails when an axe upgrade adds a rule without a text here. A rule missing
 * anyway falls back to axe's own English text (see axeText below).
 */
export const AXE_TEXTS: Record<string, (data: Record<string, unknown>) => FindingText> = {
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

  // Images, media and other non-text content.
  "area-alt": fixed(
    "Deo mape slike bez alternativnog teksta",
    "Klikabilni deo mape slike (<area>) nema tekst, pa čitač ekrana ne može da kaže kuda vodi.",
    "Dodajte alt atribut koji opisuje odredište tog dela slike.",
  ),
  "input-image-alt": fixed(
    "Dugme od slike bez alternativnog teksta",
    'Dugme napravljeno od slike (<input type="image">) nema alt tekst, pa nije jasno čemu služi.',
    "Dodajte alt atribut koji opisuje akciju dugmeta.",
  ),
  "object-alt": fixed(
    "Ugrađeni sadržaj bez alternativnog teksta",
    "Element <object> nema tekstualni opis, pa korisnici čitača ekrana ne znaju šta sadrži.",
    "Dodajte opis kroz aria-label, title ili tekst unutar elementa.",
  ),
  "role-img-alt": fixed(
    "Slika bez alternativnog teksta",
    'Element označen kao slika (role="img") nema tekstualni opis.',
    'Dodajte aria-label sa kratkim opisom, ili uklonite role="img" ako je element samo ukras.',
  ),
  "svg-img-alt": fixed(
    "SVG slika bez alternativnog teksta",
    "SVG označen kao slika nema tekstualni opis, pa čitač ekrana ne zna šta prikazuje.",
    "Dodajte <title> unutar SVG-a ili aria-label sa kratkim opisom.",
  ),
  "server-side-image-map": fixed(
    "Mapa slike koja radi samo mišem",
    "Mapa slike se obrađuje na serveru, pa njene delove nije moguće izabrati tastaturom.",
    "Zamenite je običnim linkovima ili mapom slike sa <area> elementima.",
  ),
  "audio-caption": fixed(
    "Audio bez tekstualnog zapisa",
    "Audio snimak nema titl ni prepis, pa ga osobe oštećenog sluha ne mogu pratiti.",
    "Dodajte titl (<track>) ili prepis sadržaja pored snimka.",
  ),
  "video-caption": fixed(
    "Video bez titla",
    "Video nema titl, pa ga osobe oštećenog sluha ne mogu pratiti.",
    'Dodajte titl kroz <track kind="captions">.',
  ),
  "no-autoplay-audio": fixed(
    "Zvuk koji se pušta sam",
    "Video ili audio sam pušta zvuk duže od nekoliko sekundi i ne može lako da se zaustavi, što ometa korisnike čitača ekrana.",
    "Ne puštajte zvuk automatski, ili dodajte vidljivo dugme za pauzu i utišavanje.",
  ),

  // Names of buttons, links and form fields.
  "input-button-name": fixed(
    "Dugme bez teksta",
    "Dugme iz forme (input) nema vidljiv tekst ni oznaku.",
    "Dodajte value ili aria-label koji opisuje akciju dugmeta.",
  ),
  "summary-name": fixed(
    "Proširivi deo bez naslova",
    "Element <summary> nema tekst, pa nije jasno šta se otvara.",
    "Dodajte kratak tekst u <summary>.",
  ),
  "aria-command-name": fixed(
    "Komanda bez naziva",
    "Element koji radi kao dugme, link ili stavka menija nema naziv koji čitač ekrana može da pročita.",
    "Dodajte vidljiv tekst ili aria-label koji opisuje akciju.",
  ),
  "aria-input-field-name": fixed(
    "Polje bez naziva",
    "Element koji radi kao polje za unos (npr. combobox ili slider) nema naziv.",
    "Dodajte aria-label ili ga povežite sa vidljivom oznakom kroz aria-labelledby.",
  ),
  "aria-toggle-field-name": fixed(
    "Prekidač bez naziva",
    "Element koji radi kao checkbox, radio ili prekidač nema naziv, pa nije jasno šta uključuje.",
    "Dodajte vidljiv tekst ili aria-label.",
  ),
  "aria-meter-name": fixed(
    "Merač bez naziva",
    "Element koji prikazuje vrednost (meter) nema naziv, pa nije jasno šta meri.",
    "Dodajte aria-label ili aria-labelledby.",
  ),
  "aria-progressbar-name": fixed(
    "Traka napretka bez naziva",
    "Traka napretka nema naziv, pa nije jasno napredak čega prikazuje.",
    "Dodajte aria-label ili aria-labelledby.",
  ),
  "aria-tab-name": fixed(
    "Tab bez naziva",
    "Tab nema tekst ni oznaku, pa nije jasno šta otvara.",
    "Dodajte vidljiv tekst ili aria-label.",
  ),
  "aria-tooltip-name": fixed(
    "Opis (tooltip) bez teksta",
    "Element označen kao tooltip nema tekst koji čitač ekrana može da pročita.",
    "Dodajte tekst u tooltip ili mu dajte aria-label.",
  ),
  "label-content-name-mismatch": fixed(
    "Vidljiv tekst se ne poklapa sa nazivom",
    "Naziv elementa za čitače ekrana ne sadrži tekst koji se vidi na njemu, pa glasovne komande ne rade.",
    "Neka aria-label počinje vidljivim tekstom elementa, ili ga uklonite.",
  ),
  "form-field-multiple-labels": fixed(
    "Polje sa više oznaka",
    "Polje forme je povezano sa više <label> elemenata, pa čitači ekrana čitaju samo jednu ili ih čitaju nedosledno.",
    "Ostavite jednu oznaku po polju; dodatno objašnjenje povežite kroz aria-describedby.",
  ),
  "autocomplete-valid": fixed(
    "Pogrešna vrednost za automatsko popunjavanje",
    "Atribut autocomplete ima vrednost koju browser ne prepoznaje, pa ne može da popuni polje.",
    'Koristite standardne vrednosti, na primer "email", "name" ili "tel".',
  ),

  // ARIA attributes and roles.
  "aria-allowed-attr": fixed(
    "ARIA atribut koji ne pripada elementu",
    "Element koristi ARIA atribut koji njegova uloga ne podržava, pa ga čitači ekrana ignorišu ili pogrešno tumače.",
    "Uklonite atribut ili promenite ulogu elementa.",
  ),
  "aria-prohibited-attr": fixed(
    "Zabranjen ARIA atribut",
    "Element koristi ARIA atribut koji je za njegovu ulogu zabranjen, najčešće aria-label na elementu bez uloge.",
    "Uklonite atribut ili tekst prikažite na drugi način.",
  ),
  "aria-conditional-attr": fixed(
    "ARIA atribut pogrešno upotrebljen",
    "ARIA atribut se koristi na način koji uloga elementa ne dozvoljava.",
    "Proverite koje atribute uloga dozvoljava i uklonite ili ispravite ostale.",
  ),
  "aria-required-attr": fixed(
    "Nedostaje obavezan ARIA atribut",
    "Element ima ulogu koja traži određene ARIA atribute (npr. aria-checked za checkbox), a oni nisu navedeni.",
    "Dodajte atribute koje uloga zahteva.",
  ),
  "aria-valid-attr": fixed(
    "Nepostojeći ARIA atribut",
    "Element ima atribut koji počinje sa aria-, ali takav atribut ne postoji (verovatno je pogrešno napisan).",
    "Ispravite naziv atributa ili ga uklonite.",
  ),
  "aria-valid-attr-value": fixed(
    "Pogrešna vrednost ARIA atributa",
    "ARIA atribut ima vrednost koja nije dozvoljena, ili upućuje na ID koji ne postoji.",
    "Ispravite vrednost atributa.",
  ),
  "aria-roles": fixed(
    "Nepostojeća ARIA uloga",
    "Atribut role ima vrednost koja nije ispravna ARIA uloga.",
    "Koristite ispravnu ulogu ili uklonite atribut role.",
  ),
  "aria-deprecated-role": fixed(
    "Zastarela ARIA uloga",
    "Element koristi ARIA ulogu koja je izbačena iz standarda.",
    "Zamenite je odgovarajućom važećom ulogom.",
  ),
  "aria-roledescription": fixed(
    "aria-roledescription bez uloge",
    "aria-roledescription je na elementu koji nema semantičku ulogu, pa nema šta da opiše.",
    "Dodajte elementu ulogu ili uklonite aria-roledescription.",
  ),
  "aria-required-children": fixed(
    "ARIA uloga bez potrebnih elemenata unutar sebe",
    "Element ima ulogu koja mora da sadrži određene elemente (npr. lista mora da sadrži stavke), a oni nedostaju.",
    "Dodajte elemente sa potrebnim ulogama unutar njega, ili promenite njegovu ulogu.",
  ),
  "aria-required-parent": fixed(
    "ARIA uloga van potrebnog elementa",
    "Element ima ulogu koja mora biti unutar određenog roditelja (npr. tab unutar liste tabova), a nije.",
    "Smestite ga u element sa odgovarajućom ulogom.",
  ),
  "aria-braille-equivalent": fixed(
    "Brajev opis bez običnog opisa",
    "Element ima aria-braillelabel ili aria-brailleroledescription, ali nema odgovarajući običan tekstualni opis.",
    "Dodajte i aria-label, odnosno aria-roledescription.",
  ),
  "aria-hidden-body": fixed(
    "Cela stranica je sakrivena od čitača ekrana",
    'Element <body> ima aria-hidden="true", pa čitači ekrana ne vide ništa na stranici.',
    "Uklonite aria-hidden sa <body>.",
  ),
  "aria-hidden-focus": fixed(
    "Sakriven element može da dobije fokus",
    "Element je sakriven od čitača ekrana (aria-hidden), ali on ili nešto u njemu može da dobije fokus tastaturom.",
    'Uklonite aria-hidden ili sprečite fokus, na primer sa tabindex="-1" ili inert.',
  ),
  "duplicate-id-aria": fixed(
    "Isti ID na više elemenata",
    "ID na koji se pozivaju oznake ili ARIA atributi postoji više puta, pa čitač ekrana može da pročita pogrešan tekst.",
    "Dajte svakom elementu jedinstven ID.",
  ),
  "nested-interactive": fixed(
    "Element za klik unutar drugog elementa za klik",
    "Dugme ili link sadrži drugi element na koji se klikće, pa čitači ekrana i tastatura ne rade kako treba.",
    "Razdvojite ih, tako da nijedan element za klik nije unutar drugog.",
  ),

  // Structure: lists, tables, frames and navigation.
  list: fixed(
    "Neispravna lista",
    "Lista (<ul> ili <ol>) direktno sadrži nešto drugo osim stavki <li>.",
    "Stavite sav sadržaj liste u <li> elemente.",
  ),
  listitem: fixed(
    "Stavka liste van liste",
    "Element <li> nije unutar <ul> ili <ol>, pa čitač ekrana ne zna da je deo liste.",
    "Stavite stavke u <ul> ili <ol>.",
  ),
  "definition-list": fixed(
    "Neispravna lista definicija",
    "Element <dl> sadrži nešto drugo osim parova <dt> i <dd>.",
    "Ostavite u <dl> samo grupe <dt> i <dd> (po potrebi u <div>).",
  ),
  dlitem: fixed(
    "Pojam ili definicija van liste",
    "Element <dt> ili <dd> nije unutar <dl>.",
    "Stavite ga unutar <dl>.",
  ),
  "td-has-header": fixed(
    "Ćelija tabele bez zaglavlja",
    "U većoj tabeli ćelija sa podatkom nema povezano zaglavlje, pa čitač ekrana ne može da kaže šta podatak znači.",
    'Označite zaglavlja sa <th> (i scope="col" ili scope="row").',
  ),
  "td-headers-attr": fixed(
    "Ćelija upućuje na nepostojeće zaglavlje",
    "Atribut headers na ćeliji upućuje na ID koji nije zaglavlje u istoj tabeli.",
    "Ispravite ID-jeve u atributu headers.",
  ),
  "th-has-data-cells": fixed(
    "Zaglavlje tabele bez podataka",
    "Zaglavlje tabele ne opisuje nijednu ćeliju sa podacima.",
    "Uklonite prazno zaglavlje ili proverite strukturu tabele.",
  ),
  "table-fake-caption": fixed(
    "Naslov tabele napravljen od ćelije",
    "Naslov tabele je u ćeliji koja se proteže preko svih kolona, umesto u elementu <caption>.",
    "Premestite naslov u <caption>.",
  ),
  "frame-title-unique": fixed(
    "Više okvira sa istim naslovom",
    "Više okvira (iframe) ima isti title, pa se ne mogu razlikovati.",
    "Dajte svakom okviru naslov koji opisuje baš njegov sadržaj.",
  ),
  "frame-focusable-content": fixed(
    "Okvir nedostupan tastaturom",
    'Okvir ima tabindex="-1", a sadrži elemente koji treba da dobiju fokus, pa do njih nije moguće doći tastaturom.',
    "Uklonite tabindex sa okvira.",
  ),
  bypass: fixed(
    "Nema prečice do glavnog sadržaja",
    "Korisnici tastature moraju da prođu kroz ceo meni na svakoj stranici da bi stigli do sadržaja.",
    "Dodajte link „Pređi na sadržaj” na početak stranice, ili označite glavni sadržaj sa <main> i naslovima.",
  ),
  "scrollable-region-focusable": fixed(
    "Deo koji se skroluje nije dostupan tastaturom",
    "Oblast sa sopstvenim skrolom ne može da dobije fokus, pa njen sadržaj nije moguće pomerati tastaturom.",
    'Dodajte joj tabindex="0", ili u nju stavite element koji može da dobije fokus.',
  ),
  "p-as-heading": fixed(
    "Pasus koji izgleda kao naslov",
    "Tekst je stilizovan kao naslov (podebljan, veći), ali je označen kao običan pasus, pa ga čitač ekrana ne prepoznaje kao naslov.",
    "Koristite odgovarajući naslov (h2, h3…) umesto pasusa.",
  ),

  // Language of the page.
  "html-lang-valid": fixed(
    "Neispravan jezik stranice",
    "Atribut lang na <html> nema ispravnu oznaku jezika, pa čitač ekrana može da čita pogrešnim izgovorom.",
    'Koristite ispravnu oznaku, na primer lang="sr" ili lang="en".',
  ),
  "html-xml-lang-mismatch": fixed(
    "Dva različita jezika stranice",
    "Atributi lang i xml:lang na <html> navode različite jezike.",
    "Uskladite ih ili uklonite xml:lang.",
  ),
  "valid-lang": fixed(
    "Neispravna oznaka jezika na delu teksta",
    "Atribut lang na nekom elementu nema ispravnu oznaku jezika.",
    'Ispravite oznaku, na primer lang="en" za tekst na engleskom.',
  ),

  // Movement, refresh, layout and text spacing.
  blink: fixed(
    "Tekst koji trepće",
    "Element <blink> je zastareo, a tekst koji trepće teško se čita i može da smeta.",
    "Uklonite <blink>.",
  ),
  marquee: fixed(
    "Tekst koji se sam pomera",
    "Element <marquee> je zastareo, a tekst u pokretu teško se čita i ne može da se zaustavi.",
    "Uklonite <marquee> i prikažite tekst statično.",
  ),
  "meta-refresh": fixed(
    "Stranica se sama osvežava",
    "Meta refresh osvežava ili preusmerava stranicu posle nekog vremena, pre nego što korisnik stigne da pročita sadržaj.",
    "Uklonite meta refresh, ili preusmerenje uradite odmah na serveru.",
  ),
  "css-orientation-lock": fixed(
    "Ekran zaključan u jednoj orijentaciji",
    "CSS prikazuje stranicu samo uspravno ili samo položeno, pa je korisnici sa telefonom na stalku ne mogu koristiti.",
    "Dozvolite prikaz u obe orijentacije.",
  ),
  "avoid-inline-spacing": fixed(
    "Razmak u tekstu ne može da se poveća",
    "Razmak između slova, reči ili redova je zadat sa !important u style atributu, pa ga korisnici ne mogu povećati svojim stilom.",
    "Uklonite !important iz style atributa za te razmake.",
  ),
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
