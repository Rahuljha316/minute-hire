import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { env } from '../../config/env.js';
import { User } from '../../models/index.js';
import type { Role } from '../constants.js';
import type { Migration } from '../migrations/_types.js';

export const BCRYPT_COST = 10;

export const DEMO_USERS: { name: string; email: string; role: Role; password: () => string }[] = [
  { name: 'Ada Admin', email: 'admin@minutehire.dev', role: 'ADMIN', password: () => env.SEED_ADMIN_PASSWORD },
  { name: 'Tom Teacher', email: 'teacher@minutehire.dev', role: 'TEACHER', password: () => env.SEED_TEACHER_PASSWORD },
  { name: 'Sam Student', email: 'student@minutehire.dev', role: 'STUDENT', password: () => env.SEED_STUDENT_PASSWORD },
];

/** Idempotent: findOrCreate only creates a demo user that is missing; existing ones are left alone. */
export const up: Migration = async () => {
  for (const u of DEMO_USERS) {
    await User.findOrCreate({
      where: { email: u.email },
      defaults: {
        name: u.name,
        email: u.email,
        role: u.role,
        passwordHash: await bcrypt.hash(u.password(), BCRYPT_COST),
      },
    });
  }
};

export const down: Migration = async () => {
  await User.destroy({ where: { email: { [Op.in]: DEMO_USERS.map((u) => u.email) } } });
};
