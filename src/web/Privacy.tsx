import { useState, type ReactNode } from "react";
import { api, cache } from "./api";
import { LargeHeader, Section } from "./ui";

/** When these texts last changed. Bump it with every change of substance. */
export const POLICY_DATE = "20. 12. 2026";

/**
 * Nastavení → Ochrana osobních údajů: the privacy policy (GDPR), the terms of use, and the user's own data: a download
 * of everything the server keeps, and erasure. Written to match what the code really does; change them together.
 */
export function Privacy({ onError, onDeleted }: { onError: (e: unknown) => boolean; onDeleted: () => void }) {
  const [tab, setTab] = useState<"gdpr" | "terms">("gdpr");
  return (
    <div className="screen">
      <LargeHeader title="Ochrana údajů" subtitle={`Platné od ${POLICY_DATE}`} />
      <div className="scroll">
        <div className="segmented-wrap">
          <div className="seg2" role="tablist">
            <button role="tab" aria-selected={tab === "gdpr"} onClick={() => setTab("gdpr")}>
              Osobní údaje
            </button>
            <button role="tab" aria-selected={tab === "terms"} onClick={() => setTab("terms")}>
              Podmínky
            </button>
          </div>
        </div>
        {tab === "gdpr" ? <Policy /> : <Terms />}
        <MyData onError={onError} onDeleted={onDeleted} />
      </div>
    </div>
  );
}

function Doc({ children }: { children: ReactNode }) {
  return <div className="policy">{children}</div>;
}

function Policy() {
  return (
    <Doc>
      <p className="policy-lead">
        Tady je přesně popsané, jaké osobní údaje openKYBERNA zpracovává, proč, jak dlouho a jaká máte práva. Text odpovídá
        tomu, co aplikace skutečně dělá. Její zdrojový kód je veřejný na GitHubu, takže to jde i ověřit.
      </p>

      <h2>1. Kdo údaje zpracovává</h2>
      <p>
        Správcem osobních údajů ve smyslu nařízení (EU) 2016/679 (GDPR) a zákona č. 110/2019 Sb. je provozovatel aplikace,
        Ondřej Zajíček (oondraa), fyzická osoba a autor aplikace. Ozvat se mu můžete přímo z aplikace přes Nastavení →
        Nahlásit chybu nebo nápad, nebo na GitHubu (github.com/oondraa/OpenSISAKHK). Odpověď dostanete nejpozději do 30
        dnů.
      </p>
      <p>
        openKYBERNA je nezávislá studentská aplikace. Není produktem Střední školy a vyšší odborné školy aplikované
        kybernetiky s.r.o. (Kyberna) a škola za ni neodpovídá. Údaje, které škola vede v systému SIS (KybernaIS), zpracovává
        škola jako jejich správce podle svých pravidel. openKYBERNA je jen čte vaším jménem, když se do ní přihlásíte.
      </p>

      <h2>2. Jaké údaje a proč</h2>
      <h3>Přihlašovací údaje do SIS</h3>
      <p>
        Jméno a heslo do SIS se používají jen k přihlášení do SIS. Ukládají se zašifrované (AES-256-GCM) v cookie ve vašem
        zařízení, aby vás aplikace nemusela odhlásit, když SIS ukončí relaci. Na server se zašifrované uloží jen tehdy, když
        si zapnete notifikace (viz bod 3). Heslo nikdo nevidí, ani provozovatel.
      </p>
      <h3>Profil ze SIS</h3>
      <p>
        Po přihlášení se z vašeho profilu v SIS uloží jméno, profilová fotka, školní e-mail, skupiny, volitelné bloky a
        projekty. K tomu třída, kterou v aplikaci potvrdíte. Slouží to k tomu, aby aplikace věděla, kdo ji používá, a
        k funkcím pro třídu a skupiny (testy třídy, rozvrh podle skupin). U rodičovského účtu se ukládá jen jméno rodiče
        z jeho profilu, bez fotky.
      </p>
      <h3>Data ze SIS, která vidíte</h3>
      <p>
        Rozvrh, známky, absence, finance a projekty načítá server ze SIS jen ve chvíli, kdy je otevřete, a hned je pošle do
        vašeho zařízení. Na serveru se neukládají. Ve vašem zařízení zůstává poslední načtená verze, aby aplikace fungovala
        i bez signálu. Odhlášením se smaže.
      </p>
      <h3>Statistiky používání</h3>
      <p>
        Kdy a kolikrát aplikaci otevřete, které obrazovky navštívíte, kolikrát se přihlásíte, verze aplikace, typ zařízení
        (iPhone, Android, počítač) a země podle připojení. Neukládá se, co na obrazovkách je, ani IP adresa. Slouží to
        k tomu, aby šlo poznat, co se používá, co opravit a jestli aplikace funguje. Vidí to jen provozovatel ve správě
        aplikace, spolu s vaším jménem a třídou. Na webu se zveřejňují jen souhrnná čísla (počet studentů, rodičů a
        studentů ve třídách), nikdy jednotlivci.
      </p>
      <h3>Rodičovský účet</h3>
      <p>
        Rodič se přihlašuje svým účtem do SIS a vidí jen děti, které mu SIS sám ukáže. Rodič má v databázi vlastní záznam
        oddělený od dítěte. Notifikace rodiče a dítěte se nemíchají.
      </p>

      <h2>3. Notifikace a kontrola na pozadí</h2>
      <p>
        Když notifikace zapnete, uloží se adresa pro doručení do vašeho zařízení (od služby push vašeho prohlížeče) a
        zašifrované přihlašovací údaje do SIS. Přibližně každých 10 minut přes den se pak automatický skript (běží na
        GitHub Actions) přihlásí do SIS, porovná rozvrh, známky a absenci s minulou kontrolou a pošle notifikaci o změně.
        Server si mezi kontrolami pamatuje jen krátké otisky (hashe). Samotné známky ani absence z nich nejde vyčíst.
        Vypnutím notifikací nebo odhlášením se přihlašovací údaje i adresa smažou. Když se v SIS změní heslo, kontrola se
        sama vypne.
      </p>

      <h2>4. Co sdílíte s ostatními</h2>
      <ul>
        <li>
          <b>Testy:</b> test, který přidáte, uvidí celá vaše třída i s vaším jménem jako autorem. Spolužáci ho můžou označit
          jako neplatný.
        </li>
        <li>
          <b>Kam po škole:</b> když vyberete místo, ukazuje se jen souhrnný počet lidí, ne kdo to je.
        </li>
        <li>
          <b>Kámoši:</b> sledujete veřejný rozvrh jiné třídy nebo školy. Nikdo nevidí, že ho sledujete.
        </li>
      </ul>

      <h2>5. Obědy (Strava.cz)</h2>
      <p>
        Když propojíte účet jídelny, přihlašovací údaje do Strava.cz zůstanou zašifrované jen v cookie ve vašem zařízení.
        Server je použije jen k načtení jídelníčku a k objednávkám, které sami uděláte. Neukládá je.
      </p>

      <h2>6. Hlášení chyb</h2>
      <p>
        Když pošlete hlášení chyby nebo nápad, dostane ho provozovatel přes Telegram i s vaším jménem a třídou, aby vám
        mohl odpovědět nebo chybu najít.
      </p>

      <h2>7. Právní základ</h2>
      <ul>
        <li>
          <b>Poskytnutí služby</b>, o kterou jste požádali přihlášením (čl. 6 odst. 1 písm. b) GDPR): přihlášení,
          zobrazení vašich dat, profil, obědy, sdílené funkce.
        </li>
        <li>
          <b>Souhlas</b> (čl. 6 odst. 1 písm. a) GDPR): notifikace a kontrola na pozadí. Souhlas odvoláte vypnutím
          notifikací v Nastavení.
        </li>
        <li>
          <b>Oprávněný zájem</b> (čl. 6 odst. 1 písm. f) GDPR): statistiky používání, ochrana před zneužitím (omezení
          počtu pokusů o přihlášení) a hledání chyb. Proti tomu můžete vznést námitku (bod 11).
        </li>
      </ul>

      <h2>8. Komu se údaje předávají</h2>
      <p>Údaje se neprodávají a nepoužívají k reklamě. Aplikace stojí na těchto službách (zpracovatelích):</p>
      <ul>
        <li><b>Cloudflare, Inc.</b> (USA): hosting aplikace, server a databáze.</li>
        <li><b>GitHub, Inc.</b> (USA, Microsoft): běh kontroly na pozadí, zdrojový kód.</li>
        <li><b>Služby push notifikací</b>: Google, Apple nebo Mozilla podle vašeho zařízení. Doručují jen obsah notifikace.</li>
        <li><b>Telegram</b>: doručení hlášení chyb provozovateli.</li>
        <li><b>Strava.cz</b> a <b>SIS školy</b>: jen vaším jménem, když s nimi aplikace pracuje.</li>
      </ul>
      <p>
        Předání do USA je chráněné rámcem EU–USA pro ochranu údajů (Data Privacy Framework) nebo standardními smluvními
        doložkami Evropské komise, které tyto služby používají.
      </p>

      <h2>9. Jak dlouho</h2>
      <ul>
        <li>Profil, statistiky a sdílené testy: dokud aplikaci používáte, nebo dokud účet nesmažete.</li>
        <li>Přihlašovací údaje pro kontrolu na pozadí a adresy notifikací: dokud jsou notifikace zapnuté.</li>
        <li>Cookie s přihlášením: nejdéle 400 dní, odhlášením hned.</li>
        <li>Data v zařízení: do odhlášení.</li>
        <li>Účet, který se rok nepřihlásí, může provozovatel smazat.</li>
      </ul>

      <h2>10. Zabezpečení</h2>
      <p>
        Spojení je vždy šifrované (HTTPS). Hesla a relace jsou šifrované klíčem, ke kterému má přístup jen server. Správa
        aplikace je přístupná jen provozovateli a každé přihlášení do ní heslem se zaznamenává. Pokusy o přihlášení jsou
        omezené. Kdyby přesto došlo k úniku, který by vás mohl ohrozit, provozovatel to oznámí Úřadu pro ochranu osobních
        údajů a vám bez zbytečného odkladu.
      </p>

      <h2>11. Vaše práva</h2>
      <ul>
        <li><b>Přístup a přenositelnost:</b> všechno, co server o vás ukládá, si stáhnete níže.</li>
        <li><b>Výmaz:</b> účet a všechna data smažete níže jedním tlačítkem.</li>
        <li><b>Oprava:</b> údaje se berou ze SIS. Chybu v nich opraví škola, třídu změníte v Nastavení.</li>
        <li><b>Omezení zpracování a námitka:</b> napište provozovateli (bod 1).</li>
        <li><b>Odvolání souhlasu:</b> vypnutím notifikací, kdykoli a bez následků pro zbytek aplikace.</li>
        <li>
          <b>Stížnost:</b> u Úřadu pro ochranu osobních údajů, Pplk. Sochora 27, 170 00 Praha 7, www.uoou.cz.
        </li>
      </ul>

      <h2>12. Nezletilí</h2>
      <p>
        Aplikaci můžou sami používat studenti od 15 let. Mladší než 15 let ji můžou používat se souhlasem zákonného
        zástupce. Rodič, který chce data mladšího dítěte z aplikace smazat, napíše provozovateli.
      </p>

      <h2>13. Cookies a úložiště v zařízení</h2>
      <p>
        Aplikace používá jen jednu nezbytnou cookie (zašifrované přihlášení) a úložiště prohlížeče pro nastavení a data
        pro práci bez signálu. Žádné reklamní ani sledovací cookies třetích stran. Proto se neptá na souhlas s cookies.
      </p>

      <h2>14. Změny</h2>
      <p>
        Když se tyto zásady podstatně změní, aplikace na to upozorní. Datum platnosti je nahoře. Automatizované
        rozhodování ani profilování s právními účinky aplikace nedělá.
      </p>
    </Doc>
  );
}

function Terms() {
  return (
    <Doc>
      <p className="policy-lead">
        Používáním aplikace s těmito podmínkami souhlasíte. Jsou krátké a říkají hlavně to, co aplikace je a co není.
      </p>
      <h2>1. Co aplikace je</h2>
      <p>
        openKYBERNA je bezplatný, nezávislý a neoficiální klient ke školnímu systému SIS (KybernaIS). Provozuje ji
        Ondřej Zajíček jako osobní projekt. Není produktem školy, škola ji neschválila ani nespravuje a nenese za ni
        odpovědnost.
      </p>
      <h2>2. Rozhodující je SIS a škola</h2>
      <p>
        Aplikace přebírá data ze SIS a zobrazuje je, jak jsou. Může je zobrazit se zpožděním, neúplně nebo chybně, třeba
        když škola SIS změní. Výpočty (průměry, potřebná známka, hranice absence, volné učebny, kalendář školního roku)
        jsou jen orientační. Rozhodující jsou vždy údaje v SIS a informace od školy a vyučujících.
      </p>
      <h2>3. Bez záruky</h2>
      <p>
        Aplikace se poskytuje zdarma tak, jak je, bez záruky dostupnosti, správnosti nebo včasného doručení notifikací.
        Provozovatel ji může kdykoli změnit, omezit nebo ukončit. V rozsahu, který dovoluje zákon, provozovatel
        neodpovídá za škodu vzniklou jejím používáním nebo nemožností ji používat, třeba za zmeškanou hodinu, test,
        oběd nebo platbu. To neplatí pro škodu způsobenou úmyslně nebo z hrubé nedbalosti.
      </p>
      <h2>4. Váš účet</h2>
      <p>
        Přihlašujete se vlastním účtem do SIS a za jeho používání odpovídáte. Přihlášením potvrzujete, že k účtu máte
        oprávnění. Rodič vidí jen děti, které mu ukáže SIS.
      </p>
      <h2>5. Co je zakázané</h2>
      <ul>
        <li>přidávat do sdílených funkcí (Testy) nepravdivý, urážlivý nebo protiprávní obsah,</li>
        <li>zkoušet se dostat k cizím datům, obcházet zabezpečení nebo aplikaci přetěžovat,</li>
        <li>automaticky stahovat data přes aplikaci nebo ji používat k jinému účelu, než pro který je určená.</li>
      </ul>
      <p>Obsah, který tato pravidla porušuje, může provozovatel smazat a autorovi omezit přístup.</p>
      <h2>6. Příspěvky</h2>
      <p>
        Příspěvky přes Ko-fi jsou dobrovolný dar na provoz a vydání aplikace v obchodech. Nevzniká z nich nárok na
        žádnou funkci, termín ani protiplnění.
      </p>
      <h2>7. Ostatní</h2>
      <p>
        Tyto podmínky se řídí právem České republiky. Osobní údaje popisují zásady v záložce Osobní údaje. Podmínky se
        můžou změnit. Pokračováním v používání po změně s novým zněním souhlasíte. Zdrojový kód aplikace je veřejný pod
        licencí uvedenou na GitHubu.
      </p>
    </Doc>
  );
}

/** Download and erasure. Erasure asks twice: it can't be undone. */
function MyData({ onError, onDeleted }: { onError: (e: unknown) => boolean; onDeleted: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Section
      title="Moje data"
      footer="Smazání odstraní profil, statistiky, notifikace, uložené přihlášení i testy, které jste přidali, a odhlásí vás. Nejde vrátit. Data v SIS zůstávají, ta patří škole."
    >
      <a className="row row-button" href="/api/me/export" download>
        Stáhnout moje data (JSON)
      </a>
      {!confirm ? (
        <button className="row row-button destructive" onClick={() => setConfirm(true)}>
          Smazat účet a všechna data
        </button>
      ) : (
        <button
          className="row row-button destructive strong"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api.deleteMe();
              cache.clear();
              onDeleted();
            } catch (e) {
              onError(e);
              setBusy(false);
            }
          }}
        >
          {busy ? "Mažu…" : "Opravdu smazat? Klepněte znovu"}
        </button>
      )}
    </Section>
  );
}
