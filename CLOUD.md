# Campus on Railway

This deployment runs the React build and FastAPI together. One service and one attached volume keep the demo simple. The service uses SQLite for student records, bookings and meal photos. It starts with a fresh database. The local demo stays separate.

## Deploy

1. In Railway, connect the MiniBig GitHub repository and choose the cloud-demo branch. Use the repository root. Railway reads railway.json and the Dockerfile.
2. Attach a persistent volume at `/data` to this service. Railway provides `RAILWAY_VOLUME_MOUNT_PATH`. Without a mounted volume the server refuses to start. Keep one replica and one worker.
3. Verify a sender in Brevo. In Railway service variables, set `BREVO_FROM` to that address and `BREVO_API_KEY` to a transactional API key. For a verified sender, set `BREVO_SENDER_ID` to its numeric Brevo ID. This takes priority over the address. Keep keys in the host's secret settings. Never place them in Git or Vite variables. The service generates its signing and verification secrets on the volume at first startup.
4. Deploy and check the health probe. Generate an HTTPS domain in the service's networking settings. Open `/health` and expect `{"status":"ok"}`. This checks the database only.
5. Register with a mailbox you control. Check email delivery, sign in, refresh `/rides` and confirm the account still works after a restart. Keep the URL restricted to demo participants until ready for wider use.

## Admin dashboard

Set the server variable `CAMPUS_ADMIN_EMAIL` to the verified email of one trusted Campus account. Restart the backend and sign in with that account. Open **Admin** in the sidebar or visit `/admin`. Leave the variable unset to disable access. Keep the address out of Git and client builds.

The dashboard records a 5% commission when a tiffin seller confirms payment and a 2% commission when a writing job is complete and fully paid. Rides are excluded. Existing completed transactions start as due with an unknown completion date. Check your own records before marking these received. Each receipt or correction creates a history entry. These controls never move funds.

## Test locally

Run `npm ci`, then `npm run build`. With the backend requirements installed, run `python tests/cloud_smoke.py`. It creates a disposable database, mocks the email API and checks the built site and authenticated routes. The usual local launcher still uses Gmail and the existing database.

## Before wider release

- Monitor volume use and configure backups before storing important data. Protect backups because they contain personal information and signing secrets.
- Registration verifies email access. It does not independently confirm enrolment or USN ownership. Add an institution-approved identity check before opening access campus-wide.
- Review abuse limits, dependency advisories and payment verification. Payment confirmation remains manual.
- Check hosting usage and current prices before enabling paid resources. For multiple replicas, migrate the database and photos to shared storage first.

See [Railway volumes](https://docs.railway.com/volumes/reference), [outbound email restrictions](https://docs.railway.com/networking/outbound-networking) and [Brevo transactional email](https://developers.brevo.com/reference/send-transac-email).
