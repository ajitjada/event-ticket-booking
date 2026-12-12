import mongoose from 'mongoose';
import { UserModel } from '../src/models/user.model';

describe('User Mongoose Model Schema & Serialization', () => {
  it('should default role to user and strip password from JSON output', async () => {
    const user = new UserModel({
      name: 'Jane Doe',
      email: 'JANE@EXAMPLE.COM',
      password: '$2b$10$hashedpasswordvalueexample',
    });

    await expect(user.validate()).resolves.toBeUndefined();
    expect(user.role).toBe('user');
    expect(user.email).toBe('jane@example.com');

    const json = user.toJSON();
    expect(json.password).toBeUndefined();
    expect(json.email).toBe('jane@example.com');
  });

  it('should fail validation for missing required fields or invalid role', async () => {
    const invalidUser = new UserModel({
      email: 'jane@example.com',
      role: 'superadmin',
    });

    let caughtError: mongoose.Error.ValidationError | undefined;
    try {
      await invalidUser.validate();
    } catch (error) {
      caughtError = error as mongoose.Error.ValidationError;
    }

    expect(caughtError).toBeInstanceOf(mongoose.Error.ValidationError);
    expect(caughtError?.errors.name).toBeDefined();
    expect(caughtError?.errors.password).toBeDefined();
    expect(caughtError?.errors.role).toBeDefined();
  });
});
