import { RepositoryMetadata } from '@codeverse/shared';
import { ScannedFile } from './scanner/github-scanner.js';

export const DEMO_REPOSITORY_META: RepositoryMetadata = {
  owner: 'orbit-labs',
  name: 'commerce-platform',
  branch: 'main',
  commitSha: 'demo-static-fixture-v1',
  language: 'TypeScript',
  description: 'Sample TypeScript full-stack commerce platform analyzed with the real CodeVerse AST engine.',
  isDemo: true,
};

export const DEMO_CONFIG_FILES: Record<string, string> = {
  'tsconfig.json': JSON.stringify(
    {
      compilerOptions: {
        baseUrl: '.',
        paths: {
          '@/*': ['src/*'],
        },
      },
    },
    null,
    2
  ),
  'package.json': JSON.stringify(
    {
      name: 'commerce-platform',
      version: '1.0.0',
      dependencies: {
        express: '^4.21.0',
        react: '^18.3.0',
        jsonwebtoken: '^9.0.2',
      },
    },
    null,
    2
  ),
};

export const DEMO_README = `# orbit-labs/commerce-platform
A modular TypeScript e-commerce platform with React frontend components, Express REST routes, controllers, services, and data models.`;

export const DEMO_FILES: ScannedFile[] = [
  {
    path: 'src/components/LoginForm.tsx',
    size: 520,
    content: `import React, { useState } from 'react';
import { apiClient } from '@/utils/api.client';

export interface LoginFormProps {
  onSuccess: (token: string) => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleSubmit() {
    const res = await apiClient.post('/api/auth/login', { email, password });
    onSuccess(res.token);
  }

  return (
    <form onSubmit={handleSubmit}>
      <input value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">Sign In</button>
    </form>
  );
}
`,
  },
  {
    path: 'src/components/Dashboard.tsx',
    size: 460,
    content: `import React from 'react';
import { apiClient } from '@/utils/api.client';
import { formatCurrency } from '@/utils/format.util';

export function Dashboard() {
  const total = formatCurrency(12490);
  const fetchOrders = () => apiClient.get('/api/orders');
  return (
    <section>
      <h1>Revenue: {total}</h1>
      <button onClick={fetchOrders}>Refresh</button>
    </section>
  );
}
`,
  },
  {
    path: 'src/routes/auth.routes.ts',
    size: 360,
    content: `import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';

export const authRouter = Router();

authRouter.post('/api/auth/login', authController.login);
authRouter.post('/api/auth/logout', requireAuth, authController.logout);
`,
  },
  {
    path: 'src/routes/orders.routes.ts',
    size: 310,
    content: `import { Router } from 'express';
import { ordersController } from '../controllers/orders.controller';
import { requireAuth } from '../middleware/auth.middleware';

export const ordersRouter = Router();

ordersRouter.get('/api/orders', requireAuth, ordersController.listOrders);
`,
  },
  {
    path: 'src/controllers/auth.controller.ts',
    size: 430,
    content: `import { authService } from '../services/auth.service';

export const authController = {
  async login(req: any, res: any) {
    const { email, password } = req.body;
    const token = await authService.loginUser(email, password);
    return res.json({ token });
  },
  async logout(_req: any, res: any) {
    return res.json({ ok: true });
  },
};
`,
  },
  {
    path: 'src/controllers/orders.controller.ts',
    size: 340,
    content: `import { ordersService } from '../services/orders.service';

export const ordersController = {
  async listOrders(req: any, res: any) {
    const orders = await ordersService.getOrdersForUser(req.userId);
    return res.json({ orders });
  },
};
`,
  },
  {
    path: 'src/services/auth.service.ts',
    size: 510,
    content: `import { UserModel } from '../models/user.model';
import { signJwt, verifyPassword } from '../utils/token.util';

export async function loginUser(email: string, password: string) {
  const user = await UserModel.findByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new Error('Invalid credentials');
  }
  return signJwt({ sub: user.id, role: user.role });
}

export const authService = {
  loginUser,
};
`,
  },
  {
    path: 'src/services/orders.service.ts',
    size: 330,
    content: `import { OrderModel } from '../models/order.model';

export const ordersService = {
  async getOrdersForUser(userId: string) {
    return OrderModel.findByUserId(userId);
  },
};
`,
  },
  {
    path: 'src/middleware/auth.middleware.ts',
    size: 340,
    content: `import { verifyJwt } from '../utils/token.util';

export function requireAuth(req: any, res: any, next: any) {
  const header = req.headers.authorization || '';
  const token = header.replace('Bearer ', '');
  const payload = verifyJwt(token);
  if (!payload) return res.status(401).json({ error: 'Unauthorized' });
  req.userId = payload.sub;
  return next();
}
`,
  },
  {
    path: 'src/models/user.model.ts',
    size: 310,
    content: `export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'member';
}

export const UserModel = {
  async findByEmail(email: string): Promise<UserRecord | null> {
    return { id: 'u_1', email, passwordHash: 'hashed', role: 'member' };
  },
};
`,
  },
  {
    path: 'src/models/order.model.ts',
    size: 290,
    content: `export interface OrderRecord {
  id: string;
  userId: string;
  totalCents: number;
}

export const OrderModel = {
  async findByUserId(userId: string): Promise<OrderRecord[]> {
    return [{ id: 'ord_1', userId, totalCents: 12490 }];
  },
};
`,
  },
  {
    path: 'src/utils/token.util.ts',
    size: 320,
    content: `export function signJwt(payload: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

export function verifyJwt(token: string): { sub: string } | null {
  if (!token) return null;
  return { sub: 'u_1' };
}

export function verifyPassword(raw: string, hash: string): boolean {
  return Boolean(raw && hash);
}
`,
  },
  {
    path: 'src/utils/api.client.ts',
    size: 280,
    content: `export const apiClient = {
  async get(url: string) {
    const res = await fetch(url);
    return res.json();
  },
  async post(url: string, body: unknown) {
    const res = await fetch(url, { method: 'POST', body: JSON.stringify(body) });
    return res.json();
  },
};
`,
  },
  {
    path: 'src/utils/format.util.ts',
    size: 160,
    content: `export function formatCurrency(cents: number): string {
  return '$' + (cents / 100).toFixed(2);
}
`,
  },
];
