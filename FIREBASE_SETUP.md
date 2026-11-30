# RUNOVA — Firebase setup (Google Sign-In + Firestore)

The app works fully in local mode. Firebase activates only when all required `VITE_FIREBASE_*` values are present.

## 1. Create a Firebase project
1. Go to https://console.firebase.google.com → **Add project**.
2. Add a Web app in Project settings → Your apps.
3. Copy the config values (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).

## 2. Enable Google Sign-In
1. Firebase Console → **Authentication** → **Sign-in method**.
2. Enable **Google**, choose a support email, save.
3. Under **Settings → Authorized domains**, add `localhost` (and your deployed domain).

## 3. Create Firestore
1. **Firestore Database** → **Create database** → start in production mode, choose your region.
2. Publish these security rules (users may only read/write their own snapshot):

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
      match /runova/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

## 4. Configure the app
```bash
cp .env.example .env.local
# fill in the values from step 1
npm run dev
```

Restart the dev server after changing `.env.local`.

## 5. Use it
- Open **Account** → **Continue with Google**. The button is disabled until config is detected.
- Your profile is written to `users/{uid}` in Firestore.
- Open **Settings → Firebase cloud sync** → **Push to Firestore** to upload a snapshot of local matches/teams/players/modules.
- **Restore from Firestore** downloads the latest snapshot (reload the page to apply it).

## Security notes
- These are public client identifiers, not secrets. Never put a service-role key in `src/` or `.env.local`.
- Firestore rules above enforce per-user isolation. Test them with the Firebase emulator before production.
- `npm audit` reports a Node-side `@grpc/grpc-js` advisory from the Firestore package. The browser Auth/Firestore bundles loaded by Vite do not use that Node gRPC transport; still, keep dependencies updated.

## Not included
- Cloud SQL / PostgreSQL provisioning, WhatsApp Business, UPI/Razorpay, SMS OTP, and server-side admin RBAC still need their own backends and credentials.
