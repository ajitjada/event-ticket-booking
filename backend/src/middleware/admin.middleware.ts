import { authorizeRoles } from './auth.middleware';

export const requireAdmin = authorizeRoles('admin');
