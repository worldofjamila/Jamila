"use client";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { idToEmail } from "@/lib/ids";
import { createClient } from "@/lib/supabase/client";

export function strength(v: string) {
  return Math.min(4, +(v.length >= 8) + +(v.length >= 12) + +/[A-Z]/.test(v) + +/[\d\W]/.test(v));
}
const LABELS = ["Trop court", "Faible", "Moyen", "Bon", "Excellent"];

export function Meter({ value }: { value: string }) {
  const sc = strength(value);
  return (
    <>
      <div className="meter">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < sc ? "f" : ""} />
        ))}
      </div>
      <div className="small muted">{value ? LABELS[sc] : "Saisissez un nouveau mot de passe."}</div>
    </>
  );
}

export function PasswordForm({ username }: { username: string }) {
  const [p1, setP1] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(fd: FormData) {
    setMsg(null);
    const p0 = String(fd.get("p0") ?? ""),
      p2 = String(fd.get("p2") ?? "");
    if (p1.length < 8) return setMsg({ ok: false, t: "Le nouveau mot de passe doit faire au moins 8 caractères." });
    if (p1 !== p2) return setMsg({ ok: false, t: "Les deux mots de passe ne correspondent pas." });
    setBusy(true);
    const supabase = createClient();
    const check = await supabase.auth.signInWithPassword({ email: idToEmail(username), password: p0 });
    if (check.error) {
      setBusy(false);
      return setMsg({ ok: false, t: "Le mot de passe actuel est incorrect." });
    }
    const { error } = await supabase.auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) return setMsg({ ok: false, t: "Impossible de changer le mot de passe : " + error.message });
    setP1("");
    (document.getElementById("pwf") as HTMLFormElement)?.reset();
    setMsg({ ok: true, t: "Mot de passe modifié" });
  }

  return (
    <form className="card form rel" id="pwf" action={submit}>
      <label>
        Mot de passe actuel
        <input name="p0" type="password" autoComplete="current-password" required />
      </label>
      <label>
        Nouveau mot de passe
        <input name="p1" type="password" autoComplete="new-password" placeholder="12 caractères conseillés" value={p1} onChange={(e) => setP1(e.target.value)} required />
      </label>
      <Meter value={p1} />
      <label>
        Confirmer
        <input name="p2" type="password" autoComplete="new-password" required />
      </label>
      <div className="acts">
        <button className="btn p" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
      {msg &&
        (msg.ok ? (
          <div className="toast" role="status">
            <Icon id="i-check" />
            {msg.t}
          </div>
        ) : (
          <p className="err" role="alert">
            {msg.t}
          </p>
        ))}
    </form>
  );
}
