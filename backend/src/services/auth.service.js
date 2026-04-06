const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userRepo = require('../repositories/user.repo');
const env = require('../config/env');

class AuthService {
  async register(data) {
    const existing = await userRepo.findByEmail(data.email);
    if (existing) {
      const error = new Error('Email already registered');
      error.customCode = 'EMAIL_EXISTS';
      error.status = 409;
      throw error;
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);
    const user = await userRepo.create({
      ...data,
      password: hashedPassword,
    });

    const token = this.generateToken(user);
    return { user: this._sanitize(user), token };
  }

  async login(email, password) {
    const user = await userRepo.findByEmail(email);
    if (!user) {
      const error = new Error('Invalid email or password');
      error.customCode = 'INVALID_CREDENTIALS';
      error.status = 401;
      throw error;
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      const error = new Error('Invalid email or password');
      error.customCode = 'INVALID_CREDENTIALS';
      error.status = 401;
      throw error;
    }

    const token = this.generateToken(user);
    return { user: this._sanitize(user), token };
  }

  generateToken(user) {
    return jwt.sign(
      { userId: user.id, role: user.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN }
    );
  }

  _sanitize(user) {
    const { password, ...safeUser } = user;
    return safeUser;
  }
}

module.exports = new AuthService();
