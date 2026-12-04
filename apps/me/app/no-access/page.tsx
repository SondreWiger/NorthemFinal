import { supabaseServer } from '@northem/core/supabase/server';
import { env } from '@northem/core/env';

export default async function NoAccess() {
  const { data } = await (await supabaseServer()).auth.getUser();
  return (
    <main className="auth">
      <div className="auth-card">
        <span className="mono dim">Northem · privat</span>
        <div className="huge">Privat<i>.</i></div>
        <p className="muted">{data.user ? <>Du er logget inn som <b>{data.user.email}</b>. Denne siden er bare for én person.</> : 'Logg inn først.'}</p>
        <div className="row">
          <a className="btn btn-white" href={env.portalUrl}>Til portalen</a>
          {data.user ? <form action="/auth/signout" method="post"><button className="btn">Logg ut</button></form> : <a className="btn" href="/login">Logg inn</a>}
        </div>
      </div>
    </main>
  );
}
