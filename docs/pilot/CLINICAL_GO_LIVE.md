# Bloom Dental: kriteriji za prvi stvarni rad ordinacije

**Status: NO-GO za unos pacijenata na javnom demou.** Odvojena prijava je tehnički testirana s izmišljenim podacima. Produkcijsko okruženje, pohrana i povrat kopije još nisu potvrđeni.

## 1. Okruženje koje odobrava ordinacija

- Zaseban URL, privatna PostgreSQL baza i privatna trajna pohrana dokumenata. Nijedna lozinka, ključ, servisni nalog ili backup ne dijeli se s javnim demom. Ne pokretati demo seed.
- Preporuka za postojeću arhitekturu: namjenski VPS sa HTTPS-om, PostgreSQL-om koji nije otvoren prema internetu i zaštićenim volumenom dokumenata, plus šifrirana kopija izvan tog servera. Alternativa je novi odvojeni projekt s upravljanom bazom i privatnim objektima. Ne koristiti privremeni disk serverless funkcije.
- Prije kupovine zabilježiti vlasnika hostinga/domena, region za podatke i rezervne kopije, ko administrira server, ko dobija alarme i kome se eskalira incident.
- S ordinacijom i stručnim licem potvrditi uloge i odgovornosti, osnovu obrade podataka i ugovor gdje je primjenjivo, rokove čuvanja i postupak povrata/izvoza podataka. Za pravila u BiH koristiti važeći zakon i smjernice Agencije, ne pretpostaviti da odabrana lokacija hostinga sama ispunjava zahtjeve.

## 2. Priprema i test prije pristupa

- Odvojeno instalirati aplikaciju, provjeriti migracije i trajnost dokumenata nakon restarta. Postaviti jedinstveni nasumični auth secret i TLS. Isključiti demo u produkcijskom buildu.
- Aktivirati drugi faktor za vlasnika i administratore, provedivu proceduru oporavka naloga i sve naloge zaposlenih držati pojedinačnim. Doktor je vlasnik samo svoje ordinacije, ne administrator platforme. Lozinke i pristupni linkovi ne idu u repozitorij, task, log ili email bez odobrenja.
- Pregledati tačne dozvole i obaviti probu sa sintetičkim podacima na odvojenoj bazi: prijava vlasnika; pacijent i termin; karton, anamneza i odontogram; PDF/RTG upload i preuzimanje; zapis naplate; odjava; provjera da drugi korisnik ne vidi karton ili dokument i da odbijena radnja ne mijenja ništa.
- Dokument označiti čistim tek nakon stvarnog skeniranja; validacija tipa nije antivirus. Provjeriti stvarne veličine snimaka i PDF-ova prema limitu hostinga.
- Podesiti automatski šifrirani backup baze **i** fajlova, alarm za neuspjeh i provjeru da se oboje mogu vratiti u prazno okruženje. Na vraćenoj kopiji otvoriti sintetički karton i pridruženi dokument, ne samo prebrojati tabele.
- Dogovoriti početak rada i osnovnu podršku. Evidencija naplate nije fiskalizacija. Ako ordinacija već vodi kartone u drugom sistemu, migracija i provjera podataka su zaseban korak; ne slati kartone u chat.

## 3. Zapis o puštanju

Prije stvarnog unosa zabilježiti: potvrđeni host i region, datum testa prijave i prava, datum uspješnog povrata kopije kartona i dokumenta, osobu koja preuzima incidente te odluku ordinacije da počinje koristiti sistem. Ako jedan od ključnih koraka ne prođe, nastaviti samo sa sintetičkim podacima.
