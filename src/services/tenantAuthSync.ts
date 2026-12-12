import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
import {
  FeatureGateEvaluation,
  FeatureGateKey,
  GoogleAccountProfile,
  SaaSPlanId,
  StoreTenant,
} from '../types/saas';

function buildInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return displayName.slice(0, 2).toUpperCase() || 'HH';
}

export function mapFirebaseUserToAccount(user: User): GoogleAccountProfile {
  const displayName = user.displayName || user.email?.split('@')[0] || 'Merchant';
  return {
    uid: user.uid,
    email: user.email || 'merchant@handsandhead.com',
    displayName,
    initials: buildInitials(displayName),
    photoUrl: user.photoURL || undefined,
    provider: 'google',
    signedInAt: new Date().toISOString(),
  };
}

export async function signInWithGooglePopup(): Promise<GoogleAccountProfile> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return mapFirebaseUserToAccount(cred.user);
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeFirebaseAuth(
  onUser: (account: GoogleAccountProfile | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      onUser(null);
      return;
    }
    onUser(mapFirebaseUserToAccount(user));
  });
}

export async function syncTenantWorkspaceToFirestore(params: {
  account: GoogleAccountProfile;
  tenant: StoreTenant;
  metrics: {
    productsCount: number;
    ordersCount: number;
    sectionsCount: number;
    metaobjectsCount: number;
    visualMemoriesCount: number;
    invoicesCount: number;
  };
}): Promise<{ ok: boolean; syncedAt: string; mode: 'firestore' | 'local_edge'; error?: string }> {
  const nowIso = new Date().toISOString();
  const currentUser = auth.currentUser;

  if (!currentUser || currentUser.uid !== params.account.uid) {
    return { ok: true, syncedAt: nowIso, mode: 'local_edge' };
  }

  try {
    await setDoc(
      doc(db, 'users', currentUser.uid),
      {
        uid: currentUser.uid,
        email: params.account.email,
        displayName: params.account.displayName,
        provider: params.account.provider,
        activeTenantId: params.tenant.id,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    await setDoc(
      doc(db, 'stores', params.tenant.id),
      {
        id: params.tenant.id,
        name: params.tenant.name,
        handle: params.tenant.handle,
        domain: params.tenant.domain,
        branchId: params.tenant.branchId,
        currency: params.tenant.currency,
        planId: params.tenant.planId,
        subscriptionStatus: params.tenant.subscriptionStatus || 'active',
        expiresAt: params.tenant.expiresAt || '',
        ownerUid: currentUser.uid,
        ownerEmail: params.account.email,
        badgeCode: params.tenant.badgeCode,
        createdAt: params.tenant.createdAt,
        metrics: params.metrics,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    return { ok: true, syncedAt: nowIso, mode: 'firestore' };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stores/${params.tenant.id}`);
    return {
      ok: false,
      syncedAt: nowIso,
      mode: 'local_edge',
      error: err instanceof Error ? err.message : 'Firestore write deferred',
    };
  }
}

export async function fetchUserTenantsFromFirestore(uid: string): Promise<StoreTenant[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return [];
  try {
    const q = query(collection(db, 'stores'), where('ownerUid', '==', uid), limit(25));
    const snap = await getDocs(q);
    const out: StoreTenant[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<StoreTenant>;
      if (d && d.id && d.name && d.handle && d.domain) {
        out.push({
          id: String(d.id),
          name: String(d.name),
          handle: String(d.handle),
          domain: String(d.domain),
          branchId: (d.branchId as StoreTenant['branchId']) || 'ALL',
          currency: (d.currency as StoreTenant['currency']) || 'BDT',
          planId: (d.planId as SaaSPlanId) || 'starter',
          subscriptionStatus: d.subscriptionStatus || 'active',
          expiresAt: d.expiresAt,
          ownerUid: String(d.ownerUid || uid),
          ownerEmail: String(d.ownerEmail || auth.currentUser?.email || ''),
          badgeCode: String(d.badgeCode || 'HH'),
          createdAt: String(d.createdAt || new Date().toISOString().slice(0, 10)),
        });
      }
    });
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'stores');
    return [];
  }
}

export function evaluateFeatureGate(params: {
  planId: SaaSPlanId;
  gate: FeatureGateKey;
  currentTenantsCount?: number;
  currentSectionsCount?: number;
}): FeatureGateEvaluation {
  const { planId, gate, currentTenantsCount = 1, currentSectionsCount = 0 } = params;

  switch (gate) {
    case 'multi_store': {
      const limitNum = planId === 'starter' ? 1 : planId === 'growth' ? 3 : Infinity;
      const allowed = currentTenantsCount < limitNum;
      const requiredPlan: SaaSPlanId = planId === 'starter' ? 'growth' : 'pro_swarm';
      return {
        allowed,
        gate,
        requiredPlan,
        reasonEn: allowed
          ? 'Store slot available'
          : `${planId.toUpperCase()} allows ${limitNum} store(s). Upgrade to ${requiredPlan === 'growth' ? 'GROWTH (৳1,299)' : 'PRO SWARM (৳2,999)'}.`,
        reasonBn: allowed
          ? 'স্টোর স্লট রয়েছে'
          : `${planId.toUpperCase()} প্ল্যানে সর্বোচ্চ ${limitNum}টি স্টোর অনুমোদিত। আপগ্রেড করুন।`,
      };
    }

    case 'full_sections': {
      const allowed = planId !== 'starter' || currentSectionsCount < 10;
      return {
        allowed,
        gate,
        requiredPlan: 'growth',
        reasonEn: allowed
          ? 'Section slot ready'
          : 'STARTER tier is capped at 10 active sections. Upgrade to GROWTH (৳1,299) for unlimited sections.',
        reasonBn: allowed
          ? 'সেকশন স্লট রয়েছে'
          : 'STARTER প্ল্যানে সর্বোচ্চ ১০টি সেকশন অনুমোদিত। GROWTH (৳১,২৯৯)-এ আপগ্রেড করুন।',
      };
    }

    case 'pro_sync':
    case 'read_iq':
    case 'nagad_paypal': {
      const allowed = planId === 'growth' || planId === 'pro_swarm';
      return {
        allowed,
        gate,
        requiredPlan: 'growth',
        reasonEn: allowed
          ? 'Feature unlocked'
          : 'Requires GROWTH (৳1,299/mo) or PRO SWARM (৳2,999/mo).',
        reasonBn: allowed
          ? 'ফিচার আনলকড'
          : 'এই ফিচারের জন্য GROWTH (৳১,২৯৯) বা PRO SWARM (৳২,৯৯৯) প্রয়োজন।',
      };
    }

    case 'swarm_6_agent':
    case 'white_label_export':
    case 'shopify_graphql': {
      const allowed = planId === 'pro_swarm';
      return {
        allowed,
        gate,
        requiredPlan: 'pro_swarm',
        reasonEn: allowed
          ? 'PRO SWARM unlocked'
          : 'Requires PRO SWARM (৳2,999/mo) for Shopify GraphQL, White-Label Export & Cloud Swarm.',
        reasonBn: allowed
          ? 'PRO SWARM আনলকড'
          : 'Shopify GraphQL ও হোয়াইট-লেবেল এক্সপোর্টের জন্য PRO SWARM (৳২,৯৯৯) প্রয়োজন।',
      };
    }
  }
}
