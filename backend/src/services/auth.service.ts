import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../config/env';
import { UserModel, UserRole } from '../models/user.model';
import { AppError } from '../utils/app-error';
import { isDuplicateKeyError } from '../utils/mongo-errors';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

const BCRYPT_SALT_ROUNDS = 10;

export interface AuthUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponseDto {
  user: AuthUserDto;
  token: string;
}

interface UserLike {
  _id: unknown;
  name: string;
  email: string;
  role: UserRole;
  password?: string;
}

export class AuthService {
  private toUserDto(user: UserLike): AuthUserDto {
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  private signToken(user: AuthUserDto): string {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const options: SignOptions = {
      expiresIn: getJwtExpiresIn() as SignOptions['expiresIn'],
    };

    return jwt.sign(payload, getJwtSecret(), options);
  }

  public async register(input: RegisterInput): Promise<AuthResponseDto> {
    getJwtSecret();

    const normalizedEmail = input.email.trim().toLowerCase();

    const existingUser = await UserModel.findOne({ email: normalizedEmail });
    if (existingUser) {
      throw new AppError('Email is already registered', 409);
    }

    const hashedPassword = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    try {
      const createdUser = await UserModel.create({
        name: input.name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: 'user',
      });

      const userDto = this.toUserDto(createdUser);
      const token = this.signToken(userDto);

      return { user: userDto, token };
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new AppError('Email is already registered', 409);
      }
      throw error;
    }
  }

  public async login(input: LoginInput): Promise<AuthResponseDto> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await UserModel.findOne({ email: normalizedEmail }).select('+password');
    if (!user || !user.password) {
      throw new AppError('Invalid email or password', 401);
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.password);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401);
    }

    const userDto = this.toUserDto(user);
    const token = this.signToken(userDto);

    return { user: userDto, token };
  }

  public async getProfile(userId: string): Promise<AuthUserDto> {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    return this.toUserDto(user);
  }
}
