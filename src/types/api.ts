export interface ApiError {
  status: number;
  error: string;
  message: string;
  timestamp: string;
}

export interface HomeFeature {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface HomeStat {
  label: string;
  value: string;
}

export interface HomeAnnouncement {
  id: string;
  title: string;
  date: string;
}

export interface HomeResponse {
  title: string;
  tagline: string;
  features: HomeFeature[];
  stats: HomeStat[];
  announcements: HomeAnnouncement[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

export interface DashboardUser {
  username: string;
  displayName: string;
  email: string;
  role: string;
}

export interface DashboardStat {
  label: string;
  value: number;
}

export interface RecentActivity {
  id: string;
  type: string;
  description: string;
  timestamp: string;
}

export interface DashboardResponse {
  user: DashboardUser;
  stats: DashboardStat[];
  recentActivity: RecentActivity[];
}

export type MessageRole = 'user' | 'bot';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
}

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  reply: string;
}

export interface StreamTokenPayload {
  token: string;
}

export interface StreamDonePayload {
  id: string;
}
