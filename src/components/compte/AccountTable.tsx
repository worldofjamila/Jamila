"use client";
import { useState, useTransition } from "react";
import { deleteAccount, linkCharacter, renameAccount, resetPassword, setRole, unlinkCharacter } from "@/app/(site)/compte/actions";
import { genPassword } from "@/components/compte/CreateAccountForm";
import { Icon } from "@/components/icons";
import { Modal } from "@/components/Modal";
import { ROLE_LABEL, initials, timeAgo } from "@/lib/media";
import type { Profile, Role } from "@/lib/types";

type Props = { meId: string; accounts: Profile[]; chars: { id: string; name: string; player_id: string | null; dead: boolean }[] };

export function AccountTable({ meId, accounts, chars }: Props) {
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [reset, setReset] = useState<Profile | null>(null);
  const [newPw, setNewPw] = useState("");
  const [rename, setRename] = useState<Profile | null>(null);
  const [newName, setNewName] = useState("");
  const [pending, start] = useTransition();
  const run = (f: () => Promise<{ ok?: string; error?: string }>) => start(async () => setMsg(await f()));
  const shown = accounts.filter((a) => (a.username + " " + a.display_name).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="crumb">
        Compte / <b>Gestion des comptes</b>
      </div>
      <div className="ph">
        <div>
          <h2>Gestion des comptes</h2>
          <p>Affiliez à chaque joueur un ou plusieurs personnages.</p>
        </div>
        <div className="acts">
          <span style={{ position: "relative", display: "block" }}>
            <Icon id="i-search" style={{ position: "absolute", left: 12, top: 13, color: "var(--mut)" }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un compte" style={{ paddingLeft: 38, width: 240 }} aria-label="Rechercher un compte" />
          </span>
        </div>
      </div>
      {msg.error && <p className="err">{msg.error}</p>}
      {msg.ok && (
        <div className="ok-msg" role="status">
          <Icon id="i-check" /> {msg.ok}
        </div>
      )}
      <div className="card scroll" aria-busy={pending}>
        <table className="stack">
          <thead>
            <tr>
              <th>Compte</th>
              <th>Profil</th>
              <th>Personnages affiliés</th>
              <th>Dernière connexion</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {shown.map((a) => {
              const mine = chars.filter((c) => c.player_id === a.id);
              return (
                <tr key={a.id}>
                  <td data-l="Compte">
                    <div className="who">
                      <div className="av">{initials(a.display_name)}</div>
                      <div>
                        <b style={{ fontWeight: 500 }}>
                          {a.display_name}{" "}
                          <button
                            type="button"
                            className="btn g sm rename-btn"
                            title="Modifier le nom affiché"
                            aria-label={`Modifier le nom de ${a.display_name}`}
                            onClick={() => {
                              setNewName(a.display_name);
                              setRename(a);
                            }}
                          >
                            <Icon id="i-edit" />
                          </button>
                        </b>
                        <div className="small muted">{a.username}</div>
                      </div>
                    </div>
                  </td>
                  <td data-l="Profil">
                    {a.id === meId ? (
                      <span className={ROLE_LABEL[a.role][1]}>{ROLE_LABEL[a.role][0]}</span>
                    ) : (
                      <select className="in" value={a.role} aria-label={`Profil de ${a.display_name}`} onChange={(e) => run(() => setRole(a.id, e.target.value as Role))}>
                        <option value="invite">Invité</option>
                        <option value="joueur">Joueur</option>
                        <option value="mj">Maître du jeu</option>
                      </select>
                    )}
                  </td>
                  <td data-l="Personnage">
                    {a.role === "joueur" ? (
                      <div className="chars-linked">
                        {mine.map((c) => (
                          <span key={c.id} className={"badge" + (c.dead ? " k" : " b")}>
                            {c.dead && "✝ "}
                            {c.name}
                            <button
                              type="button"
                              aria-label={`Retirer ${c.name} à ${a.display_name}`}
                              title="Retirer ce personnage au joueur"
                              onClick={() => confirm(`Retirer ${c.name} à ${a.display_name} ? Le personnage reste, sans joueur.`) && run(() => unlinkCharacter(c.id))}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                        {chars.some((c) => !c.player_id) && (
                          <select className="in" value="" aria-label={`Ajouter un personnage à ${a.display_name}`} onChange={(e) => e.target.value && run(() => linkCharacter(a.id, e.target.value))}>
                            <option value="">{mine.length ? "Ajouter…" : "À affilier"}</option>
                            {chars
                              .filter((c) => !c.player_id)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                  {c.dead ? " (mort)" : ""}
                                </option>
                              ))}
                          </select>
                        )}
                        {!mine.length && !chars.some((c) => !c.player_id) && <span className="muted">Aucun personnage libre</span>}
                      </div>
                    ) : (
                      <span className="muted">Sans objet</span>
                    )}
                  </td>
                  <td data-l="Connexion" className="muted" style={{ whiteSpace: "nowrap" }}>
                    {timeAgo(a.last_seen)}
                  </td>
                  <td data-l="Actions" style={{ whiteSpace: "nowrap" }}>
                    <button
                      className="btn sm"
                      onClick={() => {
                        setNewPw(genPassword());
                        setReset(a);
                      }}
                    >
                      Réinitialiser le mot de passe
                    </button>{" "}
                    {a.id !== meId && (
                      <button
                        className="btn g sm"
                        aria-label={`Supprimer le compte de ${a.display_name}`}
                        onClick={() => confirm(`Supprimer le compte de ${a.display_name} ? Ses personnages restent, sans joueur, et ses notes sont supprimées.`) && run(() => deleteAccount(a.id))}
                      >
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rename && (
        <Modal title={`Modifier le nom de ${rename.display_name}`} onClose={() => setRename(null)}>
          <form
            style={{ display: "grid", gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              const who = rename;
              setRename(null);
              run(() => renameAccount(who.id, newName));
            }}
          >
            <label className="field">
              Nom affiché
              <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} required autoFocus />
            </label>
            <p className="small muted" style={{ margin: 0 }}>
              L&apos;identifiant de connexion ({rename.username}) ne change pas.
            </p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn g" onClick={() => setRename(null)}>
                Annuler
              </button>
              <button className="btn p">Enregistrer</button>
            </div>
          </form>
        </Modal>
      )}
      {reset && (
        <Modal title={`Nouveau mot de passe pour ${reset.display_name}`} onClose={() => setReset(null)}>
          <form
            style={{ display: "grid", gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              const who = reset;
              setReset(null);
              run(async () => {
                const r = await resetPassword(who.id, newPw);
                return r.ok ? { ok: `Nouveau mot de passe de ${who.username} : ${newPw}. Transmettez-le au joueur.` } : r;
              });
            }}
          >
            <label className="field">
              Mot de passe provisoire
              <span className="inl">
                <input value={newPw} onChange={(e) => setNewPw(e.target.value)} minLength={8} required />
                <button className="btn" type="button" onClick={() => setNewPw(genPassword())}>
                  Générer
                </button>
              </span>
            </label>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn g" onClick={() => setReset(null)}>
                Annuler
              </button>
              <button className="btn p">Réinitialiser</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
