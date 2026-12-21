import { ref } from 'vue';

/**
 * Common Module User + UserDetail + Party Registry
 * Schema source: Common Module Schema/Comon Module Schema Schema.sql (#1.4 Party, #2.1 UserDetail & User)
 *
 * Hierarchy:
 *   Party (individual business identity)
 *     └─ UserDetail (first_name, middle_name, last_name, phone UNIQUE, email UNIQUE, gender, birth_date, national_id)
 *          └─ User (system login identity referenced by SupplierUser.portal_user_id)
 */

export type CoreUserGender = 'male' | 'female' | '';

export interface CoreUserRecord {
  id: number;
  uuid: string;
  user_detail_id: number;
  party_id: number;
  first_name: string;
  middle_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  gender: CoreUserGender;
  birth_date: string;
  national_id: string;
  avatar?: string;
  state: 'active' | 'inactive';
}

export interface CreateCoreUserInput {
  first_name: string;
  middle_name?: string;
  last_name: string;
  email: string;
  phone: string;
  gender?: CoreUserGender;
  birth_date?: string;
  national_id?: string;
  avatar?: string;
}

export const coreUserGenderOptions = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' }
];

export function composeFullName(firstName: string, middleName: string, lastName: string): string {
  return [firstName, middleName, lastName]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(' ');
}

export function splitFullName(fullName: string): {
  first_name: string;
  middle_name: string;
  last_name: string;
} {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { first_name: '', middle_name: '', last_name: '' };
  }
  if (parts.length === 1) {
    return { first_name: parts[0], middle_name: '', last_name: '' };
  }
  if (parts.length === 2) {
    return { first_name: parts[0], middle_name: '', last_name: parts[1] };
  }
  return {
    first_name: parts[0],
    middle_name: parts.slice(1, -1).join(' '),
    last_name: parts[parts.length - 1]
  };
}

export function normalizeEmail(email: string): string {
  return (email || '').trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return (phone || '').replace(/[\s\-()]/g, '').toLowerCase();
}

export function formatCoreUserCode(id: number | null | undefined): string {
  return id ? `USR-${id}` : '';
}

export const coreUsersStore = ref<CoreUserRecord[]>([
  {
    id: 1201,
    uuid: 'usr-1201-abebe',
    user_detail_id: 2201,
    party_id: 9601,
    first_name: 'Abebe',
    middle_name: 'Girma',
    last_name: 'Kebede',
    full_name: 'Abebe Girma Kebede',
    email: 'enterprise@ethiotelecom.et',
    phone: '+251 911 20 44 10',
    gender: 'male',
    birth_date: '1986-04-12',
    national_id: 'FIN-4482-1901',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1202,
    uuid: 'usr-1202-yonas',
    user_detail_id: 2202,
    party_id: 9602,
    first_name: 'Yonas',
    middle_name: 'Tesfaye',
    last_name: 'Tadesse',
    full_name: 'Yonas Tesfaye Tadesse',
    email: 'wholesale@shoasupermarket.example',
    phone: '+251 911 33 18 02',
    gender: 'male',
    birth_date: '1989-09-03',
    national_id: 'FIN-5510-2840',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1203,
    uuid: 'usr-1203-lemlem',
    user_detail_id: 2203,
    party_id: 9603,
    first_name: 'Lemlem',
    middle_name: 'Berhe',
    last_name: 'Haile',
    full_name: 'Lemlem Berhe Haile',
    email: 'sales@lemlemoffice.example',
    phone: '+251 911 22 33 44',
    gender: 'female',
    birth_date: '1991-02-19',
    national_id: 'FIN-6104-7721',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1204,
    uuid: 'usr-1204-dawit',
    user_detail_id: 2204,
    party_id: 9604,
    first_name: 'Dawit',
    middle_name: 'Mekonnen',
    last_name: 'Bekele',
    full_name: 'Dawit Mekonnen Bekele',
    email: 'bids@abyssiniapack.example',
    phone: '+251 911 44 08 20',
    gender: 'male',
    birth_date: '1984-11-27',
    national_id: 'FIN-7820-3105',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1205,
    uuid: 'usr-1205-selamawit',
    user_detail_id: 2205,
    party_id: 9605,
    first_name: 'Selamawit',
    middle_name: 'Alemu',
    last_name: 'Girma',
    full_name: 'Selamawit Alemu Girma',
    email: 'sales@abyssiniapack.example',
    phone: '+251 911 44 08 25',
    gender: 'female',
    birth_date: '1993-07-08',
    national_id: 'FIN-7820-3198',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1206,
    uuid: 'usr-1206-lukas',
    user_detail_id: 2206,
    party_id: 9606,
    first_name: 'Lukas',
    middle_name: '',
    last_name: 'Weber',
    full_name: 'Lukas Weber',
    email: 'export@siemens.example',
    phone: '+49 89 636 4100',
    gender: 'male',
    birth_date: '1982-03-14',
    national_id: 'DE-PASS-881240',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1207,
    uuid: 'usr-1207-hannah',
    user_detail_id: 2207,
    party_id: 9607,
    first_name: 'Hannah',
    middle_name: '',
    last_name: 'Klein',
    full_name: 'Hannah Klein',
    email: 'tenders@siemens.example',
    phone: '+49 89 636 4120',
    gender: 'female',
    birth_date: '1990-06-22',
    national_id: 'DE-PASS-884910',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1208,
    uuid: 'usr-1208-abebe-desk',
    user_detail_id: 2208,
    party_id: 9608,
    first_name: 'Abebe',
    middle_name: 'Desta',
    last_name: 'Tola',
    full_name: 'Abebe Desta Tola',
    email: 'sales@abebeproduce.example',
    phone: '+251 911 66 77 88',
    gender: 'male',
    birth_date: '1988-01-30',
    national_id: 'FIN-3321-5419',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1209,
    uuid: 'usr-1209-sara-m',
    user_detail_id: 2209,
    party_id: 9609,
    first_name: 'Sara',
    middle_name: 'Tarekegn',
    last_name: 'Mulugeta',
    full_name: 'Sara Tarekegn Mulugeta',
    email: 'sara.mulugeta@ethiotelecom.et',
    phone: '+251 912 30 45 12',
    gender: 'female',
    birth_date: '1994-10-11',
    national_id: 'FIN-4490-6217',
    avatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1210,
    uuid: 'usr-1210-sara-t',
    user_detail_id: 2210,
    party_id: 9610,
    first_name: 'Sara',
    middle_name: 'Bekele',
    last_name: 'Tesfaye',
    full_name: 'Sara Bekele Tesfaye',
    email: 'sara.tesfaye@queenssupermarket.example',
    phone: '+251 913 55 81 04',
    gender: 'female',
    birth_date: '1992-05-05',
    national_id: 'FIN-5980-4102',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1211,
    uuid: 'usr-1211-rahel',
    user_detail_id: 2211,
    party_id: 9611,
    first_name: 'Rahel',
    middle_name: 'Yilma',
    last_name: 'Solomon',
    full_name: 'Rahel Yilma Solomon',
    email: 'sales@queenssupermarket.example',
    phone: '+251 911 72 19 40',
    gender: 'female',
    birth_date: '1987-12-09',
    national_id: 'FIN-5980-1129',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1212,
    uuid: 'usr-1212-bereket',
    user_detail_id: 2212,
    party_id: 9612,
    first_name: 'Bereket',
    middle_name: 'Solomon',
    last_name: 'Assefa',
    full_name: 'Bereket Solomon Assefa',
    email: 'sales@ethioexpress.example',
    phone: '+251 911 88 12 34',
    gender: 'male',
    birth_date: '1990-08-17',
    national_id: 'FIN-6620-9081',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1213,
    uuid: 'usr-1213-samuel',
    user_detail_id: 2213,
    party_id: 9613,
    first_name: 'Samuel',
    middle_name: 'Kassa',
    last_name: 'Getachew',
    full_name: 'Samuel Kassa Getachew',
    email: 'samuel.getachew@ethiotelecom.et',
    phone: '+251 911 10 02 18',
    gender: 'male',
    birth_date: '1985-03-28',
    national_id: 'FIN-4482-8840',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  },
  {
    id: 1214,
    uuid: 'usr-1214-hana',
    user_detail_id: 2214,
    party_id: 9614,
    first_name: 'Hana',
    middle_name: 'Fekadu',
    last_name: 'Desta',
    full_name: 'Hana Fekadu Desta',
    email: 'sales.team@shoasupermarket.example',
    phone: '+251 914 22 65 90',
    gender: 'female',
    birth_date: '1995-01-16',
    national_id: 'FIN-5510-7741',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    state: 'active'
  }
]);

export function findCoreUserById(id: number | null | undefined): CoreUserRecord | undefined {
  if (!id) return undefined;
  return coreUsersStore.value.find((u) => u.id === id);
}

export function findCoreUserByEmail(email: string): CoreUserRecord | undefined {
  const norm = normalizeEmail(email);
  if (!norm) return undefined;
  return coreUsersStore.value.find((u) => normalizeEmail(u.email) === norm);
}

export function findCoreUserByPhone(phone: string): CoreUserRecord | undefined {
  const norm = normalizePhone(phone);
  if (!norm) return undefined;
  return coreUsersStore.value.find((u) => normalizePhone(u.phone) === norm);
}

/**
 * Returns up to `limit` (default 4) matching active core users sorted by email relevance.
 * Excludes any user IDs already linked on sibling rows to respect UNIQUE (supplier_id, entity_id, portal_user_id).
 */
export function searchCoreUsersByEmail(
  query: string,
  excludeUserIds: number[] = [],
  limit = 4
): CoreUserRecord[] {
  const excluded = new Set(excludeUserIds);
  const q = normalizeEmail(query);

  const candidates = coreUsersStore.value.filter(
    (u) => u.state === 'active' && !excluded.has(u.id)
  );

  if (!q) {
    return candidates.slice(0, limit);
  }

  const scored = candidates
    .map((user) => {
      const email = normalizeEmail(user.email);
      const name = user.full_name.toLowerCase();
      const phone = normalizePhone(user.phone);
      const qPhone = normalizePhone(query);
      let score = -1;
      if (email === q) score = 100;
      else if (email.startsWith(q)) score = 80;
      else if (email.includes(q)) score = 60;
      else if (name.includes(q)) score = 40;
      else if (qPhone && phone.includes(qPhone)) score = 30;
      return { user, score };
    })
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.user.email.localeCompare(b.user.email));

  return scored.slice(0, limit).map((entry) => entry.user);
}

/**
 * Creates a new core User (+ paired Party & UserDetail records in backend) when no existing User matched.
 * Returns the existing user if email already matches to preserve UNIQUE (email).
 */
export function createCoreUser(input: CreateCoreUserInput): CoreUserRecord {
  const existing = findCoreUserByEmail(input.email);
  if (existing) return existing;

  const nextId = Math.max(1200, ...coreUsersStore.value.map((u) => u.id)) + 1;
  const nextDetailId = Math.max(2200, ...coreUsersStore.value.map((u) => u.user_detail_id)) + 1;
  const nextPartyId = Math.max(9600, ...coreUsersStore.value.map((u) => u.party_id)) + 1;

  const first_name = input.first_name.trim();
  const middle_name = (input.middle_name || '').trim();
  const last_name = input.last_name.trim();

  const record: CoreUserRecord = {
    id: nextId,
    uuid: `usr-${nextId}-${Date.now()}`,
    user_detail_id: nextDetailId,
    party_id: nextPartyId,
    first_name,
    middle_name,
    last_name,
    full_name: composeFullName(first_name, middle_name, last_name),
    email: input.email.trim(),
    phone: input.phone.trim(),
    gender: input.gender || '',
    birth_date: input.birth_date || '',
    national_id: (input.national_id || '').trim(),
    avatar: input.avatar,
    state: 'active'
  };

  coreUsersStore.value.push(record);
  return record;
}
