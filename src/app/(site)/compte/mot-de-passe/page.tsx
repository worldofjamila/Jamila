import { Shell } from "@/components/Shell";
import { PasswordForm } from "@/components/compte/PasswordForm";
import { requireMe } from "@/lib/auth";
import { compteSide } from "@/lib/side";

export const metadata = { title: "Mot de passe" };

export default async function MotDePasse() {
  const me = await requireMe();
  return (
    <Shell me={me} part="compte" side={compteSide(me, "/compte/mot-de-passe")}>
      <div className="crumb">
        Compte / <b>Mot de passe</b>
      </div>
      <div className="ph">
        <div>
          <h2>Modifier le mot de passe</h2>
          <p>
            Connecté avec l&apos;identifiant <b>{me.username}</b>.
          </p>
        </div>
      </div>
      <PasswordForm username={me.username} />
    </Shell>
  );
}
