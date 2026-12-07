// Firebase 介接層：Google 登入＋Firestore（每位使用者只讀寫 users/{uid}/book/*）
import { firebaseConfig } from './firebase-config.js';
const V = '11.0.2', CDN = `https://www.gstatic.com/firebasejs/${V}/`;
const done = () => { window.MB_CLOUD_DONE = true; window.dispatchEvent(new Event('mb-cloud-ready')); };
try {
  if (!firebaseConfig || !firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('PASTE')) throw new Error('not-configured');
  const [{ initializeApp }, A, F] = await Promise.all([
    import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  const provider = new A.GoogleAuthProvider();
  A.getRedirectResult(auth).catch(() => {});
  window.MB_CLOUD = {
    user: () => auth.currentUser,
    onUser: cb => A.onAuthStateChanged(auth, cb),
    async signIn() {
      try { await A.signInWithPopup(auth, provider); }
      catch (e) { if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) await A.signInWithRedirect(auth, provider); else if (e.code !== 'auth/popup-closed-by-user') throw e; }
    },
    signOut: () => A.signOut(auth),
    col(uid) {
      const c = F.collection(db, 'users', uid, 'book');
      return {
        doc: k => ({ set: body => F.setDoc(F.doc(c, k), body) }),
        onSnapshot: (next, err) => F.onSnapshot(c, { includeMetadataChanges: true }, next, err)
      };
    }
  };
} catch (e) { if (e.message !== 'not-configured') console.warn('Firebase 載入失敗', e); }
done();
