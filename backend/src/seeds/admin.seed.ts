import mongoose from 'mongoose';
import { connectDatabase } from '../config/database';
import { UserModel, UserRole } from '../models/user.model';

export interface PromoteAdminResult {
  email: string;
  role: UserRole;
  alreadyAdmin: boolean;
}

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export async function promoteUserToAdmin(emailInput: string): Promise<PromoteAdminResult> {
  const normalizedEmail = emailInput.trim().toLowerCase();
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new Error('A valid user email is required (usage: npm run seed:admin -- <email>).');
  }

  const existingUser = await UserModel.findOne({ email: normalizedEmail });
  if (!existingUser) {
    throw new Error(`User not found for email: ${normalizedEmail}`);
  }

  if (existingUser.role === 'admin') {
    return {
      email: normalizedEmail,
      role: 'admin',
      alreadyAdmin: true,
    };
  }

  await UserModel.findOneAndUpdate(
    { email: normalizedEmail },
    { $set: { role: 'admin' } },
    { new: true },
  );

  return {
    email: normalizedEmail,
    role: 'admin',
    alreadyAdmin: false,
  };
}

async function runBootstrap(): Promise<void> {
  const targetEmail = process.argv[2] || process.env.ADMIN_EMAIL || '';
  await connectDatabase();

  try {
    const result = await promoteUserToAdmin(targetEmail);
    if (result.alreadyAdmin) {
      console.log(`User ${result.email} is already an admin.`);
    } else {
      console.log(`Successfully promoted ${result.email} to admin.`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runBootstrap().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Admin bootstrap failed:', message);
    process.exit(1);
  });
}
