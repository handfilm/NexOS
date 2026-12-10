/* ═══════════════════════════════════════════════════════════════
   NexOS v5 — js/firebase-config.js
   Firebase Foundation: App Init · Auth · Firestore · Storage
   ফেজ ১ — এই ফাইলটি সবার আগে লোড হবে (api.js / app.js এর আগে)
   ═══════════════════════════════════════════════════════════════ */

// Filter benign Firestore offline/unavailable notices in sandbox / offline environments
(function() {
  const origErr = console.error;
  const origWarn = console.warn;
  const isBenignFirestoreMsg = (args) => {
    const text = args.map(a => (a && a.message) ? a.message : String(a)).join(' ');
    return text.includes("Could not reach Cloud Firestore backend") ||
           text.includes("FirebaseError: [code=unavailable]") ||
           (text.includes("@firebase/firestore") && text.includes("unavailable"));
  };
  console.error = function(...args) {
    if (isBenignFirestoreMsg(args)) return;
    origErr.apply(console, args);
  };
  console.warn = function(...args) {
    if (isBenignFirestoreMsg(args)) return;
    origWarn.apply(console, args);
  };
})();

// Your web app's Firebase configuration
// Dynamically prefer configuration from firebase-applet-config.json or window variables
const defaultAppletConfig = {
  projectId: "grounded-trail-1dtd0",
  appId: "1:170252932635:web:7ca7fec34767fcb521cabe",
  apiKey: "AIzaSyAU9sICCVDeZB8Ht-IirF_3vXLYb6Nap8k",
  authDomain: "grounded-trail-1dtd0.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-nexos-1c2cf9c3-6e2f-4734-91f7-5d4353af2059",
  storageBucket: "grounded-trail-1dtd0.firebasestorage.app",
  messagingSenderId: "170252932635",
  measurementId: "",
  oAuthClientId: "170252932635-plenuemlpkfq6svh3pmua5rov1505kk3.apps.googleusercontent.com"
};

const firebaseConfig = Object.assign({}, defaultAppletConfig, window.FIREBASE_APPLET_CONFIG || {});
window.FIREBASE_CONFIG = firebaseConfig;

/* ── ২. Firebase App চালু করা (with Resilient Offline / Blocked-CDN Fallback) ── */
(function initNexosFirebaseFoundation() {
  const noop = () => {};
  const emptySnapshot = {
    empty: true,
    size: 0,
    docs: [],
    docChanges: () => [],
    forEach: noop
  };

  function makeDocStub(id) {
    const docId = id || ("offline_" + Date.now());
    return {
      id: docId,
      get: async () => ({ exists: false, id: docId, data: () => undefined }),
      set: async () => {},
      update: async () => {},
      delete: async () => {},
      onSnapshot: (onNext) => {
        if (typeof onNext === "function") {
          setTimeout(() => {
            try { onNext({ exists: false, id: docId, data: () => undefined }); } catch (e) {}
          }, 0);
        }
        return noop;
      },
      collection: (sub) => makeCollectionStub(sub)
    };
  }

  function makeCollectionStub() {
    const queryStub = {
      where: () => queryStub,
      orderBy: () => queryStub,
      limit: () => queryStub,
      startAfter: () => queryStub,
      endBefore: () => queryStub,
      get: async () => emptySnapshot,
      onSnapshot: (onNext) => {
        if (typeof onNext === "function") {
          setTimeout(() => {
            try { onNext(emptySnapshot); } catch (e) {}
          }, 0);
        }
        return noop;
      },
      doc: (id) => makeDocStub(id),
      add: async () => ({ id: "offline_" + Date.now() })
    };
    return queryStub;
  }

  const stubDb = {
    collection: (name) => makeCollectionStub(name),
    collectionGroup: (name) => makeCollectionStub(name),
    doc: (path) => makeDocStub(path),
    batch: () => ({ set: noop, update: noop, delete: noop, commit: async () => {} }),
    runTransaction: async (fn) => (typeof fn === "function" ? fn({ get: async () => ({ exists: false, data: () => undefined }), set: noop, update: noop, delete: noop }) : undefined),
    settings: noop,
    enablePersistence: async () => {},
    enableNetwork: async () => {}
  };

  const stubAuth = {
    currentUser: null,
    onAuthStateChanged: (cb) => {
      if (typeof cb === "function") {
        setTimeout(() => { try { cb(null); } catch (e) {} }, 0);
      }
      return noop;
    },
    signInWithEmailAndPassword: async () => { throw new Error("Firebase CDN unavailable offline"); },
    createUserWithEmailAndPassword: async () => { throw new Error("Firebase CDN unavailable offline"); },
    signInWithPopup: async () => { throw new Error("Firebase CDN unavailable offline"); },
    signOut: async () => {}
  };

  const stubStorage = {
    ref: () => ({
      child: () => stubStorage.ref(),
      put: async () => ({ ref: { getDownloadURL: async () => "" } }),
      putString: async () => ({ ref: { getDownloadURL: async () => "" } }),
      getDownloadURL: async () => ""
    })
  };

  const stubFieldValue = {
    serverTimestamp: () => new Date().toISOString(),
    increment: (n) => Number(n) || 0,
    arrayUnion: (...args) => args,
    arrayRemove: () => []
  };

  const hasFirebaseSdk = typeof firebase !== "undefined" && firebase !== null;

  if (hasFirebaseSdk) {
    if (firebase.firestore && typeof firebase.firestore.setLogLevel === "function") {
      try {
        firebase.firestore.setLogLevel("silent");
      } catch (e) {}
    }
    try {
      if (!firebase.apps || !firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
    } catch (e) {
      console.warn("Firebase initializeApp notice:", e?.message);
    }
  } else {
    console.warn("⚠️ Firebase compat CDN unavailable — running in resilient local/API fallback mode.");
  }

  /* ── ৩. গ্লোবাল রেফারেন্স (পুরো অ্যাপে window.db / window.auth / window.storage দিয়ে ব্যবহার হবে) ── */
  let dbInstance = null;
  if (hasFirebaseSdk && typeof firebase.firestore === "function") {
    try {
      if (firebaseConfig.firestoreDatabaseId && typeof firebase.app === "function") {
        try {
          dbInstance = firebase.app().firestore(firebaseConfig.firestoreDatabaseId);
        } catch (e) {
          dbInstance = firebase.firestore();
        }
      } else {
        dbInstance = firebase.firestore();
      }
    } catch (e) {
      dbInstance = null;
    }
  }
  window.db = dbInstance || stubDb;

  try {
    window.auth = (hasFirebaseSdk && typeof firebase.auth === "function") ? firebase.auth() : stubAuth;
  } catch (e) {
    window.auth = stubAuth;
  }

  try {
    window.storage = (hasFirebaseSdk && typeof firebase.storage === "function") ? firebase.storage() : stubStorage;
  } catch (e) {
    window.storage = stubStorage;
  }

  /* ── ৪. Firestore সেটিংস ও অফলাইন পারসিস্টেন্স ── */
  if (dbInstance) {
    try {
      dbInstance.settings({
        experimentalForceLongPolling: true,
        cacheSizeBytes: (firebase.firestore && firebase.firestore.CACHE_SIZE_UNLIMITED) || 104857600
      });
    } catch (e) {
      console.debug("Firestore settings notice:", e?.message);
    }

    if (typeof dbInstance.enablePersistence === "function") {
      dbInstance.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    }

    if (typeof dbInstance.enableNetwork === "function") {
      dbInstance.enableNetwork().catch(e => console.debug("Firestore network status:", e?.message));
    }
  }

  /* ── ৫. Firestore টাইমস্ট্যাম্প হেল্পার ── */
  const liveFieldValue = hasFirebaseSdk && firebase.firestore && firebase.firestore.FieldValue
    ? firebase.firestore.FieldValue
    : stubFieldValue;
  window.FieldValue = liveFieldValue;
  window.serverTimestamp = () => (typeof liveFieldValue.serverTimestamp === "function" ? liveFieldValue.serverTimestamp() : new Date().toISOString());

  /* ── ৬. কালেকশন রেফারেন্স ── */
  window.Collections = {
    users:              window.db.collection("users"),
    stores:             window.db.collection("stores"),
    products:           window.db.collection("products"),
    customers:          window.db.collection("customers"),
    orders:             window.db.collection("orders"),
    collections:        window.db.collection("collections"),
    discounts:          window.db.collection("discounts"),
    inventory:          window.db.collection("inventory"),
    inventoryMovements: window.db.collection("inventory_movements"),
    activities:         window.db.collection("activities"),
    settings:           window.db.collection("settings")
  };

  console.log("✅ NexOS Firebase Foundation লোড হয়েছে — Project:", firebaseConfig.projectId, dbInstance ? "(Live SDK)" : "(Fallback Mode)");
})();


