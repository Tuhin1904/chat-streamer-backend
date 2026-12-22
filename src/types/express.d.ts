export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
      authTokenHash?: string;
    }
  }
}
