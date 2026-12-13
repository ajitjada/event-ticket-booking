jest.mock('../src/models/user.model', () => ({
  __esModule: true,
  UserModel: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));

import { UserModel } from '../src/models/user.model';
import { promoteUserToAdmin } from '../src/seeds/admin.seed';

const mockedUserModel = UserModel as unknown as {
  findOne: jest.Mock;
  findOneAndUpdate: jest.Mock;
};

describe('Admin Bootstrap Script (promoteUserToAdmin)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should reject missing or invalid email', async () => {
    await expect(promoteUserToAdmin('')).rejects.toThrow('A valid user email is required');
    await expect(promoteUserToAdmin('not-an-email')).rejects.toThrow(
      'A valid user email is required',
    );
  });

  it('should reject when target user does not exist', async () => {
    mockedUserModel.findOne.mockResolvedValue(null);

    await expect(promoteUserToAdmin('missing@example.com')).rejects.toThrow(
      'User not found for email: missing@example.com',
    );
    expect(mockedUserModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('should promote an existing user to admin role', async () => {
    mockedUserModel.findOne.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'alice@example.com',
      role: 'user',
    });
    mockedUserModel.findOneAndUpdate.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'alice@example.com',
      role: 'admin',
    });

    const result = await promoteUserToAdmin('Alice@Example.com');

    expect(mockedUserModel.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
    expect(mockedUserModel.findOneAndUpdate).toHaveBeenCalledWith(
      { email: 'alice@example.com' },
      { $set: { role: 'admin' } },
      { new: true },
    );
    expect(result).toEqual({
      email: 'alice@example.com',
      role: 'admin',
      alreadyAdmin: false,
    });
  });

  it('should be idempotent if user is already an admin', async () => {
    mockedUserModel.findOne.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'alice@example.com',
      role: 'admin',
    });

    const result = await promoteUserToAdmin('alice@example.com');

    expect(mockedUserModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(result).toEqual({
      email: 'alice@example.com',
      role: 'admin',
      alreadyAdmin: true,
    });
  });
});
