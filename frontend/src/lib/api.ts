import { getItem, removeItem, setItem } from './secureStorage';

const TOKEN_KEY = 'gdr_token';
const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export type Category = {
  id: string;
  slug: string;
  label: string;
  icon: string;
  color: string;
  is_default: boolean;
};

export type Subcategory = {
  id: string;
  category_id: string;
  label: string;
  is_default: boolean;
};

export type Question = {
  id: string;
  category_id: string;
  subcategory_id: string;
  text: string;
};

export type Quest = {
  id: string;
  title: string;
  description: string;
  xp: number;
  category_id?: string | null;
  status: 'active' | 'completed';
  created_at: string;
  completed_at?: string | null;
};

export type UserPublic = {
  id: string;
  email: string;
  name: string;
  total_xp: number;
  level: number;
  stats: Record<string, { experiences?: number; answered?: number; xp?: number }>;
  quests: Quest[];
  avatar: { bg?: string; skin?: string; eyes?: string; mouth?: string; hat?: string };
  streak: { current: number; best: number; last_active_date: string | null };
  badges: string[];
  profile: {
    age?: number;
    height_cm?: number;
    gender?: string;
    lifestyle?: string;
    hobbies?: string[];
    goal?: string;
    theme?: string;
  };
  onboarding_done: boolean;
};

export type AvatarOption = { id: string; label: string; color?: string; level: number };
export type AvatarOptions = Record<'bg' | 'skin' | 'eyes' | 'mouth' | 'hat', AvatarOption[]>;
export type BadgeMeta = { id: string; label: string; description: string; icon: string };

export type AnswerResponse = {
  xp_gained: number;
  new_total_xp: number;
  new_level: number;
};

async function authedFetch(path: string, init: RequestInit = {}) {
  const token = await getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}/api${path}`, { ...init, headers });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const message = data?.detail || data?.message || `Errore ${res.status}`;
    throw new Error(message);
  }
  return data;
}

export const api = {
  async register(email: string, password: string, name: string) {
    const data = await authedFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    await setItem(TOKEN_KEY, data.token);
    return data.user as UserPublic;
  },
  async login(email: string, password: string) {
    const data = await authedFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await setItem(TOKEN_KEY, data.token);
    return data.user as UserPublic;
  },
  async me(): Promise<UserPublic> { return authedFetch('/me'); },
  async logout() { await removeItem(TOKEN_KEY); },
  async hasToken() { return (await getItem(TOKEN_KEY)) !== null; },

  async categories(): Promise<Category[]> { return authedFetch('/categories'); },
  async createCategory(label: string, icon = 'sparkles-outline', color = '#A78BFA') {
    return authedFetch('/categories', {
      method: 'POST',
      body: JSON.stringify({ label, icon, color }),
    });
  },
  async subcategories(category_id: string): Promise<Subcategory[]> {
    return authedFetch(`/subcategories?category_id=${encodeURIComponent(category_id)}`);
  },
  async createSubcategory(category_id: string, label: string) {
    return authedFetch('/subcategories', {
      method: 'POST',
      body: JSON.stringify({ category_id, label }),
    });
  },

  async randomQuestion(subcategory_id: string): Promise<Question> {
    return authedFetch(`/questions/random?subcategory_id=${encodeURIComponent(subcategory_id)}`);
  },
  async submitAnswer(question_id: string, did_it: boolean): Promise<AnswerResponse> {
    return authedFetch('/answers', {
      method: 'POST',
      body: JSON.stringify({ question_id, did_it }),
    });
  },
  async suggestQuestion(category_id: string, subcategory_id: string, text: string) {
    return authedFetch('/questions/suggest', {
      method: 'POST',
      body: JSON.stringify({ category_id, subcategory_id, text }),
    });
  },

  async inspire(category_id: string): Promise<{ quests: { title: string; description: string; xp: number }[]; category_id: string }> {
    return authedFetch(`/inspire?category_id=${encodeURIComponent(category_id)}`);
  },
  async acceptQuest(quest: { title: string; description: string; xp: number; category_id?: string }) {
    return authedFetch('/quests/accept', { method: 'POST', body: JSON.stringify(quest) });
  },
  async completeQuest(quest_id: string): Promise<AnswerResponse> {
    return authedFetch(`/quests/${encodeURIComponent(quest_id)}/complete`, { method: 'POST' });
  },
  async deleteQuest(quest_id: string) {
    return authedFetch(`/quests/${encodeURIComponent(quest_id)}`, { method: 'DELETE' });
  },
  async avatarOptions(): Promise<AvatarOptions> { return authedFetch('/avatar-options'); },
  async badgesCatalog(): Promise<BadgeMeta[]> { return authedFetch('/badges'); },
  async updateAvatar(patch: Partial<UserPublic['avatar']>): Promise<UserPublic> {
    return authedFetch('/me/avatar', { method: 'PUT', body: JSON.stringify(patch) });
  },
  async updateProfile(patch: Partial<UserPublic['profile']> & { onboarding_done?: boolean }): Promise<UserPublic> {
    return authedFetch('/me/profile', { method: 'PUT', body: JSON.stringify(patch) });
  },
  async categoryTouched(category_id: string): Promise<{ category_id: string; subcategories: { id: string; label: string; is_default: boolean; answered: number }[]; questions: { id: string; text: string; subcategory_id: string; subcategory_label: string }[] }> {
    return authedFetch(`/me/category/${encodeURIComponent(category_id)}/touched`);
  },
  async smartQuestion(subcategory_id: string): Promise<Question> {
    return authedFetch(`/questions/smart?subcategory_id=${encodeURIComponent(subcategory_id)}`);
  },
};
