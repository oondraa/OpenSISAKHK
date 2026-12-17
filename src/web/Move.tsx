import { useEffect, useState } from "react";

/**
 * The move to openkyberna.cz (December 2026). On the old workers.dev origin: a card that carries the signed-in session
 * over (POST /api/handoff → one-time link). Right after arriving (?prechod=1): how to add the new app to the home
 * screen and drop the old icon.
 */

const OLD_ORIGIN = location.hostname.endsWith(".workers.dev") || (import.meta.env.DEV && new URLSearchParams(location.search).has("stary"));
const standalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);

const PRIMARY = "https://openkyberna.cz";

/** Whether the new origin answers yet (the move is only offered once it does). Checked once per page load. */
let primaryUp: Promise<boolean> | null = null;
function usePrimaryUp() {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (!OLD_ORIGIN) return;
    primaryUp ??= import.meta.env.DEV
      ? Promise.resolve(true)
      : fetch(`${PRIMARY}/api/stats`, { mode: "cors", cache: "no-store" }).then((r) => r.ok, () => false);
    primaryUp.then(setUp);
  }, []);
  return up;
}

const arrived = new URLSearchParams(location.search).has("prechod");
if (arrived) history.replaceState(null, "", location.pathname);

/** Asks the server for a one-time link to the new origin and opens it. */
async function moveOver() {
  const res = await fetch("/api/handoff", { method: "POST", credentials: "same-origin" });
  if (!res.ok) throw new Error(String(res.status));
  const { url } = (await res.json()) as { url: string };
  // An installed app on iPhone can't add another app to the home screen: open the link in Safari instead.
  if (standalone() && ios) window.open(url, "_blank");
  else location.assign(url);
}

function MoveOld({ sheet, onLater }: { sheet?: boolean; onLater?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await moveOver();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={`move-card urgent ${sheet ? "sheet" : ""}`} aria-label="Stěhování appky" role={sheet ? "dialog" : undefined} aria-modal={sheet || undefined}>
      <p className="move-kicker">Důležité · appka se přestěhovala</p>
      <h2>
        OpenSISAKHK je teď <span>openKYBERNA</span>
      </h2>
      <p>
        Nová adresa je <b>openkyberna.cz</b>. Tahle stará appka brzy přestane fungovat. Klepni níž, přihlášení se přenese
        samo, a pak si novou appku přidej na plochu místo téhle.
      </p>
      <button className="move-go" disabled={busy} onClick={go}>
        {busy ? "Přenáším…" : "Přejít na openkyberna.cz →"}
      </button>
      {failed && <p className="move-error">Nepovedlo se. Zkus to znovu, nebo otevři openkyberna.cz a přihlas se.</p>}
      {onLater && (
        <button className="move-later" onClick={onLater}>
          Teď ne
        </button>
      )}
    </section>
  );
}

/** On the old origin: a full-screen notice every time the app opens (until moved), over whatever screen is up. */
export function MoveSheet({ loggedIn }: { loggedIn: boolean }) {
  const [open, setOpen] = useState(OLD_ORIGIN);
  const up = usePrimaryUp();
  if (!open || !loggedIn || !up) return null;
  return (
    <div className="move-backdrop">
      <MoveOld sheet onLater={() => setOpen(false)} />
    </div>
  );
}

export function MoveCard() {
  const [welcome, setWelcome] = useState(arrived);
  const up = usePrimaryUp();
  if (OLD_ORIGIN) return up ? <MoveOld /> : null;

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
