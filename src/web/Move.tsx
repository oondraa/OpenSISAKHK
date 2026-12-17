import { useState } from "react";

/**
 * The move to openkyberna.cz (December 2026). On the old workers.dev origin: a card that carries the signed-in session
 * over (POST /api/handoff → one-time link). Right after arriving (?prechod=1): how to add the new app to the home
 * screen and drop the old icon.
 */

const OLD_ORIGIN = location.hostname.endsWith(".workers.dev") || (import.meta.env.DEV && new URLSearchParams(location.search).has("stary"));
const standalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);

const arrived = new URLSearchParams(location.search).has("prechod");
if (arrived) history.replaceState(null, "", location.pathname);

export function MoveCard() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [welcome, setWelcome] = useState(arrived);

  if (OLD_ORIGIN) {
    const go = async () => {
      setBusy(true);
      setFailed(false);
      try {
        const res = await fetch("/api/handoff", { method: "POST", credentials: "same-origin" });
        if (!res.ok) throw new Error(String(res.status));
        const { url } = (await res.json()) as { url: string };
        // An installed app on iPhone can't add another app to the home screen: open the link in Safari instead.
        if (standalone() && ios) window.open(url, "_blank");
        else location.assign(url);
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    };
    return (
      <section className="move-card" aria-label="Stěhování appky">
        <p className="move-kicker">Nová adresa</p>
        <h2>
          OpenSISAKHK je teď <span>openKYBERNA</span>
        </h2>
        <p>
          Appka se stěhuje na <b>openkyberna.cz</b>. Přejdi tam, přihlášení se přenese samo, a přidej si ji znovu na plochu.
          Tahle stará adresa zatím funguje dál.
        </p>
        <button className="primary" disabled={busy} onClick={go}>
          {busy ? "Přenáším…" : "Přejít na openkyberna.cz"}
        </button>
        {failed && <p className="move-error">Nepovedlo se. Zkus to znovu, nebo otevři openkyberna.cz a přihlas se.</p>}
      </section>
    );
  }

  if (!welcome) return null;
  return (
    <section className="move-card" aria-label="Vítej na nové adrese">
      <p className="move-kicker">Hotovo, jsi přihlášený</p>
      <h2>
        Vítej na <span>openkyberna.cz</span>
      </h2>
      {standalone() ? (
        <p>Tohle už je nová appka. Starou ikonu OpenSISAKHK můžeš z plochy smazat.</p>
      ) : ios ? (
        <p>
          Klepni dole na <b>Sdílet</b> a pak <b>Přidat na plochu</b>. Pak z plochy smaž starou ikonu OpenSISAKHK.
        </p>
      ) : (
        <p>
          V menu prohlížeče (⋮) dej <b>Nainstalovat aplikaci</b> nebo <b>Přidat na plochu</b>. Pak smaž starou ikonu
          OpenSISAKHK.
        </p>
      )}
      <button className="move-close" onClick={() => setWelcome(false)}>
        Rozumím
      </button>
    </section>
  );
}
