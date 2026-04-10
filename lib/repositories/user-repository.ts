import "client-only";

import { db } from "@/lib/db/dexie";
import type { User } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface UserRepository {
  count(): Promise<number>;
  list(): Promise<User[]>;
  findById(id: string): Promise<User | undefined>;
  findByEmail(email: string): Promise<User | undefined>;
  findByAuthUserId(authUserId: string): Promise<User | undefined>;
  create(user: User): Promise<void>;
  update(id: string, changes: Partial<User>): Promise<void>;
  save(user: User): Promise<void>;
}

class DexieUserRepository implements UserRepository {
  async count() {
    return db.users.count();
  }

  async list() {
    return sortByUpdatedAtDesc(await db.users.toArray());
  }

  async findById(id: string) {
    return db.users.get(id);
  }

  async findByEmail(email: string) {
    return db.users.where("email").equalsIgnoreCase(email).first();
  }

  async findByAuthUserId(authUserId: string) {
    if (!authUserId) {
      return undefined;
    }

    return db.users.where("authUserId").equals(authUserId).first();
  }

  async create(user: User) {
    await db.users.add(user);
  }

  async update(id: string, changes: Partial<User>) {
    await db.users.update(id, changes);
  }

  async save(user: User) {
    await db.users.put(user);
  }
}

export const userRepository: UserRepository = new DexieUserRepository();
