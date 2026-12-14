export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  isAnonymous: boolean;
  passoutYear: number;
  degree: string;
  createdAt: string;
}

export interface Education {
  id: string;
  userId: string;
  institution: string;
  degree: string;
  field: string | null;
  startYear: number;
  endYear: number | null;
}

export interface WorkExperience {
  id: string;
  userId: string;
  company: string;
  role: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
}

export interface SocialLinks {
  userId: string;
  leetcode: string | null;
  linkedin: string | null;
  github: string | null;
  xHandle: string | null;
}

export interface FullProfile {
  user: User;
  education: Education[];
  workExperience: WorkExperience[];
  socialLinks: SocialLinks | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface PublicProfile {
  id: string;
  name: string;
  email?: string;
  avatarUrl: string | null;
  bio: string | null;
  isAnonymous: boolean;
  passoutYear?: number;
  degree?: string;
  createdAt: string;
  education: Education[];
  workExperience: WorkExperience[];
  socialLinks: SocialLinks | null;
}

export interface AlumniPage {
  alumni: PublicProfile[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicAuthor {
  id: string;
  name: string;
  avatarUrl: string | null;
  isAnonymous: boolean;
  passoutYear?: number;
  degree?: string;
  currentCompany?: string | null;
}

export interface DMRequestView {
  id: string;
  senderId: string;
  receiverId: string;
  status: "pending" | "accepted" | "rejected";
  sender: PublicAuthor;
  receiver: PublicAuthor;
  createdAt: string;
}

export interface DMRequestsList {
  incoming: DMRequestView[];
  outgoing: DMRequestView[];
}

export interface ReplySnippet {
  id: string;
  content: string;
  isDeleted: boolean;
  sender: PublicAuthor;
}

export interface PlaygroundMessageView {
  id: string;
  content: string;
  isDeleted: boolean;
  replyToId: string | null;
  replyTo: ReplySnippet | null;
  sender: PublicAuthor;
  createdAt: string;
}

export interface PlaygroundPage {
  messages: PlaygroundMessageView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DMMessageView {
  id: string;
  requestId: string;
  content: string;
  isDeleted: boolean;
  sender: PublicAuthor;
  createdAt: string;
}

export interface DMMessagePage {
  messages: DMMessageView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
